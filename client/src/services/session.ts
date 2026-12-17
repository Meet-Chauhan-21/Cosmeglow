import { API_BASE_URL } from '../config';

/*
 * Access tokens expire after 15 minutes. Without renewal, an admin who spends
 * longer on one page (uploading product photos, for example) gets "Access token
 * expired" and cannot save. This renews the token the moment the API says it
 * has expired and repeats the request, so callers never notice.
 */

const nativeFetch = window.fetch.bind(window);

/** The token React still holds, and the newer one that replaced it. */
let renewed: { original: string; current: string } | null = null;
let renewal: Promise<string | null> | null = null;

const userIdOf = (token: string): string | null => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).id ?? null;
  } catch {
    return null;
  }
};

const requestNewToken = async (): Promise<string | null> => {
  try {
    const response = await nativeFetch(`${API_BASE_URL}/users/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    return response.ok ? (await response.json()).accessToken || null : null;
  } catch {
    return null;
  }
};

const isExpiredResponse = async (response: Response): Promise<boolean> => {
  if (response.status !== 401) return false;
  const body = await response.clone().json().catch(() => null);
  return body?.code === 'TOKEN_EXPIRED';
};

const fetchWithRenewal: typeof window.fetch = async (input, init) => {
  const authorization = new Headers(init?.headers).get('Authorization') || '';
  if (typeof input !== 'string' || !input.startsWith(API_BASE_URL) || !authorization.startsWith('Bearer ')) {
    return nativeFetch(input, init);
  }

  const original = authorization.slice('Bearer '.length);
  const send = (token: string) => {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return nativeFetch(input, { ...init, headers });
  };
  const newest = () => (renewed?.original === original ? renewed.current : original);

  const used = newest();
  const response = await send(used);
  if (!(await isExpiredResponse(response))) return response;

  // Another request may have renewed the token while this one was on its way
  if (newest() === used) {
    renewal ??= requestNewToken().finally(() => {
      renewal = null;
    });
    const token = await renewal;
    // Someone else may have signed in from another tab: never act as them here
    if (!token || userIdOf(token) !== userIdOf(original)) return response;
    renewed = { original, current: token };
  }
  return send(newest());
};

/** Call once, before the app starts. */
export const keepSessionAlive = () => {
  window.fetch = fetchWithRenewal;
};
