const mongoose = require('mongoose');

const timetableSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Timetable title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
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
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  schedule: [{
    day: {
      type: String,
      required: true,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    },
    periods: [{
      periodNumber: {
        type: Number,
        required: true,
        min: 1,
        max: 8
      },
      startTime: {
        type: String,
        required: true,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format']
      },
      endTime: {
        type: String,
        required: true,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format']
      },
      subject: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
        required: true
      },
      faculty: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Faculty',
        required: true
      },
      room: {
        type: String,
        required: true,
        trim: true
      },
      type: {
        type: String,
        enum: ['theory', 'practical', 'tutorial', 'seminar'],
        default: 'theory'
      }
    }]
  }],
  breaks: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    startTime: {
      type: String,
      required: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format']
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format']
    },
    days: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }]
  }],
  validFrom: {
    type: Date,
    required: [true, 'Valid from date is required']
  },
  validUntil: {
    type: Date,
    required: [true, 'Valid until date is required']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Indexes
timetableSchema.index({ course: 1, semester: 1, academicYear: 1 });
timetableSchema.index({ validFrom: 1, validUntil: 1 });
timetableSchema.index({ isActive: 1 });

module.exports = mongoose.model('Timetable', timetableSchema);
