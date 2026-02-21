import React, { useState, useEffect, useCallback } from 'react';
import { 
  Activity, 
  Clock, 
  TrendingUp, 
  AlertCircle, 
  Plus, 
  Timer, 
  Dumbbell, 
  Footprints, 
  ChevronRight,
  Loader2,
  Zap,
  Calendar,
  Info,
  Lock
} from 'lucide-react';

interface Exercise {
  id: string;
  type: 'cardio' | 'strength' | 'walking' | 'hiit' | 'yoga';
  intensity: 'low' | 'moderate' | 'high';
  durationMinutes: number;
  timestamp: string;
  preGlucoseAvg?: number;
  postGlucoseAvg?: number;
  stabilityScore?: number;
}

interface GlucoseStabilityData {
  preWorkout: { time: string; value: number }[];
  postWorkout: { time: string; value: number }[];
  stabilityScore: number;
  variance: number;
}

interface TimingRecommendation {
  id: string;
  timeOfDay: string;
  workoutType: string;
  expectedImpact: string;
  confidence: number;
  reason: string;
}

interface ExerciseFormData {
  type: 'cardio' | 'strength' | 'walking' | 'hiit' | 'yoga';
  intensity: 'low' | 'moderate' | 'high';
  durationMinutes: number;
  timestamp: string;
}

export default function ExercisePage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [stabilityData, setStabilityData] = useState<GlucoseStabilityData | null>(null);
  const [recommendations, setRecommendations] = useState<TimingRecommendation[]>([]);
  const [loading, setLoading] = useState({
    exercises: true,
    stability: false,
    recommendations: true,
    submitting: false
  });
  const [error, setError] = useState<{
    exercises?: string;
    stability?: string;
    recommendations?: string;
    submit?: string;
  }>({});
  
  const [showForm, setShowForm] = useState(false);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [isPremium, setIsPremium] = useState(false); // Would come from auth context in real app
  
  const [formData, setFormData] = useState<ExerciseFormData>({
    type: 'walking',
    intensity: 'moderate',
    durationMinutes: 30,
    timestamp: new Date().toISOString().slice(0, 16)
  });

  const fetchExercises = useCallback(async () => {
    try {
      setLoading(prev => ({ ...prev, exercises: true }));
      const response = await fetch('/api/exercises');
      if (!response.ok) throw new Error('Failed to fetch exercises');
      const data = await response.json();
      setExercises(data);
      setError(prev => ({ ...prev, exercises: undefined }));
    } catch (err) {
      setError(prev => ({ ...prev, exercises: 'Unable to load workout history' }));
    } finally {
      setLoading(prev => ({ ...prev, exercises: false }));
    }
  }, []);

  const fetchStabilityData = useCallback(async (exerciseId?: string) => {
    try {
      setLoading(prev => ({ ...prev, stability: true }));
      const url = exerciseId 
        ? `/api/glucose/stability?exerciseId=${exerciseId}` 
        : '/api/glucose/stability/latest';
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch glucose data');
      const data = await response.json();
      setStabilityData(data);
      setError(prev => ({ ...prev, stability: undefined }));
    } catch (err) {
      setError(prev => ({ ...prev, stability: 'Unable to load glucose stability data' }));
    } finally {
      setLoading(prev => ({ ...prev, stability: false }));
    }
  }, []);

  const fetchRecommendations = useCallback(async () => {
    try {
      setLoading(prev => ({ ...prev, recommendations: true }));
      const response = await fetch('/api/exercise/recommendations');
      if (!response.ok) throw new Error('Failed to fetch recommendations');
      const data = await response.json();
      setRecommendations(data);
      setError(prev => ({ ...prev, recommendations: undefined }));
    } catch (err) {
      setError(prev => ({ ...prev, recommendations: 'Unable to load timing recommendations' }));
    } finally {
      setLoading(prev => ({ ...prev, recommendations: false }));
    }
  }, []);

  useEffect(() => {
    fetchExercises();
    fetchRecommendations();
    fetchStabilityData();
  }, [fetchExercises, fetchRecommendations, fetchStabilityData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(prev => ({ ...prev, submitting: true }));
      setError(prev => ({ ...prev, submit: undefined }));
      
      const response = await fetch('/api/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      if (!response.ok) throw new Error('Failed to log workout');
      
      await fetchExercises();
      await fetchStabilityData();
      setShowForm(false);
      setFormData({
        type: 'walking',
        intensity: 'moderate',
        durationMinutes: 30,
        timestamp: new Date().toISOString().slice(0, 16)
      });
    } catch (err) {
      setError(prev => ({ ...prev, submit: 'Failed to save workout. Please try again.' }));
    } finally {
      setLoading(prev => ({ ...prev, submitting: false }));
    }
  };

  const getIntensityColor = (intensity: string) => {
    switch (intensity) {
      case 'low': return 'text-emerald-400 bg-emerald-400/10';
      case 'moderate': return 'text-amber-400 bg-amber-400/10';
      case 'high': return 'text-rose-400 bg-rose-400/10';
      default: return 'text-slate-400 bg-slate-400/10';
    }
  };

  const getWorkoutIcon = (type: string) => {
    switch (type) {
      case 'walking': return <Footprints className="w-5 h-5" />;
      case 'strength': return <Dumbbell className="w-5 h-5" />;
      case 'hiit': return <Zap className="w-5 h-5" />;
      default: return <Activity className="w-5 h-5" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-50 font-[Inter,system-ui,sans-serif]">
      <div className="max-w-3xl mx-auto px-4 py-6 md:py-8">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-semibold text-white mb-2 flex items-center gap-3">
            <Activity className="w-8 h-8 text-[#D97706]" />
            Exercise Impact Tracker
          </h1>
          <p className="text-slate-400 text-sm md:text-base">
            Correlate workouts with glucose stability to optimize your A1C management
          </p>
        </div>

        {/* Freemium CTA */}
        {!isPremium && (
          <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-[#D97706]/20 to-[#D97706]/5 border border-[#D97706]/30 flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#D97706] mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="font-medium text-[#D97706] mb-1">Upgrade to Pro</h3>
              <p className="text-sm text-slate-300 mb-3">
                Unlock AI-powered exercise timing predictions and advanced glucose correlation analysis.
              </p>
              <button className="text-sm font-medium text-[#0F172A] bg-[#D97706] px-4 py-2 rounded-lg hover:bg-[#B45309] transition-colors">
                Upgrade Now
              </button>
            </div>
          </div>
        )}

        {/* Main Action Button */}
        <button
          onClick={() => setShowForm(!showForm)}
          className="w-full mb-6 p-4 rounded-xl border-2 border-dashed border-slate-700 hover:border-[#D97706] hover:bg-[#D97706]/5 transition-all flex items-center justify-center gap-2 text-slate-300 hover:text-[#D97706]"
        >
          {showForm ? (
            <>Close Workout Log</>
          ) : (
            <>
              <Plus className="w-5 h-5" />
              Log New Workout
            </>
          )}
        </button>

        {/* Workout Log Form */}
        {showForm && (
          <div className="mb-8 p-4 md:p-6 rounded-2xl bg-slate-800/50 border border-slate-700">
            <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <Timer className="w-5 h-5 text-[#D97706]" />
              Record Exercise
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">
                    Workout Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value as any})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  >
                    <option value="walking">Walking</option>
                    <option value="cardio">Cardio (Running/Cycling)</option>
                    <option value="strength">Strength Training</option>
                    <option value="hiit">HIIT</option>
                    <option value="yoga">Yoga/Stretching</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">
                    Intensity
                  </label>
                  <select
                    value={formData.intensity}
                    onChange={(e) => setFormData({...formData, intensity: e.target.value as any})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  >
                    <option value="low">Low (Easy conversation)</option>
                    <option value="moderate">Moderate (Talking challenging)</option>
                    <option value="high">High (Cannot talk)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={formData.durationMinutes}
                    onChange={(e) => setFormData({...formData, durationMinutes: parseInt(e.target.value) || 0})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1.5">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.timestamp}
                    onChange={(e) => setFormData({...formData, timestamp: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent"
                  />
                </div>
              </div>

              {error.submit && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  {error.submit}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading.submitting}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#D97706] text-white font-medium hover:bg-[#B45309] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading.submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Workout'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Glucose Stability Chart Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#D97706]" />
              Glucose Stability Impact
            </h2>
            {selectedExerciseId && (
              <button
                onClick={() => {
                  setSelectedExerciseId(null);
                  fetchStabilityData();
                }}
                className="text-sm text-[#D97706] hover:underline"
              >
                View Latest
              </button>
            )}
          </div>

          {loading.stability ? (
            <div className="h-64 rounded-2xl bg-slate-800/30 border border-slate-700 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-[#D97706] animate-spin" />
            </div>
          ) : error.stability ? (
            <div className="p-6 rounded-2xl bg-slate-800/30 border border-slate-700 text-center">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto mb-2" />
              <p className="text-slate-400 mb-3">{error.stability}</p>
              <button 
                onClick={() => fetchStabilityData(selectedExerciseId || undefined)}
                className="text-[#D97706] hover:underline text-sm"
              >
                Try Again
              </button>
            </div>
          ) : stabilityData ? (
            <div className="p-4 md:p-6 rounded-2xl bg-slate-800/50 border border-slate-700">
              {/* Stability Score Header */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-700">
                <div>
                  <p className="text-sm text-slate-400 mb-1">Stability Score</p>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-3xl font-bold ${
                      stabilityData.stabilityScore > 80 ? 'text-emerald-400' :
                      stabilityData.stabilityScore > 60 ? 'text-amber-400' : 'text-rose-400'
                    }`}>
                      {stabilityData.stabilityScore}
                    </span>
                    <span className="text-slate-500 text-sm">/100</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-slate-400 mb-1">Variance</p>
                  <p className="text-xl font-semibold text-white">
                    ±{stabilityData.variance} <span className="text-sm font-normal text-slate-500">mg/dL</span>
                  </p>
                </div>
              </div>

              {/* Chart Visualization */}
              <div className="space-y-6">
                {/* Pre-workout */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-300">Pre-Workout (60 min)</span>
                    <span className="text-xs text-slate-500">
                      Avg: {stabilityData.preWorkout.reduce((a,b) => a + b.value, 0) / stabilityData.preWorkout.length} mg/dL
                    </span>
                  </div>
                  <div className="h-24 flex items-end gap-1">
                    {stabilityData.preWorkout.map((reading, idx) => (
                      <div
                        key={`pre-${idx}`}
                        className="flex-1 bg-slate-600 rounded-t-sm relative group"
                        style={{ height: `${Math.min((reading.value / 300) * 100, 100)}%` }}
                      >
                        <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-xs px-2 py-1 rounded whitespace-nowrap z-10">
                          {reading.value} mg/dL
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Post-workout */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-300">Post-Workout (120 min)</span>
                    <span className="text-xs text-slate-500">
                      Avg: {(stabilityData.postWorkout.reduce((a,b) => a + b.value, 0) / stabilityData.postWorkout.length).toFixed(0)} mg/dL
                    </span>
                  </div>
                  <div className="h-24 flex items-end gap-1">
                    {stabilityData.postWorkout.map((reading, idx) => (
                      <div
                        key={`post-${idx}`}
                        className="flex-1 bg-[#D97706] rounded-t-sm relative group"
                        style={{ height: `${Math.min((reading.value / 300) * 100, 100)}%` }}
                      >
                        <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-xs px-2 py-1 rounded whitespace-nowrap z-10">
                          {reading.value} mg/dL
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-700 flex items-center gap-2 text-sm text-slate-400">
                <Info className="w-4 h-4" />
                <span>Lower variance indicates better glucose stability</span>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-slate-800/30 border border-slate-700 text-center text-slate-500">
              No glucose data available. Log a workout to see correlation.
            </div>
          )}
        </div>

        {/* Optimal Timing Recommendations */}
        <div className="mb-8">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#D97706]" />
            Optimal Timing Recommendations
          </h2>

          {loading.recommendations ? (
            <div className="space-y-3">
              {[1,2,3].map(i => (
                <div key={i} className="h-24 rounded-xl bg-slate-800/30 animate-pulse" />
              ))}
            </div>
          ) : error.recommendations ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error.recommendations}
            </div>
          ) : recommendations.length > 0 ? (
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div 
                  key={rec.id}
                  className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 hover:border-[#D97706]/50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#D97706]/10 flex items-center justify-center text-[#D97706]">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-medium text-white">{rec.timeOfDay}</h3>
                        <p className="text-sm text-slate-400">{rec.workoutType}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-medium text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full">
                        {rec.confidence}% match
                      </span>
                    </div>
                  </div>
                  
                  <p className="text-sm text-slate-300 mb-2">{rec.reason}</p>
                  
                  <div className="flex items-center gap-2 text-sm text-[#D97706]">
                    <TrendingUp className="w-4 h-4" />
                    <span>{rec.expectedImpact}</span>
                  </div>

                  {!isPremium && rec.confidence > 85 && (
                    <div className="mt-3 pt-3 border-t border-slate-700 flex items-center gap-2 text-xs text-slate-500">
                      <Lock className="w-3 h-3" />
                      <span>Detailed timing analysis available in Pro</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-slate-800/30 border border-slate-700 text-center text-slate-500">
              Log more workouts to receive personalized timing recommendations.
            </div>
          )}
        </div>

        {/* Recent Workouts List */}
        <div>
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#D97706]" />
            Recent Activity
          </h2>

          {loading.exercises ? (
            <div className="space-y-3">
              {[1,2,3].map(i => (
                <div key={i} className="h-20 rounded-xl bg-slate-800/30 animate-pulse" />
              ))}
            </div>
          ) : error.exercises ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error.exercises}
            </div>
          ) : exercises.length > 0 ? (
            <div className="space-y-3">
              {exercises.slice(0, 10).map((exercise) => (
                <button
                  key={exercise.id}
                  onClick={() => {
                    setSelectedExerciseId(exercise.id);
                    fetchStabilityData(exercise.id);
                  }}
                  className={`w-full p-4 rounded-xl border transition-all text-left ${
                    selectedExerciseId === exercise.id 
                      ? 'bg-[#D97706]/10 border-[#D97706]' 
                      : 'bg-slate-800/30 border-slate-700 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        selectedExerciseId === exercise.id ? 'bg-[#D97706] text-white' : 'bg-slate-700 text-slate-300'
                      }`}>
                        {getWorkoutIcon(exercise.type)}
                      </div>
                      <div>
                        <h3 className="font-medium text-white capitalize">{exercise.type}</h3>
                        <p className="text-sm text-slate-400">
                          {new Date(exercise.timestamp).toLocaleDateString()} • {exercise.durationMinutes} min
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize ${getIntensityColor(exercise.intensity)}`}>
                        {exercise.intensity}
                      </span>
                      <ChevronRight className={`w-5 h-5 transition-transform ${
                        selectedExerciseId === exercise.id ? 'rotate-90 text-[#D97706]' : 'text-slate-600'
                      }`} />
                    </div>
                  </div>
                  
                  {exercise.stabilityScore && (
                    <div className="mt-3 pt-3 border-t border-slate-700/50 flex items-center justify-between text-sm">
                      <span className="text-slate-400">Stability Impact</span>
                      <span className={`font-medium ${
                        exercise.stabilityScore > 80 ? 'text-emerald-400' :
                        exercise.stabilityScore > 60 ? 'text-amber-400' : 'text-rose-400'
                      }`}>
                        {exercise.stabilityScore}/100
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-slate-800/30 border border-slate-700 text-center">
              <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 mb-2">No workouts logged yet</p>
              <p className="text-sm text-slate-500">Start logging to see your exercise impact on glucose</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}