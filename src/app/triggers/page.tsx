'use client';

import { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Check, 
  ChevronRight, 
  Camera, 
  Activity, 
  Shield, 
  Lock, 
  Zap,
  ArrowRightLeft,
  Info,
  ChevronDown,
  ChevronUp,
  X,
  Plus
} from 'lucide-react';

interface TriggerFood {
  id: string;
  name: string;
  category: string;
  avgGlucoseRise: number;
  spikeFrequency: number;
  glycemicScore: number;
  lastEaten: string;
  imageUrl?: string;
  isPremium?: boolean;
}

interface GlycemicData {
  averageScore: number;
  trend: 'improving' | 'stable' | 'worsening';
  weeklyData: { day: string; score: number }[];
  topQuartile: number;
  bottomQuartile: number;
}

interface Meal {
  id: string;
  name: string;
  imageUrl?: string;
  timestamp: string;
  glucoseCurve: { time: number; value: number }[];
  peakGlucose: number;
  areaUnderCurve: number;
  glycemicIndex: number;
}

interface SafeAlternative {
  id: string;
  triggerFood: string;
  alternative: string;
  estimatedImprovement: number;
  reason: string;
  category: string;
}

interface ComparisonResult {
  meal1: Meal;
  meal2: Meal;
  difference: number;
  winner: string;
  recommendation: string;
}

export default function TriggersPage() {
  const [triggers, setTriggers] = useState<TriggerFood[]>([]);
  const [glycemicData, setGlycemicData] = useState<GlycemicData | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [alternatives, setAlternatives] = useState<SafeAlternative[]>([]);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  
  const [loading, setLoading] = useState({
    triggers: true,
    glycemic: true,
    meals: true,
    alternatives: true,
    comparison: false
  });
  
  const [error, setError] = useState<{
    triggers?: string;
    glycemic?: string;
    meals?: string;
    alternatives?: string;
    comparison?: string;
  }>({});
  
  const [selectedMeals, setSelectedMeals] = useState<[string | null, string | null]>([null, null]);
  const [showComparison, setShowComparison] = useState(false);
  const [expandedTrigger, setExpandedTrigger] = useState<string | null>(null);
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    fetchTriggers();
    fetchGlycemicScores();
    fetchMeals();
    fetchAlternatives();
    checkSubscription();
  }, []);

  const checkSubscription = async () => {
    try {
      const res = await fetch('/api/user/subscription');
      if (res.ok) {
        const data = await res.json();
        setIsPremium(data.isPremium);
      }
    } catch (err) {
      console.error('Failed to check subscription');
    }
  };

  const fetchTriggers = async () => {
    try {
      setLoading(prev => ({ ...prev, triggers: true }));
      const res = await fetch('/api/triggers?limit=10');
      if (!res.ok) throw new Error('Failed to load triggers');
      const data = await res.json();
      setTriggers(data);
    } catch (err) {
      setError(prev => ({ ...prev, triggers: 'Unable to load trigger foods. Please try again.' }));
    } finally {
      setLoading(prev => ({ ...prev, triggers: false }));
    }
  };

  const fetchGlycemicScores = async () => {
    try {
      setLoading(prev => ({ ...prev, glycemic: true }));
      const res = await fetch('/api/glycemic-scores');
      if (!res.ok) throw new Error('Failed to load scores');
      const data = await res.json();
      setGlycemicData(data);
    } catch (err) {
      setError(prev => ({ ...prev, glycemic: 'Unable to load glycemic analysis.' }));
    } finally {
      setLoading(prev => ({ ...prev, glycemic: false }));
    }
  };

  const fetchMeals = async () => {
    try {
      setLoading(prev => ({ ...prev, meals: true }));
      const res = await fetch('/api/meals/recent?limit=20');
      if (!res.ok) throw new Error('Failed to load meals');
      const data = await res.json();
      setMeals(data);
    } catch (err) {
      setError(prev => ({ ...prev, meals: 'Unable to load meal history.' }));
    } finally {
      setLoading(prev => ({ ...prev, meals: false }));
    }
  };

  const fetchAlternatives = async () => {
    try {
      setLoading(prev => ({ ...prev, alternatives: true }));
      const res = await fetch('/api/safe-alternatives');
      if (!res.ok) throw new Error('Failed to load alternatives');
      const data = await res.json();
      setAlternatives(data.slice(0, isPremium ? undefined : 3));
    } catch (err) {
      setError(prev => ({ ...prev, alternatives: 'Unable to load safe alternatives.' }));
    } finally {
      setLoading(prev => ({ ...prev, alternatives: false }));
    }
  };

  const compareMeals = async () => {
    if (!selectedMeals[0] || !selectedMeals[1]) return;
    
    try {
      setLoading(prev => ({ ...prev, comparison: true }));
      const res = await fetch(`/api/meals/compare?meal1=${selectedMeals[0]}&meal2=${selectedMeals[1]}`);
      if (!res.ok) throw new Error('Failed to compare meals');
      const data = await res.json();
      setComparison(data);
      setShowComparison(true);
    } catch (err) {
      setError(prev => ({ ...prev, comparison: 'Unable to compare meals.' }));
    } finally {
      setLoading(prev => ({ ...prev, comparison: false }));
    }
  };

  const getScoreColor = (score: number) => {
    if (score <= 35) return 'text-emerald-400';
    if (score <= 65) return 'text-amber-400';
    return 'text-red-400';
  };

  const getScoreBg = (score: number) => {
    if (score <= 35) return 'bg-emerald-400/10';
    if (score <= 65) return 'bg-amber-400/10';
    return 'bg-red-400/10';
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 font-[Inter,system-ui,sans-serif] pb-24">
      <header className="sticky top-0 z-40 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 px-4 py-4">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">Trigger Analysis</h1>
            <p className="text-sm text-slate-400 mt-0.5">Personal glucose impact insights</p>
          </div>
          {!isPremium && (
            <button className="flex items-center gap-1.5 px-3 py-1.5 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-medium rounded-full transition-colors">
              <Zap className="w-3.5 h-3.5" />
              Upgrade
            </button>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-8">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#D97706]" />
              Ranked Trigger Foods
            </h2>
            <span className="text-xs text-slate-500 font-mono">Last 30 days</span>
          </div>

          {loading.triggers ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-20 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : error.triggers ? (
            <div className="p-4 bg-red-400/10 border border-red-400/20 rounded-xl text-red-400 text-sm">
              {error.triggers}
              <button 
                onClick={fetchTriggers}
                className="mt-2 text-xs underline hover:text-red-300"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {triggers.map((trigger, index) => (
                <div 
                  key={trigger.id}
                  className={`group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50 hover:bg-slate-800/50 transition-all ${trigger.isPremium && !isPremium ? 'opacity-75' : ''}`}
                >
                  <div className="p-4 flex items-center gap-4">
                    <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 text-slate-400 font-mono text-sm font-bold">
                      {index + 1}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-white truncate">{trigger.name}</h3>
                        {trigger.isPremium && !isPremium && (
                          <Lock className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 capitalize">{trigger.category}</p>
                    </div>

                    <div className="text-right">
                      <div className={`text-lg font-bold font-mono ${getScoreColor(trigger.glycemicScore)}`}>
                        +{trigger.avgGlucoseRise}
                      </div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider">mg/dL avg</div>
                    </div>

                    <button 
                      onClick={() => setExpandedTrigger(expandedTrigger === trigger.id ? null : trigger.id)}
                      className="p-1 hover:bg-slate-700 rounded-full transition-colors"
                    >
                      {expandedTrigger === trigger.id ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </div>

                  {expandedTrigger === trigger.id && (
                    <div className="px-4 pb-4 pt-0 border-t border-slate-800/50 mt-2">
                      <div className="grid grid-cols-3 gap-4 mt-3">
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Spike Freq</div>
                          <div className="text-sm font-medium text-white">{trigger.spikeFrequency}%</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Glycemic Score</div>
                          <div className={`text-sm font-medium ${getScoreColor(trigger.glycemicScore)}`}>
                            {trigger.glycemicScore}/100
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Last Eaten</div>
                          <div className="text-sm font-medium text-slate-300">
                            {new Date(trigger.lastEaten).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      {trigger.imageUrl && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Photo logged</span>
                        </div>
                      )}
                    </div>
                  )}

                  {trigger.isPremium && !isPremium && (
                    <div className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-[1px] flex items-center justify-center">
                      <button className="flex items-center gap-2 px-4 py-2 bg-[#D97706] text-white text-sm font-medium rounded-full hover:bg-[#B45309] transition-colors">
                        <Lock className="w-4 h-4" />
                        Unlock Analysis
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#D97706]" />
              Glycemic Response Scores
            </h2>
          </div>

          {loading.glycemic ? (
            <div className="h-48 bg-slate-800/50 rounded-xl animate-pulse" />
          ) : error.glycemic ? (
            <div className="p-4 bg-red-400/10 border border-red-400/20 rounded-xl text-red-400 text-sm">
              {error.glycemic}
            </div>
          ) : glycemicData ? (
            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-3xl font-bold text-white font-mono tabular-nums">
                    {glycemicData.averageScore}
                  </div>
                  <div className="text-sm text-slate-400 mt-1">Average Glycemic Impact</div>
                </div>
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${
                  glycemicData.trend === 'improving' ? 'bg-emerald-400/10 text-emerald-400' :
                  glycemicData.trend === 'stable' ? 'bg-slate-700 text-slate-300' :
                  'bg-red-400/10 text-red-400'
                }`}>
                  {glycemicData.trend === 'improving' ? (
                    <><TrendingDown className="w-4 h-4" /> Improving</>
                  ) : glycemicData.trend === 'stable' ? (
                    <><Activity className="w-4 h-4" /> Stable</>
                  ) : (
                    <><TrendingUp className="w-4 h-4" /> Needs Attention</>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Low Impact</span>
                  <span>High Impact</span>
                </div>
                <div className="h-3 bg-slate-800 rounded-full overflow-hidden flex">
                  <div className="w-1/3 bg-emerald-500/80" />
                  <div className="w-1/3 bg-amber-500/80" />
                  <div className="w-1/3 bg-red-500/80" />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>0-35</span>
                  <span>36-65</span>
                  <span>66-100</span>
                </div>
              </div>

              {!isPremium && (
                <div className="pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Weekly trend analysis</span>
                    <button className="text-xs text-[#D97706] hover:text-[#F59E0B] font-medium flex items-center gap-1">
                      View Pro <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="mt-2 h-16 bg-slate-800/50 rounded-lg blur-[2px]" />
                </div>
              )}
            </div>
          ) : null}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-[#D97706]" />
              Meal Comparison Tool
            </h2>
          </div>

          {loading.meals ? (
            <div className="space-y-3">
              <div className="h-32 bg-slate-800/50 rounded-xl animate-pulse" />
            </div>
          ) : error.meals ? (
            <div className="p-4 bg-red-400/10 border border-red-400/20 rounded-xl text-red-400 text-sm">
              {error.meals}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Meal 1</label>
                  <select 
                    value={selectedMeals[0] || ''}
                    onChange={(e) => setSelectedMeals([e.target.value || null, selectedMeals[1]])}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  >
                    <option value="">Select meal...</option>
                    {meals.map(meal => (
                      <option key={meal.id} value={meal.id}>{meal.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Meal 2</label>
                  <select 
                    value={selectedMeals[1] || ''}
                    onChange={(e) => setSelectedMeals([selectedMeals[0], e.target.value || null])}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  >
                    <option value="">Select meal...</option>
                    {meals.map(meal => (
                      <option key={meal.id} value={meal.id}>{meal.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                onClick={compareMeals}
                disabled={!selectedMeals[0] || !selectedMeals[1] || loading.comparison}
                className="w-full py-3 bg-[#D97706] hover:bg-[#B45309] disabled:bg-slate-800 disabled:text-slate-500 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {loading.comparison ? (
                  <span className="animate-pulse">Analyzing...</span>
                ) : (
                  <>Compare Glucose Impact <ArrowRightLeft className="w-4 h-4" /></>
                )}
              </button>

              {error.comparison && (
                <div className="p-3 bg-red-400/10 border border-red-400/20 rounded-lg text-red-400 text-sm">
                  {error.comparison}
                </div>
              )}

              {showComparison && comparison && (
                <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-white">Comparison Results</h3>
                    <button 
                      onClick={() => setShowComparison(false)}
                      className="p-1 hover:bg-slate-800 rounded-full"
                    >
                      <X className="w-4 h-4 text-slate-400" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className={`p-3 rounded-lg border ${comparison.winner === comparison.meal1.name ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-slate-700 bg-slate-800/30'}`}>
                      <div className="text-xs text-slate-400 mb-1">{comparison.meal1.name}</div>
                      <div className="text-2xl font-bold text-white font-mono tabular-nums">
                        {comparison.meal1.peakGlucose}
                        <span className="text-sm text-slate-500 ml-1">mg/dL</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">Peak glucose</div>
                    </div>
                    <div className={`p-3 rounded-lg border ${comparison.winner === comparison.meal2.name ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-slate-700 bg-slate-800/30'}`}>
                      <div className="text-xs text-slate-400 mb-1">{comparison.meal2.name}</div>
                      <div className="text-2xl font-bold text-white font-mono tabular-nums">
                        {comparison.meal2.peakGlucose}
                        <span className="text-sm text-slate-500 ml-1">mg/dL</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">Peak glucose</div>
                    </div>
                  </div>

                  <div className="p-3 bg-[#D97706]/10 border border-[#D97706]/20 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#D97706] mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-[#D97706] mb-1">
                          Winner: {comparison.winner}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {comparison.recommendation} Difference of {comparison.difference} mg/dL in peak glucose response.
                        </p>
                      </div>
                    </div>
                  </div>

                  {!isPremium && (
                    <div className="pt-2 border-t border-slate-800">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Detailed 2-hour glucose curves</span>
                        <span className="text-[#D97706]">Pro feature</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D97706]" />
              Safe Alternatives
            </h2>
            {!isPremium && (
              <span className="text-xs text-slate-500">3 of 12 shown</span>
            )}
          </div>

          {loading.alternatives ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-24 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : error.alternatives ? (
            <div className="p-4 bg-red-400/10 border border-red-400/20 rounded-xl text-red-400 text-sm">
              {error.alternatives}
            </div>
          ) : (
            <div className="space-y-3">
              {alternatives.map((alt) => (
                <div key={alt.id} className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm text-slate-400 line-through decoration-red-400/50">{alt.triggerFood}</span>
                        <ArrowRightLeft className="w-3 h-3 text-slate-600" />
                        <span className="text-sm font-medium text-emerald-400">{alt.alternative}</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{alt.reason}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-emerald-400/10 text-emerald-400 text-xs font-medium">
                          <TrendingDown className="w-3 h-3 mr-1" />
                          -{alt.estimatedImprovement}% glucose impact
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider">{alt.category}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {!isPremium && (
                <div className="relative mt-4">
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-transparent z-10 pointer-events-none h-32 -mt-32" />
                  <button className="w-full py-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 border-dashed rounded-xl text-slate-300 font-medium flex items-center justify-center gap-2 transition-colors">
                    <Plus className="w-4 h-4" />
                    Unlock 9 more alternatives
                    <span className="ml-2 px-2 py-0.5 bg-[#D97706] text-white text-xs rounded-full">Pro</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {!isPremium && (
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[#0F172A] to-transparent pointer-events-none">
            <div className="max-w-2xl mx-auto pointer-events-auto">
              <div className="bg-[#D97706] text-white p-4 rounded-2xl shadow-lg shadow-[#D97706]/20 flex items-center justify-between">
                <div>
                  <div className="font-semibold">Get the full picture</div>
                  <div className="text-sm text-white/90">Unlock unlimited triggers & detailed analysis</div>
                </div>
                <button className="px-4 py-2 bg-white text-[#D97706] font-semibold rounded-full text-sm hover:bg-slate-100 transition-colors">
                  Upgrade
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}