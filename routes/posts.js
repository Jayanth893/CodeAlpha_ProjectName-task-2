const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

// Multer Storage Configuration for Post Attachments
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
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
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

// @route   GET /api/posts
// @desc    Get all posts in reverse-chronological order
// @access  Public
router.get('/', async (req, res) => {
  try {
    const posts = await Post.find()
      .populate('author', 'username profilePictureUrl')
      .sort({ createdAt: -1 });

    // Aggregate comment counts for each post in a single sweep
    const feed = await Promise.all(posts.map(async (post) => {
      const commentsCount = await Comment.countDocuments({ post: post._id });
      return {
        _id: post._id,
        author: post.author,
        contentText: post.contentText,
        imageUrl: post.imageUrl,
        likes: post.likes,
        commentsCount,
        createdAt: post.createdAt
      };
    }));

    return res.status(200).json(feed);
  } catch (error) {
    console.error('[Get Posts Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching posts feed' });
  }
});

// @route   POST /api/posts
// @desc    Publish a new text post (with optional local image upload or URL)
// @access  Private
router.post('/', protect, upload.single('postImage'), async (req, res) => {
  try {
    const { contentText, imageUrl } = req.body;

    if (!contentText || contentText.trim() === '') {
      return res.status(400).json({ error: 'Post content cannot be empty' });
    }

    if (contentText.length > 500) {
      return res.status(400).json({ error: 'Post content cannot exceed 500 characters' });
    }

    let finalImageUrl = imageUrl || '';
    if (req.file) {
      finalImageUrl = `/uploads/${req.file.filename}`;
    }

    const post = await Post.create({
      author: req.user._id,
      contentText: contentText.trim(),
      imageUrl: finalImageUrl
    });

    // Populate author details to send back to front-end for immediate prepending
    const populatedPost = await Post.findById(post._id).populate('author', 'username profilePictureUrl');

    return res.status(201).json({
      message: 'Post published successfully',
      post: {
        _id: populatedPost._id,
        author: populatedPost.author,
        contentText: populatedPost.contentText,
        imageUrl: populatedPost.imageUrl,
        likes: populatedPost.likes,
        commentsCount: 0,
        createdAt: populatedPost.createdAt
      }
    });
  } catch (error) {
    console.error('[Create Post Error]:', error.message);
    return res.status(500).json({ error: error.message || 'Internal server error publishing post' });
  }
});

// @route   POST /api/posts/:postId/like
// @desc    Toggle Like / Unlike a post and trigger notification
// @access  Private
router.post('/:postId/like', protect, async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user._id;

    if (!postId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid Post ID format' });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const isLiked = post.likes.includes(userId);
    
    if (isLiked) {
      // Already liked: Unlike it (pull user from array)
      post.likes.pull(userId);
      // Optional: Delete existing notification
      await Notification.deleteOne({ recipient: post.author, sender: userId, type: 'like', post: postId });
    } else {
      // Not liked: Like it (push user to array uniquely)
      post.likes.addToSet(userId);

      // Create notification (if liking someone else's post)
      if (post.author.toString() !== userId.toString()) {
        await Notification.create({
          recipient: post.author,
          sender: userId,
          type: 'like',
          post: postId
        });
      }
    }

    await post.save();

    return res.status(200).json({
      liked: !isLiked,
      likeCount: post.likes.length,
      likes: post.likes
    });
  } catch (error) {
    console.error('[Like Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error toggling like' });
  }
});

// @route   GET /api/posts/:postId/comments
// @desc    Get comments for a specific post
// @access  Public
router.get('/:postId/comments', async (req, res) => {
  try {
    const { postId } = req.params;

    if (!postId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid Post ID format' });
    }

    const comments = await Comment.find({ post: postId })
      .populate('author', 'username profilePictureUrl')
      .sort({ createdAt: 1 }); // Oldest first for readability in threads

    return res.status(200).json(comments);
  } catch (error) {
    console.error('[Get Comments Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error fetching comments' });
  }
});

// @route   POST /api/posts/:postId/comments
// @desc    Add a comment to a specific post and trigger notification
// @access  Private
router.post('/:postId/comments', protect, async (req, res) => {
  try {
    const { postId } = req.params;
    const { contentText } = req.body;

    if (!postId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid Post ID format' });
    }

    if (!contentText || contentText.trim() === '') {
      return res.status(400).json({ error: 'Comment content cannot be empty' });
    }

    if (contentText.length > 280) {
      return res.status(400).json({ error: 'Comment content cannot exceed 280 characters' });
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post to comment on not found' });
    }

    const comment = await Comment.create({
      post: postId,
      author: req.user._id,
      contentText: contentText.trim()
    });

    const populatedComment = await Comment.findById(comment._id)
      .populate('author', 'username profilePictureUrl');

    // Create notification (if commenting on someone else's post)
    if (post.author.toString() !== req.user._id.toString()) {
      await Notification.create({
        recipient: post.author,
        sender: req.user._id,
        type: 'comment',
        post: postId,
        comment: comment._id
      });
    }

    return res.status(201).json({
      message: 'Comment added successfully',
      comment: populatedComment
    });
  } catch (error) {
    console.error('[Add Comment Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error adding comment' });
  }
});

module.exports = router;
