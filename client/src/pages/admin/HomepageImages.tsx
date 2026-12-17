import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronDown, Check, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import Field from '../../components/admin/Field';
import ImageUpload from '../../components/admin/ImageUpload';
import SearchInput from '../../components/admin/SearchInput';
import StatusBadge from '../../components/admin/StatusBadge';
import Thumb from '../../components/admin/Thumb';
import SaveBar from '../../components/admin/SaveBar';
import { PageLoading, PageMessage } from '../../components/admin/PageState';
import BannerSetManager from '../../components/admin/BannerSetManager';
import type { SelectGroup } from '../../components/admin/Select';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import { deleteMedia } from '../../services/media';
import { compressImage } from '../../util/image.util';
import { resolveBannerLink } from '../../util/banner.util';
import { formatPrice } from '../../util/format.util';
import type { AppSettings } from '../../types';

type AboutField = 'aboutMain' | 'aboutSecondary';

const ABOUT_PHOTOS: { field: AboutField; label: string; hint: string }[] = [
  { field: 'aboutMain', label: 'Main photo', hint: 'Large photo of the About section.' },
  { field: 'aboutSecondary', label: 'Small photo', hint: 'Sits over the bottom left corner of the main photo.' },
];

const HomepageImages: React.FC = () => {
  const { accessToken } = useAuth();
  const { updateLocalSettings, products, categories } = useStore();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [homepageImages, setHomepageImages] = useState<AppSettings['homepageImages']>();
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Banner sets (desktop + optional phone-only set) for the homepage and /shop
  const [banners, setBanners] = useState<string[]>([]);
  const [mobileBanners, setMobileBanners] = useState<string[]>([]);
  const [shopBanners, setShopBanners] = useState<string[]>([]);
  const [shopMobileBanners, setShopMobileBanners] = useState<string[]>([]);
  // Click link of every banner above, keyed by banner image URL
  const [bannerLinks, setBannerLinks] = useState<Record<string, string>>({});

  const changeBannerLink = (imageUrl: string, link: string) =>
    setBannerLinks((prev) => ({ ...prev, [imageUrl]: link }));

  const bannerLinkGroups: SelectGroup[] = useMemo(
    () =>
      [
        {
          label: 'Pages',
          options: [
            { label: 'All products (Shop)', value: '/shop' },
            { label: 'Homepage', value: '/' },
          ],
        },
        {
          label: 'Categories',
          options: categories
            .filter((c) => c.isActive)
            .map((c) => ({ label: c.name, value: `/shop?category=${encodeURIComponent(c.slug || c.name)}` })),
        },
        {
          label: 'Products',
          options: products.map((p) => ({ label: p.name, value: `/product/${p.id}` })),
        },
      ].filter((group) => group.options.length > 0),
    [categories, products]
  );

  // Custom product dropdown state
  const [spotlightProductId, setSpotlightProductId] = useState<string>('');
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [images, setImages] = useState({
    aboutMain: '',
    aboutSecondary: '',
  });

  const closeProductDropdown = () => {
    setIsProductDropdownOpen(false);
    setProductSearch('');
  };

  const chooseSpotlight = (productId: string) => {
    setSpotlightProductId(productId);
    closeProductDropdown();
  };

  // Handle outside click for product dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsProductDropdownOpen(false);
        setProductSearch('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Fill the form once, from the server: the copy kept in the browser may be out
  // of date, and refilling later would throw away changes made in the meantime
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/settings`, {
          headers: { 'Authorization': `Bearer ${accessToken}` },
        });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const saved: AppSettings = (await response.json()).settings;
        if (cancelled) return;

        setImages({
          aboutMain: saved.homepageImages?.about?.main || 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?q=80&w=800&auto=format&fit=crop',
          aboutSecondary: saved.homepageImages?.about?.secondary || 'https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?q=80&w=600&auto=format&fit=crop',
        });
        setBanners((saved.banners || []).filter(Boolean));
        setMobileBanners(saved.mobileBanners || []);
        setShopBanners(saved.shopBanners?.length ? saved.shopBanners : saved.shopBanner ? [saved.shopBanner] : []);
        setShopMobileBanners(saved.shopMobileBanners || []);
        setBannerLinks(Object.fromEntries((saved.bannerLinks || []).map(({ image, link }) => [image, link])));
        setSpotlightProductId(saved.homepageImages?.spotlightProductId || '');
        setHomepageImages(saved.homepageImages);
        setLoading(false);
      } catch (error) {
        console.error('Error loading homepage settings:', error);
        if (!cancelled) setLoadFailed(true);
      }
    };
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const handleImageUpload = async (file: File, field: AboutField) => {
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Only JPG, JPEG, PNG, and WEBP image uploads are supported.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image must be less than 8MB.');
      return;
    }

    setUploadingField(field);

    try {
      const optimizedFile = await compressImage(file, 1600, 0.85);
      const uploadFormData = new FormData();
      uploadFormData.append('image', optimizedFile);

      const response = await fetch(`${API_BASE_URL}/admin/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
        body: uploadFormData,
      });

      if (response.ok) {
        const data = await response.json();
        await deleteMedia(images[field], accessToken);
        setImages((prev) => ({ ...prev, [field]: data.url }));
        toast.success('Photo uploaded. Click "Save changes" to publish.');
      } else {
        const err = await response.json();
        toast.error(err.message || 'Image upload failed.');
      }
    } catch (error) {
      console.error('Image Upload Error:', error);
      toast.error('Image upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async () => {
    if (!accessToken) return;

    const usedBanners = Array.from(new Set([...banners, ...mobileBanners, ...shopBanners, ...shopMobileBanners]));
    if (usedBanners.some((url) => bannerLinks[url]?.trim() && !resolveBannerLink(bannerLinks[url]))) {
      toast.error('One of the banner links is not valid. Fix it before saving.');
      return;
    }
    const linksToSave = usedBanners.flatMap((image) => {
      const target = resolveBannerLink(bannerLinks[image]);
      return target ? [{ image, link: target.href }] : [];
    });

    setSaving(true);
    try {
      // Only what this page edits; everything else stays as it is on the server
      const payload = {
        shopBanner: shopBanners[0] || '',
        shopBanners,
        shopMobileBanners,
        homepageImages: {
          ...homepageImages,
          spotlightProductId: spotlightProductId,
          about: {
            main: images.aboutMain,
            secondary: images.aboutSecondary,
          },
        },
        banners,
        mobileBanners,
        bannerLinks: linksToSave,
      };

      const response = await fetch(`${API_BASE_URL}/admin/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = await response.json();
        updateLocalSettings(data.settings);
        toast.success('Changes saved');
      } else {
        toast.error('Failed to save the changes.');
      }
    } catch (error) {
      console.error('Error updating homepage settings:', error);
      toast.error('Failed to save the changes.');
    } finally {
      setSaving(false);
    }
  };

  // Find currently featured product (or automatic fallback)
  const currentlyFeaturedProduct = spotlightProductId
    ? products.find((p) => String(p.id) === String(spotlightProductId) || (p._id && String(p._id) === String(spotlightProductId)))
    : products.find((p) => p.isBestSeller) || products[0];

  // Filter products for the custom search dropdown
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(productSearch.toLowerCase()))
  );

  if (loading) {
    return (
      <AdminLayout>
        {loadFailed ? (
          <PageMessage>Homepage settings could not be loaded. Please refresh the page.</PageMessage>
        ) : (
          <PageLoading />
        )}
      </AdminLayout>
    );
  }

  const optionClass = (selected: boolean) =>
    `w-full p-2 rounded-lg flex items-center gap-3 text-left text-sm transition-colors cursor-pointer ${
      selected ? 'bg-slate-100' : 'hover:bg-slate-50'
    }`;

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <Card title="Homepage banners" subtitle="Slides at the top of the homepage">
          <BannerSetManager
            desktop={banners}
            mobile={mobileBanners}
            onDesktopChange={setBanners}
            onMobileChange={setMobileBanners}
            links={bannerLinks}
            onLinkChange={changeBannerLink}
            linkGroups={bannerLinkGroups}
            folder="CosmeGlow/home-banners"
            accessToken={accessToken}
          />
        </Card>

        <Card title="Shop page banners" subtitle="Slides at the top of the shop page">
          <BannerSetManager
            desktop={shopBanners}
            mobile={shopMobileBanners}
            onDesktopChange={setShopBanners}
            onMobileChange={setShopMobileBanners}
            links={bannerLinks}
            onLinkChange={changeBannerLink}
            linkGroups={bannerLinkGroups}
            folder="CosmeGlow/shop-banners"
            accessToken={accessToken}
          />
        </Card>

        <Card title="Spotlight product" subtitle="Shown on the homepage right under the banners">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <Field label="Product" hint="Automatic always shows the newest best seller.">
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => (isProductDropdownOpen ? closeProductDropdown() : setIsProductDropdownOpen(true))}
                  aria-label="Choose the spotlight product"
                  aria-haspopup="listbox"
                  aria-expanded={isProductDropdownOpen}
                  className="w-full h-9 pointer-coarse:h-11 px-3 bg-white border border-slate-200 hover:border-slate-300 rounded-lg flex items-center gap-2 text-left text-sm text-slate-900 cursor-pointer"
                >
                  <span className="flex-1 min-w-0 truncate">
                    {spotlightProductId ? currentlyFeaturedProduct?.name || 'Product not found, choose another' : 'Automatic'}
                  </span>
                  <ChevronDown size={16} className="text-slate-500 shrink-0" />
                </button>

                {isProductDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                    <div
                      className="p-2 border-b border-slate-100"
                      onKeyDown={(e) => e.key === 'Escape' && closeProductDropdown()}
                    >
                      <SearchInput
                        value={productSearch}
                        onChange={setProductSearch}
                        placeholder="Search products"
                        className="w-full"
                      />
                    </div>
                    <div className="max-h-72 overflow-y-auto overscroll-contain p-1.5" role="listbox" aria-label="Products">
                      <button
                        type="button"
                        role="option"
                        aria-selected={!spotlightProductId}
                        onClick={() => chooseSpotlight('')}
                        className={optionClass(!spotlightProductId)}
                      >
                        <span className="w-8 h-8 rounded-md bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                          <Sparkles size={16} />
                        </span>
                        <span className="flex-1 min-w-0 text-slate-900 truncate">
                          Automatic <span className="text-slate-500">(newest best seller)</span>
                        </span>
                        {!spotlightProductId && <Check size={16} className="text-slate-900 shrink-0" />}
                      </button>
                      {filteredProducts.map((p) => {
                        const selected =
                          String(spotlightProductId) === String(p.id) ||
                          (!!p._id && String(spotlightProductId) === String(p._id));
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => chooseSpotlight(p.id)}
                            className={optionClass(selected)}
                          >
                            <Thumb src={p.image} className="w-8 h-8 rounded-md" />
                            <span className="flex-1 min-w-0 truncate text-slate-900">{p.name}</span>
                            <span className="text-slate-500 shrink-0">{formatPrice(p.price)}</span>
                            {selected && <Check size={16} className="text-slate-900 shrink-0" />}
                          </button>
                        );
                      })}
                      {filteredProducts.length === 0 && (
                        <p className="px-3 py-6 text-center text-sm text-slate-500">No products found.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Field>

            {currentlyFeaturedProduct ? (
              <div className="flex items-center gap-4 p-3 border border-slate-200 rounded-lg">
                <Thumb
                  src={currentlyFeaturedProduct.image}
                  alt={currentlyFeaturedProduct.name}
                  className="w-20 h-20 rounded-lg"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-slate-900 break-words">{currentlyFeaturedProduct.name}</p>
                  <p className="text-sm text-slate-600">
                    {formatPrice(currentlyFeaturedProduct.price)}
                    {!!currentlyFeaturedProduct.oldPrice &&
                      currentlyFeaturedProduct.oldPrice > currentlyFeaturedProduct.price && (
                        <span className="ml-2 text-slate-500 line-through">
                          {formatPrice(currentlyFeaturedProduct.oldPrice)}
                        </span>
                      )}
                  </p>
                  {currentlyFeaturedProduct.stock !== undefined && currentlyFeaturedProduct.stock <= 0 && (
                    <StatusBadge status="Out of stock" label="Out of stock, customers cannot buy it" />
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">There are no products in the store yet.</p>
            )}
          </div>
        </Card>

        <Card title="About section photos">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {ABOUT_PHOTOS.map(({ field, label, hint }) => (
              <Field key={field} label={label} hint={hint}>
                <ImageUpload
                  label={label.toLowerCase()}
                  value={images[field]}
                  onFile={(file) => handleImageUpload(file, field)}
                  uploading={uploadingField === field}
                  shape="aspect-[4/3]"
                  fit="object-cover"
                />
                <input
                  type="text"
                  aria-label={`${label} link`}
                  value={images[field]}
                  onChange={(e) => setImages((prev) => ({ ...prev, [field]: e.target.value }))}
                  placeholder="Or paste a picture link"
                  className="w-full mt-2"
                />
              </Field>
            ))}
          </div>
        </Card>
      </div>

      <SaveBar>
        <Button onClick={handleSave} loading={saving} disabled={!!uploadingField}>
          Save changes
        </Button>
      </SaveBar>
    </AdminLayout>
  );
};

export default HomepageImages;
