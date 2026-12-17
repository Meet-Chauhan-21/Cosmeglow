import { API_BASE_URL } from '../config';

/**
 * Deletes an uploaded image or video that is no longer wanted in a form.
 * Safe to call before saving: the server keeps files that saved data still
 * shows (and frees them once that data is saved without them), and ignores
 * links to other sites. A failed delete must never block the admin's work.
 */
export const deleteMedia = async (url: string | undefined, accessToken: string | null): Promise<boolean> => {
  if (!url || !accessToken || !/^https?:\/\//i.test(url)) return false;
  try {
    const response = await fetch(`${API_BASE_URL}/admin/media/delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ url })
    });
    return response.ok;
  } catch (err) {
    console.error('Failed to delete media file:', err);
    return false;
  }
};
