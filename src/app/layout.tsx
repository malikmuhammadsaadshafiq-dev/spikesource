import './globals.css'
import { Inter } from 'next/font/google'
import { Metadata } from 'next'
import { ReactNode } from 'react'
import Link from 'next/link'
import { Activity, Menu, X, Crown, TrendingUp, Camera, FileText, Settings } from 'lucide-react'

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'SpikeSource - CGM Trigger Food Analysis',
  description: 'Automatically correlate CGM glucose spikes with meals and workouts to identify your personal trigger foods and optimize your A1C.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased bg-slate-900 text-slate-50`}>
        <header className="fixed top-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur supports-[backdrop-filter]:bg-slate-900/80 border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <Link href="/" className="flex items-center