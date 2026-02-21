import { useState, useEffect } from 'react';
import { 
  Bell, 
  Download, 
  Users, 
  AlertTriangle, 
  Clock, 
  ChevronRight, 
  Shield, 
  FileText,
  RefreshCw,
  Check,
  X,
  ExternalLink,
  Lock
} from 'lucide-react';

interface ReminderRule {
  id: string;
  type: 'pre_meal' | 'post_meal' | 'high_risk_time';
  enabled: boolean;
  timeOffset?: number;
  label: string;
  description: string;
}

interface HighRiskTime {
  id: string;
  time: string;
  frequency: number;
  avgSpike: number;
  dayOfWeek: string;
}

interface ExportStatus {
  id: string;
  status: 'pending' | 'completed' | 'failed';
  url?: string;
  createdAt: string;
  format: 'pdf' | 'csv';
}

interface CommunityStatus {
  connected: boolean;
  username?: string;
  memberCount: number;
}

export default function SettingsPage() {
  const [reminders, setReminders] = useState<ReminderRule[]>([]);
  const [highRiskTimes, setHighRiskTimes] = useState<HighRiskTime[]>([]);
  const [exportHistory, setExportHistory] = useState<ExportStatus[]>([]);
  const [communityStatus, setCommunityStatus] = useState<CommunityStatus | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  
  const [loading, setLoading] = useState({
    reminders: true,
    highRisk: true,
    exports: true,
    community: true
  });
  
  const [error, setError] = useState({
    reminders: '',
    highRisk: '',
    exports: '',
    community: ''
  });
  
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [connectingCommunity, setConnectingCommunity] = useState(false);

  useEffect(() => {
    fetchReminders();
    fetchHighRiskTimes();
    fetchExportHistory();
    fetchCommunityStatus();
    fetchSubscriptionStatus();
  }, []);

  const fetchReminders = async () => {
    try {
      setLoading(prev => ({ ...prev, reminders: true }));
      setError(prev => ({ ...prev, reminders: '' }));
      const res = await fetch('/api/user/reminders');
      if (!res.ok) throw new Error('Failed to fetch reminders');
      const data = await res.json();
      setReminders(data.rules || []);
    } catch (err) {
      setError(prev => ({ ...prev, reminders: 'Unable to load reminder settings' }));
    } finally {
      setLoading(prev => ({ ...prev, reminders: false }));
    }
  };

  const fetchHighRiskTimes = async () => {
    try {
      setLoading(prev => ({ ...prev, highRisk: true }));
      setError(prev => ({ ...prev, highRisk: '' }));
      const res = await fetch('/api/analytics/high-risk-times');
      if (!res.ok) throw new Error('Failed to fetch high risk times');
      const data = await res.json();
      setHighRiskTimes(data.times || []);
    } catch (err) {
      setError(prev => ({ ...prev, highRisk: 'Unable to load spike patterns' }));
    } finally {
      setLoading(prev => ({ ...prev, highRisk: false }));
    }
  };

  const fetchExportHistory = async () => {
    try {
      setLoading(prev => ({ ...prev, exports: true }));
      setError(prev => ({ ...prev, exports: '' }));
      const res = await fetch('/api/data/exports');
      if (!res.ok) throw new Error('Failed to fetch exports');
      const data = await res.json();
      setExportHistory(data.exports || []);
    } catch (err) {
      setError(prev => ({ ...prev, exports: 'Unable to load export history' }));
    } finally {
      setLoading(prev => ({ ...prev, exports: false }));
    }
  };

  const fetchCommunityStatus = async () => {
    try {
      setLoading(prev => ({ ...prev, community: true }));
      setError(prev => ({ ...prev, community: '' }));
      const res = await fetch('/api/community/status');
      if (!res.ok) throw new Error('Failed to fetch community status');
      const data = await res.json();
      setCommunityStatus(data);
    } catch (err) {
      setError(prev => ({ ...prev, community: 'Unable to load community status' }));
    } finally {
      setLoading(prev => ({ ...prev, community: false }));
    }
  };

  const fetchSubscriptionStatus = async () => {
    try {
      const res = await fetch('/api/user/subscription');
      if (res.ok) {
        const data = await res.json();
        setIsPremium(data.isPremium || false);
      }
    } catch (err) {
      console.error('Failed to fetch subscription status');
    }
  };

  const toggleReminder = async (id: string, enabled: boolean) => {
    try {
      setSaving(true);
      const res = await fetch('/api/user/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled })
      });
      if (!res.ok) throw new Error('Failed to update reminder');
      setReminders(prev => prev.map(r => r.id === id ? { ...r, enabled } : r));
    } catch (err) {
      alert('Failed to update reminder. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'csv') => {
    if (!isPremium && format === 'csv') {
      return;
    }
    try {
      setExporting(true);
      const res = await fetch('/api/data/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format })
      });
      if (!res.ok) throw new Error('Export failed');
      await fetchExportHistory();
    } catch (err) {
      alert('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const connectCommunity = async () => {
    try {
      setConnectingCommunity(true);
      const res = await fetch('/api/community/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) throw new Error('Connection failed');
      await fetchCommunityStatus();
    } catch (err) {
      alert('Failed to connect to community. Please try again.');
    } finally {
      setConnectingCommunity(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 font-[Inter,system-ui,sans-serif] pb-20">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <header className="mb-8">
          <h1 className="text-2xl font-bold text-white mb-2">Settings</h1>
          <p className="text-slate-400 text-sm">Manage your data, reminders, and community connections</p>
        </header>

        {/* Smart Reminders Section */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-[#D97706]" />
            <h2 className="text-lg font-semibold text-white">Smart Reminders</h2>
          </div>
          
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
            {loading.reminders ? (
              <div className="p-6 space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse flex items-center justify-between">
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-700 rounded w-32"></div>
                      <div className="h-3 bg-slate-700 rounded w-48"></div>
                    </div>
                    <div className="h-6 w-11 bg-slate-700 rounded-full"></div>
                  </div>
                ))}
              </div>
            ) : error.reminders ? (
              <div className="p-6 text-center">
                <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" />
                <p className="text-red-400 text-sm mb-3">{error.reminders}</p>
                <button 
                  onClick={fetchReminders}
                  className="flex items-center gap-2 mx-auto px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-700">
                {reminders.map((rule) => (
                  <div key={rule.id} className="p-4 flex items-center justify-between hover:bg-slate-800/80 transition-colors">
                    <div className="flex-1 pr-4">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-white text-sm">{rule.label}</span>
                        {rule.type === 'high_risk_time' && (
                          <span className="px-2 py-0.5 bg-[#D97706]/20 text-[#D97706] text-xs rounded-full">
                            AI Detected
                          </span>
                        )}
                      </div>
                      <p className="text-slate-400 text-xs leading-relaxed">{rule.description}</p>
                    </div>
                    <button
                      onClick={() => toggleReminder(rule.id, !rule.enabled)}
                      disabled={saving}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:ring-offset-2 focus:ring-offset-[#0F172A] ${
                        rule.enabled ? 'bg-[#D97706]' : 'bg-slate-600'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          rule.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                ))}
                {reminders.length === 0 && (
                  <div className="p-6 text-center text-slate-400 text-sm">
                    No reminder rules configured yet.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* High Risk Times Alert */}
          <div className="mt-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-medium text-slate-300">Your High-Risk Times</h3>
            </div>
            
            {loading.highRisk ? (
              <div className="space-y-2">
                {[1, 2].map(i => (
                  <div key={i} className="h-16 bg-slate-800/50 rounded-lg animate-pulse"></div>
                ))}
              </div>
            ) : error.highRisk ? (
              <div className="p-4 bg-red-900/20 border border-red-800 rounded-lg text-red-400 text-sm flex items-center justify-between">
                <span>{error.highRisk}</span>
                <button onClick={fetchHighRiskTimes} className="underline">Retry</button>
              </div>
            ) : highRiskTimes.length > 0 ? (
              <div className="space-y-2">
                {highRiskTimes.slice(0, isPremium ? undefined : 2).map((time) => (
                  <div key={time.id} className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5 text-red-400" />
                      </div>
                      <div>
                        <p className="text-white text-sm font-medium">{time.time} • {time.dayOfWeek}</p>
                        <p className="text-slate-400 text-xs">{time.frequency}x spikes avg +{time.avgSpike}mg/dL</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => toggleReminder(`hr-${time.id}`, true)}
                      className="text-xs px-3 py-1.5 bg-[#D97706]/20 text-[#D97706] rounded-lg hover:bg-[#D97706]/30 transition-colors"
                    >
                      Alert Me
                    </button>
                  </div>
                ))}
                {!isPremium && highRiskTimes.length > 2 && (
                  <div className="p-3 bg-slate-800/30 border border-dashed border-slate-600 rounded-lg text-center">
                    <Lock className="w-4 h-4 text-slate-500 mx-auto mb-1" />
                    <p className="text-xs text-slate-400">
                      <span className="text-[#D97706] font-medium">Upgrade to Premium</span> to see all {highRiskTimes.length} high-risk patterns
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-slate-800/30 border border-slate-700 rounded-lg text-slate-400 text-sm text-center">
                No high-risk patterns detected yet. Keep logging meals to enable smart alerts.
              </div>
            )}
          </div>
        </section>

        {/* Data Export Section */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Download className="w-5 h-5 text-[#D97706]" />
            <h2 className="text-lg font-semibold text-white">Data Export</h2>
          </div>
          
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                onClick={() => handleExport('pdf')}
                disabled={exporting}
                className="flex flex-col items-center justify-center p-4 bg-slate-700/50 hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors disabled:opacity-50"
              >
                <FileText className="w-6 h-6 text-[#D97706] mb-2" />
                <span className="text-sm font-medium text-white">PDF Report</span>
                <span className="text-xs text-slate-400 mt-1">For your doctor</span>
              </button>
              
              <button
                onClick={() => handleExport('csv')}
                disabled={exporting || !isPremium}
                className={`flex flex-col items-center justify-center p-4 border rounded-lg transition-colors relative ${
                  isPremium 
                    ? 'bg-slate-700/50 hover:bg-slate-700 border-slate-600' 
                    : 'bg-slate-800/30 border-slate-700 opacity-60 cursor-not-allowed'
                }`}
              >
                {!isPremium && (
                  <div className="absolute -top-2 -right-2 bg-[#D97706] text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                    PRO
                  </div>
                )}
                <Download className={`w-6 h-6 mb-2 ${isPremium ? 'text-[#D97706]' : 'text-slate-500'}`} />
                <span className={`text-sm font-medium ${isPremium ? 'text-white' : 'text-slate-400'}`}>Raw Data</span>
                <span className="text-xs text-slate-400 mt-1">CSV format</span>
              </button>
            </div>

            {!isPremium && (
              <div className="mb-4 p-3 bg-gradient-to-r from-[#D97706]/20 to-transparent border border-[#D97706]/30 rounded-lg">
                <div className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-[#D97706] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-white mb-1">Unlock Advanced Analytics</p>
                    <p className="text-xs text-slate-300 mb-2">Export unlimited CSV data, advanced trend reports, and physician-grade insights.</p>
                    <button className="text-xs font-medium text-[#D97706] hover:text-amber-400 flex items-center gap-1">
                      Upgrade to Premium <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-slate-700 pt-4">
              <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Recent Exports</h4>
              {loading.exports ? (
                <div className="space-y-2">
                  {[1, 2].map(i => (
                    <div key={i} className="h-12 bg-slate-700/30 rounded animate-pulse"></div>
                  ))}
                </div>
              ) : error.exports ? (
                <div className="text-center py-4">
                  <p className="text-red-400 text-sm mb-2">{error.exports}</p>
                  <button onClick={fetchExportHistory} className="text-xs text-slate-400 underline">Retry</button>
                </div>
              ) : exportHistory.length > 0 ? (
                <div className="space-y-2">
                  {exportHistory.slice(0, 3).map((exp) => (
                    <div key={exp.id} className="flex items-center justify-between p-2 bg-slate-700/30 rounded-lg">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${exp.status === 'completed' ? 'bg-green-500' : exp.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500'}`}></div>
                        <span className="text-sm text-slate-300 capitalize">{exp.format} Export</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">{new Date(exp.createdAt).toLocaleDateString()}</span>
                        {exp.status === 'completed' && exp.url && (
                          <a href={exp.url} className="p-1 hover:bg-slate-600 rounded transition-colors">
                            <Download className="w-4 h-4 text-[#D97706]" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 text-center py-4">No exports yet</p>
              )}
            </div>
          </div>
        </section>

        {/* Community Section */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-[#D97706]" />
            <h2 className="text-lg font-semibold text-white">Community</h2>
          </div>
          
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
            {loading.community ? (
              <div className="p-6 animate-pulse">
                <div className="h-4 bg-slate-700 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-slate-700 rounded w-1/2"></div>
              </div>
            ) : error.community ? (
              <div className="p-6 text-center">
                <p className="text-red-400 text-sm mb-3">{error.community}</p>
                <button 
                  onClick={fetchCommunityStatus}
                  className="px-4 py-2 bg-slate-700 rounded-lg text-sm hover:bg-slate-600 transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : communityStatus?.connected ? (
              <div className="p-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center">
                    <Check className="w-6 h-6 text-green-500" />
                  </div>
                  <div>
                    <p className="text-white font-medium">Connected to r/SpikeSource</p>
                    <p className="text-slate-400 text-sm">u/{communityStatus.username}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg mb-3">
                  <span className="text-sm text-slate-300">Community Members</span>
                  <span className="text-white font-medium">{communityStatus.memberCount.toLocaleString()}</span>
                </div>
                <a 
                  href="https://reddit.com/r/SpikeSource" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full p-3 bg-[#D97706] hover:bg-amber-600 text-white rounded-lg font-medium transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  Visit Community
                </a>
              </div>
            ) : (
              <div className="p-4">
                <p className="text-slate-300 text-sm mb-4 leading-relaxed">
                  Connect with {communityStatus?.memberCount.toLocaleString() || 'thousands of'} Type 2 diabetics using CGMs. Share trigger foods, celebrate A1C wins, and get support.
                </p>
                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <Check className="w-4 h-4 text-green-500" />
                    <span>Weekly trigger food threads</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <Check className="w-4 h-4 text-green-500" />
                    <span>A1C milestone celebrations</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <Check className="w-4 h-4 text-green-500" />
                    <span>CGM tips & troubleshooting</span>
                  </div>
                </div>
                <button
                  onClick={connectCommunity}
                  disabled={connectingCommunity}
                  className="flex items-center justify-center gap-2 w-full p-3 bg-[#D97706] hover:bg-amber-600 disabled:bg-slate-600 text-white rounded-lg font-medium transition-colors"
                >
                  {connectingCommunity ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <Users className="w-4 h-4" />
                      Connect Reddit Account
                    </>
                  )}
                </button>
                <p className="text-xs text-slate-500 text-center mt-3">
                  We only access your username. No posting permissions required.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Danger Zone */}
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-red-400 mb-4">Data Management</h2>
          <div className="bg-slate-800/50 rounded-xl border border-red-900/30 p-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-white font-medium mb-1">Delete All Data</h3>
                <p className="text-slate-400 text-sm">Permanently remove all glucose logs, photos, and meal history</p>
              </div>
              <button className="px-4 py-2 border border-red-500/50 text-red-400 hover:bg-red-500/10 rounded-lg text-sm font-medium transition-colors">
                Delete
              </button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-white font-medium mb-1">Export & Delete</h3>
                <p className="text-slate-400 text-sm">Download archive then remove account data</p>
              </div>
              <button className="px-4 py-2 border border-slate-600 text-slate-300 hover:bg-slate-700 rounded-lg text-sm font-medium transition-colors">
                Request
              </button>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-slate-500 text-xs pt-8 border-t border-slate-800">
          <p>SpikeSource v2.4.1 • HIPAA Compliant</p>
          <div className="flex justify-center gap-4 mt-2">
            <button className="hover:text-slate-300">Privacy</button>
            <button className="hover:text-slate-300">Terms</button>
            <button className="hover:text-slate-300">Support</button>
          </div>
        </footer>
      </div>
    </div>
  );
}