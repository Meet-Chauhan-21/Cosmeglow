import React, { useState } from 'react';
import { GripVertical, ChevronUp, ChevronDown, Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import IconButton from './IconButton';
import Select, { type SelectGroup } from './Select';
import UploadButton from './UploadButton';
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

interface BannerSetManagerProps {
  desktop: string[];
  mobile: string[];
  onDesktopChange: React.Dispatch<React.SetStateAction<string[]>>;
  onMobileChange: React.Dispatch<React.SetStateAction<string[]>>;
  /** Page opened when a banner is clicked, keyed by banner image URL */
  links: Record<string, string>;
  onLinkChange: (imageUrl: string, link: string) => void;
  /** Store pages offered in the link dropdown */
  linkGroups: SelectGroup[];
  /** Storage folder for desktop uploads; phone uploads go to `${folder}-mobile` */
  folder: string;
  accessToken: string | null;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const DEVICE_INFO: Record<Device, { label: string; size: string; ratio: number; hint: string }> = {
  desktop: {
    label: 'Desktop',
    size: `${DESKTOP_BANNER_SIZE.width} × ${DESKTOP_BANNER_SIZE.height} px`,
    ratio: DESKTOP_BANNER_RATIO,
    hint: 'For laptops, desktops and tablets.',
  },
  mobile: {
    label: 'Mobile',
    size: `${MOBILE_BANNER_SIZE.width} × ${MOBILE_BANNER_SIZE.height} px`,
    ratio: MOBILE_BANNER_RATIO,
    hint: 'For phones. Without mobile banners, phones show the desktop ones.',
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

  const handleFiles = async (files: File[]) => {
    if (!accessToken) {
      toast.error('Session expired. Please log in again.');
      return;
    }
    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of files) {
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
          `${uploaded.length} ${info.label.toLowerCase()} banner${uploaded.length > 1 ? 's' : ''} added. Click "Save changes" to publish.`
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
    toast.success('Banner removed. Click "Save changes" to publish.');
  };

  const activeUrl = list[safeActive];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg" role="group" aria-label="Screen size">
          {(['desktop', 'mobile'] as Device[]).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={device === d}
              onClick={() => switchDevice(d)}
              className={`h-7 pointer-coarse:h-9 px-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                device === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {DEVICE_INFO[d].label} ({(d === 'desktop' ? desktop : mobile).length})
            </button>
          ))}
        </div>
        <UploadButton multiple uploading={uploading} onFiles={handleFiles}>
          Upload banner
        </UploadButton>
      </div>

      <p className="text-sm text-slate-500">
        {info.hint} Best size: <span className="font-medium text-slate-700">{info.size}</span>. Other shapes get their edges
        cut off.
      </p>

      {list.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg">
          No {info.label.toLowerCase()} banners yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
          {/* Preview at the banner's real shape */}
          <div className={`lg:col-span-2 w-full ${device === 'mobile' ? 'max-w-60 mx-auto' : ''}`}>
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <img
                src={activeUrl}
                alt={`${info.label} banner ${safeActive + 1}`}
                className="w-full h-auto block object-cover object-center"
                style={{ aspectRatio: String(info.ratio) }}
                onLoad={(e) => recordDims(activeUrl, e.currentTarget)}
              />
              {uploading && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <Loader2 size={20} className="animate-spin text-slate-600" />
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-slate-500">
              Preview of slide {safeActive + 1} of {list.length}
            </p>
          </div>

          <ul className="lg:col-span-3 space-y-2 min-w-0">
            {list.map((url, idx) => {
              const d = dims[url];
              const link = links[url] || '';
              const target = resolveBannerLink(link);
              const isInvalidLink = !!link.trim() && !target;
              const isListedPage = linkGroups.some((g) => g.options.some((o) => o.value === link));
              return (
                <li
                  key={`${idx}-${url}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedIdx !== null) move(draggedIdx, idx);
                    setDraggedIdx(null);
                  }}
                  className={`border rounded-lg transition-colors ${
                    idx === safeActive ? 'border-slate-400' : 'border-slate-200'
                  } ${draggedIdx === idx ? 'opacity-40 border-dashed' : ''}`}
                >
                  {/* Only this row is draggable, so text in the link box below can be selected */}
                  <div
                    draggable
                    onDragStart={() => setDraggedIdx(idx)}
                    onDragEnd={() => setDraggedIdx(null)}
                    className="flex items-center gap-2 p-2"
                  >
                    <GripVertical
                      size={16}
                      aria-hidden
                      className="text-slate-400 shrink-0 cursor-grab active:cursor-grabbing hidden sm:block"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <img
                        src={url}
                        alt=""
                        className={`h-10 object-cover rounded-md bg-slate-50 shrink-0 ${device === 'mobile' ? 'w-10' : 'w-16 sm:w-20'}`}
                        onLoad={(e) => recordDims(url, e.currentTarget)}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900">Slide {idx + 1}</span>
                        <span className={`block text-xs ${isWrongShape(d, info.ratio) ? 'text-amber-700' : 'text-slate-500'}`}>
                          {d ? `${d.w} × ${d.h} px` : '...'}
                          {isWrongShape(d, info.ratio) && ', edges are cut off'}
                        </span>
                      </span>
                    </button>
                    <span className="flex shrink-0">
                      <IconButton
                        icon={ChevronUp}
                        label={`Move slide ${idx + 1} up`}
                        disabled={idx === 0}
                        onClick={() => move(idx, idx - 1)}
                      />
                      <IconButton
                        icon={ChevronDown}
                        label={`Move slide ${idx + 1} down`}
                        disabled={idx === list.length - 1}
                        onClick={() => move(idx, idx + 1)}
                      />
                      <IconButton icon={Trash2} label={`Remove slide ${idx + 1}`} tone="danger" onClick={() => remove(idx)} />
                    </span>
                  </div>

                  {/* Page opened when this banner is clicked */}
                  <div className="px-2 pb-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Select
                        value={isListedPage ? link : ''}
                        onChange={(page) => onLinkChange(url, page)}
                        ariaLabel={`Page opened by ${info.label} slide ${idx + 1}`}
                        className="w-full sm:w-44"
                        options={[{ value: '', label: link ? 'Own link' : 'No link' }]}
                        groups={linkGroups}
                      />
                      <div className="relative flex-1 min-w-0">
                        <input
                          type="text"
                          value={link}
                          onChange={(e) => onLinkChange(url, e.target.value)}
                          placeholder="Or paste a link"
                          aria-label={`Link for ${info.label} slide ${idx + 1}`}
                          aria-invalid={isInvalidLink}
                          className="w-full pr-9!"
                        />
                        {link && (
                          <button
                            type="button"
                            onClick={() => onLinkChange(url, '')}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-500 hover:text-slate-900 cursor-pointer"
                            title="Remove link"
                            aria-label={`Remove link from ${info.label} slide ${idx + 1}`}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    {isInvalidLink && (
                      <p role="alert" className="mt-1.5 text-xs text-red-600">
                        This link is not valid. Use a page like /shop or a full https:// address.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default BannerSetManager;
