import React, { useState, useEffect } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import { buttonClass } from '../../components/admin/buttonStyles';
import DetailList from '../../components/admin/DetailList';
import Field from '../../components/admin/Field';
import StatusBadge from '../../components/admin/StatusBadge';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatPrice } from '../../util/format.util';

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
    /** null on paid plans, which have no daily limit */
    dailyLimit: number | null;
    emailsSentToday: number;
    emailsSentThisMonth: number;
    remainingCredits: number;
    apiConnected: boolean;
    /** Brevo did not answer, so the numbers are a guess */
    estimated?: boolean;
  };
  /** Missing while an older server version is still running */
  storage?: StorageMetrics;
  shiprocket: {
    status: string;
    walletBalance: number;
    processedShipments: number;
    activeShipments: number;
    /** null until the first parcel is delivered or returned */
    deliverySuccessRate: number | null;
    apiConnected: boolean;
  };
  mongodb: {
    status: string;
    dbName: string;
    collectionsCount: number;
    totalSize: string;
    storageUsedMb: number;
    storageLimitMb: number;
    documentCount?: number;
    apiConnected: boolean;
  };
}

/** Thin bar that shows how much of a limit is used. */
const UsageBar: React.FC<{ label: string; used: number; limit: number; text: string }> = ({ label, used, limit, text }) => {
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between gap-4 text-sm mb-2">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-900">{text}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        className="h-1.5 rounded-full bg-slate-100 overflow-hidden"
      >
        <div
          className={`h-full rounded-full ${percent >= 90 ? 'bg-red-600' : 'bg-slate-700'}`}
          style={{ width: `${percent > 0 ? Math.max(percent, 1) : 0}%` }}
        />
      </div>
    </div>
  );
};

const ApiMetrics: React.FC = () => {
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
        const { metrics: loaded } = await response.json();
        if (!loaded?.brevo || !loaded.shiprocket || !loaded.mongodb) throw new Error('The answer is not complete');
        setMetrics(loaded);
        if (showToast) toast.success('Updated');
      } else {
        toast.error('Could not load the integrations.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Could not load the integrations.');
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

  if (loading || !metrics) {
    return (
      <AdminLayout>
        {loading ? (
          <PageLoading />
        ) : (
          <PageMessage>The integrations could not be loaded. Please refresh the page.</PageMessage>
        )}
      </AdminLayout>
    );
  }

  const { brevo, shiprocket, mongodb } = metrics;
  const storage = metrics.storage ?? NO_STORAGE;
  const badge = (status: string, connected: boolean) => (
    <StatusBadge status={status} label={status} tone={connected ? 'green' : status === 'Not configured' ? 'gray' : 'amber'} />
  );

  return (
    <AdminLayout>
      <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
        <p className="text-sm text-slate-500">Services the store depends on and how much of each is used.</p>
        <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} loading={refreshing}>
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
        <div className="space-y-4 sm:space-y-6 min-w-0">
          <Card title="Cloudflare R2" subtitle="Images and videos" action={badge(storage.status, storage.apiConnected)}>
            <div className="space-y-4">
              <UsageBar
                label="Storage used"
                used={storage.storageUsedMb}
                limit={storage.storageLimitMb}
                text={`${storage.storageUsedMb} MB of ${storage.storageLimitMb / 1000} GB`}
              />
              <DetailList rows={[['Files', storage.fileCount]]} />
            </div>
          </Card>

          <Card title="MongoDB" subtitle="Orders, products and customers" action={badge(mongodb.status, mongodb.apiConnected)}>
            <div className="space-y-4">
              <UsageBar
                label="Storage used"
                used={mongodb.storageUsedMb}
                limit={mongodb.storageLimitMb}
                text={`${mongodb.totalSize} of ${mongodb.storageLimitMb} MB`}
              />
              <DetailList
                rows={[
                  ['Database', mongodb.dbName],
                  ['Collections', mongodb.collectionsCount],
                  ['Records', mongodb.documentCount?.toLocaleString('en-IN')],
                ]}
              />
            </div>
          </Card>

          <Card title="Shiprocket" subtitle="Delivery" action={badge(shiprocket.status, shiprocket.apiConnected)}>
            <div className="space-y-4">
              <DetailList
                rows={[
                  ['Wallet balance', shiprocket.apiConnected ? formatPrice(shiprocket.walletBalance) : 'Not available'],
                  ['Shipments created', shiprocket.processedShipments],
                  ['On the way', shiprocket.activeShipments],
                  [
                    'Delivered successfully',
                    shiprocket.deliverySuccessRate === null ? 'No finished deliveries yet' : `${shiprocket.deliverySuccessRate}%`,
                  ],
                ]}
              />
              <a
                href="https://app.shiprocket.in/wallet/recharge"
                target="_blank"
                rel="noreferrer"
                className={buttonClass('secondary')}
              >
                <ExternalLink size={16} /> Recharge wallet
              </a>
            </div>
          </Card>
        </div>

        <Card title="Brevo" subtitle="Emails" action={badge(brevo.status, brevo.apiConnected)}>
          <div className="space-y-4">
            {brevo.dailyLimit !== null && (
              <UsageBar
                label="Sent today"
                used={brevo.emailsSentToday}
                limit={brevo.dailyLimit}
                text={`${brevo.emailsSentToday} of ${brevo.dailyLimit}`}
              />
            )}
            <DetailList
              rows={[
                ['Plan', brevo.plan],
                ['Sent this month', brevo.emailsSentThisMonth],
                ['Emails left', brevo.remainingCredits],
              ]}
            />
            {brevo.estimated && (
              <p className="text-xs text-slate-500">
                Brevo did not send its numbers, so these are estimated from orders and sign-ups.
              </p>
            )}
            <form onSubmit={handleSendTestEmail} className="pt-4 border-t border-slate-100">
              <Field label="Send a test email" required htmlFor="testEmail">
                <div className="flex gap-2">
                  <input
                    id="testEmail"
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="flex-1 min-w-0"
                  />
                  <Button type="submit" variant="secondary" loading={sendingTest}>
                    Send
                  </Button>
                </div>
              </Field>
            </form>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default ApiMetrics;
