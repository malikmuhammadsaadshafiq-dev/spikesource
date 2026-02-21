import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { redis } from '@/lib/redis';

const connectSchema = z.object({
  provider: z.enum(['dexcom', 'libre']),
  authorizationCode: z.string().min(1),
  redirectUri: z.string().url(),
  stateToken: z.string().uuid()
});

type OAuthProvider = 'dexcom' | 'libre';

interface TokenExchangeResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

interface DexcomTokenResponse extends TokenExchangeResponse {
  user_id: string;
}

interface LibreTokenResponse extends TokenExchangeResponse {
  user_id: string;
}

interface EncryptedToken {
  v: number;
  iv: string;
  tag: string;
  data: string;
}

const ENCRYPTION_KEY = process.env.CGM_TOKEN_ENCRYPTION_KEY;
if (!ENCRYPTION_KEY) {
  throw new Error('CGM_TOKEN_ENCRYPTION_KEY environment variable is required');
}

const keyBuffer = Buffer.from(ENCRYPTION_KEY, 'base64');
if (keyBuffer.length !== 32) {
  throw new Error('CGM_TOKEN_ENCRYPTION_KEY must be 32 bytes (256 bits) base64 encoded');
}

function encryptToken(plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const tag = cipher.getAuthTag();
  
  const payload: EncryptedToken = {
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted
  };
  
  return JSON.stringify(payload);
}

async function verifyStateToken(stateToken: string): Promise<{ userId: string; provider: OAuthProvider } | null> {
  const key = `oauth:state:${stateToken}`;
  const data = await redis.get(key);
  
  if (!data) {
    return null;
  }
  
  await redis.del(key);
  
  try {
    const parsed = JSON.parse(data);
    if (typeof parsed.userId !== 'string' || typeof parsed.provider !== 'string') {
      return null;
    }
    if (Date.now() > parsed.expiresAt) {
      return null;
    }
    if (!['dexcom', 'libre'].includes(parsed.provider)) {
      return null;
    }
    return { userId: parsed.userId, provider: parsed.provider as OAuthProvider };
  } catch {
    return null;
  }
}

async function exchangeDexcomToken(code: string, redirectUri: string): Promise<{ tokens: TokenExchangeResponse; patientId: string }> {
  const clientId = process.env.DEXCOM_CLIENT_ID;
  const clientSecret = process.env.DEXCOM_CLIENT_SECRET;
  
  if (!clientId || !clientSecret) {
    throw new Error('Dexcom OAuth credentials not configured');
  }
  
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  
  const response = await fetch('https://api.dexcom.com/v3/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${credentials}`,
      'Accept': 'application/json'
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri
    })
  });
  
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Dexcom API error ${response.status}: ${errorBody}`);
  }
  
  const data = await response.json() as DexcomTokenResponse;
  
  return {
    tokens: {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      token_type: data.token_type,
      scope: data.scope
    },
    patientId: data.user_id
  };
}

async function exchangeLibreToken(code: string, redirectUri: string): Promise<{ tokens: TokenExchangeResponse; patientId: string }> {
  const clientId = process.env.LIBRE_CLIENT_ID;
  const clientSecret = process.env.LIBRE_CLIENT_SECRET;
  
  if (!clientId || !clientSecret) {
    throw new Error('Libre OAuth credentials not configured');
  }
  
  const response = await fetch('https://api.libreview.io/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret
    })
  });
  
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Libre API error ${response.status}: ${errorBody}`);
  }
  
  const data = await response.json() as LibreTokenResponse;
  
  return {
    tokens: {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      token_type: data.token_type,
      scope: data.scope
    },
    patientId: data.user_id
  };
}

function maskPatientId(patientId: string): string {
  if (patientId.length <= 8) {
    return '*'.repeat(patientId.length - 3) + patientId.slice(-3);
  }
  return patientId.slice(0, 4) + '****' + patientId.slice(-4);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = connectSchema.safeParse(body);
    
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid request parameters', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }
    
    const { provider, authorizationCode, redirectUri, stateToken } = parseResult.data;
    
    const stateData = await verifyStateToken(stateToken);
    if (!stateData) {
      return NextResponse.json(
        { error: 'Invalid or expired state token', code: 'INVALID_STATE' },
        { status: 400 }
      );
    }
    
    if (stateData.provider !== provider) {
      return NextResponse.json(
        { error: 'Provider mismatch in state token', code: 'INVALID_STATE' },
        { status: 400 }
      );
    }
    
    let exchangeResult: { tokens: TokenExchangeResponse; patientId: string };
    
    try {
      if (provider === 'dexcom') {
        exchangeResult = await exchangeDexcomToken(authorizationCode, redirectUri);
      } else {
        exchangeResult = await exchangeLibreToken(authorizationCode, redirectUri);
      }
    } catch (error) {
      console.error('Token exchange failed:', error);
      return NextResponse.json(
        { error: 'Failed to exchange authorization code with provider', code: 'TOKEN_EXCHANGE_FAILED' },
        { status: 400 }
      );
    }
    
    const { tokens, patientId } = exchangeResult;
    const encryptedAccessToken = encryptToken(tokens.access_token);
    const encryptedRefreshToken = encryptToken(tokens.refresh_token);
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);
    const scopes = tokens.scope ? tokens.scope.split(' ') : ['offline_access'];
    
    try {
      await db.query(
        `INSERT INTO "UserIntegration" (
          id, "userId", provider, "accessToken", "refreshToken", 
          "expiresAt", "patientId", "lastSyncCursor", "isActive", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        ON CONFLICT ("userId", provider) 
        DO UPDATE SET 
          "accessToken" = EXCLUDED."accessToken",
          "refreshToken" = EXCLUDED."refreshToken",
          "expiresAt" = EXCLUDED."expiresAt",
          "patientId" = EXCLUDED."patientId",
          "isActive" = true,
          "updatedAt" = NOW()`,
        [
          crypto.randomUUID(),
          stateData.userId,
          provider,
          encryptedAccessToken,
          encryptedRefreshToken,
          expiresAt.toISOString(),
          patientId,
          '',
          true
        ]
      );
    } catch (error) {
      console.error('Database insertion failed:', error);
      return NextResponse.json(
        { error: 'Failed to store integration credentials', code: 'DATABASE_ERROR' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      success: true,
      accessToken: tokens.access_token.substring(0, 10) + '...',
      refreshToken: tokens.refresh_token.substring(0, 10) + '...',
      expiresAt: expiresAt.toISOString(),
      patientId: maskPatientId(patientId),
      scopes: scopes
    });
    
  } catch (error) {
    console.error('Unexpected error in CGM connect:', error);
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}