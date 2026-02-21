import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { InfluxDB, Point } from '@influxdata/influxdb-client';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

const influxDB = new InfluxDB({
  url: process.env.INFLUXDB_URL || 'https://us-east-1-1.aws.cloud2.influxdata.com',
  token: process.env.INFLUXDB_TOKEN
});

const queryApi = influxDB.getQueryApi(process.env.INFLUXDB_ORG || 'spikesource');

const workoutInputSchema = z.object({
  startTime: z.string().datetime({ message: 'Invalid ISO8601 datetime' }),
  duration: z.number().int().positive({ message: 'Duration must be positive integer' }),
  type: z.enum(['cardio', 'strength', 'mixed'], { message: 'Invalid workout type' }),
  intensity: z.enum(['low', 'moderate', 'high'], { message: 'Invalid intensity level' }),
  heartRateAvg: z.number().int().nullable(),
  calories: z.number().nonnegative()
});

interface GlucoseReading {
  time: Date;
  value: number;
}

interface JwtPayload {
  userId: string;
  email: string;
}

async function verifyAuth(request: NextRequest): Promise<JwtPayload | null> {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    
    const token = authHeader.substring(7);
    const { jwtVerify } = await import('jose');
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret, { algorithms: ['RS256'] });
    
    return {
      userId: payload.sub as string,
      email: payload.email as string
    };
  } catch {
    return null;
  }
}

function calculateMean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
}

function calculateStdDev(values: number[], mean: number): number {
  if (values.length < 2) return 0;
  const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function calculateCoefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = calculateMean(values);
  if (mean === 0) return 0;
  const stdDev = calculateStdDev(values, mean);
  return (stdDev / mean) * 100;
}

async function fetchGlucoseReadings(
  userId: string, 
  startTime: Date, 
  endTime: Date
): Promise<GlucoseReading[]> {
  const fluxQuery = `
    from(bucket: "${process.env.INFLUXDB_BUCKET || 'glucose'}")
      |> range(start: ${startTime.toISOString()}, stop: ${endTime.toISOString()})
      |> filter(fn: (r) => r._measurement == "glucose_reading")
      |> filter(fn: (r) => r.userId == "${userId}")
      |> filter(fn: (r) => r._field == "value")
      |> sort(columns: ["_time"])
  `;

  const readings: GlucoseReading[] = [];
  
  return new Promise((resolve, reject) => {
    queryApi.queryRows(fluxQuery, {
      next(row, tableMeta) {
        const obj = tableMeta.toObject(row);
        readings.push({
          time: new Date(obj._time),
          value: parseFloat(obj._value)
        });
      },
      error(error) {
        reject(new Error(`InfluxDB query failed: ${error}`));
      },
      complete() {
        resolve(readings);
      }
    });
  });
}

async function getSedentaryBaselineCV(userId: string): Promise<number | null> {
  try {
    const result = await pool.query(
      `SELECT AVG(stability_score) as avg_stability 
       FROM workouts 
       WHERE user_id = $1 
       AND type = 'sedentary' 
       AND created_at > NOW() - INTERVAL '30 days'`,
      [userId]
    );
    
    if (result.rows[0]?.avg_stability) {
      return 100 - parseFloat(result.rows[0].avg_stability);
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json(
        { error: 'Unauthorized access', code: 'AUTH_REQUIRED' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validation = workoutInputSchema.safeParse(body);
    
    if (!validation.success) {
      const errors = validation.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return NextResponse.json(
        { error: `Validation failed: ${errors}`, code: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }

    const { startTime, duration, type, intensity, heartRateAvg, calories } = validation.data;
    const workoutStart = new Date(startTime);
    const workoutEnd = new Date(workoutStart.getTime() + duration * 60000);
    
    const analysisWindowStart = new Date(workoutStart.getTime() - 30 * 60000);
    const analysisWindowEnd = new Date(workoutEnd.getTime() + 30 * 60000);

    const glucoseReadings = await fetchGlucoseReadings(
      auth.userId,
      analysisWindowStart,
      analysisWindowEnd
    );

    if (glucoseReadings.length < 3) {
      return NextResponse.json(
        { error: 'Insufficient glucose data for analysis', code: 'INSUFFICIENT_DATA' },
        { status: 422 }
      );
    }

    const allValues = glucoseReadings.map(r => r.value);
    const cv = calculateCoefficientOfVariation(allValues);
    const stabilityScore = Math.max(0, Math.min(100, 100 - cv));
    
    const sedentaryCV = await getSedentaryBaselineCV(auth.userId);
    let cvComparison = '';
    if (sedentaryCV !== null) {
      const cvDiff = cv - sedentaryCV;
      cvComparison = cvDiff > 20 ? 'significantly_higher' : cvDiff > 10 ? 'moderately_higher' : 'normal';
    }

    const workoutReadings = glucoseReadings.filter(
      r => r.time >= workoutStart && r.time <= workoutEnd
    );
    
    const postWorkoutReadings = glucoseReadings.filter(
      r => r.time > workoutEnd
    );

    let hypoRisk: 'low' | 'medium' | 'high' = 'low';
    const minGlucose = Math.min(...allValues);
    const maxGlucose = Math.max(...allValues);
    
    if (minGlucose < 54) {
      hypoRisk = 'high';
    } else if (minGlucose < 70) {
      hypoRisk = 'medium';
    }

    let glucoseDrop: number | null = null;
    let recoveryTime: number | null = null;
    let dropRate: number | null = null;

    if (workoutReadings.length >= 2) {
      const startValue = workoutReadings[0].value;
      const endValue = workoutReadings[workoutReadings.length - 1].value;
      glucoseDrop = parseFloat((startValue - endValue).toFixed(2));
      dropRate = glucoseDrop / duration;

      if (postWorkoutReadings.length > 0) {
        const baseline = startValue;
        const recoveryReading = postWorkoutReadings.find(r => r.value >= baseline);
        if (recoveryReading) {
          recoveryTime = Math.round(
            (recoveryReading.time.getTime() - workoutEnd.getTime()) / 60000
          );
        }
      }
    }

    if (type === 'cardio' && intensity === 'high' && duration > 45) {
      const twoHoursPost = new Date(workoutEnd.getTime() + 120 * 60000);
      const lateReadings = glucoseReadings.filter(
        r => r.time > workoutEnd && r.time <= twoHoursPost
      );
      
      if (lateReadings.length >= 2) {
        const lateDrop = lateReadings[0].value - lateReadings[lateReadings.length - 1].value;
        if (lateDrop > 30 || lateReadings.some(r => r.value < 70)) {
          hypoRisk = 'high';
        }
      }
    }

    if (dropRate !== null && dropRate > 0.5 && minGlucose < 80) {
      hypoRisk = hypoRisk === 'low' ? 'medium' : 'high';
    }

    const workoutId = randomUUID();
    
    await pool.query(
      `INSERT INTO workouts (
        id, user_id, start_time, duration, type, intensity, 
        heart_rate_avg, stability_score, glucose_drop, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
      [
        workoutId,
        auth.userId,
        workoutStart,
        duration,
        type,
        intensity,
        heartRateAvg,
        parseFloat(stabilityScore.toFixed(2)),
        glucoseDrop
      ]
    );

    const response = {
      workoutId,
      glucoseStability: {
        coefficientOfVariation: parseFloat(cv.toFixed(2)),
        hypoRisk,
        stabilityScore: parseFloat(stabilityScore.toFixed(2)),
        ...(sedentaryCV !== null && { baselineComparison: cvComparison })
      },
      impactAnalysis: {
        glucoseDrop,
        recoveryTime,
        ...(dropRate !== null && { dropRatePerMinute: parseFloat(dropRate.toFixed(3)) }),
        glucoseRange: {
          min: minGlucose,
          max: maxGlucose
        }
      }
    };

    return NextResponse.json(response, { status: 201 });

  } catch (error) {
    console.error('Workout logging error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    return NextResponse.json(
      { error: `Processing failed: ${message}`, code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}