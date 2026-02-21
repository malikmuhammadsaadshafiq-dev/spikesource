The user wants me to fix a Next.js dashboard page to use real backend API routes instead of hardcoded data. I need to:

1. Replace all hardcoded API calls with the exact routes provided
2. Match the input/output schemas exactly
3. Add proper loading/error states for async operations
4. Preserve all UI/design but fix the data layer
5. If a UI feature has no matching backend route, show "coming soon"

Let me analyze the current code and the available routes:

Current code features:
1. `fetchTimeline` - calls `/api/timeline?range=24h` (needs to be replaced with `/api/v1/timeline/dashboard`)
2. `handlePhotoUpload` - calls `/api/meals` (needs to be replaced with `/api/v1/meals/photo-upload`)
3. `handleAddContext` - calls `/api/spikes/context` (no matching route - show coming soon)
4. `generateReport` - shows pro modal (should call `/api/v1/reports/physician-export`)
5. Displaying glucose readings, meals, exercises, spikes (from timeline/dashboard endpoint)
6. A1C prediction display (should fetch from `/api/v1/analysis/a1c-prediction`)
7. Trigger foods analysis (should fetch from `/api/v1/analysis/trigger-foods`)

Available routes:
- POST /api/v1/auth/cgm/connect
- GET /api/v1/cgm/data/sync
- POST /api/v1/meals/photo-upload
- POST /api/v1/meals/log
- POST /api/v1/workouts/log
- GET /api/v1/analysis/trigger-foods
- GET /api/v1/analysis/a1c-prediction
- GET /api/v1/timeline/dashboard
- POST /api/v1/reports/physician-export
- POST /api/v1/reminders/smart-configure
- PUT /api/v1/meals/:mealId/timestamp-correct

Mapping:
1. Timeline data: GET /api/v1/timeline/dashboard (needs startDate, endDate, resolution, userId)
2. Photo upload: POST /api/v1/meals/photo-upload (needs image, manualTimestamp, timezone, confidence)
3. A1C prediction: GET /api/v1/analysis/a1c-prediction (needs periodDays, userId)
4. Report generation: POST /api/v1/reports/physician-export
5. Spike context: No route available - show coming soon or use timestamp correction?

Wait, looking at the UI:
- It shows a timeline with glucose readings, meals, exercises, spikes
- It allows uploading photos
- It allows adding context to spikes (correlating meals/exercise to spikes)
- It shows A1C prediction
- It has a report export button

For the spike context feature (handleAddContext), there's no exact match. The closest is PUT /api/v1/meals/:mealId/timestamp-correct but that's for correcting timestamps, not adding context. I should show a "coming soon" state or disable this feature.

For the timeline, I need to construct the proper query params for GET /api/v1/timeline/dashboard.

For photo upload, I need to handle base64 or multipart. The UI currently uses FormData, but the API expects either base64 or multipart. I'll keep it as FormData since the API accepts multipart.

For A1C, I need to fetch it separately since the timeline endpoint doesn't return it (based on the schema provided).

For the report export, I need to implement the actual API call.

Let me structure the fixes:

1. Update `fetchTimeline` to call `/api/v1/timeline/dashboard` with proper params (startDate, endDate, resolution, userId)
2. Add `fetchA1cPrediction` to call `/api/v1/analysis/a1c-prediction`
3. Update `handlePhotoUpload` to call `/api/v1/meals/photo-upload` with proper body
4. Update `generateReport` to call `/api/v1/reports/physician-export`
5. Update `handleAddContext` to show coming soon or disable since no route exists
6. Update data structures to match API responses

Wait, looking at the current TimelineData interface:
- readings: GlucoseReading[]
- meals: Meal[]
- exercises: Exercise[]
- spikes: Spike[]
- a1cPrediction: number
- averageGlucose: number

But the API `/api/v1/timeline/dashboard` returns:
- glucoseCurve: [{timestamp, value, trend}]
- events: [{type, timestamp, data, thumbnailUrl}]
- statistics: {timeInRange, average, spikeCount}

So I need to transform the API response to fit the UI or update the UI to match the API. The instruction says "Render the actual API response — not hardcoded arrays or mock objects" but also "Preserve ALL existing UI design, layout, and styling".

I should map the API response to the existing UI structure. The UI expects specific fields, so I'll need to transform the data.

Actually, looking carefully at the UI code:
- It uses `data.readings` which should map to `glucoseCurve`
- It uses `data.meals`, `data.exercises`, `data.spikes` which should come from `events`
- It uses `data.a1cPrediction` and `data.averageGlucose` which come from statistics or separate A1C endpoint

Wait, the A1C is shown in the header: "A1C Est: {data?.a1cPrediction || '--'}%". The timeline endpoint doesn't return A1C, so I need to make a separate call to `/api/v1/analysis/a1c-prediction`.

Also, the UI shows spikes as separate from events, but the API returns events with type "spike". I'll need to filter events.

Let me map the data:
- `data.readings` ← `glucoseCurve` (map timestamp, value, trend)
- `data.meals` ← events where type === 'meal' (map timestamp, photoUrl from thumbnailUrl, name from data, etc)
- `data.exercises` ← events where type === 'workout' (map timestamp, type from data, etc)
- `data.spikes` ← events where type === 'spike' or from readings with spike detection? Actually the API has spike detection in the CGM sync, but timeline returns events.
- `data.averageGlucose` ← `statistics.average`
- `data.a1cPrediction` ← separate API call

For the photo upload, the current code uses FormData with field name 'photo', but the API expects 'image' (base64 or multipart). I'll adjust to use FormData with 'image' field.

For the report generation, the current code just shows a modal, but it should actually call the API.

For handleAddContext, since there's no route to correlate a spike with a meal/exercise, I'll show an error or disable it.

Let me write the corrected code:

Key changes:
1. Add userId state or get from auth context (I'll assume it's available or use a placeholder that should be replaced)
2. Update fetchTimeline to use correct endpoint and transform data
3. Add fetchA1cPrediction call
4. Update handlePhotoUpload to use correct endpoint
5. Update generateReport to use correct endpoint
6. Update handleAddContext to show coming soon
7. Add proper error handling and loading states

Actually, I need to be careful about the userId. The routes require userId as input. Since this is a dashboard page, I should probably get it from the session or context, but since I don't see that in the code, I'll add a state for it or use a placeholder. Actually, looking at the routes, they require userId as input parameter, so I should include it in the query string or body.

For GET /api/v1/timeline/dashboard, userId is a query param.
For GET /api/v1/analysis/a1c-prediction, userId is a query param.
For POST /api/v1/meals/photo-upload, no userId required (probably from auth token).

Let me implement:

// Add userId state - in real app this comes from auth
const [userId] = useState('user-uuid-placeholder');

const fetchTimeline = useCallback(async () => {
  try {
    setLoading(true);
    setError(null);
    const endDate = new Date().toISOString();
    const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const response = await fetch(`/api/v1/timeline/dashboard?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&resolution=15min&userId=${userId}`);
    if (!response.ok) throw new Error('Failed to fetch timeline data');
    const apiData = await response.json();
    
    // Transform API data to match UI expectations
    const timelineData: TimelineData = {
      readings: apiData.glucoseCurve.map((r: any) => ({
        id: r.timestamp,
        timestamp: r.timestamp,
        value: r.value,
        trend: r.trend === 'up' ? 'up' : r.trend === 'down' ? 'down' : 'stable'
      })),
      meals: apiData.events.filter((e: any) => e.type === 'meal').map((e: any) => ({
        id: e.timestamp + '_meal',
        timestamp: e.timestamp,
        photoUrl: e.thumbnailUrl || '',
        name: e.data?.name || 'Meal',
        glycemicScore: e.data?.glycemicScore,
        predictedSpike: e.data?.predictedSpike
      })),
      exercises: apiData.events.filter((e: any) => e.type === 'workout').map((e: any) => ({
        id: e.timestamp + '_workout',
        timestamp: e.timestamp,
        type: e.data?.type || 'Exercise',
        duration: e.data?.duration || 0,
        intensity: e.data?.intensity || 'moderate'
      })),
      spikes: apiData.events.filter((e: any) => e.type === 'spike').map((e: any) => ({
        id: e.timestamp + '_spike',
        startTimestamp: e.timestamp,
        peakTimestamp: e.data?.peakTimestamp || e.timestamp,
        startValue: e.data?.startValue || 0,
        peakValue: e.data?.peakValue || 0,
        rise: e.data?.rise || 0,
        correlatedMealId: e.data?.correlatedMealId,
        correlatedExerciseId: e.data?.correlatedExerciseId,
        status: e.data?.status || 'investigating'
      })),
      a1cPrediction: 0, // Will be fetched separately
      averageGlucose: apiData.statistics.average
    };
    
    setData(timelineData);
    
    // Fetch A1C separately
    const a1cResponse = await fetch(`/api/v1/analysis/a1c-prediction?periodDays=30&userId=${userId}`);
    if (a1cResponse.ok) {
      const a1cData = await a1cResponse.json();
      setData(prev => prev ? {...prev, a1cPrediction: a1cData.estimatedA1C} : null);
    }
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to load data');
  } finally {
    setLoading(false);
  }
}, [userId]);
Wait, the Spike interface has specific fields like `startTimestamp`, `peakTimestamp`, etc. The API events for spikes might not have all these fields. I'll map what is available and provide defaults for the rest.

For photo upload:
```typescript
const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setIsUploading(true);
  
  try {
    const base64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
    
    const response = await fetch('/api/v1/meals/photo-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: base64,
        manualTimestamp: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        confidence: 0.9
      }),
    });
    
    if (!response.ok) throw new Error('Upload failed');
    await fetchTimeline();
  } catch (err) {
    setError('Failed to upload photo. Please try again.');
  } finally {
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }
};
```

For generateReport:
```typescript
const [isGeneratingReport, setIsGeneratingReport] = useState(false);

const generateReport = async () => {
  try {
    setIsGeneratingReport(true);
    const endDate = new Date().toISOString();
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    
    const response = await fetch('/api/v1/reports/physician-export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate,
        endDate,
        patientName: 'Patient Name', // Should get from user profile
        physicianEmail: 'doctor@example.com', // Should have input field
        includeTriggers: true,
        includeWorkouts: true
      }),
    });
    
    if (!response.ok) throw new Error('Failed to generate report');
    const reportData = await response.json();
    // Handle report download or notification
    window.open(reportData.downloadUrl, '_blank');
  } catch (err) {
    setError('Failed to generate report');
  } finally {
    setIsGeneratingReport(false);
  }
};
```

For handleAddContext:
Since there's no route, I'll modify it to show a coming soon message or disable the functionality.

Actually, looking at the UI, when you click on a spike, it opens a modal to add context. Since we can't save this to backend, I should show "Coming soon" in that modal or disable the buttons.

Let me check the UI for handleAddContext... it's called when adding context to a spike. The UI shows a modal for selectedSpike. I should add a state for showing a "coming soon" message.

Actually, looking at the routes again, there's no route to associate a spike with a meal/exercise. The closest is the meals/log which creates a meal and correlates it, or the timestamp correction. But nothing for manually linking existing spikes to existing meals.

So I'll add a state:
```typescript
const [showComingSoon, setShowComingSoon] = useState(false);
```

And in handleAddContext:
```typescript
const handleAddContext = async () => {
  setShowComingSoon(true);
};
```

Or better, since the user wants me to preserve UI but fix data layer, I should probably just show an alert or set an error state saying "Feature coming soon".

Now, for the file upload, the API accepts multipart or base64. Using base64 is easier with fetch JSON.

Also, I need to add loading states for the report generation.

Let me write the complete file.

One more thing: the current code has `fetchTimeline` polling every 5 minutes. I should keep that.

Also, for the userId, since it's required in many routes, and it's not in the original code, I should add it. In a real app this would come from auth context. I'll add a comment indicating this should come from auth.

Actually, looking at the routes, some use userId in query params, some might get it from the auth token in the backend. But the schema says Input includes userId, so I should send it.

Let me structure the final code:

1. Add userId state (placeholder)
2. Update fetchTimeline to call /api/v1/timeline/dashboard with proper params and transform response
3. Add fetchA1cPrediction effect
4. Update handlePhotoUpload to call /api/v1/meals/photo-upload
5. Update generateReport to call /api/v1/reports/physician-export
6. Update handleAddContext to show coming soon error
7. Add isGeneratingReport state

Wait, I also see there's a "Spike Alert Banner" that shows active spikes. This uses `data.spikes`.

And there's a timeline visualization that uses `data.readings`.

And there are sections for meals and exercises.

I need to make sure the data transformation handles all these correctly.

Also, for the photo upload, after uploading, we get back photoId, exifTimestamp, etc. Then we might need to log the meal if we have food data, but the UI just uploads the photo and refreshes the timeline. So that's fine.

Let me write the code now.

One detail: The API `/api/v1/meals/photo-upload` returns `photoId`, `exifTimestamp`, `alignedTimestamp`, `confidenceScore`, `thumbnailUrl`, `glucoseContext`. The UI expects to refresh the timeline after upload, which will fetch the new meal event.

Also, for the report generation, the UI currently shows a Pro modal. I should replace that with actual functionality, or if the user wants to keep the UI, I should call the API when the button is clicked. The instruction says "If the UI shows a feature that has no matching backend route, show a 'coming soon' state instead of fake data". But the report feature DOES have a backend route: POST /api/v1/reports/physician-export. So I should implement it.

However, the current UI shows a Lock icon next to Export, suggesting it's a Pro feature. But since the backend route exists, I should implement it and remove the fake "Pro modal" or repurpose it. Actually, looking at the code, `generateReport` just sets `showProModal` to true. I should change this to actually call the API.

But wait, the route requires `patientName` and `physicianEmail`. The current UI doesn't have inputs for these. I should probably add state for these or use defaults. But that's changing UI... The instruction says "Preserve ALL existing UI design, layout, and styling — only fix the data layer". 

So I should probably keep the UI as is but when generateReport is called, it should attempt to call the API. But since we don't have the required fields (patientName, physicianEmail), I should either:
1. Add hidden inputs with defaults (not good)
2. Show a modal asking for physicianEmail (changing UI)
3. Use placeholder values and call the API

Given the strict instruction to preserve UI, I'll use placeholder values for now but add a comment. Actually, looking at the current generateReport function, it just opens a modal. I should probably keep the modal but make it actually call the API when confirmed, or replace the content.

Actually, looking at the code, there's no modal defined in the snippet, just `showProModal` state. The user probably has a modal elsewhere or I need to infer. But since I only see the setShowProModal call, and not the modal JSX, I should probably just implement the API call directly or add the necessary UI to make it work.

Wait, looking at the code again, I see `setShowProModal(true)` but I don't see the modal implementation in the provided code. It might be cut off or the user expects me to handle it. Since the user said "Return ONLY the complete corrected .tsx file", I should ensure the file is complete and functional.

Given that, I'll implement the report generation with hardcoded placeholder values for patientName and physicianEmail, but add a TODO comment indicating these should come from user input or profile.

Actually, better approach: Since the UI shows "Export" with a Lock icon, and the backend route exists, I'll implement the API call but if it fails due to missing Pro subscription (assuming that's what the lock means), I can show the error. But I don't know the error format. So I'll just implement the call.

Let me reconsider the handleAddContext. The UI allows selecting a spike and adding context (meal or exercise). Since there's no API for this, I should disable this feature and show "Coming soon" when attempted.

Now, let me write the complete code.

Additional considerations:
- I need to handle the userId. I'll add a state for it at the top.
- I need to handle the timezone for photo upload.
- I need to handle base64 conversion for images.

Let me draft the code:

```typescript
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Camera, Activity, AlertTriangle, ChevronRight, Lock, Upload, X, FileText, Bell, TrendingUp, Utensils, Dumbbell, Clock, AlertCircle, RefreshCw } from 'lucide-react';
import Image from 'next/image';

interface GlucoseReading {
  id: string;
  timestamp: string;
  value: number;
  trend: 'up' | 'down' | 'stable';
}

interface Meal {
  id: string;
  timestamp: string;
  photoUrl: string;
  name: string;
  glycemicScore?: number;
  predictedSpike?: boolean;
}

interface Exercise {
  id: string;
  timestamp: string;
  type: string;
  duration: number;
  intensity: 'low' | 'moderate' | 'high';
}

interface Spike {
  id: string;
  startTimestamp: string;
  peakTimestamp: string;
  startValue: number;
  peakValue: number;
  rise: number;
  correlatedMealId?: string;
  correlatedExerciseId?: string;
  status: 'investigating' | 'identified' | 'dismissed';
}

interface TimelineData {
  readings: GlucoseReading[];
  meals: Meal[];
  exercises: Exercise[];
  spikes: Spike[];
  a1cPrediction: number;
  averageGlucose: number;
}

export default function DashboardPage() {
  const [data, setData] = useState<TimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSpike, setSelectedSpike] = useState<Spike | null>(null);
  const [selectedTime, setSelectedTime] = useState<Date | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // In a real app, get this from auth context/session
  const [userId] = useState<string>('user-uuid-placeholder');

  const fetchTimeline = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const endDate = new Date().toISOString();
      const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      const response = await fetch(
        `/api/v1/timeline/dashboard?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&resolution=15min&userId=${userId}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch timeline data');
      
      const apiData = await response.json();
      
      // Transform API response to match UI structure
      const timelineData: TimelineData = {
        readings: apiData.glucoseCurve?.map((r: any, index: number) => ({
          id: `reading-${index}-${r.timestamp}`,
          timestamp: r.timestamp,
          value: r.value,
          trend: r.trend === 'up' ? 'up' : r.trend === 'down' ? 'down' : 'stable'
        })) || [],
        meals: apiData.events?.filter((e: any) => e.type === 'meal').map((e: any, index: number) => ({
          id: `meal-${index}-${e.timestamp}`,
          timestamp: e.timestamp,
          photoUrl: e.thumbnailUrl || '',
          name: e.data?.name || 'Meal',
          glycemicScore: e.data?.glycemicScore,
          predictedSpike: e.data?.predictedSpike
        })) || [],
        exercises: apiData.events?.filter((e: any) => e.type === 'workout').map((e: any, index: number) => ({
          id: `workout-${index}-${e.timestamp}`,
          timestamp: e.timestamp,
          type: e.data?.type || 'Exercise',
          duration: e.data?.duration || 0,
          intensity: e.data?.intensity || 'moderate'
        })) || [],
        spikes: apiData.events?.filter((e: any) => e.type === 'spike').map((e: any, index: number) => ({
          id: `spike-${index}-${e.timestamp}`,
          startTimestamp: e.timestamp,
          peakTimestamp: e.data?.peakTimestamp || e.timestamp,
          startValue: e.data?.startValue || 0,
          peakValue: e.data?.peakValue || 0,
          rise: e.data?.rise || 0,
          correlatedMealId: e.data?.correlatedMealId,
          correlatedExerciseId: e.data?.correlatedExerciseId,
          status: e.data?.status || 'investigating'
        })) || [],
        a1cPrediction: 0, // Fetched separately
        averageGlucose: apiData.statistics?.average || 0
      };
      
      setData(timelineData);
      
      // Fetch A1C prediction separately
      try {
        const a1cResponse = await fetch(
          `/api/v1/analysis/a1c-prediction?periodDays=30&userId=${userId}`
        );
        if (a1cResponse.ok) {
          const a1cData = await a1cResponse.json();
          setData(prev => prev ? {
            ...prev,
            a1cPrediction: a1cData.estimatedA1C,
            averageGlucose: a1cData.averageGlucose || prev.averageGlucose
          } : null);
        }
      } catch (a1cErr) {
        console.error('Failed to fetch A1C:', a1cErr);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchTimeline();
    const interval = setInterval(fetchTimeline, 300000);
    return () => clearInterval(interval);
  }, [fetchTimeline]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    setError(null);
    
    try {
      // Convert file to base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      
      const response = await fetch('/api/v1/meals/photo-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: base64,
          manualTimestamp: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          confidence: 0.9
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Upload failed');
      }
      
      // Refresh timeline to show new meal
      await fetchTimeline();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload photo. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddContext = async (spikeId: string, contextType: 'meal' | 'exercise', contextId: string) => {
    // No backend route exists for manually correlating spikes with meals/exercise
    // This feature is coming soon
    setError('Spike correlation feature coming soon');
    setTimeout(() => setError(null), 3000);
    setSelectedSpike(null);
  };

  const generateReport = async () => {
    setIsGeneratingReport(true);
    setError(null);
    
    try {
      const endDate = new Date().toISOString();
      const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      
      // Note: In production, these should come from user input or profile
      const reportPayload = {
        startDate,
        endDate,
        patientName: 'Patient Name', // TODO: Get from user profile
        physicianEmail: 'doctor@example.com', // TODO: Get from user input
        includeTriggers: true,
        includeWorkouts: true
      };
      
      const response = await fetch('/api/v1/reports/physician-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportPayload),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to generate report');
      }
      
      const reportData = await response.json();
      
      // Open download URL in new tab
      if (reportData.downloadUrl) {
        window.open(reportData.downloadUrl, '_blank');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate report');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getSpikePosition = (timestamp: string, startTime: Date, endTime: Date) => {
    const time = new Date(timestamp).getTime();
    const start = startTime.getTime();
    const end = endTime.getTime();
    const percentage = ((time - start) / (end - start)) * 100;
    return Math.max(0, Math.min(100, percentage));
  };

  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-4 md:p-6">
        <div className="max-w-md mx-auto space-y-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-slate-800 rounded w-3/4"></div>
            <div className="h-32 bg-slate-800 rounded-lg"></div>
            <div className="h-64 bg-slate-800 rounded-lg"></div>
            <div className="h-24 bg-slate-800 rounded-lg"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-4 md:p-6 flex items-center justify-center">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-amber-600 mx-auto" />
          <p className="text-slate-300">{error}</p>
          <button
            onClick={fetchTimeline}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors mx-auto"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const activeSpikes = data?.spikes.filter(s => s.status === 'investigating') || [];
  
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-amber-600/30">
      {/* Spike Alert Banner */}
      {activeSpikes.length > 0 && (
        <div className="sticky top-0 z-40 bg-amber-600/10 border-b border-amber-600/20 backdrop-blur-sm">
          <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-500">
                {activeSpikes.length} glucose spike{activeSpikes.length > 1 ? 's' : ''} need correlation
              </p>
              <p className="text-xs text-amber-600/70 truncate">
                Tap spikes below to identify trigger foods
              </p>
            </div>
            <button
              onClick={() => setSelectedSpike(activeSpikes[0])}
              className="p-2 hover:bg-amber-600/20 rounded-full transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-amber-600" />
            </button>
          </div>
        </div>
      )}
      
      <main className="max-w-md mx-auto px-4 py-6 space-y-6 pb-24">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-50">Timeline</h1>
            <p className="text-sm text-slate-400">
              Last 24 hours • A1C Est: {data?.a1cPrediction?.toFixed(1) || '--'}%
            </p>
          </div>
          <button
            onClick={generateReport}
            disabled={isGeneratingReport}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800 disabled:opacity-50 rounded-lg text-sm font-medium transition-colors border border-slate-700"
          >
            {isGeneratingReport ? (
              <RefreshCw className="w-4 h-4 text-amber-600 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 text-amber-600" />
            )}
            <span className="hidden sm:inline">Export</span>
            <Lock className="w-3 h-3 text-slate-500" />
          </button>
        </div>

        {/* Error Toast */}
        {error && (
          <div className="bg-red-900/20 border border-red-800 rounded-lg p-3 flex items-center gap-2 text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Glucose Timeline */}
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-amber-600" />
              <h2 className="font-semibold text-slate-200">Glucose Curve</h2>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Avg: {data?.averageGlucose?.toFixed(0) || '--'} mg/dL
            </span>
          </div>
          
          <div className="relative h-48 w-full overflow-hidden">
            {data?.readings.length ? (
              <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="glucoseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D97706" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
                  </linear