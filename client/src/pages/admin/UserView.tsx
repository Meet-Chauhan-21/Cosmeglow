import React, { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import BackLink from '../../components/admin/BackLink';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import DataTable from '../../components/admin/DataTable';
import DetailList from '../../components/admin/DetailList';
import StatusBadge from '../../components/admin/StatusBadge';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import UserAvatar from '../../components/common/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatDate, formatPrice } from '../../util/format.util';

const UserView: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any | null>(null);

  useEffect(() => {
    if (!id || !accessToken) return;

    const loadUser = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        }
      } catch (error) {
        console.error('Error loading user:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [id, accessToken]);

  if (loading || !user) {
    return (
      <AdminLayout title="User">
        <BackLink to="/admin/users">Users</BackLink>
        {loading ? <PageLoading /> : <PageMessage>This user does not exist or has been deleted.</PageMessage>}
      </AdminLayout>
    );
  }

  const orderColumns = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (order: any) => <span className="font-medium text-slate-900 whitespace-nowrap">{order.orderNumber}</span>,
    },
    {
      key: 'createdAt',
      header: 'Date',
      render: (order: any) => <span className="whitespace-nowrap">{formatDate(order.createdAt)}</span>,
    },
    { key: 'total', header: 'Total', render: (order: any) => formatPrice(order.totals?.total) },
    { key: 'status', header: 'Status', render: (order: any) => <StatusBadge status={order.status} /> },
  ];

  return (
    <AdminLayout title={user.name || 'User'}>
      <BackLink to="/admin/users">Users</BackLink>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          <Card>
            <div className="flex flex-wrap items-center gap-4">
              <UserAvatar plain name={user.name} src={user.avatar} className="w-12 h-12 text-sm" />
              <div className="flex-1 min-w-40">
                <h2 className="text-base font-semibold text-slate-900">{user.name}</h2>
                <p className="text-sm text-slate-500 break-words">{user.email}</p>
              </div>
              {user.email && (
                <Button
                  variant="secondary"
                  icon={Mail}
                  onClick={() =>
                    navigate(
                      `/admin/send-email?email=${encodeURIComponent(user.email)}&name=${encodeURIComponent(user.name || '')}`
                    )
                  }
                >
                  Send email
                </Button>
              )}
            </div>
          </Card>

          <Card title="Recent orders" bodyClassName="" className="overflow-hidden">
            <DataTable
              columns={orderColumns}
              data={user.recentOrders || []}
              emptyMessage="No orders yet."
              keyExtractor={(order: any) => order._id}
              onRowClick={(order: any) => navigate(`/admin/orders/${order._id}`)}
            />
          </Card>
        </div>

        <div className="space-y-4 sm:space-y-6">
          <Card title="Details">
            <DetailList
              rows={[
                ['Role', user.role === 'admin' ? 'Admin' : 'Customer'],
                ['Account', <StatusBadge key="status" status={user.isVerified ? 'Verified' : 'Not verified'} />],
                ['Phone', user.phone || '—'],
                ['Orders', user.orders || 0],
                ['Joined', formatDate(user.createdAt)],
              ]}
            />
          </Card>

          <Card title="Saved addresses" bodyClassName="px-4 sm:px-5 py-1">
            {user.addresses?.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {user.addresses.map((addr: any, index: number) => (
                  <li key={addr._id || index} className="py-3 text-sm text-slate-600 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{addr.name}</span>
                      {addr.isDefault && <StatusBadge status="Default" />}
                    </div>
                    <p className="text-slate-600">{addr.street}</p>
                    <p className="text-slate-600">
                      {addr.district}, {addr.state} {addr.zip}, {addr.country}
                    </p>
                    <p className="text-slate-600">{addr.phone}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-slate-500">No saved addresses.</p>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default UserView;
