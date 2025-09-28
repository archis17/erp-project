const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { facultyValidation, commonValidation } = require('../middlewares/validation');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const Department = require('../models/Department');
const Subject = require('../models/Subject');

const router = express.Router();

// @route   GET /api/faculty
// @desc    Get all faculty with pagination and filtering
// @access  Private (Admin, Faculty)
const getFaculty = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.department) filter.department = req.query.department;
  if (req.query.designation) filter.designation = req.query.designation;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    filter.$or = [
      { employeeId: { $regex: req.query.search, $options: 'i' } },
      { specialization: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const faculty = await Faculty.find(filter)
    .populate('user', 'firstName lastName email phone')
    .populate('department', 'name code')
    .populate('subjects', 'name code')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Faculty.countDocuments(filter);

  res.json({
    success: true,
    data: {
      faculty,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalFaculty: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/faculty/:id
// @desc    Get faculty by ID
// @access  Private
const getFacultyById = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id)
    .populate('user', 'firstName lastName email phone dateOfBirth gender address')
    .populate('department', 'name code')
    .populate('subjects', 'name code semester credits');

  if (!faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  res.json({
    success: true,
    data: { faculty }
  });
});

// @route   POST /api/faculty
// @desc    Create new faculty
// @access  Private (Admin only)
const createFaculty = asyncHandler(async (req, res) => {
  const {
    user,
    employeeId,
    joiningDate,
    designation,
    qualification,
    specialization,
    experience,
    department,
    subjects,
    salary,
    workSchedule,
    officeLocation
  } = req.body;

  // Check if employee ID already exists
  const existingFaculty = await Faculty.findOne({ employeeId });
  if (existingFaculty) {
    return res.status(400).json({
      success: false,
      message: 'Employee ID already exists'
    });
  }

  // Check if user is already a faculty
  const existingFacultyUser = await Faculty.findOne({ user });
  if (existingFacultyUser) {
    return res.status(400).json({
      success: false,
      message: 'User is already registered as faculty'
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

  // Verify subjects exist if provided
  if (subjects && subjects.length > 0) {
    const subjectsExist = await Subject.find({ _id: { $in: subjects } });
    if (subjectsExist.length !== subjects.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more subjects not found'
      });
    }
  }

  const faculty = new Faculty({
    user,
    employeeId,
    joiningDate,
    designation,
    qualification,
    specialization,
    experience,
    department,
    subjects: subjects || [],
    salary,
    workSchedule,
    officeLocation
  });

  await faculty.save();

  // Populate the created faculty
  await faculty.populate([
    { path: 'user', select: 'firstName lastName email phone' },
    { path: 'department', select: 'name code' },
    { path: 'subjects', select: 'name code' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Faculty created successfully',
    data: { faculty }
  });
});

// @route   PUT /api/faculty/:id
// @desc    Update faculty
// @access  Private
const updateFaculty = asyncHandler(async (req, res) => {
  const {
    designation,
    qualification,
    specialization,
    experience,
    subjects,
    salary,
    workSchedule,
    officeLocation,
    status
  } = req.body;

  const updateData = {};
  if (designation) updateData.designation = designation;
  if (qualification) updateData.qualification = qualification;
  if (specialization) updateData.specialization = specialization;
  if (experience !== undefined) updateData.experience = experience;
  if (subjects) updateData.subjects = subjects;
  if (salary !== undefined) updateData.salary = salary;
  if (workSchedule) updateData.workSchedule = workSchedule;
  if (officeLocation) updateData.officeLocation = officeLocation;
  if (status) updateData.status = status;

  const faculty = await Faculty.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('user', 'firstName lastName email phone')
    .populate('department', 'name code')
    .populate('subjects', 'name code');

  if (!faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  res.json({
    success: true,
    message: 'Faculty updated successfully',
    data: { faculty }
  });
});

// @route   DELETE /api/faculty/:id
// @desc    Delete faculty (soft delete)
// @access  Private (Admin only)
const deleteFaculty = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('user', 'firstName lastName email')
    .populate('department', 'name code');

  if (!faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  res.json({
    success: true,
    message: 'Faculty deactivated successfully',
    data: { faculty }
  });
});

// @route   GET /api/faculty/stats/overview
// @desc    Get faculty statistics
// @access  Private (Admin, Faculty)
const getFacultyStats = asyncHandler(async (req, res) => {
  const totalFaculty = await Faculty.countDocuments();
  const activeFaculty = await Faculty.countDocuments({ status: 'active' });
  const onLeaveFaculty = await Faculty.countDocuments({ status: 'on_leave' });

  const designationStats = await Faculty.aggregate([
    {
      $group: {
        _id: '$designation',
        count: { $sum: 1 }
      }
    }
  ]);

  const departmentStats = await Faculty.aggregate([
    {
      $group: {
        _id: '$department',
        count: { $sum: 1 }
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
        count: 1
      }
    }
  ]);

  const experienceStats = await Faculty.aggregate([
    {
      $group: {
        _id: {
          $switch: {
            branches: [
              { case: { $lt: ['$experience', 2] }, then: '0-2 years' },
              { case: { $lt: ['$experience', 5] }, then: '2-5 years' },
              { case: { $lt: ['$experience', 10] }, then: '5-10 years' },
              { case: { $gte: ['$experience', 10] }, then: '10+ years' }
            ],
            default: 'Unknown'
          }
        },
        count: { $sum: 1 }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      totalFaculty,
      activeFaculty,
      onLeaveFaculty,
      designationStats,
      departmentStats,
      experienceStats
    }
  });
});

// @route   POST /api/faculty/:id/attendance
// @desc    Mark faculty attendance
// @access  Private (Admin, Faculty)
const markFacultyAttendance = asyncHandler(async (req, res) => {
  const { checkIn, checkOut, status, remarks } = req.body;

  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Update last attendance
  faculty.lastAttendance = {
    date: today,
    checkIn: checkIn ? new Date(checkIn) : null,
    checkOut: checkOut ? new Date(checkOut) : null,
    status: status || 'present'
  };

  await faculty.save();

  res.json({
    success: true,
    message: 'Attendance marked successfully',
    data: { attendance: faculty.lastAttendance }
  });
});

// @route   GET /api/faculty/:id/attendance
// @desc    Get faculty attendance history
// @access  Private
const getFacultyAttendance = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  
  if (!faculty) {
    return res.status(404).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  // Get attendance history for current month
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const endOfMonth = new Date();
  endOfMonth.setMonth(endOfMonth.getMonth() + 1);
  endOfMonth.setDate(0);
  endOfMonth.setHours(23, 59, 59, 999);

  // This would typically come from a separate attendance collection
  // For now, we'll return the last attendance record
  res.json({
    success: true,
    data: {
      faculty: {
        employeeId: faculty.employeeId,
        name: faculty.user?.fullName
      },
      lastAttendance: faculty.lastAttendance,
      currentMonthStats: {
        totalWorkingDays: 22, // This would be calculated based on working days
        presentDays: 20, // This would be calculated from attendance records
        absentDays: 2,
        attendancePercentage: 90.91
      }
    }
  });
});

// Routes
router.get('/', authenticate, authorize('super_admin', 'admin', 'faculty'), commonValidation.pagination, validate, getFaculty);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin', 'faculty'), getFacultyStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getFacultyById);
router.get('/:id/attendance', authenticate, commonValidation.mongoId('id'), validate, getFacultyAttendance);
router.post('/', authenticate, authorize('super_admin', 'admin'), facultyValidation.create, validate, createFaculty);
router.post('/:id/attendance', authenticate, authorize('super_admin', 'admin', 'faculty'), commonValidation.mongoId('id'), validate, markFacultyAttendance);
router.put('/:id', authenticate, authorizeResource('faculty'), commonValidation.mongoId('id'), validate, updateFaculty);
router.delete('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, deleteFaculty);

module.exports = router;
