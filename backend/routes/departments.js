const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { commonValidation } = require('../middlewares/validation');
const Department = require('../models/Department');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Course = require('../models/Course');

const router = express.Router();

// @route   GET /api/departments
// @desc    Get all departments
// @access  Private
const getDepartments = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { code: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const departments = await Department.find(filter)
    .populate('headOfDepartment', 'employeeId')
    .populate('headOfDepartment.user', 'firstName lastName')
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit);

  const total = await Department.countDocuments(filter);

  res.json({
    success: true,
    data: {
      departments,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalDepartments: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/departments/:id
// @desc    Get department by ID
// @access  Private
const getDepartmentById = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id)
    .populate('headOfDepartment', 'employeeId designation')
    .populate('headOfDepartment.user', 'firstName lastName email');

  if (!department) {
    return res.status(404).json({
      success: false,
      message: 'Department not found'
    });
  }

  res.json({
    success: true,
    data: { department }
  });
});

// @route   POST /api/departments
// @desc    Create new department
// @access  Private (Admin only)
const createDepartment = asyncHandler(async (req, res) => {
  const {
    name,
    code,
    description,
    headOfDepartment,
    location,
    contactInfo,
    budget,
    facilities
  } = req.body;

  // Check if department code already exists
  const existingDepartment = await Department.findOne({ code });
  if (existingDepartment) {
    return res.status(400).json({
      success: false,
      message: 'Department code already exists'
    });
  }

  // Verify head of department exists if provided
  if (headOfDepartment) {
    const facultyExists = await Faculty.findById(headOfDepartment);
    if (!facultyExists) {
      return res.status(400).json({
        success: false,
        message: 'Faculty not found'
      });
    }
  }

  const department = new Department({
    name,
    code,
    description,
    headOfDepartment,
    location,
    contactInfo,
    budget,
    facilities: facilities || []
  });

  await department.save();

  // Populate the created department
  await department.populate([
    { path: 'headOfDepartment', select: 'employeeId' },
    { path: 'headOfDepartment.user', select: 'firstName lastName' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Department created successfully',
    data: { department }
  });
});

// @route   PUT /api/departments/:id
// @desc    Update department
// @access  Private (Admin only)
const updateDepartment = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    headOfDepartment,
    location,
    contactInfo,
    budget,
    facilities,
    isActive
  } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (description) updateData.description = description;
  if (headOfDepartment) updateData.headOfDepartment = headOfDepartment;
  if (location) updateData.location = location;
  if (contactInfo) updateData.contactInfo = contactInfo;
  if (budget !== undefined) updateData.budget = budget;
  if (facilities) updateData.facilities = facilities;
  if (isActive !== undefined) updateData.isActive = isActive;

  const department = await Department.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('headOfDepartment', 'employeeId')
    .populate('headOfDepartment.user', 'firstName lastName');

  if (!department) {
    return res.status(404).json({
      success: false,
      message: 'Department not found'
    });
  }

  res.json({
    success: true,
    message: 'Department updated successfully',
    data: { department }
  });
});

// @route   DELETE /api/departments/:id
// @desc    Delete department (soft delete)
// @access  Private (Admin only)
const deleteDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('headOfDepartment', 'employeeId')
    .populate('headOfDepartment.user', 'firstName lastName');

  if (!department) {
    return res.status(404).json({
      success: false,
      message: 'Department not found'
    });
  }

  res.json({
    success: true,
    message: 'Department deactivated successfully',
    data: { department }
  });
});

// @route   GET /api/departments/:id/faculty
// @desc    Get faculty in department
// @access  Private
const getDepartmentFaculty = asyncHandler(async (req, res) => {
  const faculty = await Faculty.find({ department: req.params.id })
    .populate('user', 'firstName lastName email phone')
    .populate('subjects', 'name code')
    .sort({ designation: 1, 'user.firstName': 1 });

  res.json({
    success: true,
    data: { faculty }
  });
});

// @route   GET /api/departments/:id/students
// @desc    Get students in department
// @access  Private
const getDepartmentStudents = asyncHandler(async (req, res) => {
  const students = await Student.find({ department: req.params.id })
    .populate('user', 'firstName lastName email')
    .populate('course', 'name code')
    .sort({ currentSemester: 1, 'user.firstName': 1 });

  res.json({
    success: true,
    data: { students }
  });
});

// @route   GET /api/departments/:id/courses
// @desc    Get courses in department
// @access  Private
const getDepartmentCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ department: req.params.id })
    .populate('subjects', 'name code semester')
    .sort({ name: 1 });

  res.json({
    success: true,
    data: { courses }
  });
});

// @route   GET /api/departments/stats/overview
// @desc    Get department statistics
// @access  Private (Admin)
const getDepartmentStats = asyncHandler(async (req, res) => {
  const totalDepartments = await Department.countDocuments();
  const activeDepartments = await Department.countDocuments({ isActive: true });

  // Faculty count per department
  const facultyStats = await Faculty.aggregate([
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
        departmentCode: '$department.code',
        facultyCount: '$count'
      }
    },
    { $sort: { facultyCount: -1 } }
  ]);

  // Student count per department
  const studentStats = await Student.aggregate([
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
        departmentCode: '$department.code',
        studentCount: '$count'
      }
    },
    { $sort: { studentCount: -1 } }
  ]);

  // Course count per department
  const courseStats = await Course.aggregate([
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
        departmentCode: '$department.code',
        courseCount: '$count',
        totalIntake: 1,
        currentIntake: 1,
        availableSeats: { $subtract: ['$totalIntake', '$currentIntake'] }
      }
    },
    { $sort: { courseCount: -1 } }
  ]);

  res.json({
    success: true,
    data: {
      totalDepartments,
      activeDepartments,
      facultyStats,
      studentStats,
      courseStats
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getDepartments);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getDepartmentStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getDepartmentById);
router.get('/:id/faculty', authenticate, commonValidation.mongoId('id'), validate, getDepartmentFaculty);
router.get('/:id/students', authenticate, commonValidation.mongoId('id'), validate, getDepartmentStudents);
router.get('/:id/courses', authenticate, commonValidation.mongoId('id'), validate, getDepartmentCourses);
router.post('/', authenticate, authorize('super_admin', 'admin'), validate, createDepartment);
router.put('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, updateDepartment);
router.delete('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, deleteDepartment);

module.exports = router;
