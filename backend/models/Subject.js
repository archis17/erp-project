const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Subject name is required'],
    trim: true,
    maxlength: [100, 'Subject name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Subject code is required'],
    unique: true,
    uppercase: true,
    trim: true,
    maxlength: [10, 'Subject code cannot exceed 10 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Department is required']
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Course is required']
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required'],
    min: 1,
    max: 16
  },
  credits: {
    type: Number,
    required: [true, 'Credits is required'],
    min: 1,
    max: 6
  },
  type: {
    type: String,
    required: [true, 'Subject type is required'],
    enum: ['theory', 'practical', 'project', 'seminar', 'internship', 'thesis']
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty is required']
  },
  prerequisites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  objectives: [String],
  outcomes: [String],
  syllabus: {
    type: String,
    trim: true
  },
  textbooks: [{
    title: String,
    author: String,
    publisher: String,
    edition: String
  }],
  references: [{
    title: String,
    author: String,
    publisher: String,
    edition: String
  }],
  assessment: {
    internal: {
      type: Number,
      default: 30,
      min: 0,
      max: 100
    },
    external: {
      type: Number,
      default: 70,
      min: 0,
      max: 100
    },
    total: {
      type: Number,
      default: 100
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
subjectSchema.index({ name: 1 });
subjectSchema.index({ code: 1 });
subjectSchema.index({ department: 1 });
subjectSchema.index({ course: 1 });
subjectSchema.index({ semester: 1 });
subjectSchema.index({ faculty: 1 });

module.exports = mongoose.model('Subject', subjectSchema);
