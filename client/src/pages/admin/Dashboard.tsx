import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Thumb from '../../components/admin/Thumb';
import StatsCard, { StatsGrid } from '../../components/admin/StatsCard';
import StatusBadge from '../../components/admin/StatusBadge';
import Button from '../../components/admin/Button';
import DataTable from '../../components/admin/DataTable';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatDate, formatPrice, timeAgo } from '../../util/format.util';

interface DashboardData {
  stats: {
    revenue: number;
    orders: number;
    products: number;
    users: number;
    totalOnlinePayments: number;
    codOrders: number;
    paidOrders: number;
    failedPayments: number;
    refundedOrders: number;
    pendingOrders?: number;
    lowStock?: number;
    revenueByMethod?: { online: number; cod: number };
  };
  monthly?: { month: string; revenue: number; orders: number }[];
  recentOrders: {
    _id: string;
    orderNumber: string;
    user?: { name?: string } | null;
    shippingAddress?: { name?: string };
    createdAt: string;
    payment?: { method?: string };
    totals?: { total: number };
    status: string;
  }[];
  topProducts: { _id: string; name: string; image?: string; sales: number; revenue: number }[];
  lowStockProducts?: { _id: string; name: string; image?: string; stock: number }[];
  recentActivity?: { _id: string; title: string; message: string; link?: string; createdAt: string }[];
}

const monthName = (month: string, style: 'short' | 'long') =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', {
    month: style,
    ...(style === 'long' && { year: 'numeric' }),
  });

const compactPrice = (value: number) =>
  `₹${new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}`;

const ViewAll: React.FC<{ to: string }> = ({ to }) => (
  <Link to={to} className="text-xs font-medium text-slate-500 hover:text-slate-900">
    View all
  </Link>
);

const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-5 py-10 text-center text-sm text-slate-500">{children}</p>
);

const ProductRow: React.FC<{ id: string; name: string; image?: string; detail: string; value: string }> = ({
  id,
  name,
  image,
  detail,
  value,
}) => (
  <li>
    <Link to={`/admin/products/${id}`} className="flex items-center gap-3 px-4 sm:px-5 py-2.5 hover:bg-slate-50">
      <Thumb src={image} className="w-9 h-9 rounded-md" />
      <span className="flex-1 min-w-0">
        <span className="block text-sm text-slate-900 truncate">{name}</span>
        <span className="block text-xs text-slate-500">{detail}</span>
      </span>
      <span className="text-sm font-medium text-slate-900 whitespace-nowrap">{value}</span>
    </Link>
  </li>
);

const RevenueChart: React.FC<{ monthly: NonNullable<DashboardData['monthly']> }> = ({ monthly }) => (
  <>
    <div className="h-64" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={monthly} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#f1f5f9" />
          <XAxis
            dataKey="month"
            tickFormatter={(month) => monthName(month, 'short')}
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={{ stroke: '#e2e8f0' }}
            tickLine={false}
          />
          <YAxis
            width={52}
            tickCount={5}
            tickFormatter={compactPrice}
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: '#f8fafc' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as { month: string; revenue: number; orders: number };
              return (
                <div className="bg-white border border-slate-200 rounded-lg shadow-sm px-3 py-2">
                  <p className="text-xs text-slate-500">{monthName(row.month, 'long')}</p>
                  <p className="text-sm font-semibold text-slate-900">{formatPrice(row.revenue)}</p>
                  <p className="text-xs text-slate-500">
                    {row.orders} order{row.orders === 1 ? '' : 's'} placed
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="revenue" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <table className="sr-only">
      <caption>Revenue by month</caption>
      <thead>
        <tr>
          <th>Month</th>
          <th>Revenue</th>
          <th>Orders</th>
        </tr>
      </thead>
      <tbody>
        {monthly.map((m) => (
          <tr key={m.month}>
            <td>{monthName(m.month, 'long')}</td>
            <td>{formatPrice(m.revenue)}</td>
            <td>{m.orders}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </>
);

const Dashboard: React.FC = () => {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const load = async () => {
      setFailed(false);
      try {
        const response = await fetch(`${API_BASE_URL}/admin/dashboard`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) throw new Error('Failed to load the dashboard');
        const result = await response.json();
        if (!result.stats) throw new Error('The dashboard answer is not complete');
        if (!cancelled) {
          setData({
            ...result,
            monthly: result.monthly || undefined,
            recentOrders: result.recentOrders || [],
            topProducts: result.topProducts || [],
            lowStockProducts: result.lowStockProducts || undefined,
            recentActivity: result.recentActivity || undefined,
          });
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setFailed(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, attempt]);

  if (!data) {
    return (
      <AdminLayout>
        {failed ? (
          <Card>
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500">The dashboard could not be loaded.</p>
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-4 sm:space-y-6" aria-busy="true">
            <StatsGrid>
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </StatsGrid>
            <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        )}
      </AdminLayout>
    );
  }

  const { stats, monthly = [], recentOrders, topProducts, lowStockProducts = [], recentActivity = [] } = data;
  const thisMonth = monthly[monthly.length - 1];
  const onlineRevenue = stats.revenueByMethod?.online || 0;
  const codRevenue = stats.revenueByMethod?.cod || 0;

  const paymentRows: [string, string | number][] = [
    ['Online orders', stats.totalOnlinePayments],
    ['Cash on delivery orders', stats.codOrders],
    ['Paid orders', stats.paidOrders],
    ['Failed payments', stats.failedPayments],
    ['Refunded orders', stats.refundedOrders],
    ['Received online', formatPrice(onlineRevenue)],
    ['Received by COD', formatPrice(codRevenue)],
  ];

  const orderColumns = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (o: DashboardData['recentOrders'][number]) => (
        <span className="font-medium text-slate-900 whitespace-nowrap">{o.orderNumber}</span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o: DashboardData['recentOrders'][number]) => o.user?.name || o.shippingAddress?.name || 'Guest',
    },
    {
      key: 'date',
      header: 'Date',
      render: (o: DashboardData['recentOrders'][number]) => (
        <span className="whitespace-nowrap">{formatDate(o.createdAt)}</span>
      ),
    },
    {
      key: 'method',
      header: 'Payment',
      render: (o: DashboardData['recentOrders'][number]) => (o.payment?.method === 'cod' ? 'COD' : 'Online'),
    },
    {
      key: 'total',
      header: 'Total',
      render: (o: DashboardData['recentOrders'][number]) => formatPrice(o.totals?.total),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o: DashboardData['recentOrders'][number]) => <StatusBadge status={o.status} />,
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <StatsGrid>
          <StatsCard
            title="Revenue"
            value={formatPrice(stats.revenue)}
            hint={thisMonth ? `${formatPrice(thisMonth.revenue)} this month` : `From ${stats.paidOrders} paid orders`}
          />
          <StatsCard title="Orders" value={stats.orders} hint={`${stats.pendingOrders ?? 0} pending`} />
          <StatsCard title="Customers" value={stats.users} hint="Registered accounts" />
          <StatsCard title="Active products" value={stats.products} hint={`${stats.lowStock ?? 0} low on stock`} />
        </StatsGrid>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
          <Card title="Revenue" subtitle="Paid orders, last 6 months" className="xl:col-span-2 min-w-0">
            {monthly.some((m) => m.revenue > 0) ? (
              <RevenueChart monthly={monthly} />
            ) : (
              <Empty>No paid orders in the last 6 months</Empty>
            )}
          </Card>

          <Card title="Payments" subtitle="All time" bodyClassName="px-4 sm:px-5 py-2">
            <dl className="divide-y divide-slate-100">
              {paymentRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-medium text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
          <Card
            title="Recent orders"
            action={<ViewAll to="/admin/orders" />}
            className="xl:col-span-2 min-w-0 overflow-hidden"
            bodyClassName=""
          >
            <DataTable
              columns={orderColumns}
              data={recentOrders}
              emptyMessage="No orders yet"
              keyExtractor={(o) => o._id}
              onRowClick={(o) => navigate(`/admin/orders/${o._id}`)}
            />
          </Card>

          <Card title="Recent activity" bodyClassName="">
            {recentActivity.length === 0 ? (
              <Empty>No recent activity</Empty>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActivity.map((item) => (
                  <li key={item._id}>
                    <Link to={item.link || '/admin'} className="block px-4 sm:px-5 py-2.5 hover:bg-slate-50">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-sm text-slate-900 truncate">{item.title}</span>
                        <span className="text-xs text-slate-500 whitespace-nowrap">{timeAgo(item.createdAt)}</span>
                      </span>
                      <span className="block text-xs text-slate-500 truncate">{item.message}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
          <Card title="Top selling products" bodyClassName="">
            {topProducts.length === 0 ? (
              <Empty>No sales yet</Empty>
            ) : (
              <ul className="divide-y divide-slate-100">
                {topProducts.map((p) => (
                  <ProductRow
                    key={p._id}
                    id={p._id}
                    name={p.name}
                    image={p.image}
                    detail={`${p.sales} sold`}
                    value={formatPrice(p.revenue)}
                  />
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Low stock"
            bodyClassName=""
            action={
              <Button size="sm" variant="secondary" icon={Plus} onClick={() => navigate('/admin/products/create')}>
                Add product
              </Button>
            }
          >
            {lowStockProducts.length === 0 ? (
              <Empty>All products are well stocked</Empty>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockProducts.map((p) => (
                  <ProductRow
                    key={p._id}
                    id={p._id}
                    name={p.name}
                    image={p.image}
                    detail={p.stock > 0 ? 'Restock soon' : 'Out of stock'}
                    value={`${p.stock} left`}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
