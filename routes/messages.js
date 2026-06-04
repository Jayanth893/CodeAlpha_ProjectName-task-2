const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   GET /api/messages/users
// @desc    Get all users list to chat with (excluding self)
// @access  Private
router.get('/users', protect, async (req, res) => {
  try {
    // Get all users
    const users = await User.find({ _id: { $ne: req.user._id } }).select('username profilePictureUrl bio');
    
    // For each user, fetch the last message exchanged to display as preview
    const usersWithLastMsg = await Promise.all(users.map(async (user) => {
      const lastMessage = await Message.findOne({
        $or: [
          { sender: req.user._id, recipient: user._id },
          { sender: user._id, recipient: req.user._id }
        ]
      })
      .sort({ createdAt: -1 })
      .select('contentText createdAt sender');
      
      return {
        _id: user._id,
        username: user.username,
        profilePictureUrl: user.profilePictureUrl,
        bio: user.bio,
        lastMessage: lastMessage ? {
          contentText: lastMessage.contentText,
          createdAt: lastMessage.createdAt,
          isSentByMe: lastMessage.sender.toString() === req.user._id.toString()
        } : null
      };
    }));

    // Sort by last message date if exists, otherwise alphabetically
    usersWithLastMsg.sort((a, b) => {
      if (a.lastMessage && b.lastMessage) {
        return new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt);
      }
      if (a.lastMessage) return -1;
      if (b.lastMessage) return 1;
      return a.username.localeCompare(b.username);
    });

    return res.status(200).json(usersWithLastMsg);
  } catch (error) {
    console.error('[Get Users Chat Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching chat list' });
  }
});

// @route   GET /api/messages/:userId
// @desc    Get message history between current user and target user
// @access  Private
router.get('/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid User ID format' });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, recipient: userId },
        { sender: userId, recipient: req.user._id }
      ]
    }).sort({ createdAt: 1 }); // Oldest first for chronological order

    // Mark these messages as read if the current user is the recipient
    await Message.updateMany(
      { sender: userId, recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json(messages);
  } catch (error) {
    console.error('[Get Messages History Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching message history' });
  }
});

// @route   POST /api/messages
// @desc    Send a direct message to a user
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { recipientId, contentText } = req.body;

    if (!recipientId || !contentText || contentText.trim() === '') {
      return res.status(400).json({ error: 'Recipient and content are required' });
    }

    if (!recipientId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid Recipient ID format' });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(404).json({ error: 'Recipient not found' });
    }

    const message = await Message.create({
      sender: req.user._id,
      recipient: recipientId,
      contentText: contentText.trim()
    });

    return res.status(201).json({
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('[Send Message Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error sending message' });
  }
});

module.exports = router;
