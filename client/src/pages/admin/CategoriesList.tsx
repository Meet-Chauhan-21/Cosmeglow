import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Upload, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Thumb from '../../components/admin/Thumb';
import Button from '../../components/admin/Button';
import IconButton from '../../components/admin/IconButton';
import DataTable from '../../components/admin/DataTable';
import ListToolbar from '../../components/admin/ListToolbar';
import SearchInput from '../../components/admin/SearchInput';
import Select from '../../components/admin/Select';
import Switch from '../../components/admin/Switch';
import RequiredMark from '../../components/common/RequiredMark';
import Modal from '../../components/admin/Modal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import { deleteMedia } from '../../services/media';
import type { Category } from '../../types';

type SortBy = 'sortOrder' | 'name' | 'newest';

const EMPTY_FORM = { name: '', slug: '', image: '', altText: '', isActive: true, sortOrder: 0 };

const idOf = (category: Category) => category.id || category._id || '';

const CategoriesList: React.FC = () => {
  const { accessToken } = useAuth();
  const { categories, categoriesLoading, refreshCategories } = useStore();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('sortOrder');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null); // null means adding
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);

  useEffect(() => {
    refreshCategories();
  }, []);

  const handleNameChange = (nameVal: string) => {
    const slugVal = nameVal
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    setFormData((prev) => ({
      ...prev,
      name: nameVal,
      slug: slugVal,
    }));
  };

  const handleAddTrigger = () => {
    setEditingCategory(null);
    setFormData(EMPTY_FORM);
    setFormOpen(true);
  };

  const handleEditTrigger = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      slug: category.slug,
      image: category.image,
      altText: category.altText || '',
      isActive: Boolean(category.isActive),
      sortOrder: category.sortOrder || 0,
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Only JPG, JPEG, PNG, and WEBP images are supported.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Cover image must be less than 5MB.');
      return;
    }

    setUploading(true);
    const uploadFormData = new FormData();
    uploadFormData.append('image', file);
    uploadFormData.append('folder', 'CosmeGlow/categories');

    try {
      const response = await fetch(`${API_BASE_URL}/admin/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
        body: uploadFormData,
      });

      if (response.ok) {
        const data = await response.json();
        deleteMedia(formData.image, accessToken);
        setFormData((prev) => ({ ...prev, image: data.url }));
        toast.success('Image uploaded');
      } else {
        const err = await response.json();
        toast.error(err.message || 'Image upload failed.');
      }
    } catch (error) {
      console.error('Image Upload Error:', error);
      toast.error('Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleActive = async (category: Category) => {
    const newStatus = !category.isActive;
    try {
      const response = await fetch(`${API_BASE_URL}/admin/categories/${idOf(category)}`, {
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
        const err = await response.json();
        toast.error(err.message || 'Failed to toggle status.');
      }
    } catch (error) {
      console.error('Error toggling status:', error);
      toast.error('Failed to toggle status.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.image) {
      toast.error('Name and image are required.');
      return;
    }

    setSaving(true);
    try {
      const method = editingCategory ? 'PUT' : 'POST';
      const url = editingCategory
        ? `${API_BASE_URL}/admin/categories/${idOf(editingCategory)}`
        : `${API_BASE_URL}/admin/categories`;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success(editingCategory ? 'Category saved' : 'Category added');
        setFormOpen(false);
        await refreshCategories();
      } else {
        const err = await response.json();
        toast.error(err.message || 'Failed to save category');
      }
    } catch (error) {
      console.error('Error saving category:', error);
      toast.error('Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!categoryToDelete) return;
    setSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/categories/${idOf(categoryToDelete)}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (response.ok) {
        toast.success('Category deleted');
        await refreshCategories();
      } else {
        const err = await response.json();
        toast.error(err.message || 'Failed to delete category.');
      }
    } catch (error) {
      console.error('Error deleting category:', error);
      toast.error('Failed to delete category.');
    } finally {
      setSaving(false);
      setCategoryToDelete(null);
    }
  };

  const query = searchQuery.trim().toLowerCase();
  const visibleCategories = categories
    .filter((cat) => cat.name.toLowerCase().includes(query) || cat.slug.toLowerCase().includes(query))
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'newest') return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      return (a.sortOrder || 0) - (b.sortOrder || 0);
    });

  const columns = [
    {
      key: 'name',
      header: 'Category',
      render: (item: Category) => (
        <div className="flex items-center gap-3 min-w-48">
          <Thumb src={item.image} />
          <div className="min-w-0">
            <p className="font-medium text-slate-900">{item.name}</p>
            <p className="text-xs text-slate-500">/{item.slug}</p>
          </div>
        </div>
      ),
    },
    { key: 'count', header: 'Products', render: (item: Category) => item.count || 0 },
    { key: 'sortOrder', header: 'Order', render: (item: Category) => item.sortOrder ?? 0 },
    {
      key: 'isActive',
      header: 'Show in store',
      render: (item: Category) => (
        <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={Boolean(item.isActive)}
            onChange={() => handleToggleActive(item)}
            label={`Show ${item.name} in the store`}
          />
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (item: Category) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <IconButton icon={Pencil} label="Edit category" onClick={() => handleEditTrigger(item)} />
          <IconButton icon={Trash2} label="Delete category" tone="danger" onClick={() => setCategoryToDelete(item)} />
        </div>
      ),
    },
  ];

  const imageInput = (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) handleImageUpload(file);
        e.target.value = '';
      }}
    />
  );

  return (
    <AdminLayout>
      <Card bodyClassName="" className="overflow-hidden">
        <ListToolbar
          action={
            <Button icon={Plus} onClick={handleAddTrigger}>
              Add category
            </Button>
          }
        >
          <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Search categories" />
          <Select
            value={sortBy}
            onChange={(value) => setSortBy(value as SortBy)}
            className="w-44"
            ariaLabel="Sort by"
            options={[
              { value: 'sortOrder', label: 'Store order' },
              { value: 'name', label: 'Name' },
              { value: 'newest', label: 'Newest first' },
            ]}
          />
        </ListToolbar>

        <DataTable
          columns={columns}
          data={visibleCategories}
          loading={categoriesLoading && categories.length === 0}
          emptyMessage={categories.length ? 'No categories match your search.' : 'No categories yet.'}
          keyExtractor={idOf}
          onRowClick={(item) => navigate(`/admin/categories/${idOf(item)}`)}
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCategory ? 'Edit category' : 'Add category'}
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="category-form" loading={saving} disabled={uploading}>
              {editingCategory ? 'Save' : 'Add category'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="category-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Name <RequiredMark />
            </label>
            <input
              id="category-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Lip Balms"
              required
              className="w-full"
            />
            {formData.slug && <p className="mt-1 text-xs text-slate-500">Link: /{formData.slug}</p>}
          </div>

          <div>
            <p className="text-sm font-medium text-slate-700 mb-1.5">
              Image <RequiredMark />
            </p>
            {formData.image ? (
              <div className="flex items-center gap-3">
                <img src={formData.image} alt="Category" className="w-20 h-20 rounded-lg object-cover bg-slate-100" />
                <label className="inline-flex items-center gap-1.5 h-9 pointer-coarse:h-11 px-3.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer focus-within:outline-2 focus-within:outline-slate-500">
                  {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  Change image
                  {imageInput}
                </label>
                <IconButton
                  icon={Trash2}
                  label="Remove image"
                  tone="danger"
                  disabled={uploading}
                  onClick={async () => {
                    await deleteMedia(formData.image, accessToken);
                    setFormData((prev) => ({ ...prev, image: '' }));
                  }}
                />
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-1 h-28 rounded-lg border border-dashed border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer focus-within:outline-2 focus-within:outline-slate-500">
                {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                {uploading ? 'Uploading...' : 'Upload image'}
                <span className="text-xs font-normal text-slate-500">JPG, PNG or WEBP, up to 5 MB</span>
                {imageInput}
              </label>
            )}
          </div>

          <div>
            <label htmlFor="category-alt" className="block text-sm font-medium text-slate-700 mb-1.5">
              Image description (for Google)
            </label>
            <input
              id="category-alt"
              type="text"
              value={formData.altText}
              onChange={(e) => setFormData({ ...formData, altText: e.target.value })}
              placeholder="What the image shows"
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="category-order" className="block text-sm font-medium text-slate-700 mb-1.5">
              Order in the store
            </label>
            <input
              id="category-order"
              type="number"
              min={0}
              value={formData.sortOrder}
              onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value, 10) || 0 })}
              className="w-full"
            />
            <p className="mt-1 text-xs text-slate-500">Smaller numbers come first.</p>
          </div>

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-slate-700">Show in store</p>
            <Switch
              checked={formData.isActive}
              onChange={(isActive) => setFormData({ ...formData, isActive })}
              label="Show in store"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Delete category"
        message={`Delete "${categoryToDelete?.name}"? Its products stay, but they will have no category.`}
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setCategoryToDelete(null)}
      />
    </AdminLayout>
  );
};

export default CategoriesList;
