const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { feeValidation, commonValidation } = require('../middlewares/validation');
const Fee = require('../models/Fee');
const Student = require('../models/Student');
const Course = require('../models/Course');

const router = express.Router();

// @route   GET /api/fees
// @desc    Get fee records with pagination and filtering
// @access  Private
const getFees = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.student) filter.student = req.query.student;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.semester) filter.semester = req.query.semester;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.course) filter.course = req.query.course;

  // Students can only see their own fees
  if (req.user.role === 'student') {
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      filter.student = student._id;
    }
  }

  const fees = await Fee.find(filter)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('student.course', 'name code')
    .populate('paymentHistory.receivedBy', 'firstName lastName')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Fee.countDocuments(filter);

  res.json({
    success: true,
    data: {
      fees,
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

// @route   GET /api/fees/:id
// @desc    Get fee by ID
// @access  Private
const getFeeById = asyncHandler(async (req, res) => {
  const fee = await Fee.findById(req.params.id)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName email')
    .populate('student.course', 'name code')
    .populate('paymentHistory.receivedBy', 'firstName lastName');

  if (!fee) {
    return res.status(404).json({
      success: false,
      message: 'Fee record not found'
    });
  }

  // Check permissions
  if (req.user.role === 'student') {
    const student = await Student.findOne({ user: req.user._id });
    if (student && fee.student._id.toString() !== student._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
  }

  res.json({
    success: true,
    data: { fee }
  });
});

// @route   POST /api/fees
// @desc    Create fee record
// @access  Private (Admin, Accounts)
const createFee = asyncHandler(async (req, res) => {
  const {
    student,
    academicYear,
    semester,
    feeStructure,
    dueDate
  } = req.body;

  // Check if fee record already exists
  const existingFee = await Fee.findOne({
    student,
    academicYear,
    semester
  });

  if (existingFee) {
    return res.status(400).json({
      success: false,
      message: 'Fee record already exists for this student, academic year, and semester'
    });
  }

  // Verify student exists
  const studentExists = await Student.findById(student);
  if (!studentExists) {
    return res.status(400).json({
      success: false,
      message: 'Student not found'
    });
  }

  const fee = new Fee({
    student,
    academicYear,
    semester,
    feeStructure,
    dueDate: new Date(dueDate)
  });

  await fee.save();

  // Populate the created fee
  await fee.populate([
    { path: 'student', select: 'studentId' },
    { path: 'student.user', select: 'firstName lastName' },
    { path: 'student.course', select: 'name code' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Fee record created successfully',
    data: { fee }
  });
});

// @route   POST /api/fees/:id/payment
// @desc    Record fee payment
// @access  Private (Admin, Accounts)
const recordPayment = asyncHandler(async (req, res) => {
  const {
    amount,
    paymentMethod,
    transactionId,
    remarks
  } = req.body;

  const fee = await Fee.findById(req.params.id);
  if (!fee) {
    return res.status(404).json({
      success: false,
      message: 'Fee record not found'
    });
  }

  // Validate payment amount
  if (amount <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount must be greater than 0'
    });
  }

  if (amount > fee.totalDue) {
    return res.status(400).json({
      success: false,
      message: 'Payment amount cannot exceed total due amount'
    });
  }

  // Add payment to history
  const payment = {
    amount,
    paymentMethod,
    transactionId,
    receivedBy: req.user._id,
    remarks
  };

  fee.paymentHistory.push(payment);
  fee.totalPaid += amount;
  fee.totalDue -= amount;

  // Update status
  if (fee.totalDue === 0) {
    fee.status = 'paid';
  } else if (fee.totalPaid > 0) {
    fee.status = 'partial';
  }

  await fee.save();

  // Populate the updated fee
  await fee.populate([
    { path: 'student', select: 'studentId' },
    { path: 'student.user', select: 'firstName lastName' },
    { path: 'student.course', select: 'name code' },
    { path: 'paymentHistory.receivedBy', select: 'firstName lastName' }
  ]);

  res.json({
    success: true,
    message: 'Payment recorded successfully',
    data: { fee }
  });
});

// @route   PUT /api/fees/:id
// @desc    Update fee record
// @access  Private (Admin, Accounts)
const updateFee = asyncHandler(async (req, res) => {
  const {
    feeStructure,
    dueDate,
    lateFee,
    concessions,
    isActive
  } = req.body;

  const updateData = {};
  if (feeStructure) updateData.feeStructure = feeStructure;
  if (dueDate) updateData.dueDate = new Date(dueDate);
  if (lateFee) updateData.lateFee = lateFee;
  if (concessions) updateData.concessions = concessions;
  if (isActive !== undefined) updateData.isActive = isActive;

  const fee = await Fee.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('student.course', 'name code')
    .populate('paymentHistory.receivedBy', 'firstName lastName');

  if (!fee) {
    return res.status(404).json({
      success: false,
      message: 'Fee record not found'
    });
  }

  res.json({
    success: true,
    message: 'Fee record updated successfully',
    data: { fee }
  });
});

// @route   GET /api/fees/stats/overview
// @desc    Get fee statistics
// @access  Private (Admin, Accounts)
const getFeeStats = asyncHandler(async (req, res) => {
  const currentYear = new Date().getFullYear();
  const startOfYear = new Date(currentYear, 0, 1);
  const endOfYear = new Date(currentYear, 11, 31);

  // Overall fee statistics
  const overallStats = await Fee.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalAmount: { $sum: '$totalAmount' },
        totalPaid: { $sum: '$totalPaid' },
        totalDue: { $sum: '$totalDue' }
      }
    }
  ]);

  // Course-wise fee statistics
  const courseStats = await Fee.aggregate([
    {
      $lookup: {
        from: 'students',
        localField: 'student',
        foreignField: '_id',
        as: 'student'
      }
    },
    {
      $unwind: '$student'
    },
    {
      $lookup: {
        from: 'courses',
        localField: 'student.course',
        foreignField: '_id',
        as: 'course'
      }
    },
    {
      $unwind: '$course'
    },
    {
      $group: {
        _id: '$course._id',
        courseName: { $first: '$course.name' },
        courseCode: { $first: '$course.code' },
        totalStudents: { $sum: 1 },
        totalAmount: { $sum: '$totalAmount' },
        totalPaid: { $sum: '$totalPaid' },
        totalDue: { $sum: '$totalDue' }
      }
    },
    {
      $project: {
        courseName: 1,
        courseCode: 1,
        totalStudents: 1,
        totalAmount: 1,
        totalPaid: 1,
        totalDue: 1,
        collectionPercentage: {
          $round: [
            { $multiply: [{ $divide: ['$totalPaid', '$totalAmount'] }, 100] },
            2
          ]
        }
      }
    },
    { $sort: { totalAmount: -1 } }
  ]);

  // Monthly payment trends
  const monthlyStats = await Fee.aggregate([
    {
      $unwind: '$paymentHistory'
    },
    {
      $match: {
        'paymentHistory.paymentDate': { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$paymentHistory.paymentDate' },
          month: { $month: '$paymentHistory.paymentDate' }
        },
        totalPayments: { $sum: '$paymentHistory.amount' },
        paymentCount: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);

  // Payment method statistics
  const paymentMethodStats = await Fee.aggregate([
    {
      $unwind: '$paymentHistory'
    },
    {
      $group: {
        _id: '$paymentHistory.paymentMethod',
        totalAmount: { $sum: '$paymentHistory.amount' },
        count: { $sum: 1 }
      }
    },
    { $sort: { totalAmount: -1 } }
  ]);

  res.json({
    success: true,
    data: {
      overallStats,
      courseStats,
      monthlyStats,
      paymentMethodStats,
      period: {
        start: startOfYear,
        end: endOfYear
      }
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getFees);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin', 'accounts'), getFeeStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getFeeById);
router.post('/', authenticate, authorize('super_admin', 'admin', 'accounts'), feeValidation.create, validate, createFee);
router.post('/:id/payment', authenticate, authorize('super_admin', 'admin', 'accounts'), commonValidation.mongoId('id'), feeValidation.payment, validate, recordPayment);
router.put('/:id', authenticate, authorize('super_admin', 'admin', 'accounts'), commonValidation.mongoId('id'), validate, updateFee);

module.exports = router;
