import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, RotateCw, Star, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import Select from '../../components/admin/Select';
import DataTable from '../../components/admin/DataTable';
import Pagination from '../../components/admin/Pagination';
import UserAvatar from '../../components/common/UserAvatar';
import ImageLightbox from '../../components/common/ImageLightbox';
import { useAuth } from '../../context/AuthContext';
import { API_BASE_URL } from '../../config';

interface AdminReview {
  _id: string;
  rating: number;
  title: string;
  content: string;
  images: string[];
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
  <div className="flex gap-0.5">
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
        <div className="flex items-center gap-3 min-w-[180px]">
          <UserAvatar name={r.user?.name || r.userName} src={r.user?.avatar} className="w-10 h-10 text-sm" />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">{r.userName}</p>
            <p className="text-xs text-slate-500 font-sans truncate">{r.user?.email || (r.user ? '' : 'Deleted account')}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (r: AdminReview) =>
        r.product ? (
          <div className="flex items-center gap-2.5 min-w-[160px] max-w-[220px]">
            {r.product.image && (
              <img src={r.product.image} alt="" className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0" />
            )}
            <span className="text-xs font-semibold text-slate-700 line-clamp-2">{r.product.name}</span>
          </div>
        ) : (
          <span className="text-xs text-slate-400 italic">Product deleted</span>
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
        <div className="min-w-[220px] max-w-[360px] space-y-1.5">
          {r.title && <p className="text-xs font-bold text-slate-800 line-clamp-1">{r.title}</p>}
          {r.content && <p className="text-xs text-slate-500 font-sans line-clamp-2 leading-relaxed">{r.content}</p>}
          {r.images.length > 0 && (
            <div className="flex gap-1.5 pt-0.5">
              {r.images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox({ images: r.images, index: i });
                  }}
                  className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 cursor-zoom-in hover:opacity-80"
                  title="View photo"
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
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (r: AdminReview) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.product && (
            <Link
              to={`/product/${r.product._id}`}
              target="_blank"
              onClick={(e) => e.stopPropagation()}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-transparent hover:border-slate-200/60 transition"
              title="Open product page"
            >
              <ExternalLink size={15} />
            </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="!text-rose-600 hover:!text-rose-700 hover:!bg-rose-50"
            icon={Trash2}
            title="Delete review"
            onClick={(e) => {
              e.stopPropagation();
              setPendingDelete({ ids: [r._id], label: `the review by "${r.userName}"` });
            }}
          />
        </div>
      ),
    },
  ];

  const statCards = [
    {
      label: 'Total Reviews',
      value: stats.total,
      note: 'All products',
      box: 'bg-indigo-50/70 border-indigo-200/80 text-indigo-800',
      valueClass: 'text-indigo-600',
      noteClass: 'text-indigo-500',
    },
    {
      label: 'Average Rating',
      value: stats.averageRating ? `${stats.averageRating.toFixed(1)} ★` : '—',
      note: `${stats.fiveStar} five-star reviews`,
      box: 'bg-amber-50/70 border-amber-200/80 text-amber-800',
      valueClass: 'text-amber-600',
      noteClass: 'text-amber-600',
    },
    {
      label: 'With Photos',
      value: stats.withImages,
      note: 'Customer-uploaded images',
      box: 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800',
      valueClass: 'text-emerald-600',
      noteClass: 'text-emerald-500',
    },
    {
      label: 'Low Rated (1–2★)',
      value: stats.lowRated,
      note: 'May need attention',
      box: 'bg-rose-50/70 border-rose-200/80 text-rose-800',
      valueClass: 'text-rose-600',
      noteClass: 'text-rose-500',
    },
  ];

  const totalPages = Math.max(Math.ceil(total / limit), 1);
  const firstIdx = total > 0 ? (page - 1) * limit + 1 : 0;

  return (
    <AdminLayout title="Product Reviews">
      <div className="space-y-6 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((c) => (
            <div key={c.label} className={`border p-4 rounded-2xl shadow-xs ${c.box}`}>
              <span className="text-[11px] font-bold uppercase tracking-wider block">{c.label}</span>
              <span className={`text-2xl font-extrabold font-display block mt-1.5 ${c.valueClass}`}>{c.value}</span>
              <span className={`text-[10px] font-medium mt-1 block ${c.noteClass}`}>{c.note}</span>
            </div>
          ))}
        </div>

        <Card>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Search customer, product or review text..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-11 pr-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-indigo-600/5 focus:border-indigo-500 text-slate-800 placeholder-slate-400 text-sm h-10"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="w-36">
                  <Select
                    value={ratingFilter}
                    onChange={(v) => {
                      setRatingFilter(v);
                      setPage(1);
                    }}
                    hClass="h-10"
                    options={[
                      { value: 'all', label: 'All ratings' },
                      { value: '5', label: '5 stars' },
                      { value: '4', label: '4 stars' },
                      { value: '3', label: '3 stars' },
                      { value: '2', label: '2 stars' },
                      { value: '1', label: '1 star' },
                    ]}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setWithImages((v) => !v);
                    setPage(1);
                  }}
                  className={`h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    withImages
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                  }`}
                  title="Show only reviews with photos"
                >
                  <ImageIcon size={15} /> With photos
                </button>

                <button
                  onClick={() => reload(true)}
                  disabled={reloading}
                  className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-800 transition-all cursor-pointer shadow-3xs flex items-center justify-center h-10 w-10 shrink-0"
                  title="Reload reviews"
                >
                  <RotateCw size={18} className={reloading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {selected.length > 0 && (
              <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-200">
                  {selected.length} Selected
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-indigo-400 hover:text-indigo-700 ml-0.5 cursor-pointer"
                    title="Clear selection"
                  >
                    ✕
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => setPendingDelete({ ids: selected, label: `${selected.length} selected review(s)` })}
                  className="h-10 w-10 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl flex items-center justify-center transition cursor-pointer"
                  title="Delete selected reviews"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>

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
            totalPages={totalPages}
            totalRecords={total}
            recordsPerPage={limit}
            onPageChange={setPage}
            onRecordsPerPageChange={(l) => {
              setLimit(Math.min(l, 100));
              setPage(1);
            }}
            indexOfFirstRecord={firstIdx}
            indexOfLastRecord={Math.min(page * limit, total)}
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

      {pendingDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4 border border-gray-100">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-gray-900">Delete Review{pendingDelete.ids.length > 1 ? 's' : ''}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Permanently delete {pendingDelete.label}? Its photos are removed too and the product rating is recalculated.
                This cannot be undone.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 py-2.5 px-4 bg-gray-50 hover:bg-gray-100 text-gray-700 font-semibold text-xs rounded-xl border border-gray-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default ReviewsList;
