import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Thumb from '../../components/admin/Thumb';
import Button from '../../components/admin/Button';
import IconButton from '../../components/admin/IconButton';
import BackLink from '../../components/admin/BackLink';
import StatsCard, { StatsGrid } from '../../components/admin/StatsCard';
import DataTable from '../../components/admin/DataTable';
import StatusBadge from '../../components/admin/StatusBadge';
import ListToolbar from '../../components/admin/ListToolbar';
import SearchInput from '../../components/admin/SearchInput';
import Switch from '../../components/admin/Switch';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL, LOW_STOCK_LIMIT } from '../../config';
import { fetchAdminProducts } from '../../services/adminProducts';
import type { AdminProduct } from '../../services/adminProducts';
import { formatPrice } from '../../util/format.util';

const CategoryDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const { categories, refreshCategories } = useStore();

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [productToDelete, setProductToDelete] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const category = categories.find((c) => (c._id || c.id) === id);

  useEffect(() => {
    if (categories.length === 0) refreshCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleActive = async () => {
    if (!category) return;
    const newStatus = !category.isActive;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/categories/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ isActive: newStatus }),
      });

      if (response.ok) {
        toast.success(`${category.name} is now ${newStatus ? 'visible in' : 'hidden from'} the store`);
        await refreshCategories();
      } else {
        toast.error('Failed to update category status.');
      }
    } catch (error) {
      console.error('Error toggling category status:', error);
      toast.error('Failed to update category status.');
    }
  };

  useEffect(() => {
    if (!accessToken || !id) return;
    let cancelled = false;
    fetchAdminProducts(accessToken, id)
      .then((all) => !cancelled && setProducts(all))
      .catch((error) => {
        console.error('Error fetching category products:', error);
        if (!cancelled) toast.error('Failed to load products');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [accessToken, id]);

  const deleteProduct = async () => {
    if (!productToDelete) return;
    const { _id } = productToDelete;
    setDeleting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/products/${_id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error('Failed to delete product');
      toast.success('Product deleted');
      setProducts((prev) => prev.filter((p) => p._id !== _id));
    } catch (error) {
      console.error('Error deleting product:', error);
      toast.error('Failed to delete product');
    } finally {
      setDeleting(false);
      setProductToDelete(null);
    }
  };

  const columns = [
    {
      key: 'product',
      header: 'Product',
      render: (item: AdminProduct) => (
        <div className="flex items-center gap-3 min-w-52">
          <Thumb src={item.image} />
          <div className="min-w-0">
            <p className="font-medium text-slate-900">{item.name}</p>
            <p className="text-xs text-slate-500">{item.sku || 'No SKU'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (item: AdminProduct) => (
        <span className="whitespace-nowrap">
          {formatPrice(item.price)}
          {Boolean(item.oldPrice) && (
            <span className="ml-2 text-xs text-slate-500 line-through">{formatPrice(item.oldPrice)}</span>
          )}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (item: AdminProduct) => {
        const stock = item.stock ?? 0;
        return (
          <span
            className={`whitespace-nowrap ${
              stock === 0 ? 'text-red-600' : stock <= LOW_STOCK_LIMIT ? 'text-amber-700' : ''
            }`}
          >
            {stock === 0 ? 'Out of stock' : `${stock} left`}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: AdminProduct) => <StatusBadge status={item.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (item: AdminProduct) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <IconButton
            icon={Pencil}
            label="Edit product"
            onClick={() => navigate(`/admin/products/${item._id}/edit`)}
          />
          <IconButton icon={Trash2} label="Delete product" tone="danger" onClick={() => setProductToDelete(item)} />
        </div>
      ),
    },
  ];

  if (!category) {
    return (
      <AdminLayout title="Category">
        <BackLink to="/admin/categories">Categories</BackLink>
        <Card>
          <p className="py-10 text-center text-sm text-slate-500">
            {categories.length > 0 ? 'This category does not exist or has been deleted.' : 'Loading...'}
          </p>
        </Card>
      </AdminLayout>
    );
  }

  const query = searchQuery.trim().toLowerCase();
  const visibleProducts = products.filter(
    (p) => p.name.toLowerCase().includes(query) || p.sku?.toLowerCase().includes(query)
  );

  return (
    <AdminLayout title={category.name}>
      <BackLink to="/admin/categories">Categories</BackLink>

      <div className="space-y-4 sm:space-y-6">
        <Card>
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={category.image}
              alt={category.altText || category.name}
              className="w-16 h-16 rounded-lg object-cover bg-slate-100 shrink-0"
            />
            <div className="flex-1 min-w-40">
              <h2 className="text-base font-semibold text-slate-900">{category.name}</h2>
              <p className="text-sm text-slate-500">
                /{category.slug} · Order {category.sortOrder ?? 0}
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              Show in store
              <Switch checked={Boolean(category.isActive)} onChange={handleToggleActive} label="Show in store" />
            </div>
          </div>
        </Card>

        <StatsGrid>
          <StatsCard title="Products" value={products.length} />
          <StatsCard title="Units in stock" value={products.reduce((sum, p) => sum + (p.stock || 0), 0)} />
          <StatsCard
            title="Low stock"
            value={products.filter((p) => p.stock && p.stock <= LOW_STOCK_LIMIT).length}
            hint={`${LOW_STOCK_LIMIT} or fewer left`}
          />
          <StatsCard title="Out of stock" value={products.filter((p) => !p.stock).length} />
        </StatsGrid>

        <Card bodyClassName="" className="overflow-hidden">
          <ListToolbar
            action={
              <Button
                icon={Plus}
                onClick={() => navigate('/admin/products/create', { state: { defaultCategory: id } })}
              >
                Add product
              </Button>
            }
          >
            <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Search by name or SKU" />
          </ListToolbar>
          <DataTable
            columns={columns}
            data={visibleProducts}
            loading={loading}
            emptyMessage={products.length ? 'No products match your search.' : 'No products in this category yet.'}
            keyExtractor={(item) => item._id}
            onRowClick={(item) => navigate(`/admin/products/${item._id}`)}
          />
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title="Delete product"
        message={`Delete "${productToDelete?.name}"? This cannot be undone.`}
        loading={deleting}
        onConfirm={deleteProduct}
        onCancel={() => setProductToDelete(null)}
      />
    </AdminLayout>
  );
};

export default CategoryDetail;
