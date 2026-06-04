const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const User = require('../models/User');
const Post = require('../models/Post');
const Follow = require('../models/Follow');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

// Multer Config for Profile Avatar Uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'public/uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB Limit
  fileFilter: function (req, file, cb) {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only images are allowed (jpeg, jpg, png, gif, webp)'));
  }
});

// @route   GET /api/users/:userId
// @desc    Get user profile details, follower counts, and their posts
// @access  Public
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if valid ObjectId format
    if (!userId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid User ID format' });
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // 1. Fetch Follow Counts
    const followerCount = await Follow.countDocuments({ following: userId });
    const followingCount = await Follow.countDocuments({ follower: userId });

    // 2. Check if current viewer is following target user
    let isFollowing = false;
    if (req.cookies && req.cookies.token) {
      try {
        const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET || 'super_secret_echo_token_phrase_123');
        const followDoc = await Follow.findOne({ follower: decoded.id, following: userId });
        if (followDoc) {
          isFollowing = true;
        }
      } catch (err) {
        // Suppress error and treat as guest
      }
    }

    // 3. Fetch Posts created by this user
    const posts = await Post.find({ author: userId })
      .populate('author', 'username profilePictureUrl')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      user,
      followerCount,
      followingCount,
      isFollowing,
      posts
    });
  } catch (error) {
    console.error('[Get Profile Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching user profile' });
  }
});

// @route   PUT /api/users/update
// @desc    Update user profile configurations
// @access  Private
router.put('/update', protect, upload.single('profilePicture'), async (req, res) => {
  try {
    const { username, email, bio, password } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    // Username validation if updated
    if (username && username.toLowerCase() !== user.username) {
      if (!username.match(/^[a-zA-Z0-9_]+$/)) {
        return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
      }
      if (username.length < 3 || username.length > 20) {
        return res.status(400).json({ error: 'Username must be between 3 and 20 characters' });
      }
      const existing = await User.findOne({ username: username.toLowerCase() });
      if (existing) {
        return res.status(400).json({ error: 'Username is already taken' });
      }
      user.username = username.toLowerCase();
    }

    // Email validation if updated
    if (email && email.toLowerCase() !== user.email) {
      if (!email.match(/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(400).json({ error: 'Email is already registered' });
      }
      user.email = email.toLowerCase();
    }

    if (bio !== undefined) {
      if (bio.length > 160) {
        return res.status(400).json({ error: 'Bio cannot exceed 160 characters' });
      }
      user.bio = bio;
    }

    // Saved avatar upload path
    if (req.file) {
      user.profilePictureUrl = `/uploads/${req.file.filename}`;
    }

    // Password change
    if (password && password.trim() !== '') {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      const bcrypt = require('bcryptjs');
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();

    return res.status(200).json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        profilePictureUrl: user.profilePictureUrl
      }
    });
  } catch (error) {
    console.error('[Update Profile Error]:', error.message);
    return res.status(500).json({ error: error.message || 'Internal server error updating profile' });
  }
});

// @route   POST /api/users/:userId/follow
// @desc    Toggle Follow/Unfollow a user profile
// @access  Private
router.post('/:userId/follow', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (!userId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid User ID format' });
    }

    if (currentUserId.toString() === userId) {
      return res.status(400).json({ error: 'You cannot follow yourself' });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User to follow not found' });
    }

    // Check if already following
    const followDoc = await Follow.findOne({ follower: currentUserId, following: userId });

    let followingState = false;
    if (followDoc) {
      // Already following: Unfollow
      await Follow.deleteOne({ _id: followDoc._id });
      followingState = false;
    } else {
      // Not following: Follow
      await Follow.create({ follower: currentUserId, following: userId });
      followingState = true;

      // Trigger follow notification
      await Notification.create({
        recipient: userId,
        sender: currentUserId,
        type: 'follow'
      });
    }

    // Recalculate counts
    const followerCount = await Follow.countDocuments({ following: userId });
    const followingCount = await Follow.countDocuments({ follower: userId });

    return res.status(200).json({
      following: followingState,
      followerCount,
      followingCount,
      message: followingState ? 'Followed successfully' : 'Unfollowed successfully'
    });
  } catch (error) {
    console.error('[Follow Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error performing follow toggle' });
  }
});

module.exports = router;
