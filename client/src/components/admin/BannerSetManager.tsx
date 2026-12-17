import React, { useState } from 'react';
import {
  Monitor,
  Smartphone,
  Upload,
  RefreshCw,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Trash2,
  AlertTriangle,
  Image as ImageIcon,
  Link2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL } from '../../config';
import { compressImage } from '../../util/image.util';
import {
  DESKTOP_BANNER_SIZE,
  MOBILE_BANNER_SIZE,
  DESKTOP_BANNER_RATIO,
  MOBILE_BANNER_RATIO,
  resolveBannerLink,
} from '../../util/banner.util';

type Device = 'desktop' | 'mobile';

export interface BannerLinkGroup {
  label: string;
  options: { label: string; value: string }[];
}

interface BannerSetManagerProps {
  desktop: string[];
  mobile: string[];
  onDesktopChange: React.Dispatch<React.SetStateAction<string[]>>;
  onMobileChange: React.Dispatch<React.SetStateAction<string[]>>;
  /** Page opened when a banner is clicked, keyed by banner image URL */
  links: Record<string, string>;
  onLinkChange: (imageUrl: string, link: string) => void;
  /** Store pages offered in the link dropdown */
  linkGroups: BannerLinkGroup[];
  /** Storage folder for desktop uploads; phone uploads go to `${folder}-mobile` */
  folder: string;
  /** Where the banners appear, used in help text (e.g. "homepage") */
  pageLabel: string;
  accessToken: string | null;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const DEVICE_INFO: Record<Device, { label: string; size: string; ratio: number; hint: string }> = {
  desktop: {
    label: 'Desktop',
    size: `${DESKTOP_BANNER_SIZE.width} × ${DESKTOP_BANNER_SIZE.height} px`,
    ratio: DESKTOP_BANNER_RATIO,
    hint: 'Wide banner shown on laptops, desktops and tablets.',
  },
  mobile: {
    label: 'Mobile',
    size: `${MOBILE_BANNER_SIZE.width} × ${MOBILE_BANNER_SIZE.height} px (square)`,
    ratio: MOBILE_BANNER_RATIO,
    hint: 'Separate banner for phones. If you leave this empty, phones show the desktop banners.',
  },
};

const ratioOf = (d?: { w: number; h: number }) => (d && d.h ? d.w / d.h : 0);
/** More than 3% off the banner frame's shape means part of the image is cut off. */
const isWrongShape = (d: { w: number; h: number } | undefined, target: number) =>
  !!d && Math.abs(ratioOf(d) - target) / target > 0.03;

export const BannerSetManager: React.FC<BannerSetManagerProps> = ({
  desktop,
  mobile,
  onDesktopChange,
  onMobileChange,
  links,
  onLinkChange,
  linkGroups,
  folder,
  pageLabel,
  accessToken,
}) => {
  const [device, setDevice] = useState<Device>('desktop');
  const [activeIdx, setActiveIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  // Natural pixel size of every banner, filled in as thumbnails load
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});

  const list = device === 'desktop' ? desktop : mobile;
  const setList = device === 'desktop' ? onDesktopChange : onMobileChange;
  const info = DEVICE_INFO[device];
  const safeActive = Math.min(activeIdx, Math.max(list.length - 1, 0));

  const switchDevice = (next: Device) => {
    setDevice(next);
    setActiveIdx(0);
  };

  const recordDims = (url: string, img: HTMLImageElement) => {
    if (!img.naturalWidth || dims[url]) return;
    setDims((prev) => ({ ...prev, [url]: { w: img.naturalWidth, h: img.naturalHeight } }));
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!accessToken) {
      toast.error('Session expired. Please log in again.');
      return;
    }
    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        if (!ALLOWED_TYPES.includes(file.type)) {
          toast.error(`${file.name}: only JPG, PNG and WEBP are supported.`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name}: image must be less than 10MB.`);
          continue;
        }
        const optimized = await compressImage(file, 1920, 0.88);
        const body = new FormData();
        body.append('image', optimized);
        body.append('folder', device === 'mobile' ? `${folder}-mobile` : folder);
        const res = await fetch(`${API_BASE_URL}/admin/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) {
          uploaded.push(data.url);
        } else {
          toast.error(data.message || `${file.name}: upload failed.`);
        }
      }
      if (uploaded.length > 0) {
        setList((current) => [...current, ...uploaded]);
        setActiveIdx(list.length);
        toast.success(
          `${uploaded.length} ${info.label.toLowerCase()} banner${uploaded.length > 1 ? 's' : ''} added. Click "Save Changes" to publish.`
        );
      }
    } catch (error) {
      console.error('Banner upload error:', error);
      toast.error('Banner upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const copy = [...list];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setList(copy);
    setActiveIdx(to);
  };

  const remove = (idx: number) => {
    setList(list.filter((_, i) => i !== idx));
    setActiveIdx(0);
    toast.success('Banner removed. Click "Save Changes" to apply.');
  };

  const activeUrl = list[safeActive];
  const activeDims = activeUrl ? dims[activeUrl] : undefined;

  return (
    <div className="space-y-5">
      {/* Device switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/70 self-start">
          {(['desktop', 'mobile'] as Device[]).map((d) => {
            const Icon = d === 'desktop' ? Monitor : Smartphone;
            const count = d === 'desktop' ? desktop.length : mobile.length;
            const active = device === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => switchDevice(d)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={14} />
                {DEVICE_INFO[d].label}
                <span
                  className={`min-w-5 h-5 px-1.5 rounded-md text-[10px] flex items-center justify-center ${
                    active ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label
          className={`px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition select-none ${
            uploading ? 'opacity-70 cursor-wait' : 'cursor-pointer'
          }`}
        >
          {uploading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
          <span>{uploading ? 'Uploading...' : `Upload ${info.label} Banner`}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      </div>

      {/* Guidance */}
      <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-[11px] text-slate-500 leading-relaxed font-sans">
        <span className="font-bold text-slate-700">{info.hint}</span> Upload at exactly{' '}
        <span className="font-bold text-slate-800">{info.size}</span> — the {pageLabel} banner frame has this shape, so
        images of any other shape get their edges cut off. Keep text and products away from the edges. Set a link on each
        slide to choose the page that opens when a customer clicks it.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live preview at the banner's real shape */}
        <div className="lg:col-span-5 space-y-2">
          {list.length === 0 ? (
            <div
              className={`bg-slate-50 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400 text-xs font-sans text-center px-6 ${
                device === 'mobile' ? 'aspect-square max-w-[260px] mx-auto' : 'aspect-[1920/580]'
              }`}
            >
              <ImageIcon size={26} className="opacity-40" />
              {device === 'mobile'
                ? desktop.length > 0
                  ? 'No mobile banners — phones will show the desktop banners.'
                  : 'No mobile banners uploaded yet.'
                : 'No desktop banners uploaded yet.'}
            </div>
          ) : (
            <div className={device === 'mobile' ? 'max-w-[260px] mx-auto' : ''}>
              <div
                className={`relative overflow-hidden bg-slate-100 shadow-sm ${
                  device === 'mobile' ? 'rounded-[26px] border-[6px] border-slate-900' : 'rounded-2xl border border-slate-200'
                }`}
              >
                <img
                  src={activeUrl}
                  alt={`${info.label} banner ${safeActive + 1}`}
                  className="w-full h-auto block object-cover object-center"
                  style={{ aspectRatio: String(info.ratio) }}
                  onLoad={(e) => recordDims(activeUrl, e.currentTarget)}
                />
                <div className="absolute top-2.5 left-2.5 bg-black/60 text-white text-[9px] font-extrabold font-mono tracking-widest px-2 py-0.5 rounded-md">
                  SLIDE {safeActive + 1} / {list.length}
                </div>
                {uploading && (
                  <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center text-white">
                    <RefreshCw size={22} className="animate-spin" />
                  </div>
                )}
              </div>
            </div>
          )}
          <p className="text-center text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-sans">
            {info.label} preview (as shown on site){activeDims ? ` · ${activeDims.w} × ${activeDims.h}px` : ''}
          </p>
          {isWrongShape(activeDims, info.ratio) && (
            <p className="text-center text-[10px] text-amber-600 font-semibold flex items-center justify-center gap-1">
              <AlertTriangle size={11} /> Not {info.size} — edges are being cut off
            </p>
          )}
        </div>

        {/* Slide list */}
        <div className="lg:col-span-7">
          {list.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-2xl p-6 text-center text-slate-400 text-xs font-sans">
              No {info.label.toLowerCase()} slides yet. Use the upload button above.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[30rem] overflow-y-auto pr-1">
              {list.map((url, idx) => {
                const d = dims[url];
                const mismatch = isWrongShape(d, info.ratio);
                const link = links[url] || '';
                const target = resolveBannerLink(link);
                const isInvalidLink = !!link.trim() && !target;
                const isListedPage = linkGroups.some((g) => g.options.some((o) => o.value === link));
                return (
                  <div
                    key={`${idx}-${url}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedIdx !== null) move(draggedIdx, idx);
                      setDraggedIdx(null);
                    }}
                    onClick={() => setActiveIdx(idx)}
                    className={`border rounded-2xl transition-all cursor-pointer ${
                      idx === safeActive ? 'border-emerald-500/50 bg-emerald-50/30' : 'border-slate-200 bg-white hover:border-slate-300'
                    } ${draggedIdx === idx ? 'opacity-40 border-dashed' : ''}`}
                  >
                    {/* Only this row is draggable, so text in the link box below can be selected */}
                    <div
                      draggable
                      onDragStart={() => setDraggedIdx(idx)}
                      onDragEnd={() => setDraggedIdx(null)}
                      className="flex items-center gap-3 p-2.5"
                    >
                      <div className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 p-1" title="Drag to reorder">
                        <GripVertical size={16} />
                      </div>
                      <div className="flex flex-col shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => move(idx, idx - 1)}
                          className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
                          title="Move up"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === list.length - 1}
                          onClick={() => move(idx, idx + 1)}
                          className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
                          title="Move down"
                        >
                          <ChevronDown size={14} />
                        </button>
                      </div>
                      <div
                        className={`bg-slate-100 rounded-lg overflow-hidden shrink-0 border border-slate-200/60 ${
                          device === 'mobile' ? 'w-10 h-10' : 'w-20 h-10'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`Slide ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onLoad={(e) => recordDims(url, e.currentTarget)}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-800 block">
                          {info.label} Slide #{idx + 1}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                          {d ? `${d.w} × ${d.h}px` : 'Loading size...'}
                        </span>
                        {mismatch && (
                          <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-1 mt-0.5">
                            <AlertTriangle size={11} /> Not {info.size} — edges will be cropped
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(idx);
                        }}
                        className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg transition cursor-pointer shrink-0"
                        title="Remove banner"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {/* Page opened when this banner is clicked */}
                    <div className="px-2.5 pb-2.5 cursor-default">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          <input
                            type="text"
                            value={link}
                            onChange={(e) => onLinkChange(url, e.target.value)}
                            placeholder="Paste a link, e.g. /shop or https://..."
                            aria-label={`Link for ${info.label} slide ${idx + 1}`}
                            aria-invalid={isInvalidLink}
                            className={`w-full pl-9 pr-9! text-xs! ${isInvalidLink ? 'border-red-500' : ''}`}
                          />
                          {link && (
                            <button
                              type="button"
                              onClick={() => onLinkChange(url, '')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                              title="Remove link"
                              aria-label={`Remove link from ${info.label} slide ${idx + 1}`}
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                        <select
                          value={isListedPage ? link : ''}
                          onChange={(e) => onLinkChange(url, e.target.value)}
                          aria-label={`Choose a page for ${info.label} slide ${idx + 1}`}
                          className="sm:w-44 text-xs! cursor-pointer"
                        >
                          <option value="">{link ? 'Custom link' : 'Choose a page...'}</option>
                          {linkGroups.map((group) => (
                            <optgroup key={group.label} label={group.label}>
                              {group.options.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                      {link.trim() && (
                        <span className={`block text-[10px] mt-1.5 truncate ${isInvalidLink ? 'text-red-500 font-semibold' : 'text-slate-500'}`}>
                          {target
                            ? `Click opens ${target.href}${target.external ? ' in a new tab' : ''}`
                            : 'This link is not valid. Use a page like /shop or a full https:// address.'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BannerSetManager;
