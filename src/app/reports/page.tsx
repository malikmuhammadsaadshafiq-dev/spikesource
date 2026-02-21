'use client';

import React, { useEffect, useState } from 'react';
import { 
  TrendingDown, 
  TrendingUp, 
  Activity, 
  Utensils, 
  Dumbbell, 
  Download, 
  Share2, 
  AlertCircle, 
  CheckCircle2, 
  Clock,
  Lock,
  Sparkles,
  FileText
} from 'lucide-react';

interface A1CData {
  current: number;
  predicted: number;
  trend: 'improving' | 'stable' | 'worsening';
  history: Array<{ date: string; value: number }>;
  targetRange: { min: number; max: number };
}

interface TriggerFood {
  id: string;
  name: string;
  avgGlucoseRise: number;
  frequency: number;
  lastConsumed: string;
  riskLevel: 'high' | 'medium' | 'low';
}

interface LifestyleMetrics {
  exerciseConsistency: number;
  avgGlucoseStability: number;
  medicationAvoidanceDays: number;
  topExerciseType: string;
  mealLoggingStreak: number;
  glucoseCheckCompliance: number;
}

interface ReportData {
  a1c: A1CData;
  triggerFoods: TriggerFood[];
  lifestyle: LifestyleMetrics;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
}

interface SubscriptionData {
  tier: 'free' | 'premium';
  features: string[];
}

export default function PhysicianReportPage() {
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [shareStatus, setShareStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    fetchReportData();
    fetchSubscriptionData();
  }, []);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/reports/data?period=90days');
      if (!response.ok) throw new Error('Failed to fetch report data');
      const data = await response.json();
      setReportData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscriptionData = async () => {
    try {
      const response = await fetch('/api/user/subscription');
      if (!response.ok) throw new Error('Failed to fetch subscription');
      const data = await response.json();
      setSubscription(data);
    } catch (err) {
      console.error('Subscription fetch error:', err);
    }
  };

  const handleGeneratePDF = async () => {
    if (!reportData) return;
    
    try {
      setPdfGenerating(true);
      const response = await fetch('/api/reports/generate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          reportId: `report-${Date.now()}`,
          period: '90days',
          includeCharts: true 
        })
      });
      
      if (!response.ok) throw new Error('PDF generation failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spikesource-report-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError('Failed to generate PDF. Please try again.');
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleShareWithDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareEmail || !reportData) return;

    try {
      setShareStatus('loading');
      const response = await fetch('/api/reports/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: shareEmail,
          reportData: reportData,
          message: '90-day glucose management report via SpikeSource'
        })
      });

      if (!response.ok) throw new Error('Failed to share report');
      setShareStatus('success');
      setTimeout(() => {
        setShowShareModal(false);
        setShareStatus('idle');
        setShareEmail('');
      }, 2000);
    } catch (err) {
      setShareStatus('error');
    }
  };

  const isPremium = subscription?.tier === 'premium';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-50 p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="h-8 w-48 bg-slate-800 rounded animate-pulse" />
          <div className="h-4 w-96 bg-slate-800 rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
            <div className="h-64 bg-slate-800 rounded-xl animate-pulse" />
            <div className="h-64 bg-slate-800 rounded-xl animate-pulse" />
          </div>
          <div className="h-96 bg-slate-800 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-50 p-4 md:p-6 flex items-center justify-center">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-semibold">Error Loading Report</h2>
          <p className="text-slate-400">{error}</p>
          <button 
            onClick={fetchReportData}
            className="px-4 py-2 bg-[#D97706] text-white rounded-lg hover:bg-amber-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-50 p-4 md:p-6 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-400">No report data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-50 font-[Inter,system-ui,sans-serif]">
      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        <div class