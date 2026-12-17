import type { jsPDF } from 'jspdf';
import { API_BASE_URL, DEFAULT_LOGO } from '../config';

/** Space for the logo in the invoice header, in mm */
const LOGO_BOX = 12;
/** Longest side in pixels; sharp in print without making the PDF heavy */
const LOGO_PIXELS = 300;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/**
 * The store logo for a PDF invoice, or null when none can be loaded.
 * Uploaded logos come through the API, because browsers block reading them
 * directly from the image domain.
 */
export const loadInvoiceLogo = async (logo?: string): Promise<HTMLCanvasElement | null> => {
  const uploaded = logo && /^https?:\/\//i.test(logo);
  const img =
    (logo && (await loadImage(uploaded ? `${API_BASE_URL}/settings/logo` : logo))) ||
    (await loadImage(DEFAULT_LOGO));
  if (!img?.naturalWidth) return null;

  const scale = Math.min(1, LOGO_PIXELS / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
};

/** Draws the logo in its header box, keeping its proportions. */
export const drawInvoiceLogo = (doc: jsPDF, logo: HTMLCanvasElement) => {
  const scale = LOGO_BOX / Math.max(logo.width, logo.height);
  const width = logo.width * scale;
  const height = logo.height * scale;
  doc.addImage(logo.toDataURL('image/jpeg', 0.92), 'JPEG', 14 + (LOGO_BOX - width) / 2, 12 + (LOGO_BOX - height) / 2, width, height);
};
