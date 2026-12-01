const multer = require('multer');

// Customer-facing image uploads (review photos, profile picture).
// Raster formats only — no SVG, which can carry scripts.
const ALLOWED_USER_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const userImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_USER_IMAGE_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG and WEBP images are allowed.'), false);
    }
  }
});

/** Accepts a single `image` field and returns multer errors as JSON. */
const uploadUserImage = (req, res, next) => {
  userImageUpload.single('image')(req, res, (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE' ? 'Image must be smaller than 5MB.' : err.message;
      return res.status(400).json({ success: false, message });
    }
    next();
  });
};

module.exports = { uploadUserImage };
