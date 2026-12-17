const crypto = require('crypto');
const sharp = require('sharp');
const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command
} = require('@aws-sdk/client-s3');

// All store media (images and videos) lives in one Cloudflare R2 bucket.
const REQUIRED_ENV = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_URL'
];

const FOLDERS = {
  products: 'CosmeGlow/products',
  videos: 'CosmeGlow/videos',
  reviews: 'CosmeGlow/reviews',
  avatars: 'CosmeGlow/avatars',
  logo: 'CosmeGlow/logo'
};

const VIDEO_EXTENSIONS = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogv',
  'video/quicktime': 'mov'
};

const env = (name) => (process.env[name] || '').trim();
const missingEnv = () => REQUIRED_ENV.filter((name) => !env(name));
const isStorageConfigured = () => missingEnv().length === 0;

if (!isStorageConfigured()) {
  console.warn(`Image storage is off. Missing environment variables: ${missingEnv().join(', ')}`);
}

/** An error whose message is safe to show to the person uploading. */
class StorageError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Public address of the bucket, without a trailing slash. */
const publicBaseUrl = () => {
  const value = env('R2_PUBLIC_URL').replace(/\/+$/, '');
  return !value || /^https?:\/\//i.test(value) ? value : `https://${value}`;
};

let client = null;
const getClient = () => {
  if (!isStorageConfigured()) {
    throw new StorageError(
      `Image storage is not set up on the server. Missing: ${missingEnv().join(', ')}`,
      503
    );
  }
  if (!client) {
    client = new S3Client({
      region: 'auto',
      endpoint: env('R2_ENDPOINT') || `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env('R2_ACCESS_KEY_ID'),
        secretAccessKey: env('R2_SECRET_ACCESS_KEY')
      },
      // R2 does not support every checksum newer SDK versions add by default
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED'
    });
  }
  return client;
};

const cleanFolder = (folder) =>
  String(folder || '')
    .split('/')
    .map((part) => part.replace(/[^a-zA-Z0-9_-]/g, ''))
    .filter(Boolean)
    .join('/') || FOLDERS.products;

const putObject = async (body, { folder, extension, contentType }) => {
  const key = `${cleanFolder(folder)}/${crypto.randomUUID()}.${extension}`;
  await getClient().send(
    new PutObjectCommand({
      Bucket: env('R2_BUCKET_NAME'),
      Key: key,
      Body: body,
      ContentType: contentType,
      // Every upload gets a new name, so browsers can keep a file forever
      CacheControl: 'public, max-age=31536000, immutable'
    })
  );
  return { url: `${publicBaseUrl()}/${key}`, public_id: key };
};

/**
 * Shrink an image and store it. Resolves with { url, public_id }.
 * Saved as WebP, except logos: PDF invoices, emails and the payment popup
 * also show the logo and need PNG.
 *
 * @param {Buffer} buffer
 * @param {{ folder?: string, width?: number, height?: number, crop?: boolean }} options
 *   Images are only ever made smaller; `crop` fills width × height exactly.
 */
const uploadImage = async (buffer, { folder = FOLDERS.products, width = 1920, height, crop = false } = {}) => {
  getClient(); // report missing settings before doing any work
  const isLogo = cleanFolder(folder) === FOLDERS.logo;

  let output;
  try {
    // `density` only affects SVG files, which would otherwise come out blurry
    const image = sharp(buffer, { animated: !isLogo && !crop, density: 192 })
      .rotate() // apply the camera orientation before metadata is dropped
      .resize({
        width: isLogo ? Math.min(width, 800) : width,
        height,
        fit: crop ? 'cover' : 'inside',
        position: crop ? 'attention' : 'centre',
        withoutEnlargement: !crop
      });
    output = await (isLogo ? image.png() : image.webp({ quality: 82 })).toBuffer();
  } catch (error) {
    console.error('Image processing failed:', error.message);
    throw new StorageError('This file could not be read as an image. Please try another one.', 400);
  }

  return putObject(output, {
    folder,
    extension: isLogo ? 'png' : 'webp',
    contentType: isLogo ? 'image/png' : 'image/webp'
  });
};

/** Store a video unchanged. Resolves with { url, public_id }. */
const uploadVideo = (buffer, mimetype) =>
  putObject(buffer, {
    folder: FOLDERS.videos,
    extension: VIDEO_EXTENSIONS[mimetype] || 'mp4',
    contentType: mimetype
  });

/** Bucket key of a file URL, or '' when the file is not in our bucket. */
const getKeyFromUrl = (url) => {
  const base = publicBaseUrl();
  if (!base || typeof url !== 'string' || !url.startsWith(`${base}/`)) return '';
  const key = url.slice(base.length + 1);
  return /^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*\.[a-z0-9]+$/.test(key) ? key : '';
};

/** True when the file is in our bucket and, if given, directly inside `folder`. */
const isOwnMediaUrl = (url, folder) => {
  const key = getKeyFromUrl(url);
  return !!key && (!folder || key.slice(0, key.lastIndexOf('/')) === folder);
};

/** Delete one file by URL. Resolves false when it is not in our bucket. */
const deleteMedia = async (url) => {
  const key = getKeyFromUrl(url);
  if (!key) return false;
  await getClient().send(new DeleteObjectCommand({ Bucket: env('R2_BUCKET_NAME'), Key: key }));
  return true;
};

/** Best-effort delete of files that sit in `folder`. Never throws. */
const deleteMediaFrom = async (folder, urls = []) => {
  await Promise.all(
    urls
      .filter((url) => isOwnMediaUrl(url, folder))
      .map((url) =>
        deleteMedia(url).catch((err) => console.error('Storage delete failed for', url, err.message))
      )
  );
};

/** Number of stored files and their total size in bytes. */
const getStorageUsage = async () => {
  let fileCount = 0;
  let bytes = 0;
  let ContinuationToken;
  do {
    const page = await getClient().send(
      new ListObjectsV2Command({ Bucket: env('R2_BUCKET_NAME'), ContinuationToken })
    );
    for (const item of page.Contents || []) {
      fileCount += 1;
      bytes += item.Size || 0;
    }
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
  return { fileCount, bytes };
};

module.exports = {
  FOLDERS,
  StorageError,
  isStorageConfigured,
  uploadImage,
  uploadVideo,
  isOwnMediaUrl,
  deleteMedia,
  deleteMediaFrom,
  getStorageUsage
};
