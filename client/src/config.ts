const rawUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const cleanUrl = rawUrl.endsWith('/') ? rawUrl.slice(0, -1) : rawUrl;
export const API_BASE_URL = cleanUrl.endsWith('/api') ? cleanUrl : `${cleanUrl}/api`;

/** The official logo that ships with the website (client/public/logo.png) */
export const DEFAULT_LOGO = '/logo.png';

/** Products with this many units or fewer count as "low stock" (same limit as the server's alerts) */
export const LOW_STOCK_LIMIT = 10;
