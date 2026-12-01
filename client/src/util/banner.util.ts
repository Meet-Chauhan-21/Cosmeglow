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
