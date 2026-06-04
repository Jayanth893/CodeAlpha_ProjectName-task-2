const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// Helper to generate JWT and set cookie
const generateToken = (res, userId) => {
  const token = jwt.sign(
    { id: userId }, 
    process.env.JWT_SECRET || 'super_secret_echo_token_phrase_123',
    { expiresIn: '30d' }
  );

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
  });

  return token;
};

// @route   POST /api/auth/register
// @desc    Register a new user & login
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, bio, profilePictureUrl } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Please enter all required fields: username, email, password' });
    }

    // Check if user already exists (username or email)
    const existingUser = await User.findOne({ 
      $or: [
        { email: email.toLowerCase() },
        { username: username.toLowerCase() }
      ]
    });

    if (existingUser) {
      if (existingUser.username === username.toLowerCase()) {
        return res.status(400).json({ error: 'Username is already taken' });
      }
      return res.status(400).json({ error: 'Email is already registered' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user
    const newUser = await User.create({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password: passwordHash,
      bio: bio || '',
      profilePictureUrl: profilePictureUrl || ''
    });

    // Generate JWT cookie
    generateToken(res, newUser._id);

    return res.status(201).json({
      message: 'Account registered successfully',
      user: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
        bio: newUser.bio,
        profilePictureUrl: newUser.profilePictureUrl
      }
    });
  } catch (error) {
    console.error('[Register Error]:', error.message);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ error: messages.join(', ') });
    }
    return res.status(500).json({ error: 'Internal server error during registration' });
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token cookie
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;

    if (!emailOrUsername || !password) {
      return res.status(400).json({ error: 'Please enter all fields: username/email, password' });
    }

    const identifier = emailOrUsername.toLowerCase();
    
    // Find user by either email or username
    const user = await User.findOne({
      $or: [
        { email: identifier },
        { username: identifier }
      ]
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Generate JWT cookie
    generateToken(res, user._id);

    return res.status(200).json({
      message: 'Logged in successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        profilePictureUrl: user.profilePictureUrl
      }
    });
  } catch (error) {
    console.error('[Login Error]:', error.message);
    return res.status(500).json({ error: 'Internal server error during login' });
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user & clear cookie
// @access  Private
router.post('/logout', protect, (req, res) => {
  res.cookie('token', '', {
    httpOnly: true,
    expires: new Date(0)
  });
  return res.status(200).json({ message: 'Logged out successfully' });
});

// @route   GET /api/auth/me
// @desc    Get active user session
// @access  Private
router.get('/me', protect, (req, res) => {
  return res.status(200).json({ user: req.user });
});

module.exports = router;
