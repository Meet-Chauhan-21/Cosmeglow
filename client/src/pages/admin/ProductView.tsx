import React, { useEffect, useState } from 'react';
import { Pencil, ExternalLink } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import BackLink from '../../components/admin/BackLink';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import DetailList from '../../components/admin/DetailList';
import StatusBadge from '../../components/admin/StatusBadge';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import { useAuth } from '../../context/AuthContext';
import { LOW_STOCK_LIMIT } from '../../config';
import { fetchPublicProductById } from '../../services/products';
import { formatPrice } from '../../util/format.util';
import { VideoPlayer } from '../../util/video.util';
import type { Product } from '../../types';

const ProductView: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');

  useEffect(() => {
    if (!id || !accessToken) return;

    const loadProduct = async () => {
      try {
        const data = await fetchPublicProductById(id);
        setProduct(data);
        if (data) {
          setActiveImage(data.image || '');
        }
      } catch (error) {
        console.error('Error loading product:', error);
      } finally {
        setLoading(false);
      }
    };

    loadProduct();
  }, [id, accessToken]);

  if (loading || !product) {
    return (
      <AdminLayout title="Product">
        <BackLink to="/admin/products">Products</BackLink>
        {loading ? <PageLoading /> : <PageMessage>This product does not exist or has been deleted.</PageMessage>}
      </AdminLayout>
    );
  }

  const allImages = [...new Set([product.image, product.hoverImage, ...(product.images || [])])].filter(Boolean);
  const stock = product.stock ?? 0;
  const stockLabel = stock <= 0 ? 'Out of stock' : stock <= LOW_STOCK_LIMIT ? 'Low stock' : 'In stock';
  const points = Array.isArray(product.whyLoveIt) ? product.whyLoveIt : [];
  const banners = product.descriptionBanners || [];

  /** Text sections; empty ones are left out */
  const sections: [string, string | undefined][] = [
    ['Description', product.description],
    ["Why you'll love it", points.map((point) => `• ${point}`).join('\n')],
    ['How to use', product.directionOfUse],
    ['Ingredients', (product.ingredients || []).join(', ')],
    ['Additional information', product.additionalInfo],
  ];

  return (
    <AdminLayout title={product.name}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4 sm:mb-6">
        <BackLink to="/admin/products" className="">
          Products
        </BackLink>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={ExternalLink}
            onClick={() => window.open(`/product/${product.id}`, '_blank', 'noopener')}
          >
            View in store
          </Button>
          <Button icon={Pencil} onClick={() => navigate(`/admin/products/${product.id}/edit`)}>
            Edit
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          <Card title="Photos">
            <img
              src={activeImage || product.image}
              alt={product.name}
              className="w-full aspect-square object-contain rounded-lg bg-slate-50"
            />
            {allImages.length > 1 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {allImages.map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    onClick={() => setActiveImage(image)}
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={activeImage === image}
                    className={`w-14 h-14 rounded-lg overflow-hidden bg-slate-50 border-2 cursor-pointer ${
                      activeImage === image ? 'border-slate-900' : 'border-transparent hover:border-slate-300'
                    }`}
                  >
                    <img src={image} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </Card>

          {product.video && (
            <Card title="Video">
              <div className="w-full aspect-video rounded-lg overflow-hidden bg-black">
                <VideoPlayer
                  url={product.video}
                  className="w-full h-full border-0 object-contain bg-black"
                  controls={true}
                  autoPlay={false}
                  muted={true}
                  title="Product Video"
                />
              </div>
            </Card>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4 sm:space-y-6 min-w-0">
          <Card title="Details">
            <DetailList
              rows={[
                ['Status', <StatusBadge key="status" status={product.status || 'active'} />],
                [
                  'Price',
                  <span key="price">
                    {formatPrice(product.price)}
                    {Boolean(product.oldPrice) && (
                      <span className="ml-2 text-slate-500 line-through">{formatPrice(product.oldPrice)}</span>
                    )}
                  </span>,
                ],
                ['Discount', product.discount ? `${product.discount}%` : ''],
                [
                  'Stock',
                  <span key="stock" className="inline-flex items-center gap-2">
                    {stock} units <StatusBadge status={stockLabel} />
                  </span>,
                ],
                ['Category', product.category || '—'],
                ['SKU', product.sku || '—'],
                ['Size', product.volume],
                [
                  'Rating',
                  product.reviewsCount
                    ? `${Number(product.rating).toFixed(1)} of 5 (${product.reviewsCount} reviews)`
                    : 'No reviews yet',
                ],
                [
                  'Labels',
                  [product.isBestSeller && 'Best seller', product.isNewArrival && 'New arrival']
                    .filter(Boolean)
                    .join(', '),
                ],
              ]}
            />
          </Card>

          <Card title="Product page text" bodyClassName="px-4 sm:px-5 divide-y divide-slate-100">
            {sections
              .filter(([, text]) => text)
              .map(([heading, text]) => (
                <div key={heading} className="py-4">
                  <h4 className="text-sm font-medium text-slate-900 mb-1">{heading}</h4>
                  <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{text}</p>
                </div>
              ))}
          </Card>

          {banners.length > 0 && (
            <Card title="Description banners">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {banners.map((banner, index) => (
                  <img
                    key={banner}
                    src={banner}
                    alt={`Banner ${index + 1}`}
                    className="w-full aspect-video object-cover rounded-lg bg-slate-50"
                  />
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default ProductView;
