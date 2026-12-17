import React, { useState, useEffect } from 'react';
import { Trash2, RotateCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import IconButton from '../../components/admin/IconButton';
import StatsCard, { StatsGrid } from '../../components/admin/StatsCard';
import StatusBadge from '../../components/admin/StatusBadge';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import ListToolbar from '../../components/admin/ListToolbar';
import SearchInput from '../../components/admin/SearchInput';
import Select from '../../components/admin/Select';
import OrderStatusSelect from '../../components/admin/OrderStatusSelect';
import { ORDER_STATUSES } from '../../components/admin/orderStatuses';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatDate, formatPrice } from '../../util/format.util';
import { useDebounced } from '../../util/useDebounced';

interface AdminOrder {
  _id: string;
  orderNumber: string;
  user?: { name?: string } | null;
  shippingAddress?: { name?: string };
  createdAt: string;
  totals?: { total: number };
  status: string;
  payment?: { method?: string; status?: string };
  shipmentCreated?: boolean;
  deliveryStatus?: string;
  courierName?: string;
  awbCode?: string;
}

const EMPTY = { total: 0, confirmedCount: 0, pendingCount: 0, totalRevenue: 0 };

const deliveryLabel = (order: AdminOrder) => {
  const status = order.deliveryStatus || '';
  return !status || /^(draft|created)$/i.test(status) ? 'Shipment created' : status;
};

const OrdersList: React.FC = () => {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [summary, setSummary] = useState(EMPTY);

  const [searchInput, setSearchInput] = useState('');
  const search = useDebounced(searchInput.trim());
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(15);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Orders waiting for the "Delete?" window */
  const [toDelete, setToDelete] = useState<{ ids: string[]; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  /** Order whose status or shipment is being saved */
  const [savingId, setSavingId] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    // Answers to an older search or filter must not replace newer ones
    let cancelled = false;
    const load = async () => {
      try {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(recordsPerPage),
          search,
          status,
          date,
        });
        const response = await fetch(`${API_BASE_URL}/admin/orders?${params}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) throw new Error('Failed to load orders');
        const data = await response.json();
        if (cancelled) return;
        // Deleting the last rows of the last page steps back to a page that has rows
        const lastPage = Math.max(1, Math.ceil(data.total / recordsPerPage));
        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }
        setOrders(data.orders || []);
        setSummary({
          total: data.total || 0,
          confirmedCount: data.confirmedCount || 0,
          pendingCount: data.pendingCount || 0,
          totalRevenue: data.totalRevenue || 0,
        });
      } catch (error) {
        if (cancelled) return;
        console.error('Error fetching orders:', error);
        toast.error('Failed to load orders');
      }
      setLoading(false);
      setReloading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, currentPage, recordsPerPage, search, status, date, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  // Only rows on screen count as selected, so a bulk action never touches hidden orders
  const selected = selectedIds.filter((id) => orders.some((o) => o._id === id));

  /** Calls the API; shows the reason and returns null when it fails. */
  const request = async (path: string, method: string, body: unknown, failMessage: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) return data;
      toast.error(data.message || failMessage);
    } catch (error) {
      console.error(failMessage, error);
      toast.error(failMessage);
    }
    return null;
  };

  const changeStatus = async (order: AdminOrder, newStatus: string) => {
    setSavingId(order._id);
    if (await request(`${order._id}/status`, 'PUT', { status: newStatus }, 'Failed to update the order')) {
      toast.success(`${order.orderNumber} is now ${newStatus.toLowerCase()}`);
      setOrders((prev) => prev.map((o) => (o._id === order._id ? { ...o, status: newStatus } : o)));
      reload();
    }
    setSavingId('');
  };

  const createShipment = async (order: AdminOrder) => {
    setSavingId(order._id);
    const data = await request(`${order._id}/create-shipment`, 'POST', undefined, 'Failed to create the shipment');
    if (data) {
      toast.success(`Shipment created for ${order.orderNumber}`);
      // The answer holds only part of the customer, so keep the one already shown
      setOrders((prev) => prev.map((o) => (o._id === order._id ? { ...o, ...data.order, user: o.user } : o)));
    }
    setSavingId('');
  };

  const changeSelectedStatus = async (newStatus: string) => {
    setBusy(true);
    const data = await request(
      'bulk-status',
      'PUT',
      { orderIds: selected, status: newStatus },
      'Failed to update the orders'
    );
    if (data) {
      toast.success(data.message);
      setSelectedIds([]);
      reload();
    }
    setBusy(false);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    const { ids } = toDelete;
    const data =
      ids.length === 1
        ? await request(ids[0], 'DELETE', undefined, 'Failed to delete the order')
        : await request('bulk-delete', 'POST', { orderIds: ids }, 'Failed to delete the orders');
    if (data) {
      toast.success(data.message || 'Deleted');
      reload();
    }
    setBusy(false);
    setToDelete(null);
  };

  const columns = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (item: AdminOrder) => (
        <div className="whitespace-nowrap">
          <p className="font-medium text-slate-900">{item.orderNumber}</p>
          <p className="text-xs text-slate-500">{formatDate(item.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (item: AdminOrder) => item.user?.name || item.shippingAddress?.name || 'Guest',
    },
    {
      key: 'total',
      header: 'Total',
      render: (item: AdminOrder) => formatPrice(item.totals?.total),
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (item: AdminOrder) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <StatusBadge status={item.payment?.status || 'Pending'} />
          <span className="text-xs text-slate-500">{item.payment?.method === 'cod' ? 'COD' : 'Online'}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: AdminOrder) => (
        <div className="w-36" onClick={(e) => e.stopPropagation()}>
          <OrderStatusSelect
            small
            value={item.status}
            disabled={savingId === item._id}
            onChange={(value) => changeStatus(item, value)}
            ariaLabel={`Status of ${item.orderNumber}`}
          />
        </div>
      ),
    },
    {
      key: 'delivery',
      header: 'Delivery',
      render: (item: AdminOrder) => {
        if (item.shipmentCreated) {
          return (
            <div className="whitespace-nowrap">
              <StatusBadge status={deliveryLabel(item)} />
              {(item.courierName || item.awbCode) && (
                <p className="text-xs text-slate-500 mt-1">
                  {[item.courierName, item.awbCode].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          );
        }
        if (item.status === 'Cancelled') return <span className="text-slate-400">—</span>;
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <Button size="sm" variant="secondary" loading={savingId === item._id} onClick={() => createShipment(item)}>
              Create shipment
            </Button>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: '',
      render: (item: AdminOrder) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <IconButton
            icon={Trash2}
            label="Delete order"
            tone="danger"
            onClick={() => setToDelete({ ids: [item._id], label: `order ${item.orderNumber}` })}
          />
        </div>
      ),
    },
  ];

  const filtered = Boolean(searchInput || date || status !== 'all');

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <StatsGrid>
          <StatsCard title="Orders" value={summary.total} />
          <StatsCard title="Pending" value={summary.pendingCount} />
          <StatsCard title="Confirmed" value={summary.confirmedCount} />
          <StatsCard title="Order value" value={formatPrice(summary.totalRevenue)} />
        </StatsGrid>

        <Card bodyClassName="" className="overflow-hidden">
          <ListToolbar
            selectedCount={selected.length}
            onClearSelection={() => setSelectedIds([])}
            bulkActions={
              <>
                <Select
                  value=""
                  placeholder="Change status"
                  disabled={busy}
                  onChange={changeSelectedStatus}
                  className="w-40"
                  ariaLabel="Change status of selected orders"
                  options={ORDER_STATUSES.map((s) => ({ value: s, label: s }))}
                />
                <Button
                  variant="danger-outline"
                  icon={Trash2}
                  disabled={busy}
                  onClick={() =>
                    setToDelete({
                      ids: selected,
                      label: selected.length === 1 ? 'the selected order' : `${selected.length} selected orders`,
                    })
                  }
                >
                  Delete
                </Button>
              </>
            }
          >
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setCurrentPage(1);
              }}
              placeholder="Search order, customer, phone"
            />
            <Select
              value={status}
              onChange={(value) => {
                setStatus(value);
                setCurrentPage(1);
              }}
              className="w-36"
              ariaLabel="Order status"
              options={[
                { value: 'all', label: 'All statuses' },
                ...ORDER_STATUSES.map((s) => ({ value: s.toLowerCase(), label: s })),
              ]}
            />
            <input
              type="date"
              aria-label="Order date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setCurrentPage(1);
              }}
              className="w-40 cursor-pointer"
            />
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setSearchInput('');
                  setStatus('all');
                  setDate('');
                  setCurrentPage(1);
                }}
              >
                Clear
              </Button>
            )}
            <IconButton
              icon={RotateCw}
              label="Reload orders"
              loading={reloading}
              onClick={() => {
                setReloading(true);
                reload();
              }}
            />
          </ListToolbar>

          <DataTable
            columns={columns}
            data={orders}
            loading={loading}
            emptyMessage={filtered ? 'No orders match these filters.' : 'No orders yet.'}
            selectable
            selectedKeys={selected}
            onSelectAll={(checked) => setSelectedIds(checked ? orders.map((o) => o._id) : [])}
            onSelectRow={(id, checked) =>
              setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)))
            }
            keyExtractor={(item) => item._id}
            onRowClick={(item) => navigate(`/admin/orders/${item._id}`)}
          />

          <Pagination
            currentPage={currentPage}
            totalRecords={summary.total}
            recordsPerPage={recordsPerPage}
            onPageChange={setCurrentPage}
            onRecordsPerPageChange={setRecordsPerPage}
          />
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={toDelete && toDelete.ids.length > 1 ? 'Delete orders' : 'Delete order'}
        message={`Delete ${toDelete?.label}? This cannot be undone.`}
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </AdminLayout>
  );
};

export default OrdersList;
