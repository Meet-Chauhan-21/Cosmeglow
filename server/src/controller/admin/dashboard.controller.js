const User = require('../../models/user.model');
const Product = require('../../models/product.model');
const Order = require('../../models/order.model');
const Settings = require('../../models/settings.model');
const Notification = require('../../models/notification.model');
const mongoose = require('mongoose');
const { ownMediaUrls, cleanUpRemovedMedia } = require('../../util/mediaCleanup.util');

// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
const PAID = { 'payment.status': { $in: ['Paid', 'paid'] } };
const LOW_STOCK_LIMIT = 10;
const CHART_MONTHS = 6;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** The last `count` months as 'YYYY-MM' in Indian time, oldest first. */
const lastMonths = (count) => {
  const now = new Date(Date.now() + INDIA_OFFSET_MS);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - count + 1 + i, 1)).toISOString().slice(0, 7)
  );
};

const getDashboardStats = async (req, res) => {
  try {
    const months = lastMonths(CHART_MONTHS);

    const [
      totalUsers,
      totalProducts,
      totalOrders,
      totalRevenueResult,
      totalOnlinePayments,
      codOrders,
      paidOrders,
      failedPayments,
      refundedOrders,
      revenueByMethodResult,
      recentOrders,
      topProducts,
      pendingOrders,
      monthlyResult,
      lowStockCount,
      lowStockProducts,
      recentActivity
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Product.countDocuments({ status: 'active' }),
      Order.countDocuments(),
      Order.aggregate([
        { $match: PAID },
        { $group: { _id: null, total: { $sum: '$totals.total' } } }
      ]),
      Order.countDocuments({ 'payment.method': { $in: ['razorpay', 'card'] } }),
      Order.countDocuments({ 'payment.method': 'cod' }),
      Order.countDocuments(PAID),
      Order.countDocuments({ 'payment.status': 'Failed' }),
      Order.countDocuments({ 'payment.status': 'Refunded' }),
      Order.aggregate([
        { $match: PAID },
        {
          $group: {
            _id: '$payment.method',
            total: { $sum: '$totals.total' }
          }
        }
      ]),
      Order.find().populate('user', 'name').sort({ createdAt: -1 }).limit(5),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.name' },
            sales: { $sum: '$items.quantity' },
            revenue: { $sum: { $multiply: ['$items.quantity', '$items.price'] } }
          }
        },
        { $sort: { sales: -1 } },
        { $limit: 5 }
      ]),
      Order.countDocuments({ status: 'Pending' }),
      Order.aggregate([
        { $match: { createdAt: { $gte: new Date(`${months[0]}-01T00:00:00+05:30`) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: '+05:30' } },
            orders: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $in: ['$payment.status', ['Paid', 'paid']] }, '$totals.total', 0] }
            }
          }
        }
      ]),
      Product.countDocuments({ status: 'active', stock: { $lte: LOW_STOCK_LIMIT } }),
      Product.find({ status: 'active', stock: { $lte: LOW_STOCK_LIMIT } })
        .select('name image stock')
        .sort({ stock: 1 })
        .limit(5)
        .lean(),
      Notification.find().select('title message link createdAt').sort({ createdAt: -1 }).limit(6).lean()
    ]);

    const monthly = months.map((month) => {
      const found = monthlyResult.find((m) => m._id === month);
      return { month, revenue: found?.revenue || 0, orders: found?.orders || 0 };
    });

    // Orders keep only the product's name; add the current photo
    const topProductDocs = await Product.find({
      _id: { $in: topProducts.map((p) => p._id).filter((id) => mongoose.Types.ObjectId.isValid(id)) }
    })
      .select('image')
      .lean();
    const imageById = new Map(topProductDocs.map((p) => [String(p._id), p.image]));

    const revenue = totalRevenueResult.length > 0 ? totalRevenueResult[0].total : 0;

    let onlineRevenue = 0;
    let codRevenue = 0;
    revenueByMethodResult.forEach((item) => {
      if (item._id === 'razorpay' || item._id === 'card') {
        onlineRevenue += item.total;
      } else if (item._id === 'cod') {
        codRevenue += item.total;
      }
    });

    return res.status(200).json({
      stats: {
        revenue,
        orders: totalOrders,
        products: totalProducts,
        users: totalUsers,
        totalOnlinePayments,
        codOrders,
        paidOrders,
        failedPayments,
        refundedOrders,
        pendingOrders,
        lowStock: lowStockCount,
        revenueByMethod: {
          online: onlineRevenue,
          cod: codRevenue
        }
      },
      monthly,
      recentOrders,
      topProducts: topProducts.map((p) => ({ ...p, image: imageById.get(String(p._id)) || '' })),
      lowStockProducts,
      recentActivity
    });
  } catch (error) {
    console.error('Get Dashboard Stats Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to fetch dashboard stats.' });
  }
};

// @desc    Get admin settings
// @route   GET /api/admin/settings
// @access  Private/Admin
const getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    } else if (!settings.shopName || /treeborn/i.test(settings.shopName)) {
      settings.shopName = 'CosmeGlow Skincare';
      await settings.save();
    }
    const payload = settings.toObject ? settings.toObject() : settings;
    payload.shopBanners = Array.isArray(payload.shopBanners) ? payload.shopBanners.filter(Boolean) : [];
    payload.shopBanner = payload.shopBanner || payload.shopBanners[0] || '';
    payload.mobileBanners = Array.isArray(payload.mobileBanners) ? payload.mobileBanners.filter(Boolean) : [];
    payload.shopMobileBanners = Array.isArray(payload.shopMobileBanners) ? payload.shopMobileBanners.filter(Boolean) : [];
    return res.status(200).json({ settings: payload });
  } catch (error) {
    console.error('Admin Get Settings Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to get settings.' });
  }
};

// Only site paths ("/shop") and http(s) URLs may be used as banner links
const isSafeBannerLink = (link) => /^\/(?![/\\])/.test(link) || /^https?:\/\//i.test(link);

const cleanBannerLinks = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) => ({
      image: String(item?.image || '').trim(),
      link: String(item?.link || '').trim()
    }))
    .filter((item) => item.image && isSafeBannerLink(item.link));

// @desc    Update admin settings
// @route   PUT /api/admin/settings
// @access  Private/Admin
const updateSettings = async (req, res) => {
  try {
    const { 
      email, 
      whatsappNumber, 
      themeColor, 
      enableCreditCard, 
      enableRazorpay,
      enablePaypal, 
      enableCOD, 
      privacyPolicy, 
      termsConditions, 
      homepageImages,
      shopName,
      address,
      gstNumber,
      logo,
      enableTax,
      taxPercentage,
      taxName,
      enableDeliveryCharge,
      deliveryCharge,
      enableFreeDeliveryThreshold,
      freeDeliveryThreshold,
      banners,
      mobileBanners,
      shopBanner,
      shopBanners,
      shopMobileBanners,
      bannerLinks
    } = req.body;

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings();
    }

    const previousMedia = ownMediaUrls(settings);

    settings.email = email !== undefined ? email : settings.email;
    settings.whatsappNumber = whatsappNumber !== undefined ? whatsappNumber : settings.whatsappNumber;
    settings.themeColor = themeColor !== undefined ? themeColor : settings.themeColor;
    settings.enableCreditCard = enableCreditCard !== undefined ? enableCreditCard : settings.enableCreditCard;
    settings.enableRazorpay = enableRazorpay !== undefined ? enableRazorpay : settings.enableRazorpay;
    settings.enablePaypal = enablePaypal !== undefined ? enablePaypal : settings.enablePaypal;
    settings.enableCOD = enableCOD !== undefined ? enableCOD : settings.enableCOD;
    settings.privacyPolicy = privacyPolicy !== undefined ? privacyPolicy : settings.privacyPolicy;
    settings.termsConditions = termsConditions !== undefined ? termsConditions : settings.termsConditions;
    settings.homepageImages = homepageImages !== undefined ? homepageImages : settings.homepageImages;
    settings.shopName = shopName !== undefined ? shopName : settings.shopName;
    settings.address = address !== undefined ? address : settings.address;
    settings.gstNumber = gstNumber !== undefined ? gstNumber : settings.gstNumber;
    settings.logo = logo !== undefined ? logo : settings.logo;
    settings.enableTax = enableTax !== undefined ? enableTax : settings.enableTax;
    settings.taxPercentage = taxPercentage !== undefined ? taxPercentage : settings.taxPercentage;
    settings.taxName = taxName !== undefined ? taxName : settings.taxName;
    settings.enableDeliveryCharge = enableDeliveryCharge !== undefined ? enableDeliveryCharge : settings.enableDeliveryCharge;
    settings.deliveryCharge = deliveryCharge !== undefined ? deliveryCharge : settings.deliveryCharge;
    settings.enableFreeDeliveryThreshold = enableFreeDeliveryThreshold !== undefined ? enableFreeDeliveryThreshold : settings.enableFreeDeliveryThreshold;
    settings.freeDeliveryThreshold = freeDeliveryThreshold !== undefined ? freeDeliveryThreshold : settings.freeDeliveryThreshold;
    settings.banners = banners !== undefined ? banners : settings.banners;
    if (mobileBanners !== undefined) {
      settings.mobileBanners = Array.isArray(mobileBanners) ? mobileBanners.filter(Boolean) : [];
      settings.markModified('mobileBanners');
    }
    if (shopMobileBanners !== undefined) {
      settings.shopMobileBanners = Array.isArray(shopMobileBanners) ? shopMobileBanners.filter(Boolean) : [];
      settings.markModified('shopMobileBanners');
    }
    if (bannerLinks !== undefined) {
      settings.bannerLinks = cleanBannerLinks(bannerLinks);
      settings.markModified('bannerLinks');
    }
    settings.shopBanner = shopBanner !== undefined ? shopBanner : settings.shopBanner;
    if (shopBanners !== undefined) {
      settings.shopBanners = Array.isArray(shopBanners) ? shopBanners.filter(Boolean) : [];
      settings.markModified('shopBanners');
      if (!settings.shopBanner && settings.shopBanners[0]) {
        settings.shopBanner = settings.shopBanners[0];
      }
    }

    const updated = await settings.save();
    cleanUpRemovedMedia(previousMedia, updated);
    const payload = updated.toObject ? updated.toObject() : updated;
    payload.shopBanners = Array.isArray(payload.shopBanners) ? payload.shopBanners.filter(Boolean) : [];
    payload.shopBanner = payload.shopBanner || payload.shopBanners[0] || '';
    payload.mobileBanners = Array.isArray(payload.mobileBanners) ? payload.mobileBanners.filter(Boolean) : [];
    payload.shopMobileBanners = Array.isArray(payload.shopMobileBanners) ? payload.shopMobileBanners.filter(Boolean) : [];
    return res.status(200).json({ message: 'Settings updated successfully', settings: payload });
  } catch (error) {
    console.error('Admin Update Settings Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to update settings.' });
  }
};

// @desc    Get admin notifications (Bell Icon)
// @route   GET /api/admin/notifications
// @access  Private/Admin
const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find().sort({ createdAt: -1 }).limit(20);
    return res.status(200).json({ notifications });
  } catch (error) {
    console.error('Get Notifications Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to fetch notifications.' });
  }
};

// @desc    Mark notification as read
// @route   PUT /api/admin/notifications/:id/read
// @access  Private/Admin
const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    return res.status(200).json({ message: 'Notification marked as read', notification });
  } catch (error) {
    console.error('Mark Notification Read Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to update notification.' });
  }
};

// @desc    Delete/Clear all notifications
// @route   DELETE /api/admin/notifications
// @access  Private/Admin
const clearNotifications = async (req, res) => {
  try {
    await Notification.deleteMany({});
    return res.status(200).json({ message: 'All notifications cleared successfully.' });
  } catch (error) {
    console.error('Clear Notifications Error:', error);
    return res.status(500).json({ message: 'Server error.' });
  }
};

const getApiMetrics = async (req, res) => {
  try {
    const { isStorageConfigured, getStorageUsage } = require('../../util/storage.util');
    const shiprocketService = require('../../services/shiprocket.service');

    // 1. Brevo Metrics
    let brevoMetrics = {
      status: 'Disconnected',
      plan: 'Free Tier',
      dailyLimit: 300,
      emailsSentToday: 0,
      emailsSentThisMonth: 0,
      remainingCredits: 300,
      apiConnected: false
    };

    if (process.env.BREVO_API_KEY) {
      try {
        const headers = {
          'accept': 'application/json',
          'api-key': process.env.BREVO_API_KEY
        };

        const response = await fetch('https://api.brevo.com/v3/account', { headers });
        if (response.ok) {
          const data = await response.json();
          
          const now = new Date();
          const todayStr = now.toISOString().split('T')[0];
          const firstOfMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

          let sentToday = 0;
          let sentThisMonth = 0;

          try {
            const todayRes = await fetch(`https://api.brevo.com/v3/smtp/statistics/aggregatedReport?startDate=${todayStr}&endDate=${todayStr}`, { headers });
            if (todayRes.ok) {
              const todayData = await todayRes.json();
              sentToday = todayData.requests || 0;
            }
          } catch (e) {
            console.error('Error fetching Brevo today report:', e);
          }

          try {
            const monthRes = await fetch(`https://api.brevo.com/v3/smtp/statistics/aggregatedReport?startDate=${firstOfMonthStr}&endDate=${todayStr}`, { headers });
            if (monthRes.ok) {
              const monthData = await monthRes.json();
              sentThisMonth = monthData.requests || 0;
            }
          } catch (e) {
            console.error('Error fetching Brevo month report:', e);
          }

          const plan = data.plan?.find(p => p.creditsType === 'sendLimit') || data.plan?.[0];
          const isFreePlan = !plan || plan.type === 'free';
          // On the free plan the credits are what is left of today's 300 emails
          const credits = Number(plan?.credits);
          const remaining = Number.isFinite(credits) ? credits : Math.max(0, 300 - sentToday);
          const calculatedToday = isFreePlan ? Math.max(sentToday, 300 - remaining) : sentToday;

          brevoMetrics = {
            status: 'Connected',
            plan: isFreePlan ? 'Free (300 emails a day)' : 'Paid plan',
            dailyLimit: isFreePlan ? 300 : null,
            emailsSentToday: calculatedToday,
            emailsSentThisMonth: Math.max(sentThisMonth, calculatedToday),
            remainingCredits: remaining,
            apiConnected: true
          };
        }
      } catch (err) {
        console.error('Error fetching Brevo account info:', err);
      }
    }

    if (!brevoMetrics.apiConnected) {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const ordersToday = await Order.countDocuments({ createdAt: { $gte: startOfToday } });
      const usersToday = await User.countDocuments({ createdAt: { $gte: startOfToday } });
      const ordersMonth = await Order.countDocuments({ createdAt: { $gte: startOfMonth } });
      const usersMonth = await User.countDocuments({ createdAt: { $gte: startOfMonth } });

      const calculatedToday = (ordersToday * 2) + usersToday;
      const calculatedMonth = (ordersMonth * 2) + usersMonth;

      // Brevo did not answer: guess from the emails that orders and sign-ups cause
      brevoMetrics.estimated = true;
      brevoMetrics.emailsSentToday = calculatedToday;
      brevoMetrics.emailsSentThisMonth = calculatedMonth;
      brevoMetrics.remainingCredits = Math.max(0, 300 - calculatedToday);
      brevoMetrics.status = process.env.SMTP_USER || process.env.BREVO_API_KEY ? 'SMTP Active' : 'Disconnected';
    }

    // 2. Cloudflare R2 (image storage) metrics
    const storageMetrics = {
      status: 'Not configured',
      plan: 'Free Tier (10 GB)',
      fileCount: 0,
      storageUsedMb: 0,
      storageLimitMb: 10000,
      apiConnected: false
    };

    if (isStorageConfigured()) {
      try {
        const usage = await getStorageUsage();
        storageMetrics.status = 'Connected';
        storageMetrics.fileCount = usage.fileCount;
        storageMetrics.storageUsedMb = parseFloat((usage.bytes / 1e6).toFixed(2));
        storageMetrics.apiConnected = true;
      } catch (err) {
        console.error('Error fetching R2 usage:', err.message);
        storageMetrics.status = 'Connection error';
      }
    }

    // 3. Shiprocket Metrics
    const isDelivered = { deliveryStatus: /^delivered\b/i };
    const isReturned = { deliveryStatus: /\brto\b/i };
    const [processedShipments, activeShipments, deliveredCount, returnedCount] = await Promise.all([
      Order.countDocuments({ shipmentCreated: true }),
      Order.countDocuments({ shipmentCreated: true, status: { $ne: 'Cancelled' }, $nor: [isDelivered, isReturned] }),
      Order.countDocuments({ shipmentCreated: true, ...isDelivered }),
      Order.countDocuments({ shipmentCreated: true, ...isReturned })
    ]);
    const finishedCount = deliveredCount + returnedCount;

    const shiprocketMetrics = {
      status: 'Not configured',
      walletBalance: 0,
      processedShipments,
      activeShipments,
      deliveredShipments: deliveredCount,
      // null until the first parcel is delivered or returned
      deliverySuccessRate: finishedCount > 0 ? Math.round((deliveredCount / finishedCount) * 1000) / 10 : null,
      apiConnected: false
    };

    if (process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD) {
      try {
        const wallet = await shiprocketService.getWalletBalance();
        shiprocketMetrics.walletBalance = parseFloat(wallet?.data?.balance_amount) || 0;
        shiprocketMetrics.status = 'Connected';
        shiprocketMetrics.apiConnected = true;
      } catch (err) {
        console.error('Error fetching Shiprocket usage:', err.message);
        shiprocketMetrics.status = 'Connection error';
      }
    }

    // 4. MongoDB Metrics
    let mongodbMetrics = {
      status: 'Disconnected',
      dbName: '',
      host: '',
      collectionsCount: 0,
      totalSize: '0 MB',
      storageUsedMb: 0,
      storageLimitMb: 512,
      documentCount: 0,
      apiConnected: false
    };

    try {
      const state = mongoose.connection.readyState;
      const states = {
        0: 'Disconnected',
        1: 'Connected',
        2: 'Connecting',
        3: 'Disconnecting'
      };

      if (state === 1) {
        const db = mongoose.connection.db;
        const stats = await db.stats();
        
        const sizeInMb = parseFloat((stats.dataSize / (1024 * 1024)).toFixed(3));

        mongodbMetrics = {
          status: states[state],
          dbName: mongoose.connection.name || 'cosmeglow',
          host: mongoose.connection.host || '',
          collectionsCount: stats.collections || 0,
          totalSize: `${sizeInMb} MB`,
          storageUsedMb: sizeInMb,
          storageLimitMb: 512,
          documentCount: stats.objects || 0,
          apiConnected: true
        };
      } else {
        mongodbMetrics.status = states[state] || 'Disconnected';
      }
    } catch (err) {
      console.error('Error fetching MongoDB stats:', err);
      mongodbMetrics.status = 'Connection error';
    }

    return res.status(200).json({
      success: true,
      metrics: {
        brevo: brevoMetrics,
        storage: storageMetrics,
        shiprocket: shiprocketMetrics,
        mongodb: mongodbMetrics
      }
    });

  } catch (error) {
    console.error('Get API Metrics Error:', error);
    return res.status(500).json({ message: 'Failed to retrieve API metrics' });
  }
};

// @desc    Send test email via Brevo / SMTP
// @route   POST /api/admin/test-email
// @access  Private/Admin
const sendTestEmailAdmin = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Recipient email address is required.' });
    }

    const { validateEmailAddress } = require('../../util/emailValidation.util');
    const emailCheck = validateEmailAddress(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.reason });
    }

    const { sendVerificationEmail } = require('../../util/email.util');
    await sendVerificationEmail(email, 'CosmeGlow Administrator', 'TEST_TOKEN_12345');

    return res.status(200).json({
      message: `Test email dispatched successfully to ${email}!`
    });
  } catch (error) {
    console.error('Send Test Email Error:', error);
    return res.status(500).json({ message: error.message || 'Failed to send test email.' });
  }
};

module.exports = {
  getDashboardStats,
  getSettings,
  updateSettings,
  getNotifications,
  markNotificationRead,
  clearNotifications,
  getApiMetrics,
  sendTestEmailAdmin
};
