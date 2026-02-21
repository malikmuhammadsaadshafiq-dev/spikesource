import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyAccessToken } from '@/lib/auth/jwt';
import { JsonWebTokenError } from 'jsonwebtoken';

const A1CRequestSchema = z.object({
  periodDays: z.coerce.number().int().min(30).max(365).default(90),
  userId: z.string().uuid()
});

type A1CResponse = {
  estimatedA1C: number;
  confidenceInterval: {
    lower: number;
    upper: number;
  };
  averageGlucose: number;
  trend: {
    slope: number;
    direction: 'improving' | 'stable' | 'worsening';
  };
  calculationMethod: string;
  dataPoints: number;
};

export async function GET(request: NextRequest): Promise<NextResponse<A1CResponse | { error: string; code: string }>> {