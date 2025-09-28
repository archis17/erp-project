const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { noticeValidation, commonValidation } = require('../middlewares/validation');
const Notice = require('../models/Notice');
const { upload, handleUploadError } = require('../middlewares/upload');

const router = express.Router();

// @route   GET /api/notices
// @desc    Get notices with pagination and filtering
// @access  Private
const getNotices = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {
    isActive: true,
    isPublished: true,
    validFrom: { $lte: new Date() },
    validUntil: { $gte: new Date() }
  };

  if (req.query.type) filter.type = req.query.type;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.search) {
    filter.$or = [
      { title: { $regex: req.query.search, $options: 'i' } },
      { content: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  // Filter by target audience
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
    filter.$or = [
      { targetAudience: 'all' },
      { targetAudience: req.user.role },
      { targetAudience: { $in: ['students', 'faculty'] } }
    ];
  }

  const notices = await Notice.find(filter)
    .populate('publishedBy', 'firstName lastName')
    .sort({ priority: -1, publishedAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Notice.countDocuments(filter);

  res.json({
    success: true,
    data: {
      notices,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalNotices: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/notices/:id
// @desc    Get notice by ID
// @access  Private
const getNoticeById = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id)
    .populate('publishedBy', 'firstName lastName')
    .populate('specificTargets.courses', 'name code')
    .populate('specificTargets.departments', 'name code')
    .populate('specificTargets.students', 'studentId')
    .populate('specificTargets.students.user', 'firstName lastName')
    .populate('specificTargets.faculty', 'employeeId')
    .populate('specificTargets.faculty.user', 'firstName lastName');

  if (!notice) {
    return res.status(404).json({
      success: false,
      message: 'Notice not found'
    });
  }

  // Mark as read if user is not the publisher
  if (notice.publishedBy._id.toString() !== req.user._id.toString()) {
    const alreadyRead = notice.readBy.some(read => 
      read.user.toString() === req.user._id.toString()
    );

    if (!alreadyRead) {
      notice.readBy.push({ user: req.user._id });
      await notice.save();
    }
  }

  res.json({
    success: true,
    data: { notice }
  });
});

// @route   POST /api/notices
// @desc    Create new notice
// @access  Private (Admin, Faculty)
const createNotice = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    type,
    priority,
    targetAudience,
    specificTargets,
    validFrom,
    validUntil,
    tags
  } = req.body;

  const notice = new Notice({
    title,
    content,
    type,
    priority,
    targetAudience,
    specificTargets: specificTargets || {},
    validFrom: new Date(validFrom),
    validUntil: new Date(validUntil),
    tags: tags || [],
    publishedBy: req.user._id
  });

  await notice.save();

  // Populate the created notice
  await notice.populate('publishedBy', 'firstName lastName');

  res.status(201).json({
    success: true,
    message: 'Notice created successfully',
    data: { notice }
  });
});

// @route   PUT /api/notices/:id
// @desc    Update notice
// @access  Private (Admin, Publisher)
const updateNotice = asyncHandler(async (req, res) => {
  const {
    title,
    content,
    type,
    priority,
    targetAudience,
    specificTargets,
    validFrom,
    validUntil,
    tags,
    isActive,
    isPublished
  } = req.body;

  const notice = await Notice.findById(req.params.id);
  if (!notice) {
    return res.status(404).json({
      success: false,
      message: 'Notice not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && 
      notice.publishedBy.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  const updateData = {};
  if (title) updateData.title = title;
  if (content) updateData.content = content;
  if (type) updateData.type = type;
  if (priority) updateData.priority = priority;
  if (targetAudience) updateData.targetAudience = targetAudience;
  if (specificTargets) updateData.specificTargets = specificTargets;
  if (validFrom) updateData.validFrom = new Date(validFrom);
  if (validUntil) updateData.validUntil = new Date(validUntil);
  if (tags) updateData.tags = tags;
  if (isActive !== undefined) updateData.isActive = isActive;
  if (isPublished !== undefined) updateData.isPublished = isPublished;

  const updatedNotice = await Notice.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  ).populate('publishedBy', 'firstName lastName');

  res.json({
    success: true,
    message: 'Notice updated successfully',
    data: { notice: updatedNotice }
  });
});

// @route   DELETE /api/notices/:id
// @desc    Delete notice (soft delete)
// @access  Private (Admin, Publisher)
const deleteNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id);
  if (!notice) {
    return res.status(404).json({
      success: false,
      message: 'Notice not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && 
      notice.publishedBy.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  const deletedNotice = await Notice.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  ).populate('publishedBy', 'firstName lastName');

  res.json({
    success: true,
    message: 'Notice deleted successfully',
    data: { notice: deletedNotice }
  });
});

// @route   POST /api/notices/:id/attachments
// @desc    Upload attachments for notice
// @access  Private (Admin, Publisher)
const uploadAttachments = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id);
  if (!notice) {
    return res.status(404).json({
      success: false,
      message: 'Notice not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && 
      notice.publishedBy.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No files uploaded'
    });
  }

  const attachments = req.files.map(file => ({
    filename: file.filename,
    originalName: file.originalname,
    path: file.path,
    size: file.size,
    mimeType: file.mimetype
  }));

  notice.attachments = [...(notice.attachments || []), ...attachments];
  await notice.save();

  res.json({
    success: true,
    message: 'Attachments uploaded successfully',
    data: { attachments }
  });
});

// @route   GET /api/notices/stats/overview
// @desc    Get notice statistics
// @access  Private (Admin)
const getNoticeStats = asyncHandler(async (req, res) => {
  const currentMonth = new Date();
  currentMonth.setDate(1);
  currentMonth.setHours(0, 0, 0, 0);

  const nextMonth = new Date(currentMonth);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  // Overall notice statistics
  const overallStats = await Notice.aggregate([
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 }
      }
    }
  ]);

  // Priority statistics
  const priorityStats = await Notice.aggregate([
    {
      $group: {
        _id: '$priority',
        count: { $sum: 1 }
      }
    }
  ]);

  // Monthly notice trends
  const monthlyStats = await Notice.aggregate([
    {
      $match: {
        publishedAt: { $gte: currentMonth, $lt: nextMonth }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$publishedAt' },
          month: { $month: '$publishedAt' },
          day: { $dayOfMonth: '$publishedAt' }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
  ]);

  // Publisher statistics
  const publisherStats = await Notice.aggregate([
    {
      $group: {
        _id: '$publishedBy',
        count: { $sum: 1 }
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }
    },
    {
      $unwind: '$user'
    },
    {
      $project: {
        publisherName: { $concat: ['$user.firstName', ' ', '$user.lastName'] },
        count: 1
      }
    },
    { $sort: { count: -1 } },
    { $limit: 10 }
  ]);

  res.json({
    success: true,
    data: {
      overallStats,
      priorityStats,
      monthlyStats,
      publisherStats
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getNotices);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getNoticeStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getNoticeById);
router.post('/', authenticate, authorize('super_admin', 'admin', 'faculty'), noticeValidation.create, validate, createNotice);
router.post('/:id/attachments', authenticate, authorize('super_admin', 'admin', 'faculty'), upload.array('attachments', 5), handleUploadError, uploadAttachments);
router.put('/:id', authenticate, commonValidation.mongoId('id'), validate, updateNotice);
router.delete('/:id', authenticate, commonValidation.mongoId('id'), validate, deleteNotice);

module.exports = router;
