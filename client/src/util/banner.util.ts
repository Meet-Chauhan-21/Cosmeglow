/**
 * Banner sizes used by the storefront sliders and the admin uploader
 * (same shapes as the reference store: 1920×580 desktop, 1000×1000 phone).
 */
export const DESKTOP_BANNER_SIZE = { width: 1920, height: 580 };
export const MOBILE_BANNER_SIZE = { width: 1000, height: 1000 };

export const DESKTOP_BANNER_RATIO = DESKTOP_BANNER_SIZE.width / DESKTOP_BANNER_SIZE.height;
export const MOBILE_BANNER_RATIO = MOBILE_BANNER_SIZE.width / MOBILE_BANNER_SIZE.height;

/** Screens at or below this width use the phone banners. */
export const MOBILE_BANNER_QUERY = '(max-width: 767px)';

export interface BannerLinkTarget {
  /** Site path ("/shop?category=serum") or full URL of another website */
  href: string;
  /** true when the link leaves this website */
  external: boolean;
}

const withoutWww = (host: string) => host.replace(/^www\./i, '');

/**
 * Turns whatever the admin typed into a usable link, or null when it is empty
 * or not a web link. Accepts "/shop", "shop", "www.site.com" and full URLs;
 * full URLs of this website become site paths so they open without a reload.
 */
export const resolveBannerLink = (raw?: string): BannerLinkTarget | null => {
  let value = (raw || '').trim();
  if (!value) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (!hasScheme && !value.startsWith('/')) {
    const looksLikeDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+(?=[/?#]|$)/i.test(value);
    value = looksLikeDomain ? `https://${value}` : `/${value}`;
  }

  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const sameSite = withoutWww(url.host) === withoutWww(window.location.host);
    return sameSite
      ? { href: `${url.pathname}${url.search}${url.hash}`, external: false }
      : { href: url.href, external: true };
  } catch {
    return null;
  }
};
