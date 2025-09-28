const express = require('express');
const { authenticate, authorize, authorizeResource } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { attendanceValidation, commonValidation } = require('../middlewares/validation');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');

const router = express.Router();

// @route   GET /api/attendance
// @desc    Get attendance records with pagination and filtering
// @access  Private
const getAttendance = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.student) filter.student = req.query.student;
  if (req.query.subject) filter.subject = req.query.subject;
  if (req.query.faculty) filter.faculty = req.query.faculty;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const date = new Date(req.query.date);
    const startOfDay = new Date(date.setHours(0, 0, 0, 0));
    const endOfDay = new Date(date.setHours(23, 59, 59, 999));
    filter.date = { $gte: startOfDay, $lte: endOfDay };
  }
  if (req.query.dateFrom && req.query.dateTo) {
    filter.date = {
      $gte: new Date(req.query.dateFrom),
      $lte: new Date(req.query.dateTo)
    };
  }

  const attendance = await Attendance.find(filter)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('subject', 'name code')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('markedBy', 'firstName lastName')
    .sort({ date: -1, createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Attendance.countDocuments(filter);

  res.json({
    success: true,
    data: {
      attendance,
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

// @route   POST /api/attendance/mark
// @desc    Mark attendance for students
// @access  Private (Faculty, Admin)
const markAttendance = asyncHandler(async (req, res) => {
  const { attendanceData } = req.body; // Array of attendance records

  if (!Array.isArray(attendanceData) || attendanceData.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Attendance data is required'
    });
  }

  const markedAttendance = [];
  const errors = [];

  for (const record of attendanceData) {
    try {
      const { student, subject, date, status, remarks, period } = record;

      // Check if attendance already exists for this student, subject, and date
      const existingAttendance = await Attendance.findOne({
        student,
        subject,
        date: new Date(date)
      });

      if (existingAttendance) {
        // Update existing attendance
        existingAttendance.status = status;
        existingAttendance.remarks = remarks;
        existingAttendance.period = period;
        existingAttendance.markedBy = req.user._id;
        existingAttendance.markedAt = new Date();

        await existingAttendance.save();
        markedAttendance.push(existingAttendance);
      } else {
        // Create new attendance record
        const attendance = new Attendance({
          student,
          subject,
          faculty: req.user.role === 'faculty' ? req.user._id : record.faculty,
          date: new Date(date),
          status,
          remarks,
          period,
          markedBy: req.user._id
        });

        await attendance.save();
        markedAttendance.push(attendance);
      }
    } catch (error) {
      errors.push({
        student: record.student,
        error: error.message
      });
    }
  }

  // Populate the marked attendance
  await Attendance.populate(markedAttendance, [
    { path: 'student', select: 'studentId' },
    { path: 'student.user', select: 'firstName lastName' },
    { path: 'subject', select: 'name code' },
    { path: 'faculty', select: 'employeeId' },
    { path: 'faculty.user', select: 'firstName lastName' }
  ]);

  res.json({
    success: true,
    message: `Attendance marked for ${markedAttendance.length} students`,
    data: {
      markedAttendance,
      errors: errors.length > 0 ? errors : undefined
    }
  });
});

// @route   GET /api/attendance/student/:studentId
// @desc    Get attendance for a specific student
// @access  Private
const getStudentAttendance = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const { subject, semester, academicYear, dateFrom, dateTo } = req.query;

  // Build filter
  const filter = { student: studentId };
  
  if (subject) filter.subject = subject;
  if (semester) filter.semester = semester;
  if (academicYear) filter.academicYear = academicYear;
  if (dateFrom && dateTo) {
    filter.date = {
      $gte: new Date(dateFrom),
      $lte: new Date(dateTo)
    };
  }

  const attendance = await Attendance.find(filter)
    .populate('subject', 'name code semester')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .sort({ date: -1 });

  // Calculate attendance summary
  const summary = await Attendance.aggregate([
    { $match: filter },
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
      attendance,
      summary
    }
  });
});

// @route   GET /api/attendance/subject/:subjectId
// @desc    Get attendance for a specific subject
// @access  Private
const getSubjectAttendance = asyncHandler(async (req, res) => {
  const { subjectId } = req.params;
  const { date } = req.query;

  const filter = { subject: subjectId };
  
  if (date) {
    const attendanceDate = new Date(date);
    const startOfDay = new Date(attendanceDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(attendanceDate.setHours(23, 59, 59, 999));
    filter.date = { $gte: startOfDay, $lte: endOfDay };
  }

  const attendance = await Attendance.find(filter)
    .populate('student', 'studentId')
    .populate('student.user', 'firstName lastName')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .sort({ date: -1 });

  // Calculate attendance summary for the subject
  const summary = await Attendance.aggregate([
    { $match: filter },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      attendance,
      summary
    }
  });
});

// @route   GET /api/attendance/stats/overview
// @desc    Get attendance statistics
// @access  Private (Admin, Faculty)
const getAttendanceStats = asyncHandler(async (req, res) => {
  const today = new Date();
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  // Overall attendance statistics
  const overallStats = await Attendance.aggregate([
    {
      $match: {
        date: { $gte: startOfMonth, $lte: endOfMonth }
      }
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);

  // Subject-wise attendance
  const subjectStats = await Attendance.aggregate([
    {
      $match: {
        date: { $gte: startOfMonth, $lte: endOfMonth }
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
        attendancePercentage: {
          $round: [
            { $multiply: [{ $divide: ['$presentClasses', '$totalClasses'] }, 100] },
            2
          ]
        }
      }
    },
    { $sort: { attendancePercentage: -1 } },
    { $limit: 10 }
  ]);

  // Faculty-wise attendance marking
  const facultyStats = await Attendance.aggregate([
    {
      $match: {
        date: { $gte: startOfMonth, $lte: endOfMonth }
      }
    },
    {
      $group: {
        _id: '$faculty',
        totalMarked: { $sum: 1 }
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
        totalMarked: 1
      }
    },
    { $sort: { totalMarked: -1 } },
    { $limit: 10 }
  ]);

  res.json({
    success: true,
    data: {
      overallStats,
      subjectStats,
      facultyStats,
      period: {
        start: startOfMonth,
        end: endOfMonth
      }
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getAttendance);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin', 'faculty'), getAttendanceStats);
router.get('/student/:studentId', authenticate, commonValidation.mongoId('studentId'), validate, getStudentAttendance);
router.get('/subject/:subjectId', authenticate, commonValidation.mongoId('subjectId'), validate, getSubjectAttendance);
router.post('/mark', authenticate, authorize('super_admin', 'admin', 'faculty'), attendanceValidation.mark, validate, markAttendance);

module.exports = router;