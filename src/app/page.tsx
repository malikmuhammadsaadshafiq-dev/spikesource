'use client'

import { useState, useEffect } from 'react'
import { 
  Activity, 
  Camera, 
  TrendingUp, 
  AlertCircle, 
  FileText, 
  Bell, 
  ChevronRight, 
  Smartphone,
  Lock,
  Play,
  ArrowRight,
  Loader2,
  X,
  Download
} from 'lucide-react'

interface GlucoseReading {
  timestamp: string
  value: number
  isSpike: boolean
}

interface Meal {
  id: string
  timestamp: string
  photoUrl: string
  description: string
  glycemicScore: number
}

interface CorrelationData {
  readings: GlucoseReading[]
  meals: Meal[]
  a1cPrediction: number
  topTriggers: string[]
}

export default function Home() {
  const [demoData, setDemoData] = useState<CorrelationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [formStatus, setFormStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null)

  useEffect(() => {
    const fetchDemoData = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch('/api/demo-correlations')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        setDemoData(data)
      } catch (err) {
        setError('Live demo unavailable. Showing sample data.')
        setDemoData({
          readings: [
            { timestamp: '07:00', value: 92, isSpike: false },
            { timestamp: '08:00', value: 118, isSpike: false },
            { timestamp: '09:00', value: 156, isSpike: true },
            { timestamp: '10:00', value: 142, isSpike: false },
            { timestamp: '11:00', value: 108, isSpike: false },
            { timestamp: '12:00', value: 95, isSpike: false },
            { timestamp: '13:00', value: 168, isSpike: true },
            { timestamp: '14:00', value: 154, isSpike: false },
            { timestamp: '15:00', value: 128, isSpike: false },
          ],
          meals: [
            { id: '1', timestamp: '08:15', photoUrl: '/api/placeholder/400/300', description: 'Oatmeal with Banana & Honey', glycemicScore: 8.4 },
            { id: '2', timestamp: '12:30', photoUrl: '/api/placeholder/400/300', description: 'Chicken Rice Bowl', glycemicScore: 9.2 },
          ],
          a1cPrediction: 6.9,
          topTriggers: ['White Rice', 'Bananas', 'Honey', 'Breakfast Pastries']
        })
      } finally {
        setLoading(false)
      }
    }
    
    fetchDemoData()
  }, [])

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    
    setFormStatus('loading')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'landing_page' })
      })
      if (!res.ok) throw new Error()
      setFormStatus('success')
      setEmail('')
    } catch {
      setFormStatus('error')
    }
  }

  const handleExportReport = async () => {
    try {
      const res = await fetch('/api/reports/generate', { method: 'POST' })
      if (!res.ok) throw new Error()
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'spikesource-report.pdf'
      a.click()
    } catch {
      alert('Report generation failed. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 font-[Inter,system-ui,sans-serif] selection:bg-[#D97706]/30">
      <nav className="sticky top-0 z-50 bg-[#0F172A]/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#D97706]" />
            <span className="font-bold text-xl tracking-tight">SpikeSource</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-400">
            <a href="#demo" className="hover:text-white transition-colors">Live Demo</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
          </div>
          <a 
            href="#waitlist" 
            className="bg-[#D97706] hover:bg-[#B45309] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Get Early Access
          </a>
        </div>
      </nav>

      <section className="pt-16 pb-24 px-4 overflow-hidden">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D97706]/10 text-[#D97706] text-sm font-medium mb-6 border border-[#D97706]/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D97706] opacity-75"></span>
                <span className="relative inline-flex rounded-full