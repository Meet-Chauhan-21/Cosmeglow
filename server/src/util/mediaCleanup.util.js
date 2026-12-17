const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Settings = require('../models/settings.model');
const Review = require('../models/review.model');
const User = require('../models/user.model');
const { isOwnMediaUrl, deleteMedia } = require('./storage.util');

/** Every file of our bucket that a saved document points to. */
const ownMediaUrls = (doc) => {
  const urls = new Set();
  const visit = (value) => {
    if (typeof value === 'string') {
      if (isOwnMediaUrl(value)) urls.add(value);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(visit);
    }
  };
  visit(JSON.parse(JSON.stringify(doc || null)));
  return [...urls];
};

/** True while any saved product, category, setting, review or profile shows the file. */
const isMediaInUse = async (url) => {
  const [settings, ...matches] = await Promise.all([
    // A leftover banner link alone does not keep its banner image alive
    Settings.findOne().select('-bannerLinks').lean(),
    Product.exists({
      $or: [
        { image: url },
        { hoverImage: url },
        { images: url },
        { 'images.url': url },
        { descriptionBanners: url },
        { video: url }
      ]
    }),
    Category.exists({ image: url }),
    Review.exists({ images: url }),
    User.exists({ avatar: url })
  ]);
  return matches.some(Boolean) || ownMediaUrls(settings).includes(url);
};

/**
 * Delete a file unless something saved still shows it (a copied product shares
 * its photos with the original, and an edit may never be saved).
 * Resolves true when the file was deleted.
 */
const deleteUnusedMedia = async (url) => {
  if (!isOwnMediaUrl(url) || (await isMediaInUse(url))) return false;
  return deleteMedia(url);
};

/**
 * Call after a document was saved or deleted: frees the files it no longer
 * uses. `before` is ownMediaUrls(doc) from before the change; pass no `doc`
 * when it was deleted. Runs in the background and never throws.
 */
const cleanUpRemovedMedia = async (before, doc) => {
  const after = ownMediaUrls(doc);
  for (const url of before.filter((item) => !after.includes(item))) {
    try {
      await deleteUnusedMedia(url);
    } catch (error) {
      console.error('Storage cleanup failed for', url, error.message);
    }
  }
};

module.exports = { ownMediaUrls, deleteUnusedMedia, cleanUpRemovedMedia };
