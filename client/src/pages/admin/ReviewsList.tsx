import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, RotateCw, Star, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Thumb from '../../components/admin/Thumb';
import Button from '../../components/admin/Button';
import Select from '../../components/admin/Select';
import IconButton from '../../components/admin/IconButton';
import StatsCard, { StatsGrid } from '../../components/admin/StatsCard';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import ListToolbar from '../../components/admin/ListToolbar';
import SearchInput from '../../components/admin/SearchInput';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import UserAvatar from '../../components/common/UserAvatar';
import ImageLightbox from '../../components/common/ImageLightbox';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';
import { formatDate } from '../../util/format.util';

interface AdminReview {
  _id: string;
  rating: number;
  title: string;
  content: string;
  images?: string[];
  createdAt: string;
  userName: string;
  user: { _id: string; name: string; email?: string; avatar?: string } | null;
  product: { _id: string; name: string; image?: string } | null;
}

interface ReviewStats {
  total: number;
  averageRating: number;
  withImages: number;
  fiveStar: number;
  lowRated: number;
}

const EMPTY_STATS: ReviewStats = { total: 0, averageRating: 0, withImages: 0, fiveStar: 0, lowRated: 0 };

const Stars: React.FC<{ rating: number }> = ({ rating }) => (
  <div className="flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((s) => (
      <Star
        key={s}
        size={13}
        className={s <= rating ? 'text-amber-400' : 'text-slate-200'}
        fill="currentColor"
      />
    ))}
  </div>
);

const ReviewsList: React.FC = () => {
  const { accessToken } = useAuth();

  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [stats, setStats] = useState<ReviewStats>(EMPTY_STATS);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);

  // Filters & pagination (server-side)
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [withImages, setWithImages] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Selection & delete
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<{ ids: string[]; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Bump to refetch the current page (reload button, after deletes)
  const [reloadKey, setReloadKey] = useState(0);
  const toastOnLoadRef = useRef(false);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set('search', search);
    if (ratingFilter !== 'all') params.set('rating', ratingFilter);
    if (withImages) params.set('withImages', 'true');

    fetch(`${API_BASE_URL}/admin/reviews?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Failed to load reviews');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setReviews(data.reviews || []);
        setTotal(data.total || 0);
        setStats(data.stats || EMPTY_STATS);
        // Deleted the last rows of the last page: step back to a page that has rows
        if ((data.reviews || []).length === 0 && page > 1 && data.total > 0) {
          setPage(Math.max(data.totalPages, 1));
        }
        if (toastOnLoadRef.current) toast.success('Reviews reloaded');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('Fetch reviews error:', error);
        toast.error(error instanceof Error ? error.message : 'Failed to load reviews');
      })
      .finally(() => {
        toastOnLoadRef.current = false;
        if (cancelled) return;
        setLoading(false);
        setReloading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, page, limit, search, ratingFilter, withImages, reloadKey]);

  const reload = (withToast = false) => {
    toastOnLoadRef.current = withToast;
    if (withToast) setReloading(true);
    setReloadKey((k) => k + 1);
  };

  // Only rows visible on the current page count as selected, so a bulk delete
  // never touches reviews the admin can't see.
  const visibleIds = new Set(reviews.map((r) => r._id));
  const selected = selectedIds.filter((id) => visibleIds.has(id));

  const confirmDelete = async () => {
    if (!pendingDelete || !accessToken) return;
    setDeleting(true);
    try {
      const { ids } = pendingDelete;
      const res =
        ids.length === 1
          ? await fetch(`${API_BASE_URL}/admin/reviews/${ids[0]}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${accessToken}` },
            })
          : await fetch(`${API_BASE_URL}/admin/reviews/bulk-delete`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
              body: JSON.stringify({ reviewIds: ids }),
            });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to delete');
      toast.success(data.message || 'Review deleted');
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete review');
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const columns = [
    {
      key: 'customer',
      header: 'Customer',
      render: (r: AdminReview) => (
        <div className="flex items-center gap-3 min-w-44">
          <UserAvatar plain name={r.user?.name || r.userName} src={r.user?.avatar} className="w-9 h-9 text-xs" />
          <div className="min-w-0">
            <p className="font-medium text-slate-900 truncate">{r.userName}</p>
            <p className="text-xs text-slate-500 truncate">{r.user?.email || (r.user ? '' : 'Deleted account')}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (r: AdminReview) =>
        r.product ? (
          <div className="flex items-center gap-2.5 min-w-40 max-w-56">
            {r.product.image && (
              <Thumb src={r.product.image} className="w-9 h-9 rounded-md" />
            )}
            <span className="line-clamp-2">{r.product.name}</span>
          </div>
        ) : (
          <span className="text-slate-500">Product deleted</span>
        ),
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (r: AdminReview) => <Stars rating={r.rating} />,
    },
    {
      key: 'review',
      header: 'Review',
      render: (r: AdminReview) => (
        <div className="min-w-56 max-w-96 space-y-1">
          {r.title && <p className="font-medium text-slate-900 line-clamp-1">{r.title}</p>}
          {r.content && <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{r.content}</p>}
          {!!r.images?.length && (
            <div className="flex gap-1.5 pt-0.5">
              {r.images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox({ images: r.images || [], index: i });
                  }}
                  className="w-9 h-9 rounded-md overflow-hidden bg-slate-100 cursor-zoom-in hover:opacity-80"
                  aria-label={`View photo ${i + 1}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (r: AdminReview) => (
        <span className="whitespace-nowrap">{formatDate(r.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (r: AdminReview) => (
        <div className="flex items-center justify-end">
          {r.product && (
            <Link
              to={`/product/${r.product._id}`}
              target="_blank"
              className="inline-flex items-center justify-center w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Open product page"
              aria-label="Open product page"
            >
              <ExternalLink size={16} />
            </Link>
          )}
          <IconButton
            icon={Trash2}
            label="Delete review"
            tone="danger"
            onClick={() => setPendingDelete({ ids: [r._id], label: `the review by ${r.userName}` })}
          />
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <StatsGrid>
          <StatsCard title="Reviews" value={stats.total} />
          <StatsCard
            title="Average rating"
            value={stats.averageRating ? stats.averageRating.toFixed(1) : '—'}
            hint={`${stats.fiveStar} with 5 stars`}
          />
          <StatsCard title="With photos" value={stats.withImages} />
          <StatsCard title="Low rated" value={stats.lowRated} hint="1 or 2 stars" />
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
                  setPendingDelete({
                    ids: selected,
                    label: selected.length === 1 ? 'the selected review' : `${selected.length} selected reviews`,
                  })
                }
              >
                Delete
              </Button>
            }
          >
            <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search customer, product, text" />
            <Select
              value={ratingFilter}
              onChange={(v) => {
                setRatingFilter(v);
                setPage(1);
              }}
              className="w-36"
              ariaLabel="Rating"
              options={[
                { value: 'all', label: 'All ratings' },
                { value: '5', label: '5 stars' },
                { value: '4', label: '4 stars' },
                { value: '3', label: '3 stars' },
                { value: '2', label: '2 stars' },
                { value: '1', label: '1 star' },
              ]}
            />
            <label className="flex items-center gap-2 h-9 px-2 text-sm text-slate-600 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                className="w-4 h-4 accent-slate-900 cursor-pointer"
                checked={withImages}
                onChange={(e) => {
                  setWithImages(e.target.checked);
                  setPage(1);
                }}
              />
              With photos
            </label>
            <IconButton icon={RotateCw} label="Reload reviews" loading={reloading} onClick={() => reload(true)} />
          </ListToolbar>

          <DataTable
            columns={columns}
            data={reviews}
            loading={loading}
            emptyMessage={search || ratingFilter !== 'all' || withImages ? 'No reviews match these filters.' : 'No product reviews yet.'}
            selectable
            selectedKeys={selected}
            onSelectAll={(checked) => setSelectedIds(checked ? reviews.map((r) => r._id) : [])}
            onSelectRow={(key, checked) =>
              setSelectedIds((prev) => (checked ? [...prev, key] : prev.filter((id) => id !== key)))
            }
            keyExtractor={(r) => r._id}
          />

          <Pagination
            currentPage={page}
            totalRecords={total}
            recordsPerPage={limit}
            onPageChange={setPage}
            onRecordsPerPageChange={setLimit}
          />
        </Card>
      </div>

      {lightbox && (
        <ImageLightbox
          images={lightbox.images}
          index={lightbox.index}
          onIndexChange={(index) => setLightbox((lb) => (lb ? { ...lb, index } : lb))}
          onClose={() => setLightbox(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete && pendingDelete.ids.length > 1 ? 'Delete reviews' : 'Delete review'}
        message={`Delete ${pendingDelete?.label}? The photos are removed too and the product rating is updated. This cannot be undone.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AdminLayout>
  );
};

export default ReviewsList;
