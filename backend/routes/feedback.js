const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { feedbackValidation, commonValidation } = require('../middlewares/validation');
const Feedback = require('../models/Feedback');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Subject = require('../models/Subject');

const router = express.Router();

// @route   GET /api/feedback
// @desc    Get feedback records with pagination and filtering
// @access  Private
const getFeedback = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.faculty) filter.faculty = req.query.faculty;
  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.semester) filter.semester = req.query.semester;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.student) filter.student = req.query.student;

  // Faculty can only see their own feedback
  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty) {
      filter.faculty = faculty._id;
    }
  }

  // Students can only see their own feedback
  if (req.user.role === 'student') {
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      filter.student = student._id;
    }
  }

  const feedback = await Feedback.find(filter)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('subject', 'name code')
    .populate('reviewedBy', 'firstName lastName')
    .sort({ submittedAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Feedback.countDocuments(filter);

  res.json({
    success: true,
    data: {
      feedback,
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

// @route   POST /api/feedback/submit
// @desc    Submit feedback
// @access  Private (Student)
const submitFeedback = asyncHandler(async (req, res) => {
  const {
    faculty,
    subject,
    semester,
    academicYear,
    ratings,
    comments,
    isAnonymous
  } = req.body;

  // Get student info
  const student = await Student.findOne({ user: req.user._id });
  if (!student) {
    return res.status(400).json({
      success: false,
      message: 'Student profile not found'
    });
  }

  // Check if feedback already exists for this combination
  const existingFeedback = await Feedback.findOne({
    student: student._id,
    faculty,
    subject,
    semester,
    academicYear
  });

  if (existingFeedback) {
    return res.status(400).json({
      success: false,
      message: 'Feedback already submitted for this subject'
    });
  }

  const feedback = new Feedback({
    student: student._id,
    faculty,
    subject,
    semester,
    academicYear,
    ratings,
    comments,
    isAnonymous
  });

  await feedback.save();

  // Populate the created feedback
  await feedback.populate([
    { path: 'faculty', select: 'employeeId' },
    { path: 'faculty.user', select: 'firstName lastName' },
    { path: 'subject', select: 'name code' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Feedback submitted successfully',
    data: { feedback }
  });
});

// @route   GET /api/feedback/:id
// @desc    Get feedback by ID
// @access  Private
const getFeedbackById = asyncHandler(async (req, res) => {
  const feedback = await Feedback.findById(req.params.id)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('subject', 'name code')
    .populate('reviewedBy', 'firstName lastName');

  if (!feedback) {
    return res.status(404).json({
      success: false,
      message: 'Feedback not found'
    });
  }

  // Check permissions
  if (req.user.role === 'student') {
    const student = await Student.findOne({ user: req.user._id });
    if (student && feedback.student._id.toString() !== student._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
  }

  if (req.user.role === 'faculty') {
    const faculty = await Faculty.findOne({ user: req.user._id });
    if (faculty && feedback.faculty._id.toString() !== faculty._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
  }

  res.json({
    success: true,
    data: { feedback }
  });
});

// @route   PUT /api/feedback/:id/review
// @desc    Review feedback
// @access  Private (Admin, Faculty)
const reviewFeedback = asyncHandler(async (req, res) => {
  const { status, reviewComments } = req.body;

  const feedback = await Feedback.findByIdAndUpdate(
    req.params.id,
    {
      status: status || 'reviewed',
      reviewComments,
      reviewedBy: req.user._id,
      reviewedAt: new Date()
    },
    { new: true, runValidators: true }
  )
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('subject', 'name code')
    .populate('reviewedBy', 'firstName lastName');

  if (!feedback) {
    return res.status(404).json({
      success: false,
      message: 'Feedback not found'
    });
  }

  res.json({
    success: true,
    message: 'Feedback reviewed successfully',
    data: { feedback }
  });
});

// @route   GET /api/feedback/stats/overview
// @desc    Get feedback statistics
// @access  Private (Admin, Faculty)
const getFeedbackStats = asyncHandler(async (req, res) => {
  const currentYear = new Date().getFullYear();
  const startOfYear = new Date(currentYear, 0, 1);
  const endOfYear = new Date(currentYear, 11, 31);

  // Overall feedback statistics
  const overallStats = await Feedback.aggregate([
    {
      $match: {
        submittedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);

  // Faculty-wise feedback statistics
  const facultyStats = await Feedback.aggregate([
    {
      $match: {
        submittedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$faculty',
        totalFeedback: { $sum: 1 },
        averageRating: { $avg: '$overallRating' },
        ratings: {
          $push: {
            teachingQuality: '$ratings.teachingQuality',
            communicationSkills: '$ratings.communicationSkills',
            punctuality: '$ratings.punctuality',
            subjectKnowledge: '$ratings.subjectKnowledge',
            interactionWithStudents: '$ratings.interactionWithStudents',
            useOfTechnology: '$ratings.useOfTechnology'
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
        totalFeedback: 1,
        averageRating: { $round: ['$averageRating', 2] }
      }
    },
    { $sort: { averageRating: -1 } },
    { $limit: 10 }
  ]);

  // Subject-wise feedback statistics
  const subjectStats = await Feedback.aggregate([
    {
      $match: {
        submittedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: '$subject',
        totalFeedback: { $sum: 1 },
        averageRating: { $avg: '$overallRating' }
      }
    },
    {
      $lookup: {
        from: 'subjects',
        localField: '_id',
        foreignField: '_id',
        as: 'subject'
      }
    },
    {
      $unwind: '$subject'
    },
    {
      $project: {
        subjectName: '$subject.name',
        subjectCode: '$subject.code',
        totalFeedback: 1,
        averageRating: { $round: ['$averageRating', 2] }
      }
    },
    { $sort: { averageRating: -1 } },
    { $limit: 10 }
  ]);

  // Monthly feedback trends
  const monthlyStats = await Feedback.aggregate([
    {
      $match: {
        submittedAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$submittedAt' },
          month: { $month: '$submittedAt' }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  res.json({
    success: true,
    data: {
      overallStats,
      facultyStats,
      subjectStats,
      monthlyStats,
      period: {
        start: startOfYear,
        end: endOfYear
      }
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getFeedback);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin', 'faculty'), getFeedbackStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getFeedbackById);
router.post('/submit', authenticate, authorize('student'), feedbackValidation.submit, validate, submitFeedback);
router.put('/:id/review', authenticate, authorize('super_admin', 'admin', 'faculty'), commonValidation.mongoId('id'), validate, reviewFeedback);

module.exports = router;
