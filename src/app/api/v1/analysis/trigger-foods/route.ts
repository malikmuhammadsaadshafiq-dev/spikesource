import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';

const querySchema = z.object({
  timeRange: z.enum(['7d', '30d', '90d']),
  minOccurrences: z.coerce.number().int().positive().default(3),
  userId: z.string().uuid()
});

const responseSchema = z.object({
  triggers: z.array(z.object({
    foodName: z.string(),
    occurrenceCount: z.number().int(),
    avgGlucoseDelta: z.number(),
    variability: z.number(),
    riskScore: z.number(),
    confidence: z.enum(['high', 'medium', 'low']),
    percentile: z.number()
  })),
  generatedAt: z.string().datetime()
});

function normalizeFoodName(rawName: string): string {
  if (!rawName || typeof rawName !== 'string') return '';
  
  let normalized = rawName.toLowerCase().trim();
  
  normalized = normalized.replace(/[^\w\s]/g, ' ');
  normalized = normalized.replace(/\s+/g, ' ');
  
  normalized = normalized.replace(/\b\d+\s*(g|oz|lb|kg|mg|ml|cup|cups|tbsp|tsp|piece|pieces|serving|servings|large|small|medium)\b/g, '');
  
  const stopWords = new Set(['the', 'a', 'an', 'and', 'with', 'of', 'in', 'on', 'at', 'to', 'for', 'fresh', 'organic']);
  const prepWords = new Set(['fried', 'baked', 'grilled', 'steamed', 'boiled', 'roasted', 'raw', 'cooked', 'dried']);
  
  const words = normalized.split(' ').filter(word => {
    return word.length > 0 && !stopWords.has(word) && !prepWords.has(word);
  });
  
  let result = words.join(' ');
  
  if (result.endsWith('ies') && result.length > 4) {
    result = result.slice(0, -3) + 'y';
  } else if (result.endsWith('es') && result.length > 3) {
    result = result.slice(0, -2);
  } else if (result.endsWith('s') && !result.endsWith('ss') && result.length > 2) {
    result = result.slice(0, -1);
  }
  
  return result.trim();
}

function calculateMean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
}

function calculateStdDev(values: number[], mean: number): number {
  if (values.length < 2) return 0;
  const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function filterOutliers(values: number[]): number[] {
  if (values.length < 4) return values;
  
  const mean = calculateMean(values);
  const stdDev = calculateStdDev(values, mean);
  
  if (stdDev === 0) return values;
  
  return values.filter(v => Math.abs(v - mean) <= 3 * stdDev);
}

function calculateConfidence(count: number): 'high' | 'medium' | 'low' {
  if (count >= 10) return 'high';
  if (count >= 5) return 'medium';
  return 'low';
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = {
      timeRange: searchParams.get('timeRange'),
      minOccurrences: searchParams.get('minOccurrences'),
      userId: searchParams.get('userId')
    };

    const validationResult = querySchema.safeParse(params);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid input parameters: ' + validationResult.error.errors.map(e => e.message).join(', '), code: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }

    const { timeRange, minOccurrences, userId } = validationResult.data;

    const now = new Date();
    const endDate = now;
    const startDate = new Date(now);
    
    const days = parseInt(timeRange.replace('d', ''));
    startDate.setDate(now.getDate() - days);

    const query = `
      SELECT 
        m.id as meal_id,
        m.foods,
        m.timestamp,
        gc.glucoseDelta,
        gc.baselineGlucose,
        gc.peakGlucose
      FROM meals m
      INNER JOIN glucose_correlations gc ON gc.mealId = m.id
      WHERE m.userId = $1 
      AND m.timestamp >= $2 
      AND m.timestamp <= $3
      AND gc.glucoseDelta IS NOT NULL
      ORDER BY m.timestamp DESC
    `;

    const result = await db.query(query, [userId, startDate, endDate]);
    
    if (!result.rows || result.rows.length === 0) {
      return NextResponse.json({
        triggers: [],
        generatedAt: new Date().toISOString()
      });
    }

    const foodMap = new Map<string, number[]>();

    for (const row of result.rows) {
      const glucoseDelta = parseFloat(row.glucosedelta);
      if (isNaN(glucoseDelta)) continue;
      
      let foodsData = row.foods;
      if (typeof foodsData === 'string') {
        try {
          foodsData = JSON.parse(foodsData);
        } catch {
          continue;
        }
      }
      
      let foodNames: string[] = [];
      if (Array.isArray(foodsData)) {
        foodNames = foodsData.map((f: any) => {
          if (typeof f === 'string') return f;
          if (f && typeof f === 'object' && f.name) return f.name;
          return String(f);
        }).filter((f: string) => f.length > 0);
      } else if (foodsData && typeof foodsData === 'object') {
        foodNames = Object.values(foodsData)
          .map((v: any) => typeof v === 'string' ? v : v?.name || String(v))
          .filter((