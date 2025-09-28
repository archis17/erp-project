const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { studentValidation, commonValidation } = require('../middlewares/validation');
const Student = require('../models/Student');
const User = require('../models/User');
const Course = require('../models/Course');
const Department = require('../models/Department');

const router = express.Router();

// @route   GET /api/students
// @desc    Get all students with pagination and filtering
// @access  Private (Admin, Faculty)
const getStudents = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.course) filter.course = req.query.course;
  if (req.query.department) filter.department = req.query.department;
  if (req.query.semester) filter.currentSemester = req.query.semester;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.academicYear) filter.academicYear = req.query.academicYear;
  if (req.query.search) {
    filter.$or = [
      { studentId: { $regex: req.query.search, $options: 'i' } },
      { guardianName: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const students = await Student.find(filter)
    .populate('user', 'firstName lastName email phone')
    .populate('course', 'name code')
    .populate('department', 'name code')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Student.countDocuments(filter);

  res.json({
    success: true,
    data: {
      students,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalStudents: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/students/:id
// @desc    Get student by ID
// @access  Private
const getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id)
    .populate('user', 'firstName lastName email phone dateOfBirth gender address')
    .populate('course', 'name code duration totalSemesters')
    .populate('department', 'name code');

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found'
    });
  }

  res.json({
    success: true,
    data: { student }
  });
});

// @route   POST /api/students
// @desc    Create new student
// @access  Private (Admin only)
const createStudent = asyncHandler(async (req, res) => {
  const {
    user,
    studentId,
    enrollmentDate,
    graduationDate,
    currentSemester,
    academicYear,
    course,
    department,
    guardianName,
    guardianPhone,
    guardianEmail,
    guardianRelation,
    emergencyContact,
    bloodGroup,
    medicalHistory
  } = req.body;

  // Check if student ID already exists
  const existingStudent = await Student.findOne({ studentId });
  if (existingStudent) {
    return res.status(400).json({
      success: false,
      message: 'Student ID already exists'
    });
  }

  // Check if user is already a student
  const existingStudentUser = await Student.findOne({ user });
  if (existingStudentUser) {
    return res.status(400).json({
      success: false,
      message: 'User is already registered as a student'
    });
  }

  // Verify course and department exist
  const courseExists = await Course.findById(course);
  const departmentExists = await Department.findById(department);

  if (!courseExists) {
    return res.status(400).json({
      success: false,
      message: 'Course not found'
    });
  }

  if (!departmentExists) {
    return res.status(400).json({
      success: false,
      message: 'Department not found'
    });
  }

  const student = new Student({
    user,
    studentId,
    enrollmentDate,
    graduationDate,
    currentSemester,
    academicYear,
    course,
    department,
    guardianName,
    guardianPhone,
    guardianEmail,
    guardianRelation,
    emergencyContact,
    bloodGroup,
    medicalHistory
  });

  await student.save();

  // Populate the created student
  await student.populate([
    { path: 'user', select: 'firstName lastName email phone' },
    { path: 'course', select: 'name code' },
    { path: 'department', select: 'name code' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Student created successfully',
    data: { student }
  });
});

// @route   PUT /api/students/:id
// @desc    Update student
// @access  Private
const updateStudent = asyncHandler(async (req, res) => {
  const {
    currentSemester,
    academicYear,
    guardianName,
    guardianPhone,
    guardianEmail,
    guardianRelation,
    emergencyContact,
    bloodGroup,
    medicalHistory,
    status
  } = req.body;

  const updateData = {};
  if (currentSemester) updateData.currentSemester = currentSemester;
  if (academicYear) updateData.academicYear = academicYear;
  if (guardianName) updateData.guardianName = guardianName;
  if (guardianPhone) updateData.guardianPhone = guardianPhone;
  if (guardianEmail) updateData.guardianEmail = guardianEmail;
  if (guardianRelation) updateData.guardianRelation = guardianRelation;
  if (emergencyContact) updateData.emergencyContact = emergencyContact;
  if (bloodGroup) updateData.bloodGroup = bloodGroup;
  if (medicalHistory) updateData.medicalHistory = medicalHistory;
  if (status) updateData.status = status;

  const student = await Student.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('user', 'firstName lastName email phone')
    .populate('course', 'name code')
    .populate('department', 'name code');

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found'
    });
  }

  res.json({
    success: true,
    message: 'Student updated successfully',
    data: { student }
  });
});

// @route   DELETE /api/students/:id
// @desc    Delete student (soft delete)
// @access  Private (Admin only)
const deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('user', 'firstName lastName email')
    .populate('course', 'name code')
    .populate('department', 'name code');

  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found'
    });
  }

  res.json({
    success: true,
    message: 'Student deactivated successfully',
    data: { student }
  });
});

// @route   GET /api/students/stats/overview
// @desc    Get student statistics
// @access  Private (Admin, Faculty)
const getStudentStats = asyncHandler(async (req, res) => {
  const totalStudents = await Student.countDocuments();
  const activeStudents = await Student.countDocuments({ status: 'active' });
  const graduatedStudents = await Student.countDocuments({ status: 'graduated' });

  const semesterStats = await Student.aggregate([
    {
      $group: {
        _id: '$currentSemester',
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const courseStats = await Student.aggregate([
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
        count: 1
      }
    }
  ]);

  const departmentStats = await Student.aggregate([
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

  res.json({
    success: true,
    data: {
      totalStudents,
      activeStudents,
      graduatedStudents,
      semesterStats,
      courseStats,
      departmentStats
    }
  });
});

// @route   GET /api/students/:id/attendance
// @desc    Get student attendance summary
// @access  Private
const getStudentAttendance = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  
  if (!student) {
    return res.status(404).json({
      success: false,
      message: 'Student not found'
    });
  }

  // Get attendance summary for current semester
  const Attendance = require('../models/Attendance');
  
  const attendanceSummary = await Attendance.aggregate([
    {
      $match: {
        student: student._id,
        date: {
          $gte: new Date(new Date().getFullYear(), 0, 1), // Current year
          $lte: new Date()
        }
      }
    },
    {
      $group: {
        _id: '$subject',
        totalClasses: { $sum: 1 },
        presentClasses: {
          $sum: {
            $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0]
          }
        },
        absentClasses: {
          $sum: {
            $cond: [{ $eq: ['$status', 'absent'] }, 1, 0]
          }
        }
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
        totalClasses: 1,
        presentClasses: 1,
        absentClasses: 1,
        attendancePercentage: {
          $round: [
            { $multiply: [{ $divide: ['$presentClasses', '$totalClasses'] }, 100] },
            2
          ]
        }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      student: {
        studentId: student.studentId,
        name: student.user?.fullName,
        semester: student.currentSemester
      },
      attendanceSummary
    }
  });
});

// Routes
router.get('/', authenticate, authorize('super_admin', 'admin', 'faculty'), commonValidation.pagination, validate, getStudents);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin', 'faculty'), getStudentStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getStudentById);
router.get('/:id/attendance', authenticate, commonValidation.mongoId('id'), validate, getStudentAttendance);
router.post('/', authenticate, authorize('super_admin', 'admin'), studentValidation.create, validate, createStudent);
router.put('/:id', authenticate, authorizeResource('student'), commonValidation.mongoId('id'), validate, updateStudent);
router.delete('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, deleteStudent);

module.exports = router;
