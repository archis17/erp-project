const express = require('express');
const { authenticate, generateToken, generateRefreshToken, verifyRefreshToken } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { userValidation } = require('../middlewares/validation');
const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');

const router = express.Router();

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public (for students), Private (for faculty/admin)
const register = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, password, role, phone, dateOfBirth, gender, address } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(400).json({
      success: false,
      message: 'User with this email already exists'
    });
  }

  // Create user
  const user = new User({
    firstName,
    lastName,
    email,
    password,
    role,
    phone,
    dateOfBirth,
    gender,
    address
  });

  await user.save();

  // Generate tokens
  const token = generateToken({ id: user._id, role: user.role });
  const refreshToken = generateRefreshToken({ id: user._id });

  // Save refresh token
  user.refreshTokens.push({ token: refreshToken });
  await user.save();

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: {
      user: user.toJSON(),
      token,
      refreshToken
    }
  });
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user and include password for comparison
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password'
    });
  }

  // Check if user is active
  if (!user.isActive) {
    return res.status(401).json({
      success: false,
      message: 'Account is deactivated'
    });
  }

  // Check password
  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password'
    });
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate tokens
  const token = generateToken({ id: user._id, role: user.role });
  const refreshToken = generateRefreshToken({ id: user._id });

  // Save refresh token
  user.refreshTokens.push({ token: refreshToken });
  await user.save();

  // Get additional user info based on role
  let additionalInfo = {};
  if (user.role === 'student') {
    const student = await Student.findOne({ user: user._id }).populate('course department');
    additionalInfo = { student };
  } else if (user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: user._id }).populate('department subjects');
    additionalInfo = { faculty };
  }

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: user.toJSON(),
      ...additionalInfo,
      token,
      refreshToken
    }
  });
});

// @route   POST /api/auth/refresh
// @desc    Refresh access token
// @access  Public
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: 'Refresh token is required'
    });
  }

  try {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    // Check if refresh token exists in user's tokens
    const tokenExists = user.refreshTokens.some(tokenObj => tokenObj.token === refreshToken);
    if (!tokenExists) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const newToken = generateToken({ id: user._id, role: user.role });
    const newRefreshToken = generateRefreshToken({ id: user._id });

    // Remove old refresh token and add new one
    user.refreshTokens = user.refreshTokens.filter(tokenObj => tokenObj.token !== refreshToken);
    user.refreshTokens.push({ token: newRefreshToken });
    await user.save();

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token: newToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid refresh token'
    });
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user
// @access  Private
const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: { token: refreshToken } }
    });
  }

  res.json({
    success: true,
    message: 'Logout successful'
  });
});

// @route   POST /api/auth/logout-all
// @desc    Logout from all devices
// @access  Private
const logoutAll = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $set: { refreshTokens: [] }
  });

  res.json({
    success: true,
    message: 'Logged out from all devices'
  });
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  const user = req.user;

  // Get additional user info based on role
  let additionalInfo = {};
  if (user.role === 'student') {
    const student = await Student.findOne({ user: user._id })
      .populate('course department')
      .populate('user', 'firstName lastName email phone');
    additionalInfo = { student };
  } else if (user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: user._id })
      .populate('department subjects')
      .populate('user', 'firstName lastName email phone');
    additionalInfo = { faculty };
  }

  res.json({
    success: true,
    data: {
      user: user.toJSON(),
      ...additionalInfo
    }
  });
});

// @route   PUT /api/auth/change-password
// @desc    Change user password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await User.findById(req.user._id).select('+password');

  // Check current password
  const isCurrentPasswordValid = await user.comparePassword(currentPassword);
  if (!isCurrentPasswordValid) {
    return res.status(400).json({
      success: false,
      message: 'Current password is incorrect'
    });
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const { firstName, lastName, phone, dateOfBirth, gender, address } = req.body;

  const updateData = {};
  if (firstName) updateData.firstName = firstName;
  if (lastName) updateData.lastName = lastName;
  if (phone) updateData.phone = phone;
  if (dateOfBirth) updateData.dateOfBirth = dateOfBirth;
  if (gender) updateData.gender = gender;
  if (address) updateData.address = address;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    updateData,
    { new: true, runValidators: true }
  );

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: user.toJSON() }
  });
});

// Routes
router.post('/register', userValidation.register, validate, register);
router.post('/login', userValidation.login, validate, login);
router.post('/refresh', refreshToken);
router.post('/logout', authenticate, logout);
router.post('/logout-all', authenticate, logoutAll);
router.get('/me', authenticate, getMe);
router.put('/change-password', authenticate, userValidation.changePassword, validate, changePassword);
router.put('/profile', authenticate, userValidation.updateProfile, validate, updateProfile);

module.exports = router;
