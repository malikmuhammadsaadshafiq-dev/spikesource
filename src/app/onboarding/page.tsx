'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  Activity, 
  Camera, 
  ChevronRight, 
  Database, 
  Lock, 
  Smartphone, 
  TrendingUp, 
  AlertCircle,
  CheckCircle2,
  Loader2,
  FileText,
  Shield
} from 'lucide-react';
import Link from 'next/link';

type CGMProvider = 'dexcom' | 'freestyle' | null;
type OnboardingStep = 'select' | 'authorize' | 'import' | 'baseline' | 'complete';

interface BaselineMetrics {
  averageGlucose: number;
  timeInRange: number;
  spikeCount: number;
  estimatedA1C: number;
  dataPoints: number;
}

export default function OnboardingPage() {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('select');
  const [selectedProvider, setSelectedProvider] = useState<CGMProvider>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [baselineData, setBaselineData] = useState<BaselineMetrics | null>(null);
  const [authUrl, setAuthUrl] = useState('');

  const handleProviderSelect = async (provider: CGMProvider) => {
    setSelectedProvider(provider);
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/cgm/initiate-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || 'Failed to initiate connection');
      }
      
      const data = await response.json();
      setAuthUrl(data.authorizationUrl || '');
      setCurrentStep('authorize');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed. Please try again.');
      setSelectedProvider(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthorize = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/cgm/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          provider: selectedProvider,
          authorizationUrl: authUrl
        }),
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || 'Authorization failed');
      }
      
      setCurrentStep('import');
      simulateDataImport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorization error');
    } finally {
      setIsLoading(false);
    }
  };

  const simulateDataImport = useCallback(() => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 12;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          setCurrentStep('baseline');
          fetchBaselineData();
        }, 600);
      }
      setImportProgress(Math.min(progress, 100));
    }, 300);
  }, []);

  const fetchBaselineData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/cgm/baseline-metrics');
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || 'Failed to calculate baseline');
      }
      const data = await response.json();
      setBaselineData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation error');
      setCurrentStep('import');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/user/complete-onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          cgmConnected: true,
          provider: selectedProvider,
          baselineEstablished: true 
        }),
      });
      
      if (!response.ok) throw new Error('Failed to save progress');
      setCurrentStep('complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete setup');
    } finally {
      setIsLoading(false);
    }
  };

  const getProgressWidth = () => {
    switch(currentStep) {
      case 'select': return '20%';
      case 'authorize': return '40%';
      case 'import': return '60%';
      case 'baseline': return '80%';
      case 'complete': return '100%';
      default: return '20%';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-amber-500/30">
      <div className="max-w-md mx-auto min-h-screen flex flex-col p-6">
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-6 h-6 text-amber-600" />
            <span className="font-semibold text-lg tracking-tight text-white">SpikeSource</span>
          </div>
          <div className="w-full bg-slate-900 h-1 rounded-full overflow-hidden">
            <div 
              className="bg-amber-600 h-full transition-all duration-700 ease-out"
              style={{ width: getProgressWidth() }}
            />
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {error && (
            <div className="mb-4 p-4 bg-red-950/30 border border-red-900/50 rounded-lg flex items-start gap-3 text-red-200 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {currentStep === 'select' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-white tracking-tight">Connect your CGM</h1>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Link your continuous glucose monitor to automatically import readings and identify personal trigger foods.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => handleProviderSelect('dexcom')}
                  disabled={isLoading}
                  className="w-full p-4 bg-slate-900 border border-slate-800 rounded-xl hover:border-amber-600/50 hover:bg-slate-800 transition-all group flex items-center gap-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="w-12 h-12 bg-slate-800 rounded-lg flex items-center justify-center group-hover:bg-slate-700 transition-colors">
                    <Database className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-semibold text-white">Dexcom G6/G7</div>
                    <div className="text-xs text-slate-400 mt-0.5">Real-time API sync</div>
                  </div>
                  {isLoading && selectedProvider === 'dexcom' ? (
                    <Loader2 className="w-5 h-5 text-amber-600 animate-spin" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-slate-400" />
                  )}
                </button>

                <button
                  onClick={() => handleProviderSelect('freestyle')}
                  disabled={isLoading}
                  className="w-full p-4 bg-slate-900 border border-slate-800 rounded-xl hover:border-amber-600/50 hover:bg-slate-800 transition-all group flex items-center gap-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="w-12 h-12 bg-slate-800 rounded-lg flex items-center justify-center group-hover:bg-slate-700 transition-colors">
                    <Activity className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-semibold text-white">FreeStyle Libre</div>
                    <div className="text-xs text-slate-400 mt-0.5">Libre 2 & 3 compatible</div>
                  </div>
                  {isLoading && selectedProvider === 'freestyle' ? (
                    <Loader2 className="w-5 h-5 text-amber-600 animate-spin" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-slate-400" />
                  )}
                </button>
              </div>

              <div className="mt-8 p-4 bg-amber-950/20 border border-amber-900/30 rounded-xl">
                <div className="flex items-start gap-3">
                  <TrendingUp className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-amber-200 text-sm mb-1">Unlock Pro Analytics</div>
                    <p className="text-xs text-amber-200/70 mb-3 leading-relaxed">
                      Connect unlimited historical data and access AI-powered A1C predictions with SpikeSource Pro.
                    </p>
                    <button className="text-xs font-semibold text-amber-600 hover:text-amber-500 transition-colors">
                      Upgrade to Pro →
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-600 pt-4">
                <Shield className="w-3 h-3" />
                <span>HIPAA-compliant encryption</span>
              </div>
            </div>
          )}

          {currentStep === 'authorize' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-white tracking-tight">Authorize Access</h1>
                <p className="text-slate-400 text-sm">
                  Securely connect to {selectedProvider === 'dexcom' ? 'Dexcom' : 'Abbott FreeStyle Libre'} to import your glucose history.
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-3 text-sm text-slate-300">
                  <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>End-to-end encrypted transmission</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-300">