const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { leaveValidation, commonValidation } = require('../middlewares/validation');
const Leave = require('../models/Leave');
const Faculty = require('../models/Faculty');
const { upload, handleUploadError } = require('../middlewares/upload');

const router = express.Router();

// @route   GET /api/leaves
// @desc    Get leave records with pagination and filtering
// @access  Private
const getLeaves = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.faculty) filter.faculty = req.query.faculty;
  if (req.query.leaveType) filter.leaveType = req.query.leaveType;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.dateFrom && req.query.dateTo) {
    filter.startDate = {
      $gte: new Date(req.query.dateFrom),
      $lte: new Date(req.query.dateTo)
    };
  }

  // Faculty can only see their own leaves
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty) {
      filter.faculty = faculty._id;
    }
  }

  const leaves = await Leave.find(filter)
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('reviewedBy', 'firstName lastName')
    .populate('substituteFaculty', 'employeeId')
    .populate('substituteFaculty.user', 'firstName lastName')
    .sort({ appliedAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Leave.countDocuments(filter);

  res.json({
    success: true,
    data: {
      leaves,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalRecords: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/leaves/:id
// @desc    Get leave by ID
// @access  Private
const getLeaveById = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id)
    .populate('faculty', 'employeeId designation')
    .populate('faculty.user', 'firstName lastName email')
    .populate('reviewedBy', 'firstName lastName')
    .populate('substituteFaculty', 'employeeId')
    .populate('substituteFaculty.user', 'firstName lastName');

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave record not found'
    });
  }

  // Check permissions
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty && leave.faculty._id.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
  }

  res.json({
    success: true,
    data: { leave }
  });
});

// @route   POST /api/leaves
// @desc    Apply for leave
// @access  Private (Faculty)
const applyLeave = asyncHandler(async (req, res) => {
  const {
    leaveType,
    startDate,
    endDate,
    reason,
    emergencyContact,
    substituteFaculty,
    isHalfDay,
    halfDayType
  } = req.body;

  // Get faculty info
  const faculty = await Faculty.findOne({ user: req.user._id });
  if (!faculty) {
    return res.status(400).json({
      success: false,
      message: 'Faculty profile not found'
    });
  }

  // Check for overlapping leaves
  const overlappingLeave = await Leave.findOne({
    faculty: faculty._id,
    status: { $in: ['pending', 'approved'] },
    $or: [
      {
        startDate: { $lte: new Date(endDate) },
        endDate: { $gte: new Date(startDate) }
      }
    ]
  });

  if (overlappingLeave) {
    return res.status(400).json({
      success: false,
      message: 'You already have a leave application for overlapping dates'
    });
  }

  const leave = new Leave({
    faculty: faculty._id,
    leaveType,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    reason,
    emergencyContact,
    substituteFaculty,
    isHalfDay,
    halfDayType,
    academicYear: new Date().getFullYear().toString()
  });

  await leave.save();

  // Populate the created leave
  await leave.populate([
    { path: 'faculty', select: 'employeeId' },
    { path: 'faculty.user', select: 'firstName lastName' },
    { path: 'substituteFaculty', select: 'employeeId' },
    { path: 'substituteFaculty.user', select: 'firstName lastName' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Leave application submitted successfully',
    data: { leave }
  });
});

// @route   PUT /api/leaves/:id/review
// @desc    Review leave application
// @access  Private (Admin)
const reviewLeave = asyncHandler(async (req, res) => {
  const { status, reviewComments } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid status. Must be approved or rejected'
    });
  }

  const leave = await Leave.findByIdAndUpdate(
    req.params.id,
    {
      status,
      reviewComments,
      reviewedBy: req.user._id,
      reviewedAt: new Date()
    },
    { new: true, runValidators: true }
  )
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('reviewedBy', 'firstName lastName')
    .populate('substituteFaculty', 'employeeId')
    .populate('substituteFaculty.user', 'firstName lastName');

  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave record not found'
    });
  }

  res.json({
    success: true,
    message: `Leave application ${status} successfully`,
    data: { leave }
  });
});

// @route   PUT /api/leaves/:id
// @desc    Update leave application
// @access  Private (Faculty - only pending leaves)
const updateLeave = asyncHandler(async (req, res) => {
  const {
    leaveType,
    startDate,
    endDate,
    reason,
    emergencyContact,
    substituteFaculty,
    isHalfDay,
    halfDayType
  } = req.body;

  const leave = await Leave.findById(req.params.id);
  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave record not found'
    });
  }

  // Check permissions
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty && leave.faculty.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Only allow updates for pending leaves
    if (leave.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending leave applications can be updated'
      });
    }
  }

  const updateData = {};
  if (leaveType) updateData.leaveType = leaveType;
  if (startDate) updateData.startDate = new Date(startDate);
  if (endDate) updateData.endDate = new Date(endDate);
  if (reason) updateData.reason = reason;
  if (emergencyContact) updateData.emergencyContact = emergencyContact;
  if (substituteFaculty) updateData.substituteFaculty = substituteFaculty;
  if (isHalfDay !== undefined) updateData.isHalfDay = isHalfDay;
  if (halfDayType) updateData.halfDayType = halfDayType;

  const updatedLeave = await Leave.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('substituteFaculty', 'employeeId')
    .populate('substituteFaculty.user', 'firstName lastName');

  res.json({
    success: true,
    message: 'Leave application updated successfully',
    data: { leave: updatedLeave }
  });
});

// @route   DELETE /api/leaves/:id
// @desc    Cancel leave application
// @access  Private (Faculty - only pending leaves)
const cancelLeave = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave record not found'
    });
  }

  // Check permissions
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty && leave.faculty.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Only allow cancellation for pending leaves
    if (leave.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending leave applications can be cancelled'
      });
    }
  }

  const cancelledLeave = await Leave.findByIdAndUpdate(
    req.params.id,
    { status: 'cancelled' },
    { new: true }
  )
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName');

  res.json({
    success: true,
    message: 'Leave application cancelled successfully',
    data: { leave: cancelledLeave }
  });
});

// @route   POST /api/leaves/:id/documents
// @desc    Upload supporting documents
// @access  Private (Faculty)
const uploadDocuments = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) {
    return res.status(404).json({
      success: false,
      message: 'Leave record not found'
    });
  }

  // Check permissions
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty && leave.faculty.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No files uploaded'
    });
  }

  const documents = req.files.map(file => ({
    filename: file.filename,
    originalName: file.originalname,
    path: file.path,
    size: file.size,
    mimeType: file.mimetype
  }));

  leave.supportingDocuments = [...(leave.supportingDocuments || []), ...documents];
  await leave.save();

  res.json({
    success: true,
    message: 'Documents uploaded successfully',
    data: { documents }
  });
});

// @route   GET /api/leaves/stats/overview
// @desc    Get leave statistics
// @access  Private (Admin)
const getLeaveStats = asyncHandler(async (req, res) => {
  const currentYear = new Date().getFullYear();
  const startOfYear = new Date(currentYear, 0, 1);
  const endOfYear = new Date(currentYear, 11, 31);

  // Overall leave statistics
  const overallStats = await Leave.aggregate([
    {
      $match: {
        appliedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalDays: { $sum: '$totalDays' }
      }
    }
  ]);

  // Leave type statistics
  const leaveTypeStats = await Leave.aggregate([
    {
      $match: {
        appliedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$leaveType',
        count: { $sum: 1 },
        totalDays: { $sum: '$totalDays' }
      }
    },
    { $sort: { count: -1 } }
  ]);

  // Faculty-wise leave statistics
  const facultyStats = await Leave.aggregate([
    {
      $match: {
        appliedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$faculty',
        totalLeaves: { $sum: 1 },
        totalDays: { $sum: '$totalDays' },
        approvedLeaves: {
          $sum: {
            $cond: [{ $eq: ['$status', 'approved'] }, 1, 0]
          }
        }
      }
    },
    {
      $lookup: {
        from: 'faculty',
        localField: '_id',
        foreignField: '_id',
        as: 'faculty'
      }
    },
    {
      $unwind: '$faculty'
    },
    {
      $lookup: {
        from: 'users',
        localField: 'faculty.user',
        foreignField: '_id',
        as: 'user'
      }
    },
    {
      $unwind: '$user'
    },
    {
      $project: {
        facultyName: { $concat: ['$user.firstName', ' ', '$user.lastName'] },
        employeeId: '$faculty.employeeId',
        totalLeaves: 1,
        totalDays: 1,
        approvedLeaves: 1,
        approvalRate: {
          $round: [
            { $multiply: [{ $divide: ['$approvedLeaves', '$totalLeaves'] }, 100] },
            2
          ]
        }
      }
    },
    { $sort: { totalDays: -1 } },
    { $limit: 10 }
  ]);

  // Monthly leave trends
  const monthlyStats = await Leave.aggregate([
    {
      $match: {
        appliedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$appliedAt' },
          month: { $month: '$appliedAt' }
        },
        count: { $sum: 1 },
        totalDays: { $sum: '$totalDays' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  res.json({
    success: true,
    data: {
      overallStats,
      leaveTypeStats,
      facultyStats,
      monthlyStats,
      period: {
        start: startOfYear,
        end: endOfYear
      }
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getLeaves);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getLeaveStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getLeaveById);
router.post('/', authenticate, authorize('faculty'), leaveValidation.create, validate, applyLeave);
router.post('/:id/documents', authenticate, authorize('faculty'), upload.array('documents', 5), handleUploadError, uploadDocuments);
router.put('/:id/review', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, reviewLeave);
router.put('/:id', authenticate, authorize('faculty'), commonValidation.mongoId('id'), validate, updateLeave);
router.delete('/:id', authenticate, authorize('faculty'), commonValidation.mongoId('id'), validate, cancelLeave);

module.exports = router;
