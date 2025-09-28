const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  studentId: {
    type: String,
    required: [true, 'Student ID is required'],
    unique: true,
    uppercase: true,
    trim: true
  },
  enrollmentDate: {
    type: Date,
    required: [true, 'Enrollment date is required'],
    default: Date.now
  },
  graduationDate: {
    type: Date
  },
  currentSemester: {
    type: Number,
    required: [true, 'Current semester is required'],
    min: 1,
    max: 8
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required'],
    trim: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Course is required']
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Department is required']
  },
  guardianName: {
    type: String,
    required: [true, 'Guardian name is required'],
    trim: true
  },
  guardianPhone: {
    type: String,
    required: [true, 'Guardian phone is required'],
    trim: true
  },
  guardianEmail: {
    type: String,
    trim: true,
    lowercase: true
  },
  guardianRelation: {
    type: String,
    required: [true, 'Guardian relation is required'],
    enum: ['father', 'mother', 'brother', 'sister', 'uncle', 'aunt', 'grandfather', 'grandmother', 'other']
  },
  emergencyContact: {
    name: String,
    phone: String,
    relation: String
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  medicalHistory: {
    type: String,
    maxlength: [500, 'Medical history cannot exceed 500 characters']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'graduated', 'suspended', 'expelled'],
    default: 'active'
  }
}, {
  timestamps: true
});

// Indexes
studentSchema.index({ studentId: 1 });
studentSchema.index({ course: 1 });
studentSchema.index({ department: 1 });
studentSchema.index({ currentSemester: 1 });
studentSchema.index({ status: 1 });

// Virtual for student info
studentSchema.virtual('studentInfo').get(function() {
  return {
    studentId: this.studentId,
    name: this.user?.fullName,
    email: this.user?.email,
    course: this.course,
    department: this.department,
    semester: this.currentSemester
  };
});

module.exports = mongoose.model('Student', studentSchema);
