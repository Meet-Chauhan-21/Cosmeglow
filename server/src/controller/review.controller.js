const mongoose = require('mongoose');
const Review = require('../models/review.model');
const Product = require('../models/product.model');
const { uploadImageBuffer, isOwnCloudinaryUrl, destroyImagesByUrl } = require('../util/cloudinary.util');

const MAX_REVIEW_IMAGES = 5;

/** Recompute a product's average rating & review count from the reviews collection. */
const recalcProductRating = async (productId) => {
  const product = await Product.findById(productId);
  if (!product) return;
  const agg = await Review.aggregate([
    { $match: { productId: product._id } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  product.rating = agg.length > 0 ? +agg[0].avg.toFixed(1) : 0;
  product.reviewsCount = agg.length > 0 ? agg[0].count : 0;
  await product.save();
};

/**
 * Shape a review for the storefront: keep `userId` as a plain id and expose the
 * author's current profile photo as `userAvatar` (so avatar changes show up on
 * old reviews too).
 */
const toPublicReview = (r) => {
  const author = r.userId && typeof r.userId === 'object' && r.userId._id ? r.userId : null;
  return {
    ...r,
    userId: author ? author._id : r.userId,
    userAvatar: author?.avatar || ''
  };
};

/**
 * GET /api/products/:id/reviews
 * Public – fetch all reviews for a product with aggregated stats
 */
const getProductReviews = async (req, res) => {
  try {
    const { id: productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(200).json({
        success: true,
        reviews: [],
        averageRating: 0,
        totalReviews: 0,
        ratingCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
      });
    }

    const rawReviews = await Review.find({ productId })
      .populate('userId', 'avatar')
      .sort({ createdAt: -1 })
      .lean();
    const reviews = rawReviews.map(toPublicReview);

    const totalReviews = reviews.length;

    const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let ratingSum = 0;

    reviews.forEach((r) => {
      ratingCounts[r.rating] = (ratingCounts[r.rating] || 0) + 1;
      ratingSum += r.rating;
    });

    const averageRating = totalReviews > 0 ? +(ratingSum / totalReviews).toFixed(1) : 0;

    return res.status(200).json({
      success: true,
      reviews,
      averageRating,
      totalReviews,
      ratingCounts
    });
  } catch (error) {
    console.error('getProductReviews error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch reviews' });
  }
};

/**
 * POST /api/products/reviews/upload-image
 * Protected (verifyJWT) – upload one review photo, returns its URL
 */
const uploadReviewImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image uploaded' });
    }
    const { url } = await uploadImageBuffer(req.file.buffer, {
      folder: 'CosmeGlow/reviews',
      transformation: [{ width: 1200, height: 1200, crop: 'limit' }]
    });
    return res.status(200).json({ success: true, url });
  } catch (error) {
    console.error('uploadReviewImage error:', error);
    return res.status(500).json({ success: false, message: 'Image upload failed' });
  }
};

/**
 * POST /api/products/:id/reviews
 * Protected (verifyJWT) – create a review; each user may review a product once
 */
const createReview = async (req, res) => {
  try {
    const { id: productId } = req.params;
    const { _id: userId, name: userName } = req.user;
    const { rating, title, content, images } = req.body;

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    // Only accept photos that were uploaded to our own Cloudinary account
    const reviewImages = Array.isArray(images) ? images.filter(isOwnCloudinaryUrl) : [];
    if (reviewImages.length > MAX_REVIEW_IMAGES) {
      return res.status(400).json({ success: false, message: `You can attach up to ${MAX_REVIEW_IMAGES} photos` });
    }

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Check product exists
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Prevent duplicate reviews
    const existing = await Review.findOne({ productId, userId });
    if (existing) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this product' });
    }

    const review = await Review.create({
      productId,
      userId,
      userName,
      rating: numericRating,
      title: typeof title === 'string' ? title.slice(0, 150) : '',
      content: typeof content === 'string' ? content.slice(0, 2000) : '',
      images: reviewImages
    });

    await recalcProductRating(product._id);

    return res.status(201).json({ success: true, message: 'Review submitted successfully', review });
  } catch (error) {
    console.error('createReview error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this product' });
    }
    return res.status(500).json({ success: false, message: 'Failed to submit review' });
  }
};

/**
 * DELETE /api/products/:id/reviews/:reviewId
 * Protected (verifyJWT) – admin OR review owner may delete
 */
const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { _id: userId, role } = req.user;

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    // Authorise: admin or the review's author
    const isOwner = review.userId.toString() === userId.toString();
    const isAdmin = role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorised to delete this review' });
    }

    await review.deleteOne();
    await recalcProductRating(review.productId);
    await destroyImagesByUrl(review.images);

    return res.status(200).json({ success: true, message: 'Review deleted successfully' });
  } catch (error) {
    console.error('deleteReview error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete review' });
  }
};

/**
 * GET /api/products/reviews/recent
 * Public – fetch recent real customer reviews for Home page Testimonials
 */
const getRecentReviews = async (req, res) => {
  try {
    const rawReviews = await Review.find()
      .populate('productId', 'name image category')
      .populate('userId', 'avatar')
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    return res.status(200).json({
      success: true,
      reviews: rawReviews.map(toPublicReview)
    });
  } catch (error) {
    console.error('getRecentReviews error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch recent reviews' });
  }
};

module.exports = {
  getProductReviews,
  createReview,
  deleteReview,
  getRecentReviews,
  uploadReviewImage,
  recalcProductRating
};
