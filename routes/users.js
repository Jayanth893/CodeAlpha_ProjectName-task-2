const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Post = require('../models/Post');
const Follow = require('../models/Follow');
const { protect } = require('../middleware/auth');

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
