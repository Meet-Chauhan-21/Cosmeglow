const mongoose = require('mongoose');
const Review = require('../../models/review.model');
const Product = require('../../models/product.model');
const { recalcProductRating } = require('../review.controller');
const { FOLDERS, deleteMediaFrom } = require('../../util/storage.util');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    List all product reviews (search, filter, paginate) + summary stats
// @route   GET /api/admin/reviews
// @access  Private/Admin
const getAllReviews = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '15', 10), 1), 100);
    const search = (req.query.search || '').toString().trim();
    const rating = parseInt(req.query.rating || '', 10);
    const productId = (req.query.productId || '').toString();
    const withImages = req.query.withImages === 'true';

    const filter = {};
    if (rating >= 1 && rating <= 5) filter.rating = rating;
    if (productId && mongoose.Types.ObjectId.isValid(productId)) {
      filter.productId = new mongoose.Types.ObjectId(productId);
    }
    if (withImages) filter['images.0'] = { $exists: true };

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      const matchingProducts = await Product.find({ name: rx }).select('_id').lean();
      filter.$or = [
        { userName: rx },
        { title: rx },
        { content: rx },
        { productId: { $in: matchingProducts.map((p) => p._id) } }
      ];
    }

    const [reviews, total, statsAgg] = await Promise.all([
      Review.find(filter)
        .populate('productId', 'name image')
        .populate('userId', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
      Review.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            avg: { $avg: '$rating' },
            withImages: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ['$images', []] } }, 0] }, 1, 0] } },
            fiveStar: { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
            lowRated: { $sum: { $cond: [{ $lte: ['$rating', 2] }, 1, 0] } }
          }
        }
      ])
    ]);

    const s = statsAgg[0] || { total: 0, avg: 0, withImages: 0, fiveStar: 0, lowRated: 0 };

    return res.status(200).json({
      reviews: reviews.map((r) => ({
        _id: r._id,
        rating: r.rating,
        title: r.title,
        content: r.content,
        images: r.images || [],
        createdAt: r.createdAt,
        userName: r.userName,
        user: r.userId
          ? { _id: r.userId._id, name: r.userId.name, email: r.userId.email, avatar: r.userId.avatar || '' }
          : null,
        product: r.productId ? { _id: r.productId._id, name: r.productId.name, image: r.productId.image } : null
      })),
      total,
      page,
      limit,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      stats: {
        total: s.total,
        averageRating: s.total ? +s.avg.toFixed(1) : 0,
        withImages: s.withImages,
        fiveStar: s.fiveStar,
        lowRated: s.lowRated
      }
    });
  } catch (error) {
    console.error('Admin getAllReviews error:', error);
    return res.status(500).json({ message: 'Server error. Failed to fetch reviews.' });
  }
};

/** Delete the given reviews, refresh affected product ratings and remove their photos. */
const removeReviews = async (reviews) => {
  if (reviews.length === 0) return;
  await Review.deleteMany({ _id: { $in: reviews.map((r) => r._id) } });
  const productIds = [...new Set(reviews.map((r) => String(r.productId)))];
  await Promise.all(productIds.map((id) => recalcProductRating(id)));
  await deleteMediaFrom(FOLDERS.reviews, reviews.flatMap((r) => r.images || []));
};

// @desc    Delete a single review
// @route   DELETE /api/admin/reviews/:id
// @access  Private/Admin
const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Review not found' });
    }
    const review = await Review.findById(id).lean();
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    await removeReviews([review]);
    return res.status(200).json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Admin deleteReview error:', error);
    return res.status(500).json({ message: 'Server error. Failed to delete review.' });
  }
};

// @desc    Delete several reviews at once
// @route   POST /api/admin/reviews/bulk-delete
// @access  Private/Admin
const bulkDeleteReviews = async (req, res) => {
  try {
    const ids = Array.isArray(req.body.reviewIds)
      ? req.body.reviewIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];
    if (ids.length === 0) {
      return res.status(400).json({ message: 'No reviews selected.' });
    }
    const reviews = await Review.find({ _id: { $in: ids } }).lean();
    await removeReviews(reviews);
    return res.status(200).json({ message: `Deleted ${reviews.length} review(s) successfully`, deleted: reviews.length });
  } catch (error) {
    console.error('Admin bulkDeleteReviews error:', error);
    return res.status(500).json({ message: 'Server error. Failed to delete reviews.' });
  }
};

module.exports = { getAllReviews, deleteReview, bulkDeleteReviews };
