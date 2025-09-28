const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { courseValidation, commonValidation } = require('../middlewares/validation');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Subject = require('../models/Subject');

const router = express.Router();

// @route   GET /api/courses
// @desc    Get all courses with pagination and filtering
// @access  Private
const getCourses = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { code: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const courses = await Course.find(filter)
    .populate('department', 'name code')
    .populate('subjects', 'name code semester')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Course.countDocuments(filter);

  res.json({
    success: true,
    data: {
      courses,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalCourses: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/courses/:id
// @desc    Get course by ID
// @access  Private
const getCourseById = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id)
    .populate('department', 'name code')
    .populate('subjects', 'name code semester credits type faculty');

  if (!course) {
    return res.status(404).json({
      success: false,
      message: 'Course not found'
    });
  }

  res.json({
    success: true,
    data: { course }
  });
});

// @route   POST /api/courses
// @desc    Create new course
// @access  Private (Admin only)
const createCourse = asyncHandler(async (req, res) => {
  const {
    name,
    code,
    description,
    department,
    duration,
    totalSemesters,
    credits,
    eligibility,
    fees,
    subjects,
    intakeCapacity
  } = req.body;

  // Check if course code already exists
  const existingCourse = await Course.findOne({ code });
  if (existingCourse) {
    return res.status(400).json({
      success: false,
      message: 'Course code already exists'
    });
  }

  // Verify department exists
  const departmentExists = await Department.findById(department);
  if (!departmentExists) {
    return res.status(400).json({
      success: false,
      message: 'Department not found'
    });
  }

  const course = new Course({
    name,
    code,
    description,
    department,
    duration,
    totalSemesters,
    credits,
    eligibility,
    fees,
    subjects: subjects || [],
    intakeCapacity
  });

  await course.save();

  // Populate the created course
  await course.populate([
    { path: 'department', select: 'name code' },
    { path: 'subjects', select: 'name code' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Course created successfully',
    data: { course }
  });
});

// @route   PUT /api/courses/:id
// @desc    Update course
// @access  Private (Admin only)
const updateCourse = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    duration,
    totalSemesters,
    credits,
    eligibility,
    fees,
    subjects,
    intakeCapacity,
    isActive
  } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (description) updateData.description = description;
  if (duration) updateData.duration = duration;
  if (totalSemesters) updateData.totalSemesters = totalSemesters;
  if (credits) updateData.credits = credits;
  if (eligibility) updateData.eligibility = eligibility;
  if (fees) updateData.fees = fees;
  if (subjects) updateData.subjects = subjects;
  if (intakeCapacity) updateData.intakeCapacity = intakeCapacity;
  if (isActive !== undefined) updateData.isActive = isActive;

  const course = await Course.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('department', 'name code')
    .populate('subjects', 'name code');

  if (!course) {
    return res.status(404).json({
      success: false,
      message: 'Course not found'
    });
  }

  res.json({
    success: true,
    message: 'Course updated successfully',
    data: { course }
  });
});

// @route   DELETE /api/courses/:id
// @desc    Delete course (soft delete)
// @access  Private (Admin only)
const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('department', 'name code');

  if (!course) {
    return res.status(404).json({
      success: false,
      message: 'Course not found'
    });
  }

  res.json({
    success: true,
    message: 'Course deactivated successfully',
    data: { course }
  });
});

// @route   GET /api/courses/stats/overview
// @desc    Get course statistics
// @access  Private (Admin)
const getCourseStats = asyncHandler(async (req, res) => {
  const totalCourses = await Course.countDocuments();
  const activeCourses = await Course.countDocuments({ isActive: true });

  const departmentStats = await Course.aggregate([
    {
      $group: {
        _id: '$department',
        count: { $sum: 1 },
        totalIntake: { $sum: '$intakeCapacity' },
        currentIntake: { $sum: '$currentIntake' }
      }
    },
    {
      $lookup: {
        from: 'departments',
        localField: '_id',
        foreignField: '_id',
        as: 'department'
      }
    },
    {
      $unwind: '$department'
    },
    {
      $project: {
        departmentName: '$department.name',
        count: 1,
        totalIntake: 1,
        currentIntake: 1,
        availableSeats: { $subtract: ['$totalIntake', '$currentIntake'] }
      }
    }
  ]);

  const durationStats = await Course.aggregate([
    {
      $group: {
        _id: '$duration',
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  res.json({
    success: true,
    data: {
      totalCourses,
      activeCourses,
      departmentStats,
      durationStats
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getCourses);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getCourseStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getCourseById);
router.post('/', authenticate, authorize('super_admin', 'admin'), courseValidation.create, validate, createCourse);
router.put('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, updateCourse);
router.delete('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, deleteCourse);

module.exports = router;
