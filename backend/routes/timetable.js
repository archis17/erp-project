const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { commonValidation } = require('../middlewares/validation');
const Timetable = require('../models/Timetable');
const Course = require('../models/Course');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');

const router = express.Router();

// @route   GET /api/timetable
// @desc    Get timetables with pagination and filtering
// @access  Private
const getTimetables = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.course) filter.course = req.query.course;
  if (req.query.semester) filter.semester = req.query.semester;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) {
    filter.$or = [
      { title: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const timetables = await Timetable.find(filter)
    .populate('course', 'name code')
    .populate('createdBy', 'firstName lastName')
    .populate('lastModifiedBy', 'firstName lastName')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Timetable.countDocuments(filter);

  res.json({
    success: true,
    data: {
      timetables,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalTimetables: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/timetable/:id
// @desc    Get timetable by ID
// @access  Private
const getTimetableById = asyncHandler(async (req, res) => {
  const timetable = await Timetable.findById(req.params.id)
    .populate('course', 'name code duration totalSemesters')
    .populate('createdBy', 'firstName lastName')
    .populate('lastModifiedBy', 'firstName lastName')
    .populate('schedule.periods.subject', 'name code')
    .populate('schedule.periods.faculty', 'employeeId')
    .populate('schedule.periods.faculty.user', 'firstName lastName');

  if (!timetable) {
    return res.status(404).json({
      success: false,
      message: 'Timetable not found'
    });
  }

  res.json({
    success: true,
    data: { timetable }
  });
});

// @route   POST /api/timetable
// @desc    Create new timetable
// @access  Private (Admin, Faculty)
const createTimetable = asyncHandler(async (req, res) => {
  const {
    title,
    course,
    semester,
    academicYear,
    schedule,
    breaks,
    validFrom,
    validUntil
  } = req.body;

  // Verify course exists
  const courseExists = await Course.findById(course);
  if (!courseExists) {
    return res.status(400).json({
      success: false,
      message: 'Course not found'
    });
  }

  // Validate schedule data
  for (const daySchedule of schedule) {
    for (const period of daySchedule.periods) {
      // Verify subject exists
      const subjectExists = await Subject.findById(period.subject);
      if (!subjectExists) {
        return res.status(400).json({
          success: false,
          message: `Subject not found: ${period.subject}`
        });
      }

      // Verify faculty exists
      const facultyExists = await Faculty.findById(period.faculty);
      if (!facultyExists) {
        return res.status(400).json({
          success: false,
          message: `Faculty not found: ${period.faculty}`
        });
      }
    }
  }

  const timetable = new Timetable({
    title,
    course,
    semester,
    academicYear,
    schedule,
    breaks: breaks || [],
    validFrom: new Date(validFrom),
    validUntil: new Date(validUntil),
    createdBy: req.user._id
  });

  await timetable.save();

  // Populate the created timetable
  await timetable.populate([
    { path: 'course', select: 'name code' },
    { path: 'createdBy', select: 'firstName lastName' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Timetable created successfully',
    data: { timetable }
  });
});

// @route   PUT /api/timetable/:id
// @desc    Update timetable
// @access  Private (Admin, Faculty)
const updateTimetable = asyncHandler(async (req, res) => {
  const {
    title,
    schedule,
    breaks,
    validFrom,
    validUntil,
    isActive
  } = req.body;

  const timetable = await Timetable.findById(req.params.id);
  if (!timetable) {
    return res.status(404).json({
      success: false,
      message: 'Timetable not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && 
      timetable.createdBy.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  const updateData = {};
  if (title) updateData.title = title;
  if (schedule) updateData.schedule = schedule;
  if (breaks) updateData.breaks = breaks;
  if (validFrom) updateData.validFrom = new Date(validFrom);
  if (validUntil) updateData.validUntil = new Date(validUntil);
  if (isActive !== undefined) updateData.isActive = isActive;
  updateData.lastModifiedBy = req.user._id;

  const updatedTimetable = await Timetable.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('course', 'name code')
    .populate('createdBy', 'firstName lastName')
    .populate('lastModifiedBy', 'firstName lastName');

  res.json({
    success: true,
    message: 'Timetable updated successfully',
    data: { timetable: updatedTimetable }
  });
});

// @route   DELETE /api/timetable/:id
// @desc    Delete timetable (soft delete)
// @access  Private (Admin, Creator)
const deleteTimetable = asyncHandler(async (req, res) => {
  const timetable = await Timetable.findById(req.params.id);
  if (!timetable) {
    return res.status(404).json({
      success: false,
      message: 'Timetable not found'
    });
  }

  // Check permissions
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && 
      timetable.createdBy.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  const deletedTimetable = await Timetable.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('course', 'name code')
    .populate('createdBy', 'firstName lastName');

  res.json({
    success: true,
    message: 'Timetable deleted successfully',
    data: { timetable: deletedTimetable }
  });
});

// @route   GET /api/timetable/course/:courseId
// @desc    Get timetables for a specific course
// @access  Private
const getCourseTimetables = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const { semester, academicYear } = req.query;

  const filter = { course: courseId, isActive: true };
  if (semester) filter.semester = semester;
  if (academicYear) filter.academicYear = academicYear;

  const timetables = await Timetable.find(filter)
    .populate('course', 'name code')
    .populate('createdBy', 'firstName lastName')
    .sort({ validFrom: -1 });

  res.json({
    success: true,
    data: { timetables }
  });
});

// @route   GET /api/timetable/faculty/:facultyId
// @desc    Get timetables for a specific faculty
// @access  Private
const getFacultyTimetables = asyncHandler(async (req, res) => {
  const { facultyId } = req.params;
  const { academicYear } = req.query;

  const filter = { isActive: true };
  if (academicYear) filter.academicYear = academicYear;

  const timetables = await Timetable.find(filter)
    .populate('course', 'name code')
    .populate('createdBy', 'firstName lastName');

  // Filter timetables where faculty is assigned
  const facultyTimetables = timetables.filter(timetable => {
    return timetable.schedule.some(daySchedule => 
      daySchedule.periods.some(period => 
        period.faculty.toString() === facultyId
      )
    );
  });

  res.json({
    success: true,
    data: { timetables: facultyTimetables }
  });
});

// @route   GET /api/timetable/stats/overview
// @desc    Get timetable statistics
// @access  Private (Admin)
const getTimetableStats = asyncHandler(async (req, res) => {
  const currentYear = new Date().getFullYear();
  const startOfYear = new Date(currentYear, 0, 1);
  const endOfYear = new Date(currentYear, 11, 31);

  // Overall timetable statistics
  const overallStats = await Timetable.aggregate([
    {
      $group: {
        _id: '$isActive',
        count: { $sum: 1 }
      }
    }
  ]);

  // Course-wise timetable statistics
  const courseStats = await Timetable.aggregate([
    {
      $group: {
        _id: '$course',
        count: { $sum: 1 }
      }
    },
    {
      $lookup: {
        from: 'courses',
        localField: '_id',
        foreignField: '_id',
        as: 'course'
      }
    },
    {
      $unwind: '$course'
    },
    {
      $project: {
        courseName: '$course.name',
        courseCode: '$course.code',
        timetableCount: '$count'
      }
    },
    { $sort: { timetableCount: -1 } }
  ]);

  // Semester-wise statistics
  const semesterStats = await Timetable.aggregate([
    {
      $group: {
        _id: '$semester',
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // Monthly creation trends
  const monthlyStats = await Timetable.aggregate([
    {
      $match: {
        createdAt: { $gte: startOfYear, $lte: endOfYear }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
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
      courseStats,
      semesterStats,
      monthlyStats,
      period: {
        start: startOfYear,
        end: endOfYear
      }
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getTimetables);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getTimetableStats);
router.get('/course/:courseId', authenticate, commonValidation.mongoId('courseId'), validate, getCourseTimetables);
router.get('/faculty/:facultyId', authenticate, commonValidation.mongoId('facultyId'), validate, getFacultyTimetables);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getTimetableById);
router.post('/', authenticate, authorize('super_admin', 'admin', 'faculty'), validate, createTimetable);
router.put('/:id', authenticate, commonValidation.mongoId('id'), validate, updateTimetable);
router.delete('/:id', authenticate, commonValidation.mongoId('id'), validate, deleteTimetable);

module.exports = router;
