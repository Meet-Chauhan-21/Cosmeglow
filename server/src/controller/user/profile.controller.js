const User = require('../../models/user.model');
const { uploadImageBuffer, isOwnCloudinaryUrl, destroyImagesByUrl } = require('../../util/cloudinary.util');

const toProfileResponse = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  avatar: u.avatar || '',
  addresses: u.addresses || []
});

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Protected
const getUserProfile = async (req, res) => {
  try {
    return res.status(200).json({ user: toProfileResponse(req.user) });
  } catch (error) {
    console.error('Get Profile Error:', error);
    return res.status(500).json({ message: 'Server error. Could not retrieve profile.' });
  }
};

// @desc    Update user profile details
// @route   PUT /api/users/profile
// @access  Protected
const updateUserProfile = async (req, res) => {
  try {
    const { name, email, phone, password, newPassword } = req.body;

    if (!name || !email || !phone) {
      return res.status(400).json({ message: 'Name, email, and phone number are required.' });
    }

    const { validateEmailAddress } = require('../../util/emailValidation.util');
    const emailCheck = validateEmailAddress(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.reason });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (email.toLowerCase() !== user.email.toLowerCase()) {
      const emailExists = await User.findOne({ email: email.toLowerCase() });
      if (emailExists) {
        return res.status(400).json({ message: 'Another account is already using this email address.' });
      }
    }

    user.name = name;
    user.email = email.toLowerCase();
    user.phone = phone;

    const pwdToSet = newPassword || password;
    if (pwdToSet) {
      if (pwdToSet.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
      }
      const bcrypt = require('bcryptjs');
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(pwdToSet, salt);
    }

    const updatedUser = await user.save();

    return res.status(200).json({
      message: 'Profile updated successfully',
      user: toProfileResponse(updatedUser)
    });
  } catch (error) {
    console.error('Update Profile Error:', error);
    return res.status(500).json({ message: 'Server error. Profile update failed.' });
  }
};

// @desc    Upload / replace the user's profile photo
// @route   POST /api/users/profile/avatar
// @access  Protected
const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image uploaded.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const { url } = await uploadImageBuffer(req.file.buffer, {
      folder: 'CosmeGlow/avatars',
      transformation: [{ width: 320, height: 320, crop: 'fill', gravity: 'face' }]
    });

    const previous = user.avatar;
    user.avatar = url;
    await user.save();

    // Remove the old photo only if it was one we uploaded (not a Google photo)
    if (previous && previous !== url && isOwnCloudinaryUrl(previous)) {
      await destroyImagesByUrl([previous]);
    }

    return res.status(200).json({ message: 'Profile photo updated', user: toProfileResponse(user) });
  } catch (error) {
    console.error('Upload Avatar Error:', error);
    return res.status(500).json({ message: 'Server error. Could not update profile photo.' });
  }
};

// @desc    Remove the user's profile photo
// @route   DELETE /api/users/profile/avatar
// @access  Protected
const removeAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const previous = user.avatar;
    user.avatar = '';
    await user.save();
    if (previous && isOwnCloudinaryUrl(previous)) {
      await destroyImagesByUrl([previous]);
    }
    return res.status(200).json({ message: 'Profile photo removed', user: toProfileResponse(user) });
  } catch (error) {
    console.error('Remove Avatar Error:', error);
    return res.status(500).json({ message: 'Server error. Could not remove profile photo.' });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
  uploadAvatar,
  removeAvatar
};
