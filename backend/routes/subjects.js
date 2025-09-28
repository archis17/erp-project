const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, asyncHandler } = require('../middlewares/errorHandler');
const { subjectValidation, commonValidation } = require('../middlewares/validation');
const Subject = require('../models/Subject');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Faculty = require('../models/Faculty');

const router = express.Router();

// @route   GET /api/subjects
// @desc    Get all subjects with pagination and filtering
// @access  Private
const getSubjects = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // Build filter object
  const filter = {};
  if (req.query.course) filter.course = req.query.course;
  if (req.query.department) filter.department = req.query.department;
  if (req.query.semester) filter.semester = req.query.semester;
  if (req.query.faculty) filter.faculty = req.query.faculty;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { code: { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const subjects = await Subject.find(filter)
    .populate('course', 'name code')
    .populate('department', 'name code')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName')
    .populate('prerequisites', 'name code')
    .sort({ semester: 1, name: 1 })
    .skip(skip)
    .limit(limit);

  const total = await Subject.countDocuments(filter);

  res.json({
    success: true,
    data: {
      subjects,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalSubjects: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    }
  });
});

// @route   GET /api/subjects/:id
// @desc    Get subject by ID
// @access  Private
const getSubjectById = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id)
    .populate('course', 'name code duration totalSemesters')
    .populate('department', 'name code')
    .populate('faculty', 'employeeId designation specialization')
    .populate('faculty.user', 'firstName lastName email')
    .populate('prerequisites', 'name code');

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: 'Subject not found'
    });
  }

  res.json({
    success: true,
    data: { subject }
  });
});

// @route   POST /api/subjects
// @desc    Create new subject
// @access  Private (Admin only)
const createSubject = asyncHandler(async (req, res) => {
  const {
    name,
    code,
    description,
    department,
    course,
    semester,
    credits,
    type,
    faculty,
    prerequisites,
    objectives,
    outcomes,
    syllabus,
    textbooks,
    references,
    assessment
  } = req.body;

  // Check if subject code already exists
  const existingSubject = await Subject.findOne({ code });
  if (existingSubject) {
    return res.status(400).json({
      success: false,
      message: 'Subject code already exists'
    });
  }

  // Verify course, department, and faculty exist
  const courseExists = await Course.findById(course);
  const departmentExists = await Department.findById(department);
  const facultyExists = await Faculty.findById(faculty);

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

  if (!facultyExists) {
    return res.status(400).json({
      success: false,
      message: 'Faculty not found'
    });
  }

  const subject = new Subject({
    name,
    code,
    description,
    department,
    course,
    semester,
    credits,
    type,
    faculty,
    prerequisites: prerequisites || [],
    objectives: objectives || [],
    outcomes: outcomes || [],
    syllabus,
    textbooks: textbooks || [],
    references: references || [],
    assessment: assessment || {
      internal: 30,
      external: 70,
      total: 100
    }
  });

  await subject.save();

  // Add subject to course
  await Course.findByIdAndUpdate(course, {
    $addToSet: { subjects: subject._id }
  });

  // Add subject to faculty
  await Faculty.findByIdAndUpdate(faculty, {
    $addToSet: { subjects: subject._id }
  });

  // Populate the created subject
  await subject.populate([
    { path: 'course', select: 'name code' },
    { path: 'department', select: 'name code' },
    { path: 'faculty', select: 'employeeId' },
    { path: 'faculty.user', select: 'firstName lastName' }
  ]);

  res.status(201).json({
    success: true,
    message: 'Subject created successfully',
    data: { subject }
  });
});

// @route   PUT /api/subjects/:id
// @desc    Update subject
// @access  Private (Admin only)
const updateSubject = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    credits,
    type,
    faculty,
    prerequisites,
    objectives,
    outcomes,
    syllabus,
    textbooks,
    references,
    assessment,
    isActive
  } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (description) updateData.description = description;
  if (credits) updateData.credits = credits;
  if (type) updateData.type = type;
  if (faculty) updateData.faculty = faculty;
  if (prerequisites) updateData.prerequisites = prerequisites;
  if (objectives) updateData.objectives = objectives;
  if (outcomes) updateData.outcomes = outcomes;
  if (syllabus) updateData.syllabus = syllabus;
  if (textbooks) updateData.textbooks = textbooks;
  if (references) updateData.references = references;
  if (assessment) updateData.assessment = assessment;
  if (isActive !== undefined) updateData.isActive = isActive;

  const subject = await Subject.findByIdAndUpdate(
    req.params.id,
    updateData,
    { new: true, runValidators: true }
  )
    .populate('course', 'name code')
    .populate('department', 'name code')
    .populate('faculty', 'employeeId')
    .populate('faculty.user', 'firstName lastName');

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: 'Subject not found'
    });
  }

  res.json({
    success: true,
    message: 'Subject updated successfully',
    data: { subject }
  });
});

// @route   DELETE /api/subjects/:id
// @desc    Delete subject (soft delete)
// @access  Private (Admin only)
const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
    .populate('course', 'name code')
    .populate('department', 'name code');

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: 'Subject not found'
    });
  }

  // Remove subject from course and faculty
  await Course.findByIdAndUpdate(subject.course, {
    $pull: { subjects: subject._id }
  });

  await Faculty.findByIdAndUpdate(subject.faculty, {
    $pull: { subjects: subject._id }
  });

  res.json({
    success: true,
    message: 'Subject deactivated successfully',
    data: { subject }
  });
});

// @route   GET /api/subjects/stats/overview
// @desc    Get subject statistics
// @access  Private (Admin)
const getSubjectStats = asyncHandler(async (req, res) => {
  const totalSubjects = await Subject.countDocuments();
  const activeSubjects = await Subject.countDocuments({ isActive: true });

  const semesterStats = await Subject.aggregate([
    {
      $group: {
        _id: '$semester',
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const typeStats = await Subject.aggregate([
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 }
      }
    }
  ]);

  const departmentStats = await Subject.aggregate([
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
      totalSubjects,
      activeSubjects,
      semesterStats,
      typeStats,
      departmentStats
    }
  });
});

// Routes
router.get('/', authenticate, commonValidation.pagination, validate, getSubjects);
router.get('/stats/overview', authenticate, authorize('super_admin', 'admin'), getSubjectStats);
router.get('/:id', authenticate, commonValidation.mongoId('id'), validate, getSubjectById);
router.post('/', authenticate, authorize('super_admin', 'admin'), subjectValidation.create, validate, createSubject);
router.put('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, updateSubject);
router.delete('/:id', authenticate, authorize('super_admin', 'admin'), commonValidation.mongoId('id'), validate, deleteSubject);

module.exports = router;
