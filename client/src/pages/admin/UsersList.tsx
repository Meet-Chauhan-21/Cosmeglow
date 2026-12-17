import React, { useState, useEffect } from 'react';
import { Trash2, RotateCw, Mail } from 'lucide-react';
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
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import UserAvatar from '../../components/common/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatDate } from '../../util/format.util';

interface AdminUser {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  role?: string;
  isVerified?: boolean;
  orders?: number;
  createdAt?: string;
}

const isAdmin = (user: AdminUser) => user.role === 'admin';

const UsersList: React.FC = () => {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(15);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Users waiting for the "Delete?" window */
  const [toDelete, setToDelete] = useState<{ ids: string[]; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/users?limit=10000`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) throw new Error('Failed to load users');
        const data = await response.json();
        if (!cancelled) setUsers(data.users || []);
      } catch (error) {
        console.error('Error fetching users:', error);
        if (!cancelled) toast.error('Failed to load users');
      }
      if (cancelled) return;
      setLoading(false);
      setReloading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, reloadKey]);

  const query = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter(
    (user) => !query || [user.name, user.email, user.phone].some((text) => text?.toLowerCase().includes(query))
  );

  // Deleting the last rows of the last page steps back to a page that has rows
  const lastPage = Math.max(1, Math.ceil(filteredUsers.length / recordsPerPage));
  const page = Math.min(currentPage, lastPage);
  const visibleUsers = filteredUsers.slice((page - 1) * recordsPerPage, page * recordsPerPage);

  // Admins and rows that are not on screen never count as selected
  const selectableIds = visibleUsers.filter((u) => !isAdmin(u)).map((u) => u._id);
  const selected = selectedIds.filter((id) => selectableIds.includes(id));

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const { ids } = toDelete;
    try {
      const response =
        ids.length === 1
          ? await fetch(`${API_BASE_URL}/admin/users/${ids[0]}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${accessToken}` },
            })
          : await fetch(`${API_BASE_URL}/admin/users/bulk-delete`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
              body: JSON.stringify({ userIds: ids }),
            });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Failed to delete');
      toast.success(data.message || 'User deleted');
      setUsers((prev) => prev.filter((u) => !ids.includes(u._id)));
    } catch (error) {
      console.error('Error deleting users:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete');
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (item: AdminUser) => (
        <div className="flex items-center gap-3 min-w-48">
          <UserAvatar plain name={item.name} src={item.avatar} className="w-9 h-9 text-xs" />
          <div className="min-w-0">
            <p className="font-medium text-slate-900">
              {item.name || 'No name'}
              {isAdmin(item) && <span className="ml-2 text-xs font-normal text-slate-500">Admin</span>}
            </p>
            <p className="text-xs text-slate-500">{item.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (item: AdminUser) => <span className="whitespace-nowrap">{item.phone || '—'}</span>,
    },
    {
      key: 'orders',
      header: 'Orders',
      render: (item: AdminUser) => item.orders ?? 0,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (item: AdminUser) => <span className="whitespace-nowrap">{formatDate(item.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Account',
      render: (item: AdminUser) => <StatusBadge status={item.isVerified ? 'Verified' : 'Not verified'} />,
    },
    {
      key: 'actions',
      header: '',
      render: (item: AdminUser) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          {item.email && (
            <IconButton
              icon={Mail}
              label="Send email"
              onClick={() =>
                navigate(
                  `/admin/send-email?email=${encodeURIComponent(item.email || '')}&name=${encodeURIComponent(item.name || '')}`
                )
              }
            />
          )}
          <IconButton
            icon={Trash2}
            label={isAdmin(item) ? 'Admins cannot be deleted' : 'Delete user'}
            tone="danger"
            disabled={isAdmin(item)}
            onClick={() => setToDelete({ ids: [item._id], label: item.name || item.email || 'this user' })}
          />
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <StatsGrid>
          <StatsCard title="All accounts" value={users.length} />
          <StatsCard title="Customers" value={users.filter((u) => !isAdmin(u)).length} />
          <StatsCard title="Verified" value={users.filter((u) => u.isVerified).length} />
          <StatsCard title="Admins" value={users.filter(isAdmin).length} />
        </StatsGrid>

        <Card bodyClassName="" className="overflow-hidden">
          <ListToolbar
            selectedCount={selected.length}
            onClearSelection={() => setSelectedIds([])}
            bulkActions={
              <Button
                variant="danger-outline"
                icon={Trash2}
                onClick={() =>
                  setToDelete({
                    ids: selected,
                    label: selected.length === 1 ? 'the selected user' : `${selected.length} selected users`,
                  })
                }
              >
                Delete
              </Button>
            }
          >
            <SearchInput
              value={searchQuery}
              onChange={(value) => {
                setSearchQuery(value);
                setCurrentPage(1);
              }}
              placeholder="Search name, email, phone"
            />
            <IconButton
              icon={RotateCw}
              label="Reload users"
              loading={reloading}
              onClick={() => {
                setReloading(true);
                setReloadKey((key) => key + 1);
              }}
            />
          </ListToolbar>

          <DataTable
            columns={columns}
            data={visibleUsers}
            loading={loading}
            emptyMessage={query ? 'No users match your search.' : 'No users yet.'}
            selectable
            isSelectable={(item) => !isAdmin(item)}
            selectedKeys={selected}
            onSelectAll={(checked) => setSelectedIds(checked ? selectableIds : [])}
            onSelectRow={(id, checked) =>
              setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)))
            }
            keyExtractor={(item) => item._id}
            onRowClick={(item) => navigate(`/admin/users/${item._id}`)}
          />

          <Pagination
            currentPage={page}
            totalRecords={filteredUsers.length}
            recordsPerPage={recordsPerPage}
            onPageChange={setCurrentPage}
            onRecordsPerPageChange={setRecordsPerPage}
          />
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={toDelete && toDelete.ids.length > 1 ? 'Delete users' : 'Delete user'}
        message={`Delete ${toDelete?.label}? This cannot be undone.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </AdminLayout>
  );
};

export default UsersList;
