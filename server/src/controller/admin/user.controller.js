const User = require('../../models/user.model');
const Order = require('../../models/order.model');
const { containsText } = require('../../util/search.util');

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
const getAllUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 10000);
    const skip = (page - 1) * limit;
    const search = req.query.search || '';

    let query = {};
    if (search) {
      query.$or = [
        { name: containsText(search) },
        { email: containsText(search) },
        { phone: containsText(search) }
      ];
    }

    const [users, total] = await Promise.all([
      User.find(query).select('-password -refreshToken').sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(query)
    ]);

    // Get order count for each user
    const usersWithOrderCount = await Promise.all(
      users.map(async (user) => {
        const orderCount = await Order.countDocuments({ user: user._id });
        return {
          ...user.toObject(),
          orders: orderCount
        };
      })
    );

    return res.status(200).json({
      users: usersWithOrderCount,
      total,
      page,
      limit
    });
  } catch (error) {
    console.error('Get Admin Users Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to fetch users.' });
  }
};

// @desc    Get user by ID
// @route   GET /api/admin/users/:id
// @access  Private/Admin
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password -refreshToken');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 }).limit(10);
    const orderCount = await Order.countDocuments({ user: user._id });

    return res.status(200).json({
      user: {
        ...user.toObject(),
        orders: orderCount,
        recentOrders: orders
      }
    });
  } catch (error) {
    console.error('Get Admin User Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to fetch user.' });
  }
};

// @desc    Update user details
// @route   PUT /api/admin/users/:id
// @access  Private/Admin
const updateUser = async (req, res) => {
  try {
    const { name, email, phone, role } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.name = name || user.name;
    user.email = email ? email.toLowerCase() : user.email;
    user.phone = phone || user.phone;
    user.role = role === 'admin' ? 'admin' : 'user';

    const updatedUser = await user.save();

    return res.status(200).json({
      message: 'User updated successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('Update Admin User Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to update user.' });
  }
};

// @desc    Delete user
// @route   DELETE /api/admin/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Cannot delete admin user.' });
    }
    await User.findByIdAndDelete(req.params.id);
    return res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete Admin User Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to delete user.' });
  }
};

// @desc    Bulk delete users
// @route   POST /api/admin/users/bulk-delete
// @access  Private/Admin
const bulkDeleteUsers = async (req, res) => {
  try {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: 'No users selected.' });
    }

    // Exclude any admin users from bulk deletion
    const result = await User.deleteMany({
      _id: { $in: userIds },
      role: { $ne: 'admin' }
    });

    return res.status(200).json({
      message: `Successfully deleted ${result.deletedCount} user(s).`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Bulk Delete Users Error:', error);
    return res.status(500).json({ message: 'Server error. Failed to delete users.' });
  }
};

// @desc    Send custom email to user(s)
// @route   POST /api/admin/send-email
// @access  Private/Admin
const sendEmailToUser = async (req, res) => {
  try {
    const { email, emails, sendToAll, subject, message, cc, bcc, logoUrl } = req.body;

    if (!subject || !subject.trim()) {
      return res.status(400).json({ message: 'Email subject is required.' });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Email message description is required.' });
    }

    const { validateEmailAddress } = require('../../util/emailValidation.util');
    const { sendCustomAdminEmail } = require('../../util/email.util');

    // Validate CC if provided
    if (cc && typeof cc === 'string' && cc.trim()) {
      const ccItems = cc.split(/[,;\n\r]+/).map(e => e.trim()).filter(Boolean);
      for (const item of ccItems) {
        const emailMatch = item.match(/<([^>]+)>/) ? item.match(/<([^>]+)>/)[1].trim() : item;
        const check = validateEmailAddress(emailMatch);
        if (!check.valid) {
          return res.status(400).json({ message: `Invalid email in CC: "${item}". Please enter a valid email (e.g. name@example.com).` });
        }
      }
    }

    // Validate BCC if provided
    if (bcc && typeof bcc === 'string' && bcc.trim()) {
      const bccItems = bcc.split(/[,;\n\r]+/).map(e => e.trim()).filter(Boolean);
      for (const item of bccItems) {
        const emailMatch = item.match(/<([^>]+)>/) ? item.match(/<([^>]+)>/)[1].trim() : item;
        const check = validateEmailAddress(emailMatch);
        if (!check.valid) {
          return res.status(400).json({ message: `Invalid email in BCC: "${item}". Please enter a valid email (e.g. name@example.com).` });
        }
      }
    }

    // Case 1: Send to All Registered Users
    if (sendToAll) {
      const users = await User.find({ role: 'user', email: { $nin: [null, ''] } }).select('email name');
      if (!users || users.length === 0) {
        return res.status(404).json({ message: 'No registered users found to send email to.' });
      }

      let successCount = 0;
      let failureCount = 0;

      for (const u of users) {
        try {
          await sendCustomAdminEmail({
            to: u.email.trim(),
            subject: subject.trim(),
            message: message.trim(),
            cc,
            bcc,
            logoUrl
          });
          successCount++;
        } catch (err) {
          console.error(`Failed to send email to ${u.email}:`, err);
          failureCount++;
        }
      }

      if (successCount === 0) {
        return res.status(502).json({ message: 'The email could not be sent to anyone. Please check the email service.' });
      }

      return res.status(200).json({
        success: true,
        message: `Email broadcast completed. Dispatched to ${successCount} user(s).${failureCount > 0 ? ` Failed: ${failureCount}.` : ''}`,
        count: successCount
      });
    }

    // Case 2: Array of recipient emails
    if (Array.isArray(emails) && emails.length > 0) {
      let successCount = 0;
      for (const recipient of emails) {
        const cleanEmail = typeof recipient === 'string' ? recipient.trim() : recipient?.email?.trim();
        if (cleanEmail) {
          try {
            await sendCustomAdminEmail({
              to: cleanEmail,
              subject: subject.trim(),
              message: message.trim(),
              cc,
              bcc,
              logoUrl
            });
            successCount++;
          } catch (err) {
            console.error(`Failed to send to ${cleanEmail}:`, err);
          }
        }
      }

      if (successCount === 0) {
        return res.status(502).json({ message: 'The email could not be sent to anyone. Please check the email service.' });
      }
      if (successCount < emails.length) {
        return res.status(200).json({
          success: true,
          message: `Email sent to ${successCount} of ${emails.length} recipients.`,
          count: successCount
        });
      }

      return res.status(200).json({
        success: true,
        message: `Dispatched email to ${successCount} recipient(s) successfully!`,
        count: successCount
      });
    }

    // Case 3: Single recipient email
    if (!email || !email.trim()) {
      return res.status(400).json({ message: 'Recipient email address is required.' });
    }

    const cleanEmail = email.trim();
    const emailCheck = validateEmailAddress(cleanEmail);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.reason || 'Invalid recipient email address format.' });
    }

    await sendCustomAdminEmail({
      to: cleanEmail,
      subject: subject.trim(),
      message: message.trim(),
      cc,
      bcc,
      logoUrl
    });

    return res.status(200).json({
      success: true,
      message: `Email sent successfully to ${cleanEmail}!`
    });
  } catch (error) {
    console.error('Send Email Admin Error:', error);
    return res.status(500).json({
      message: error.message || 'Server error. Failed to send email.'
    });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  bulkDeleteUsers,
  sendEmailToUser
};
