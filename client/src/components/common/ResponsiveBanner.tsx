import React, { useMemo, useSyncExternalStore } from 'react';
import BannerSlider, { type BannerSlide } from './BannerSlider';
import type { BannerLink } from '../../types';
import {
  DESKTOP_BANNER_RATIO,
  MOBILE_BANNER_RATIO,
  MOBILE_BANNER_QUERY,
  resolveBannerLink,
} from '../../util/banner.util';

const subscribeToViewport = (onChange: () => void) => {
  const mql = window.matchMedia(MOBILE_BANNER_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
};

const useIsMobileViewport = (): boolean =>
  useSyncExternalStore(
    subscribeToViewport,
    () => window.matchMedia(MOBILE_BANNER_QUERY).matches,
    () => false
  );

interface ResponsiveBannerProps {
  /** Banners for tablets & desktops */
  desktop: string[];
  /** Banners for phones; when empty the desktop banners are used */
  mobile?: string[];
  /** Click links, matched to banners by image URL */
  links?: BannerLink[];
  altPrefix?: string;
  autoplayMs?: number;
  pauseOnHover?: boolean;
  showArrows?: boolean;
  ariaLabel?: string;
}

/**
 * Full-width banner carousel with a fixed banner shape:
 *  - desktop / tablet: 1920×580
 *  - phones: 1000×1000 (square) when phone banners are uploaded; otherwise the
 *    desktop banners are shown at the desktop shape so nothing gets cut off.
 * Images fill the frame (object-cover), so banners uploaded at exactly these
 * sizes show edge to edge without any cropping.
 */
export const ResponsiveBanner: React.FC<ResponsiveBannerProps> = ({
  desktop,
  mobile = [],
  links,
  altPrefix = 'Banner',
  autoplayMs = 3000,
  pauseOnHover = false,
  showArrows = false,
  ariaLabel = 'Banner carousel',
}) => {
  const isMobile = useIsMobileViewport();
  const usingMobileSet = isMobile && mobile.length > 0;
  const urls = usingMobileSet ? mobile : desktop;

  const urlsKey = urls.join('|');
  const slides: BannerSlide[] = useMemo(
    () =>
      (urlsKey ? urlsKey.split('|') : []).map((url, idx) => ({
        key: `${idx}-${url}`,
        link: resolveBannerLink(links?.find((item) => item.image === url)?.link),
        content: (
          <img
            src={url}
            alt={`${altPrefix} ${idx + 1}`}
            className="w-full h-full object-cover object-center pointer-events-none"
            loading="eager"
            decoding="async"
            draggable={false}
            fetchPriority={idx === 0 ? 'high' : 'auto'}
          />
        ),
      })),
    [urlsKey, altPrefix, links]
  );

  if (slides.length === 0) return null;

  return (
    <BannerSlider
      // Remount when switching between the phone and desktop sets
      key={usingMobileSet ? 'mobile' : 'desktop'}
      slides={slides}
      aspectRatio={usingMobileSet ? MOBILE_BANNER_RATIO : DESKTOP_BANNER_RATIO}
      autoplayMs={autoplayMs}
      pauseOnHover={pauseOnHover}
      showArrows={showArrows}
      ariaLabel={ariaLabel}
    />
  );
};

export default ResponsiveBanner;
