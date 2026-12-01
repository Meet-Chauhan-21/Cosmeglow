const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

/**
 * Upload an in-memory file buffer (from multer.memoryStorage) to Cloudinary.
 * Resolves with { url, public_id }.
 */
const uploadImageBuffer = (buffer, options = {}) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'image', fetch_format: 'auto', quality: 'auto:good', ...options },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, public_id: result.public_id });
      }
    );
    stream.end(buffer);
  });

/**
 * True only for images hosted on this store's own Cloudinary account.
 * Used to reject arbitrary third-party URLs in user-submitted data.
 */
const isOwnCloudinaryUrl = (url) => {
  if (typeof url !== 'string') return false;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const prefix = cloud ? `https://res.cloudinary.com/${cloud}/image/upload/` : 'https://res.cloudinary.com/';
  return url.startsWith(prefix);
};

/** Extract the public_id from a Cloudinary delivery URL ('' if not Cloudinary). */
const getPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) return '';
  const uploadIndex = url.indexOf('/upload/');
  if (uploadIndex === -1) return '';
  let rest = url.substring(uploadIndex + 8);
  const version = rest.match(/^v\d+\//);
  if (version) rest = rest.substring(version[0].length);
  const dot = rest.lastIndexOf('.');
  return dot === -1 ? rest : rest.substring(0, dot);
};

/** Best-effort delete of Cloudinary images by URL. Never throws. */
const destroyImagesByUrl = async (urls = []) => {
  const ids = urls.filter(isOwnCloudinaryUrl).map(getPublicIdFromUrl).filter(Boolean);
  await Promise.all(
    ids.map((id) =>
      cloudinary.uploader.destroy(id, { resource_type: 'image' }).catch((err) => {
        console.error('Cloudinary destroy failed for', id, err.message);
      })
    )
  );
};

module.exports = {
  cloudinary,
  uploadImageBuffer,
  isOwnCloudinaryUrl,
  getPublicIdFromUrl,
  destroyImagesByUrl
};
