import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Save,
  Image,
  Upload,
  RefreshCw,
  Package,
  ChevronDown,
  Search,
  Check,
  Sparkles,
  ShoppingBag,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '../../components/admin/AdminLayout';
import Card from '../../components/admin/Card';
import Button from '../../components/admin/Button';
import BannerSetManager, { type BannerLinkGroup } from '../../components/admin/BannerSetManager';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import { deleteMedia } from '../../services/media';
import { compressImage } from '../../util/image.util';
import { resolveBannerLink } from '../../util/banner.util';
import type { AppSettings } from '../../types';

const formatINR = (value: number) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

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

  const bannerLinkGroups: BannerLinkGroup[] = useMemo(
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

  const handleImageUpload = async (file: File, field: 'aboutMain' | 'aboutSecondary') => {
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
        toast.success(`About Section image uploaded successfully!`);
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
        toast.success('Homepage settings updated successfully!');
      } else {
        toast.error('Failed to update homepage settings.');
      }
    } catch (error) {
      console.error('Error updating homepage settings:', error);
      toast.error('Failed to update homepage settings.');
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
      <AdminLayout title="Homepage Content">
        <div className="flex items-center justify-center min-h-[400px]">
          {loadFailed ? (
            <p className="text-sm text-slate-500">Homepage settings could not be loaded. Please refresh the page.</p>
          ) : (
            <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          )}
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Homepage Images & Content">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">Homepage Layout & Media</h2>
            <p className="text-xs text-slate-400 mt-0.5">Configure the slider banner, spotlight product under banner, and about section visuals.</p>
          </div>
          <Button icon={Save} size="sm" onClick={handleSave} disabled={saving || !!uploadingField}>
            {saving ? 'Saving Changes...' : 'Save Changes'}
          </Button>
        </div>

        <div className="space-y-8">

          {/* 1. Homepage banner slider (desktop + phone sets) */}
          <Card title="Homepage Banner Slider" subtitle="Auto-scrolling banners at the top of the homepage" icon={Image}>
            <BannerSetManager
              desktop={banners}
              mobile={mobileBanners}
              onDesktopChange={setBanners}
              onMobileChange={setMobileBanners}
              links={bannerLinks}
              onLinkChange={changeBannerLink}
              linkGroups={bannerLinkGroups}
              folder="CosmeGlow/home-banners"
              pageLabel="homepage"
              accessToken={accessToken}
            />
          </Card>

          {/* 1.5 Shop page banner slider (desktop + phone sets) */}
          <Card title="Shop Page Banner Slider" subtitle="Auto-scrolling banners at the top of the /shop page" icon={ShoppingBag}>
            <BannerSetManager
              desktop={shopBanners}
              mobile={shopMobileBanners}
              onDesktopChange={setShopBanners}
              onMobileChange={setShopMobileBanners}
              links={bannerLinks}
              onLinkChange={changeBannerLink}
              linkGroups={bannerLinkGroups}
              folder="CosmeGlow/shop-banners"
              pageLabel="shop page"
              accessToken={accessToken}
            />
          </Card>

          {/* 2. Spotlight product shown right under the banner */}
          <Card title="Spotlight Product" subtitle="Featured on the homepage right under the banner slider" icon={Package}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Picker */}
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Choose product</span>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-sans leading-relaxed">
                    Shown with its real photos, price, size and Buy Now button. Choose <strong>Automatic</strong> to always
                    feature the newest best seller.
                  </p>
                </div>

                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => (isProductDropdownOpen ? closeProductDropdown() : setIsProductDropdownOpen(true))}
                    aria-haspopup="listbox"
                    aria-expanded={isProductDropdownOpen}
                    className={`w-full h-14 pl-2.5 pr-3.5 bg-white border rounded-xl flex items-center gap-3 text-left transition-all cursor-pointer focus:outline-none ${
                      isProductDropdownOpen
                        ? 'border-slate-900 ring-4 ring-slate-900/5'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {spotlightProductId && currentlyFeaturedProduct ? (
                      <img
                        src={currentlyFeaturedProduct.image}
                        alt=""
                        className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Sparkles size={16} />
                      </span>
                    )}
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-bold text-slate-900 truncate">
                        {spotlightProductId
                          ? currentlyFeaturedProduct?.name || 'Selected product not found'
                          : 'Automatic — newest best seller'}
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate mt-0.5">
                        {spotlightProductId
                          ? currentlyFeaturedProduct
                            ? `${formatINR(currentlyFeaturedProduct.price)} · ${currentlyFeaturedProduct.category || 'Skincare'}`
                            : 'It may have been deleted — pick another product'
                          : currentlyFeaturedProduct
                            ? `Currently showing: ${currentlyFeaturedProduct.name}`
                            : 'No products in the store yet'}
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-slate-400 shrink-0 transition-transform duration-200 ${isProductDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {isProductDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                      {/* Search — the icon is a flex item, so it never overlaps the text */}
                      <div className="p-2 border-b border-slate-100">
                        <div className="flex items-center gap-2 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl focus-within:border-slate-400 focus-within:bg-white transition-colors">
                          <Search size={15} className="text-slate-400 shrink-0" />
                          <input
                            type="text"
                            autoFocus
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') closeProductDropdown();
                            }}
                            placeholder="Search by product or category..."
                            className="flex-1 min-w-0 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none font-sans"
                          />
                          {productSearch && (
                            <button
                              type="button"
                              onClick={() => setProductSearch('')}
                              className="shrink-0 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                              aria-label="Clear search"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="max-h-72 overflow-y-auto overscroll-contain p-1.5 space-y-0.5" role="listbox">
                        {/* Automatic option */}
                        <button
                          type="button"
                          role="option"
                          aria-selected={!spotlightProductId}
                          onClick={() => chooseSpotlight('')}
                          className={`w-full p-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            !spotlightProductId ? 'bg-primary/10' : 'hover:bg-slate-50'
                          }`}
                        >
                          <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Sparkles size={15} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className={`block text-xs font-bold truncate ${!spotlightProductId ? 'text-primary' : 'text-slate-800'}`}>
                              Automatic
                            </span>
                            <span className="block text-[10px] text-slate-400 truncate">Always shows the newest best seller</span>
                          </span>
                          {!spotlightProductId && <Check size={16} className="text-primary shrink-0" />}
                        </button>

                        {filteredProducts.length === 0 ? (
                          <div className="px-3 py-6 text-center text-xs text-slate-400 font-sans">
                            No products match "{productSearch}".
                          </div>
                        ) : (
                          filteredProducts.map((p) => {
                            const isSelected =
                              String(spotlightProductId) === String(p.id) ||
                              (!!p._id && String(spotlightProductId) === String(p._id));
                            return (
                              <button
                                key={p.id}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => chooseSpotlight(p.id)}
                                className={`w-full p-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                  isSelected ? 'bg-primary/10' : 'hover:bg-slate-50'
                                }`}
                              >
                                <img
                                  src={p.image}
                                  alt=""
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                                  loading="lazy"
                                />
                                <span className="flex-1 min-w-0">
                                  <span className={`block text-xs font-bold truncate ${isSelected ? 'text-primary' : 'text-slate-800'}`}>
                                    {p.name}
                                  </span>
                                  <span className="flex items-center gap-1.5 text-[10px] text-slate-400 font-sans min-w-0">
                                    <span className="shrink-0">{formatINR(p.price)}</span>
                                    <span className="shrink-0">·</span>
                                    <span className="truncate">{p.category || 'Skincare'}</span>
                                    {p.isBestSeller && (
                                      <span className="shrink-0 text-amber-700 font-bold bg-amber-50 px-1 rounded text-[9px]">★ Best Seller</span>
                                    )}
                                  </span>
                                </span>
                                {isSelected && <Check size={16} className="text-primary shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Live preview of what the homepage shows */}
              <div className="lg:col-span-7">
                {currentlyFeaturedProduct ? (
                  <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 sm:p-5 flex flex-col sm:flex-row gap-5">
                    <div className="w-full sm:w-36 aspect-square rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                      <img
                        src={currentlyFeaturedProduct.image}
                        alt={currentlyFeaturedProduct.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Live on homepage
                        </span>
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200/70 px-2 py-0.5 rounded-full">
                          {spotlightProductId ? 'Chosen manually' : 'Automatic'}
                        </span>
                      </div>

                      <p className="text-[10px] font-bold uppercase tracking-widest text-primary mt-3">
                        {currentlyFeaturedProduct.category || 'Skincare'}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 font-display leading-snug mt-0.5 break-words">
                        {currentlyFeaturedProduct.name}
                      </h3>

                      <div className="flex flex-wrap items-baseline gap-2 mt-2">
                        <span className="text-lg font-extrabold text-slate-900 font-display">
                          {formatINR(currentlyFeaturedProduct.price)}
                        </span>
                        {!!currentlyFeaturedProduct.oldPrice && currentlyFeaturedProduct.oldPrice > currentlyFeaturedProduct.price && (
                          <>
                            <span className="text-xs text-slate-400 line-through">{formatINR(currentlyFeaturedProduct.oldPrice)}</span>
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                              {Math.round(
                                ((currentlyFeaturedProduct.oldPrice - currentlyFeaturedProduct.price) / currentlyFeaturedProduct.oldPrice) * 100
                              )}
                              % OFF
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {currentlyFeaturedProduct.volume && (
                          <span className="text-[10px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                            {currentlyFeaturedProduct.volume}
                          </span>
                        )}
                        {currentlyFeaturedProduct.isBestSeller && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-md">
                            ★ Best Seller
                          </span>
                        )}
                        {currentlyFeaturedProduct.stock !== undefined && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                              currentlyFeaturedProduct.stock > 0
                                ? 'text-slate-600 bg-white border-slate-200'
                                : 'text-rose-700 bg-rose-50 border-rose-200'
                            }`}
                          >
                            {currentlyFeaturedProduct.stock > 0
                              ? `${currentlyFeaturedProduct.stock} in stock`
                              : 'Out of stock — customers cannot buy it'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400 font-sans">
                    No products in the store yet. Add a product first.
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* 3. THIRD SECTION: About Section Combined Images (Side-by-Side in 1 Card) */}
          <Card title="About Us Section Images" icon={Image}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-2 items-start">
              
              {/* Left Column: Main Editorial Image */}
              <div className="space-y-4 border border-slate-100 bg-slate-50/40 p-4 rounded-2xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">1. Main Editorial Cover Image</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-sans">Large portrait editorial cover image displayed inside the About section.</p>
                </div>

                <div className="relative aspect-[4/3] bg-slate-50 border rounded-2xl overflow-hidden flex items-center justify-center border-slate-150 shadow-inner group">
                  <img
                    src={images.aboutMain}
                    alt="About Main Preview"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
                    onError={(e) => {
                      (e.target as any).src = 'https://placehold.co/800x600?text=About+Main+Image';
                    }}
                  />

                  <label className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-slate-800 font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition hover:scale-102 select-none border border-slate-100/50">
                    <Upload size={13} className="text-slate-600" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file, 'aboutMain');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {uploadingField === 'aboutMain' && (
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2">
                      <RefreshCw size={24} className="animate-spin text-white" />
                      <span className="text-xs font-bold font-sans">Uploading Cover...</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-gray-700">Image URL Path</label>
                  <input
                    type="text"
                    value={images.aboutMain}
                    onChange={(e) => setImages({ ...images, aboutMain: e.target.value })}
                    placeholder="Enter main about image URL..."
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-sans text-xs bg-white"
                  />
                </div>
              </div>

              {/* Right Column: Secondary Overlapping Image */}
              <div className="space-y-4 border border-slate-100 bg-slate-50/40 p-4 rounded-2xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">2. Secondary Overlapping Image</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-sans">Secondary overlapping overlay thumbnail at the bottom left of the About block.</p>
                </div>

                <div className="relative aspect-[4/3] bg-slate-50 border rounded-2xl overflow-hidden flex items-center justify-center border-slate-150 shadow-inner group">
                  <img
                    src={images.aboutSecondary}
                    alt="About Secondary Preview"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
                    onError={(e) => {
                      (e.target as any).src = 'https://placehold.co/800x600?text=About+Secondary+Image';
                    }}
                  />

                  <label className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-slate-800 font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition hover:scale-102 select-none border border-slate-100/50">
                    <Upload size={13} className="text-slate-600" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file, 'aboutSecondary');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {uploadingField === 'aboutSecondary' && (
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2">
                      <RefreshCw size={24} className="animate-spin text-white" />
                      <span className="text-xs font-bold font-sans">Uploading Cover...</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-gray-700">Image URL Path</label>
                  <input
                    type="text"
                    value={images.aboutSecondary}
                    onChange={(e) => setImages({ ...images, aboutSecondary: e.target.value })}
                    placeholder="Enter secondary about image URL..."
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-sans text-xs bg-white"
                  />
                </div>
              </div>

            </div>
          </Card>

        </div>
      </div>
    </AdminLayout>
  );
};

export default HomepageImages;
