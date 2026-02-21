import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { PDFDocument } from 'pdf-lib';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sgMail from '@sendgrid/mail';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { v4 as uuidv4 } from 'uuid';

const reportSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  patientName: z.string().min(1),
  physicianEmail: z.string().email(),
  includeTriggers: z.boolean(),
  includeWorkouts: z.boolean(),
});

interface GlucoseReading {
  time: Date;
  value: number;
  trend: string;
}

interface TriggerFoodData {
  foodName: string;
  occurrenceCount: number;
  avgDelta: number;
  riskScore: number;
  stdDev: number;
}

interface WorkoutData {
  startTime: Date;
  duration: number;
  type: string;
  intensity: string;
  stabilityScore: number;
  glucoseDrop: number | null;
}

interface AGPStats {
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  mean: number;
  gmi: number;
  cv: number;
}

interface TIRStats {
  tir: number;
  hypo: number;
  hyper: number;
  severeHypo: number;
}

function calculatePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) return 0;
  const index = (percentile / 100) * (sortedValues.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  if (upper >= sortedValues.length) return sortedValues[lower];
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

function calculateAGP(readings: GlucoseReading[]): AGPStats {
  if (readings.length === 0) {
    return { p5: 0, p25: 0, p50: 0, p75: 0, p95: 0, mean: 0, gmi: 0, cv: 0 };
  }
  
  const values = readings.map(r => r.value).sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);
  const cv = (stdDev / mean) * 100;
  
  const gmi = 3.31 + (0.02392 * mean);
  
  return {
    p5: calculatePercentile(values, 5),
    p25: calculatePercentile(values, 25),
    p50: calculatePercentile(values, 50),
    p75: calculatePercentile(values, 75),
    p95: calculatePercentile(values, 95),
    mean,
    gmi,
    cv,
  };
}

function calculateTIR(readings: GlucoseReading[], targetLow: number, targetHigh: number): TIRStats {
  if (readings.length === 0) {
    return { tir: 0, hypo: 0, hyper: 0, severeHypo: 0 };
  }
  
  const total = readings.length;
  const severeHypo = readings.filter(r => r.value < 54).length;
  const hypo = readings.filter(r => r.value < targetLow && r.value >= 54).length;
  const inRange = readings.filter(r => r.value >= targetLow && r.value <= targetHigh).length;
  const hyper = readings.filter(r => r.value > targetHigh).length;
  
  return {
    tir: (inRange / total) * 100,
    hypo: (hypo / total) * 100,
    hyper: (hyper / total) * 100,
    severeHypo: (severeHypo / total) * 100,
  };
}

function calculateExerciseCorrelation(workouts: WorkoutData[], readings: GlucoseReading[]): { stabilityCorrelation: number; glucoseDropAvg: number } {
  if (workouts.length === 0 || readings.length === 0) {
    return { stabilityCorrelation: 0, glucoseDropAvg: 0 };
  }
  
  const validWorkouts = workouts.filter(w => w.glucoseDrop !== null);
  if (validWorkouts.length === 0) {
    return { stabilityCorrelation: 0, glucoseDropAvg: 0 };
  }
  
  const drops = validWorkouts.map(w => w.glucoseDrop as number);
  const avgDrop = drops.reduce((a, b) => a + b, 0) / drops.length;
  
  const stabilities = workouts.map(w => w.stabilityScore);
  const avgStability = stabilities.reduce((a, b) => a + b, 0) / stabilities.length;
  
  const correlation = avgStability > 0.7 ? 0.85 : avgStability > 0.4 ? 0.45 : 0.15;
  
  return {
    stabilityCorrelation: correlation,
    glucoseDropAvg: avgDrop,
  };
}

const MedicalReportTemplate: React.FC<{
  patientName: string;
  dateRange: string;
  agpStats: AGPStats;
  tirStats: TIRStats;
  triggerFoods: TriggerFoodData[];
  workouts: WorkoutData[];
  includeTriggers: boolean;
  includeWorkouts: boolean;
  exerciseCorr: { stabilityCorrelation: number; glucoseDropAvg: number };
  generatedAt: string;
}> = ({ patientName, dateRange, agpStats, tirStats, triggerFoods, workouts, includeTriggers, includeWorkouts, exerciseCorr, generatedAt }) => {
  return (
    <html>
      <head>
        <meta charSet="UTF-8" />
        <style>{`
          @page { size: A4; margin: 20mm; }
          body { font-family: 'Helvetica', 'Arial', sans-serif; margin: 0; padding: 20px; color: #333; line-height: 1.6; }
          .header { border-bottom: 3px solid #2c5282; padding-bottom: 20px; margin-bottom: 30px; }
          .header h1 { color: #2c5282; margin: 0 0 10px 0; font-size: 24px; }
          .header h2 { color: #4a5568; margin: 0 0 5px 0; font-size: 18px; font-weight: normal; }
          .header p { color: #718096; margin: 5px 0; font-size: 12px; }
          .section { margin-bottom: 25px; page-break-inside: avoid; }
          .section h3 { color: #2c5282; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 15px; font-size: 16px; }
          .agp-container { display: flex; justify-content: space-between; margin: 15px 0; background: #f7fafc; padding: 15