const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

// @route   GET /api/notifications
// @desc    Get all notifications for logged-in user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'username profilePictureUrl')
      .populate('post', 'contentText')
      .sort({ createdAt: -1 });

    return res.status(200).json(notifications);
  } catch (error) {
    console.error('[Get Notifications Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching notifications' });
  }
});

// @route   POST /api/notifications/read
// @desc    Mark all notifications as read
// @access  Private
router.post('/read', protect, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('[Read Notifications Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error marking notifications as read' });
  }
});

module.exports = router;
