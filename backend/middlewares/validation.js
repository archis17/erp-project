const { body, param, query } = require('express-validator');

// User validation rules
const userValidation = {
  register: [
    body('firstName')
      .trim()
      .notEmpty()
      .withMessage('First name is required')
      .isLength({ max: 50 })
      .withMessage('First name cannot exceed 50 characters'),
    
    body('lastName')
      .trim()
      .notEmpty()
      .withMessage('Last name is required')
      .isLength({ max: 50 })
      .withMessage('Last name cannot exceed 50 characters'),
    
    body('email')
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail(),
    
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
    
    body('role')
      .isIn(['super_admin', 'admin', 'faculty', 'student', 'accounts'])
      .withMessage('Invalid role'),
    
    body('phone')
      .optional()
      .isMobilePhone()
      .withMessage('Please provide a valid phone number'),
    
    body('dateOfBirth')
      .optional()
      .isISO8601()
      .withMessage('Please provide a valid date of birth'),
    
    body('gender')
      .optional()
      .isIn(['male', 'female', 'other'])
      .withMessage('Invalid gender')
  ],

  login: [
    body('email')
      .isEmail()
      .withMessage('Please provide a valid email')
      .normalizeEmail(),
    
    body('password')
      .notEmpty()
      .withMessage('Password is required')
  ],

  updateProfile: [
    body('firstName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('First name cannot exceed 50 characters'),
    
    body('lastName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('Last name cannot exceed 50 characters'),
    
    body('phone')
      .optional()
      .isMobilePhone()
      .withMessage('Please provide a valid phone number'),
    
    body('dateOfBirth')
      .optional()
      .isISO8601()
      .withMessage('Please provide a valid date of birth'),
    
    body('gender')
      .optional()
      .isIn(['male', 'female', 'other'])
      .withMessage('Invalid gender')
  ],

  changePassword: [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number'),
    
    body('confirmPassword')
      .custom((value, { req }) => {
        if (value !== req.body.newPassword) {
          throw new Error('Password confirmation does not match');
        }
        return true;
      })
  ]
};

// Student validation rules
const studentValidation = {
  create: [
    body('studentId')
      .trim()
      .notEmpty()
      .withMessage('Student ID is required')
      .isLength({ max: 20 })
      .withMessage('Student ID cannot exceed 20 characters'),
    
    body('enrollmentDate')
      .isISO8601()
      .withMessage('Please provide a valid enrollment date'),
    
    body('currentSemester')
      .isInt({ min: 1, max: 8 })
      .withMessage('Current semester must be between 1 and 8'),
    
    body('academicYear')
      .trim()
      .notEmpty()
      .withMessage('Academic year is required'),
    
    body('course')
      .isMongoId()
      .withMessage('Please provide a valid course ID'),
    
    body('department')
      .isMongoId()
      .withMessage('Please provide a valid department ID'),
    
    body('guardianName')
      .trim()
      .notEmpty()
      .withMessage('Guardian name is required'),
    
    body('guardianPhone')
      .isMobilePhone()
      .withMessage('Please provide a valid guardian phone number'),
    
    body('guardianEmail')
      .optional()
      .isEmail()
      .withMessage('Please provide a valid guardian email')
      .normalizeEmail(),
    
    body('guardianRelation')
      .isIn(['father', 'mother', 'brother', 'sister', 'uncle', 'aunt', 'grandfather', 'grandmother', 'other'])
      .withMessage('Invalid guardian relation')
  ],

  update: [
    body('currentSemester')
      .optional()
      .isInt({ min: 1, max: 8 })
      .withMessage('Current semester must be between 1 and 8'),
    
    body('status')
      .optional()
      .isIn(['active', 'inactive', 'graduated', 'suspended', 'expelled'])
      .withMessage('Invalid status')
  ]
};

// Faculty validation rules
const facultyValidation = {
  create: [
    body('employeeId')
      .trim()
      .notEmpty()
      .withMessage('Employee ID is required')
      .isLength({ max: 20 })
      .withMessage('Employee ID cannot exceed 20 characters'),
    
    body('joiningDate')
      .isISO8601()
      .withMessage('Please provide a valid joining date'),
    
    body('designation')
      .isIn(['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty', 'guest_faculty'])
      .withMessage('Invalid designation'),
    
    body('qualification')
      .trim()
      .notEmpty()
      .withMessage('Qualification is required'),
    
    body('specialization')
      .trim()
      .notEmpty()
      .withMessage('Specialization is required'),
    
    body('experience')
      .isInt({ min: 0 })
      .withMessage('Experience must be a non-negative number'),
    
    body('department')
      .isMongoId()
      .withMessage('Please provide a valid department ID')
  ]
};

// Course validation rules
const courseValidation = {
  create: [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Course name is required')
      .isLength({ max: 100 })
      .withMessage('Course name cannot exceed 100 characters'),
    
    body('code')
      .trim()
      .notEmpty()
      .withMessage('Course code is required')
      .isLength({ max: 10 })
      .withMessage('Course code cannot exceed 10 characters'),
    
    body('department')
      .isMongoId()
      .withMessage('Please provide a valid department ID'),
    
    body('duration')
      .isInt({ min: 1, max: 8 })
      .withMessage('Duration must be between 1 and 8 years'),
    
    body('totalSemesters')
      .isInt({ min: 1, max: 16 })
      .withMessage('Total semesters must be between 1 and 16'),
    
    body('credits')
      .isInt({ min: 1 })
      .withMessage('Credits must be a positive number'),
    
    body('eligibility')
      .trim()
      .notEmpty()
      .withMessage('Eligibility criteria is required'),
    
    body('intakeCapacity')
      .isInt({ min: 1 })
      .withMessage('Intake capacity must be a positive number')
  ]
};

// Subject validation rules
const subjectValidation = {
  create: [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Subject name is required')
      .isLength({ max: 100 })
      .withMessage('Subject name cannot exceed 100 characters'),
    
    body('code')
      .trim()
      .notEmpty()
      .withMessage('Subject code is required')
      .isLength({ max: 10 })
      .withMessage('Subject code cannot exceed 10 characters'),
    
    body('department')
      .isMongoId()
      .withMessage('Please provide a valid department ID'),
    
    body('course')
      .isMongoId()
      .withMessage('Please provide a valid course ID'),
    
    body('semester')
      .isInt({ min: 1, max: 16 })
      .withMessage('Semester must be between 1 and 16'),
    
    body('credits')
      .isInt({ min: 1, max: 6 })
      .withMessage('Credits must be between 1 and 6'),
    
    body('type')
      .isIn(['theory', 'practical', 'project', 'seminar', 'internship', 'thesis'])
      .withMessage('Invalid subject type'),
    
    body('faculty')
      .isMongoId()
      .withMessage('Please provide a valid faculty ID')
  ]
};

// Attendance validation rules
const attendanceValidation = {
  mark: [
    body('student')
      .isMongoId()
      .withMessage('Please provide a valid student ID'),
    
    body('subject')
      .isMongoId()
      .withMessage('Please provide a valid subject ID'),
    
    body('date')
      .isISO8601()
      .withMessage('Please provide a valid date'),
    
    body('status')
      .isIn(['present', 'absent', 'late', 'excused'])
      .withMessage('Invalid attendance status'),
    
    body('period')
      .optional()
      .isInt({ min: 1, max: 8 })
      .withMessage('Period must be between 1 and 8')
  ]
};

// Feedback validation rules
const feedbackValidation = {
  submit: [
    body('faculty')
      .isMongoId()
      .withMessage('Please provide a valid faculty ID'),
    
    body('subject')
      .isMongoId()
      .withMessage('Please provide a valid subject ID'),
    
    body('semester')
      .isInt({ min: 1, max: 16 })
      .withMessage('Semester must be between 1 and 16'),
    
    body('academicYear')
      .trim()
      .notEmpty()
      .withMessage('Academic year is required'),
    
    body('ratings.teachingQuality')
      .isInt({ min: 1, max: 5 })
      .withMessage('Teaching quality rating must be between 1 and 5'),
    
    body('ratings.communicationSkills')
      .isInt({ min: 1, max: 5 })
      .withMessage('Communication skills rating must be between 1 and 5'),
    
    body('ratings.punctuality')
      .isInt({ min: 1, max: 5 })
      .withMessage('Punctuality rating must be between 1 and 5'),
    
    body('ratings.subjectKnowledge')
      .isInt({ min: 1, max: 5 })
      .withMessage('Subject knowledge rating must be between 1 and 5'),
    
    body('ratings.interactionWithStudents')
      .isInt({ min: 1, max: 5 })
      .withMessage('Interaction with students rating must be between 1 and 5'),
    
    body('ratings.useOfTechnology')
      .isInt({ min: 1, max: 5 })
      .withMessage('Use of technology rating must be between 1 and 5')
  ]
};

// Notice validation rules
const noticeValidation = {
  create: [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Notice title is required')
      .isLength({ max: 200 })
      .withMessage('Title cannot exceed 200 characters'),
    
    body('content')
      .trim()
      .notEmpty()
      .withMessage('Notice content is required'),
    
    body('type')
      .isIn(['general', 'academic', 'examination', 'fee', 'holiday', 'event', 'emergency'])
      .withMessage('Invalid notice type'),
    
    body('priority')
      .optional()
      .isIn(['low', 'medium', 'high', 'urgent'])
      .withMessage('Invalid priority'),
    
    body('targetAudience')
      .isArray({ min: 1 })
      .withMessage('Target audience is required'),
    
    body('validFrom')
      .isISO8601()
      .withMessage('Please provide a valid start date'),
    
    body('validUntil')
      .isISO8601()
      .withMessage('Please provide a valid end date')
      .custom((value, { req }) => {
        if (new Date(value) <= new Date(req.body.validFrom)) {
          throw new Error('End date must be after start date');
        }
        return true;
      })
  ]
};

// Fee validation rules
const feeValidation = {
  create: [
    body('student')
      .isMongoId()
      .withMessage('Please provide a valid student ID'),
    
    body('academicYear')
      .trim()
      .notEmpty()
      .withMessage('Academic year is required'),
    
    body('semester')
      .isInt({ min: 1, max: 16 })
      .withMessage('Semester must be between 1 and 16'),
    
    body('dueDate')
      .isISO8601()
      .withMessage('Please provide a valid due date')
  ],

  payment: [
    body('amount')
      .isFloat({ min: 0.01 })
      .withMessage('Payment amount must be greater than 0'),
    
    body('paymentMethod')
      .isIn(['cash', 'cheque', 'online', 'bank_transfer', 'card'])
      .withMessage('Invalid payment method'),
    
    body('transactionId')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Transaction ID is required for online payments')
  ]
};

// Leave validation rules
const leaveValidation = {
  create: [
    body('leaveType')
      .isIn(['sick', 'personal', 'casual', 'earned', 'maternity', 'paternity', 'study', 'emergency'])
      .withMessage('Invalid leave type'),
    
    body('startDate')
      .isISO8601()
      .withMessage('Please provide a valid start date'),
    
    body('endDate')
      .isISO8601()
      .withMessage('Please provide a valid end date')
      .custom((value, { req }) => {
        if (new Date(value) <= new Date(req.body.startDate)) {
          throw new Error('End date must be after start date');
        }
        return true;
      }),
    
    body('reason')
      .trim()
      .notEmpty()
      .withMessage('Reason is required')
      .isLength({ max: 500 })
      .withMessage('Reason cannot exceed 500 characters'),
    
    body('academicYear')
      .trim()
      .notEmpty()
      .withMessage('Academic year is required')
  ]
};

// Common validation rules
const commonValidation = {
  mongoId: (field) => [
    param(field)
      .isMongoId()
      .withMessage(`Invalid ${field} ID`)
  ],

  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100')
  ]
};

module.exports = {
  userValidation,
  studentValidation,
  facultyValidation,
  courseValidation,
  subjectValidation,
  attendanceValidation,
  feedbackValidation,
  noticeValidation,
  feeValidation,
  leaveValidation,
  commonValidation
};
