import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Copy, Minus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Thumb from '../../components/admin/Thumb';
import Button from '../../components/admin/Button';
import IconButton from '../../components/admin/IconButton';
import StatsCard, { StatsGrid } from '../../components/admin/StatsCard';
import StatusBadge from '../../components/admin/StatusBadge';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import ListToolbar from '../../components/admin/ListToolbar';
import SearchInput from '../../components/admin/SearchInput';
import Select from '../../components/admin/Select';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL, LOW_STOCK_LIMIT } from '../../config';
import { fetchAdminProducts, categoryName } from '../../services/adminProducts';
import type { AdminProduct } from '../../services/adminProducts';
import { formatPrice } from '../../util/format.util';

const ProductsList: React.FC = () => {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(15);

  const [productToDelete, setProductToDelete] = useState<AdminProduct | null>(null);
  const [productToCopy, setProductToCopy] = useState<AdminProduct | null>(null);
  const [productToStock, setProductToStock] = useState<AdminProduct | null>(null);
  const [newStock, setNewStock] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    fetchAdminProducts(accessToken)
      .then((all) => !cancelled && setProducts(all))
      .catch((error) => {
        console.error('Error fetching products:', error);
        if (!cancelled) toast.error('Failed to load products');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  /** Calls the API and shows its message; returns the answer, or null when it failed. */
  const request = async (path: string, options: RequestInit, failMessage: string) => {
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/products/${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.message || failMessage);
        return null;
      }
      return data;
    } catch (error) {
      console.error(failMessage, error);
      toast.error(failMessage);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const saveStock = async () => {
    if (!productToStock) return;
    const stock = Number(newStock);
    if (newStock.trim() === '' || !Number.isInteger(stock) || stock < 0) {
      toast.error('Stock must be 0 or a whole number above it.');
      return;
    }
    const { _id } = productToStock;
    const data = await request(
      `${_id}/stock`,
      { method: 'PATCH', body: JSON.stringify({ stock }) },
      'Failed to update stock'
    );
    if (!data) return;
    toast.success(data.message || 'Stock updated');
    setProducts((prev) => prev.map((p) => (p._id === _id ? { ...p, stock } : p)));
    setProductToStock(null);
  };

  const copyProduct = async () => {
    if (!productToCopy) return;
    const data = await request(`${productToCopy._id}/copy`, { method: 'POST' }, 'Failed to copy product');
    if (data) {
      toast.success(data.message || 'Product copied');
      setProducts((prev) => [data.product, ...prev]);
    }
    setProductToCopy(null);
  };

  const deleteProduct = async () => {
    if (!productToDelete) return;
    const { _id } = productToDelete;
    if (await request(_id, { method: 'DELETE' }, 'Failed to delete product')) {
      toast.success('Product deleted');
      setProducts((prev) => prev.filter((p) => p._id !== _id));
    }
    setProductToDelete(null);
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) =>
      (selectedCategory === 'all' || categoryName(product) === selectedCategory) &&
      (product.name.toLowerCase().includes(query) || product.sku?.toLowerCase().includes(query))
  );

  // Deleting the last rows of the last page steps back to a page that has rows
  const lastPage = Math.max(1, Math.ceil(filteredProducts.length / recordsPerPage));
  const page = Math.min(currentPage, lastPage);
  const visibleProducts = filteredProducts.slice((page - 1) * recordsPerPage, page * recordsPerPage);

  const categories = [...new Set(products.map(categoryName))].filter(Boolean).sort();
  const outOfStock = products.filter((p) => !p.stock).length;
  const lowStock = products.filter((p) => p.stock && p.stock <= LOW_STOCK_LIMIT).length;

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
      key: 'category',
      header: 'Category',
      render: (item: AdminProduct) => <span className="whitespace-nowrap">{categoryName(item) || '—'}</span>,
    },
    {
      key: 'price',
      header: 'Price',
      render: (item: AdminProduct) => formatPrice(item.price),
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (item: AdminProduct) => {
        const stock = item.stock ?? 0;
        return (
          <button
            type="button"
            title="Change stock"
            aria-label={`Change stock of ${item.name}, now ${stock}`}
            onClick={(e) => {
              e.stopPropagation();
              setNewStock(String(stock));
              setProductToStock(item);
            }}
            className={`inline-flex items-center gap-1.5 -mx-2 px-2 h-8 pointer-coarse:h-10 rounded-lg whitespace-nowrap hover:bg-slate-100 cursor-pointer ${
              stock === 0 ? 'text-red-600' : stock <= LOW_STOCK_LIMIT ? 'text-amber-700' : 'text-slate-700'
            }`}
          >
            {stock === 0 ? 'Out of stock' : `${stock} left`}
            <Pencil size={12} className="text-slate-400" />
          </button>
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
          <IconButton icon={Copy} label="Copy product" onClick={() => setProductToCopy(item)} />
          <IconButton icon={Trash2} label="Delete product" tone="danger" onClick={() => setProductToDelete(item)} />
        </div>
      ),
    },
  ];

  const stepStock = (by: number) => setNewStock((v) => String(Math.max(0, (parseInt(v, 10) || 0) + by)));

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <StatsGrid>
          <StatsCard title="All products" value={products.length} />
          <StatsCard title="Active" value={products.filter((p) => p.status === 'active').length} />
          <StatsCard title="Low stock" value={lowStock} hint={`${LOW_STOCK_LIMIT} or fewer left`} />
          <StatsCard title="Out of stock" value={outOfStock} />
        </StatsGrid>

        <Card bodyClassName="" className="overflow-hidden">
          <ListToolbar
            action={
              <Button icon={Plus} onClick={() => navigate('/admin/products/create')}>
                Add product
              </Button>
            }
          >
            <SearchInput
              value={searchQuery}
              onChange={(value) => {
                setSearchQuery(value);
                setCurrentPage(1);
              }}
              placeholder="Search by name or SKU"
            />
            <Select
              value={selectedCategory}
              onChange={(value) => {
                setSelectedCategory(value);
                setCurrentPage(1);
              }}
              className="w-44"
              ariaLabel="Category"
              options={[
                { value: 'all', label: 'All categories' },
                ...categories.map((name) => ({ value: name, label: name })),
              ]}
            />
          </ListToolbar>

          <DataTable
            columns={columns}
            data={visibleProducts}
            loading={loading}
            emptyMessage={products.length ? 'No products match your search.' : 'No products yet.'}
            keyExtractor={(item) => item._id}
            onRowClick={(item) => navigate(`/admin/products/${item._id}`)}
          />

          <Pagination
            currentPage={page}
            totalRecords={filteredProducts.length}
            recordsPerPage={recordsPerPage}
            onPageChange={setCurrentPage}
            onRecordsPerPageChange={setRecordsPerPage}
          />
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title="Delete product"
        message={`Delete "${productToDelete?.name}"? This cannot be undone.`}
        loading={saving}
        onConfirm={deleteProduct}
        onCancel={() => setProductToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(productToCopy)}
        title="Copy product"
        message={`Make a copy of "${productToCopy?.name}"? The copy stays hidden in the store until you make it active.`}
        confirmLabel="Copy"
        tone="primary"
        loading={saving}
        onConfirm={copyProduct}
        onCancel={() => setProductToCopy(null)}
      />

      <Modal
        open={Boolean(productToStock)}
        onClose={() => setProductToStock(null)}
        title="Change stock"
        width="max-w-sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setProductToStock(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveStock} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveStock();
          }}
        >
          <label htmlFor="new-stock" className="block text-sm text-slate-600 mb-2">
            Units of <span className="font-medium text-slate-900">{productToStock?.name}</span>
          </label>
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={Minus} aria-label="One less" onClick={() => stepStock(-1)} />
            <input
              id="new-stock"
              type="number"
              min="0"
              step="1"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              className="flex-1 min-w-0 text-center"
              autoFocus
            />
            <Button variant="secondary" icon={Plus} aria-label="One more" onClick={() => stepStock(1)} />
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};

export default ProductsList;
