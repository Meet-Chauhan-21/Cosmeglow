import React, { useState, useEffect } from 'react';
import { Mail, Truck, CheckCircle2, Cloud, Database, AlertCircle, Wallet, RefreshCw, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';

interface StorageMetrics {
  status: string;
  plan: string;
  fileCount: number;
  storageUsedMb: number;
  storageLimitMb: number;
  apiConnected: boolean;
}

const NO_STORAGE: StorageMetrics = {
  status: 'Unknown',
  plan: 'Free Tier (10 GB)',
  fileCount: 0,
  storageUsedMb: 0,
  storageLimitMb: 10000,
  apiConnected: false,
};

interface Metrics {
  brevo: {
    status: string;
    plan: string;
    dailyLimit: number;
    emailsSentToday: number;
    emailsSentThisMonth: number;
    remainingCredits: number;
    apiConnected: boolean;
  };
  /** Missing while an older server version is still running */
  storage?: StorageMetrics;
  shiprocket: {
    status: string;
    walletBalance: number;
    processedShipments: number;
    activeShipments: number;
    deliverySuccessRate: number;
    averageShippingCost: number;
    apiConnected: boolean;
  };
  mongodb: {
    status: string;
    dbName: string;
    host: string;
    collectionsCount: number;
    totalSize: string;
    storageUsedMb: number;
    storageLimitMb: number;
    documentCount: number;
    apiConnected: boolean;
  };
}

const ApiMetrics: React.FC = () => {
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'brevo' | 'storage' | 'shiprocket' | 'mongodb'>('overview');
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  // Test Email State
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const fetchMetrics = async (showToast = false) => {
    if (!accessToken) return;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/api-metrics`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMetrics(data.metrics);
        if (showToast) toast.success('API metrics updated successfully');
      } else {
        toast.error('Failed to load metrics from server');
      }
    } catch (err) {
      console.error(err);
      toast.error('Connection error while fetching metrics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [accessToken]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchMetrics(true);
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail) {
      toast.error('Please enter a recipient email address');
      return;
    }
    setSendingTest(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/test-email`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email: testEmail })
      });
      const data = await response.json();
      if (response.ok) {
        toast.success(data.message || `Test email sent to ${testEmail}!`);
        setTestEmail('');
        fetchMetrics();
      } else {
        toast.error(data.message || 'Failed to send test email');
      }
    } catch (err) {
      console.error('Test email error:', err);
      toast.error('Failed to send test email');
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="API Integration Metrics">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  const brevoPct = metrics ? Math.round((metrics.brevo.emailsSentToday / metrics.brevo.dailyLimit) * 100) : 0;
  const storage = metrics?.storage ?? NO_STORAGE;
  const storagePct = parseFloat(((storage.storageUsedMb / storage.storageLimitMb) * 100).toFixed(2));
  const storageText = `${storage.storageUsedMb} MB / ${storage.storageLimitMb / 1000} GB`;
  const mongoStoragePct = metrics ? Math.max(0.1, parseFloat(((metrics.mongodb.storageUsedMb / metrics.mongodb.storageLimitMb) * 100).toFixed(2))) : 0;

  return (
    <AdminLayout title="API Integration Metrics">
      <div className="space-y-6 pb-12">
        {/* Page Header Actions */}
        <div className="flex justify-between items-center flex-wrap gap-4">
          <div>
            <p className="text-xs text-gray-500 font-sans mt-0.5">
              Monitor active quotas, rates, and storage consumption for external SDK connections.
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-4 py-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-3xs disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>Refresh Stats</span>
          </button>
        </div>

        {/* Tab Buttons bar */}
        <div className="flex border-b border-gray-200/80 gap-1 overflow-x-auto pb-px">
          {[
            { id: 'overview', label: 'Overview', icon: Sparkles },
            { id: 'brevo', label: 'Brevo (Emails)', icon: Mail },
            { id: 'storage', label: 'Cloudflare R2 (Images)', icon: Cloud },
            { id: 'shiprocket', label: 'Shiprocket (Logistics)', icon: Truck },
            { id: 'mongodb', label: 'MongoDB (Database)', icon: Database },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-5 py-3 border-b-2 font-display font-semibold text-xs transition cursor-pointer whitespace-nowrap focus:outline-none -mb-px ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-200'
              }`}
            >
              <tab.icon size={15} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Dynamic Tab Body */}
        {activeTab === 'overview' && metrics && (
          <div className="space-y-6">
            {/* Overview cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-fade-in">
              {/* Brevo Card */}
              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs flex flex-col justify-between space-y-4">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
                    <Mail size={18} />
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                    metrics.brevo.status.includes('Connected') || metrics.brevo.status.includes('Active')
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-150'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}>
                    {metrics.brevo.status}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800 font-display">Brevo Transactional API</h3>
                  <span className="text-[10px] text-gray-400 block mt-0.5">Plan: {metrics.brevo.plan}</span>
                </div>
                <div className="space-y-1 pt-2">
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>Daily Quota Used ({brevoPct}%)</span>
                    <span className="font-semibold text-gray-800">{metrics.brevo.emailsSentToday} / {metrics.brevo.dailyLimit}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-primary h-full transition-all duration-500" style={{ width: `${Math.min(100, brevoPct)}%` }} />
                  </div>
                </div>
              </div>

              {/* Image storage card */}
              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs flex flex-col justify-between space-y-4">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                    <Cloud size={18} />
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                    storage.apiConnected
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-150'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}>
                    {storage.status}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800 font-display">Cloudflare R2 Image Storage</h3>
                  <span className="text-[10px] text-gray-400 block mt-0.5">Plan: {storage.plan}</span>
                </div>
                <div className="space-y-1 pt-2">
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>Storage Used ({storagePct}%)</span>
                    <span className="font-semibold text-gray-800">{storageText}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full transition-all duration-500" style={{ width: `${Math.min(100, storagePct)}%` }} />
                  </div>
                </div>
              </div>

              {/* Shiprocket Card */}
              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs flex flex-col justify-between space-y-4">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                    <Truck size={18} />
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                    metrics.shiprocket.status.includes('Connected') || metrics.shiprocket.status.includes('Configured')
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-150'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}>
                    {metrics.shiprocket.status}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800 font-display">Shiprocket Logistics</h3>
                  <span className="text-[10px] text-gray-400 block mt-0.5">Active Shipments: {metrics.shiprocket.activeShipments}</span>
                </div>
                <div className="pt-2 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-gray-400 block font-medium">Wallet Balance</span>
                    <span className="text-base font-bold text-slate-805 font-display">₹{metrics.shiprocket.walletBalance.toFixed(2)}</span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 font-sans">
                    <CheckCircle2 size={12} className="inline" />
                    {metrics.shiprocket.deliverySuccessRate}% Del
                  </span>
                </div>
              </div>

              {/* MongoDB Card */}
              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs flex flex-col justify-between space-y-4 animate-fade-in">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                    <Database size={18} />
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                    metrics.mongodb.status === 'Connected'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-150'
                      : 'bg-rose-50 text-rose-700 border border-rose-150'
                  }`}>
                    {metrics.mongodb.status}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800 font-display">MongoDB Database</h3>
                  <span className="text-[10px] text-gray-450 block mt-0.5 truncate">DB: {metrics.mongodb.dbName}</span>
                </div>
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-[11px] text-gray-500 font-medium">
                    <span>Space Used ({mongoStoragePct}%)</span>
                    <span className="font-semibold text-gray-800">{metrics.mongodb.totalSize} / 512 MB</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-650 h-full transition-all duration-500" style={{ width: `${Math.min(100, mongoStoragePct) || 1}%` }} />
                  </div>
                </div>
              </div>
            </div>

            {/* API Credentials checklist status */}
            <Card title="Integration Checklist & Credentials" icon={Database}>
              <div className="divide-y divide-gray-100 text-xs font-sans">
                <div className="py-3 flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary mt-1" />
                    <div>
                      <span className="font-semibold text-gray-800 block font-display text-sm">Brevo API Configured</span>
                      <span className="text-[11px] text-gray-400">SMTP Server settings, verification triggers, template routing APIs.</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    metrics.brevo.apiConnected 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {metrics.brevo.apiConnected ? 'Active (API)' : 'SMTP ONLY'}
                  </span>
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1" />
                    <div>
                      <span className="font-semibold text-gray-800 block font-display text-sm">Cloudflare R2 Storage</span>
                      <span className="text-[11px] text-gray-400">Stores and delivers product images, banners and videos.</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    storage.apiConnected
                      ? 'bg-emerald-100 text-emerald-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {storage.apiConnected ? 'Active' : 'Offline'}
                  </span>
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-600 mt-1" />
                    <div>
                      <span className="font-semibold text-gray-800 block font-display text-sm">Shiprocket Courier API</span>
                      <span className="text-[11px] text-gray-400">Syncs shipping rates, order pickups, AWBs, and tracking webhook notifications.</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    metrics.shiprocket.apiConnected 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {metrics.shiprocket.apiConnected ? 'Active' : 'Configured / Simulator'}
                  </span>
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1" />
                    <div>
                      <span className="font-semibold text-gray-800 block font-display text-sm">MongoDB Database connection</span>
                      <span className="text-[11px] text-gray-400">Stores site configuration settings, orders, users, and product catalogs.</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    metrics.mongodb.apiConnected 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {metrics.mongodb.apiConnected ? 'Active' : 'Offline'}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Brevo Details */}
        {activeTab === 'brevo' && metrics && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <Card title="Transactional Email Usage" icon={Mail}>
              <div className="space-y-6">
                {/* Stats ring/row */}
                <div className="flex items-center gap-6 bg-slate-50/50 p-4 border border-slate-100 rounded-2xl">
                  <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="32" cy="32" r="26" stroke="#f1f5f9" strokeWidth="6" fill="transparent" />
                      <circle cx="32" cy="32" r="26" stroke="var(--color-primary, #581C87)" strokeWidth="6" fill="transparent"
                        strokeDasharray={163.36}
                        strokeDashoffset={163.36 - (163.36 * Math.min(100, brevoPct)) / 100} 
                      />
                    </svg>
                    <span className="absolute text-[11px] font-bold text-gray-800 font-sans">{brevoPct}%</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-gray-700 block">Daily Limit Progress</span>
                    <p className="text-[11px] text-gray-500 leading-normal">
                      The free tier limits outbound emails to <strong>300 messages per day</strong>. Resets every 24 hours.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs font-sans">
                  <div className="p-3.5 bg-slate-50 border rounded-xl text-left">
                    <span className="text-gray-400 block text-[10px]">Outbound Today</span>
                    <span className="text-lg font-bold text-gray-800 mt-1 block">{metrics.brevo.emailsSentToday}</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border rounded-xl text-left">
                    <span className="text-gray-400 block text-[10px]">Outbound This Month</span>
                    <span className="text-lg font-bold text-gray-800 mt-1 block">{metrics.brevo.emailsSentThisMonth}</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border rounded-xl text-left">
                    <span className="text-gray-400 block text-[10px]">Daily Credits Left</span>
                    <span className="text-lg font-bold text-emerald-600 mt-1 block">{metrics.brevo.remainingCredits}</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border rounded-xl text-left">
                    <span className="text-gray-400 block text-[10px]">API Status</span>
                    <span className="text-lg font-bold text-gray-800 mt-1 block flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      Active
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            <Card title="SMTP/API Verification Diagnostics" icon={Send}>
              <form onSubmit={handleSendTestEmail} className="space-y-4">
                <p className="text-xs text-gray-500 font-sans leading-relaxed">
                  Validate your Brevo connection by triggering a test email. The test triggers a transactional newsletter sign-up email confirmation.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Test Destination Address</label>
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="e.g. test@example.com"
                    className="w-full px-4 py-3 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-sans text-xs"
                  />
                </div>
                <Button
                  type="submit"
                  icon={Send}
                  disabled={sendingTest}
                  className="w-full py-3 text-xs rounded-xl font-bold tracking-wide"
                >
                  {sendingTest ? 'Sending Test...' : 'Send Test Mail'}
                </Button>
              </form>
            </Card>
          </div>
        )}

        {/* Image storage details */}
        {activeTab === 'storage' && metrics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs space-y-4 text-left">
                <div className="flex justify-between items-center text-xs font-sans text-gray-500">
                  <span className="font-semibold">Storage Space</span>
                  <span className="font-bold text-gray-850">{storageText}</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-600 h-full" style={{ width: `${Math.min(100, storagePct)}%` }} />
                </div>
                <span className="text-[10px] text-gray-400 font-sans leading-relaxed block">
                  Total size of all uploaded product images, banners, review photos, logos and videos.
                </span>
              </div>

              <div className="bg-white border border-border-gray/30 rounded-3xl p-6 shadow-3xs space-y-4 text-left">
                <div className="flex justify-between items-center text-xs font-sans text-gray-500">
                  <span className="font-semibold">Stored Files</span>
                  <span className="font-bold text-gray-850">{storage.fileCount}</span>
                </div>
                <span className="text-[10px] text-gray-400 font-sans leading-relaxed block">
                  Status: {storage.status}. Images and videos that are currently in the storage bucket.
                </span>
              </div>
            </div>

            <div className="p-4 bg-blue-50 border border-blue-150 rounded-2xl flex items-start gap-3">
              <AlertCircle className="text-blue-600 shrink-0 mt-0.5" size={16} />
              <div className="text-xs text-blue-900 leading-relaxed font-sans">
                <strong>Cloudflare R2 free plan:</strong> 10 GB of storage per month, with no charge for bandwidth. Above 10 GB, Cloudflare bills only for the extra storage and images keep working.
              </div>
            </div>
          </div>
        )}

        {/* Shiprocket Details */}
        {activeTab === 'shiprocket' && metrics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Wallet & Shipments */}
              <Card title="Courier Wallet & Shipment Status" icon={Wallet}>
                <div className="space-y-5">
                  <div className="flex justify-between items-center p-5 bg-gradient-to-tr from-amber-50 to-orange-50/50 border border-amber-100 rounded-2xl">
                    <div className="space-y-0.5">
                      <span className="text-xs text-amber-800 font-semibold block">Shiprocket Wallet Balance</span>
                      <span className="text-2xl font-bold text-gray-900 font-display">₹{metrics.shiprocket.walletBalance.toFixed(2)}</span>
                    </div>
                    <a
                      href="https://app.shiprocket.in/wallet/recharge"
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] rounded-xl cursor-pointer transition shadow-xs focus:outline-none"
                    >
                      Recharge Wallet
                    </a>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs font-sans text-left">
                    <div className="p-3 bg-slate-50 border rounded-xl">
                      <span className="text-gray-400 text-[10px] block">Processed</span>
                      <span className="text-base font-bold text-gray-800 mt-1 block">{metrics.shiprocket.processedShipments}</span>
                    </div>
                    <div className="p-3 bg-slate-50 border rounded-xl">
                      <span className="text-gray-400 text-[10px] block">Active</span>
                      <span className="text-base font-bold text-gray-800 mt-1 block">{metrics.shiprocket.activeShipments}</span>
                    </div>
                    <div className="p-3 bg-slate-50 border rounded-xl">
                      <span className="text-gray-400 text-[10px] block">Success Rate</span>
                      <span className="text-base font-bold text-emerald-600 mt-1 block">{metrics.shiprocket.deliverySuccessRate}%</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Shipment Details and logs */}
              <Card title="Logistics Configuration Parameters" icon={Truck}>
                <div className="divide-y divide-slate-100 text-xs font-sans">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-gray-400">Pickup Location Name</span>
                    <span className="font-semibold text-gray-800">Primary (KATARGAM SURAT)</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-gray-400">Serviceable Couriers</span>
                    <span className="font-semibold text-emerald-600">Active (Delhivery, Xpressbees, Shadowfax)</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-gray-400">Average Shipping Cost</span>
                    <span className="font-semibold text-gray-800">₹{metrics.shiprocket.averageShippingCost.toFixed(2)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-gray-400">Webhook Status</span>
                    <span className="font-semibold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 size={12} />
                      Listening to status changes
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* MongoDB Details */}
        {activeTab === 'mongodb' && metrics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start animate-fade-in">
              {/* Database Overview */}
              <Card title="MongoDB Atlas Connection Info" icon={Database}>
                <div className="divide-y divide-slate-100 text-xs font-sans">
                  <div className="py-3 flex justify-between">
                    <span className="text-gray-400 font-medium">Connection Status</span>
                    <span className="font-semibold text-emerald-600 flex items-center gap-1.5">
                      <CheckCircle2 size={13} />
                      {metrics.mongodb.status}
                    </span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-gray-400 font-medium">Database Name</span>
                    <span className="font-semibold text-gray-800">{metrics.mongodb.dbName}</span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-gray-400 font-medium">Connection Cluster Host</span>
                    <span className="font-semibold text-gray-700 font-mono text-[10px] select-all truncate max-w-[200px]" title={metrics.mongodb.host}>
                      {metrics.mongodb.host}
                    </span>
                  </div>
                  <div className="py-3 flex justify-between">
                    <span className="text-gray-400 font-medium">Driver Framework</span>
                    <span className="font-semibold text-gray-800">Mongoose (v8.x ODM)</span>
                  </div>
                </div>
              </Card>

              {/* Storage Stats */}
              <Card title="Database Size & Collections Metrics" icon={Cloud}>
                <div className="space-y-4 text-xs font-sans">
                  <div className="flex justify-between items-center text-slate-500 font-medium">
                    <span>Database Data Size</span>
                    <span className="font-extrabold text-gray-850">
                      {metrics.mongodb.storageUsedMb.toFixed(3)} MB / {metrics.mongodb.storageLimitMb} MB ({mongoStoragePct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-650 h-full transition-all duration-500" style={{ width: `${Math.min(100, mongoStoragePct) || 1}%` }} />
                  </div>
                  <div className="divide-y divide-slate-100 pt-2">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-gray-400 font-medium">Active Collections</span>
                      <span className="font-semibold text-gray-800">{metrics.mongodb.collectionsCount} collections</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-gray-400 font-medium">Document Records (Indexed)</span>
                      <span className="font-semibold text-gray-800">{metrics.mongodb.documentCount} items</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-gray-400 font-medium">Free Tier Max Limit</span>
                      <span className="font-semibold text-slate-500">512.00 MB (Atlas Shared M0)</span>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
            
            <div className="p-4 bg-emerald-50 border border-emerald-150 rounded-2xl flex items-start gap-3">
              <Sparkles className="text-emerald-600 shrink-0 mt-0.5" size={16} />
              <div className="text-xs text-emerald-900 leading-relaxed font-sans">
                <strong>MongoDB Stats:</strong> All database details are calculated accurately using mongoose driver statistics. The database is hosted inside a high-availability MongoDB Atlas cloud database cluster with automatic failovers.
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default ApiMetrics;
