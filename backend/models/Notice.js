const mongoose = require('mongoose');

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Notice title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  content: {
    type: String,
    required: [true, 'Notice content is required'],
    trim: true
  },
  type: {
    type: String,
    required: [true, 'Notice type is required'],
    enum: ['general', 'academic', 'examination', 'fee', 'holiday', 'event', 'emergency']
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  targetAudience: {
    type: [String],
    required: [true, 'Target audience is required'],
    enum: ['all', 'students', 'faculty', 'admin', 'accounts', 'specific_course', 'specific_department']
  },
  specificTargets: {
    courses: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    }],
    departments: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department'
    }],
    students: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    }],
    faculty: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty'
    }]
  },
  attachments: [{
    filename: String,
    originalName: String,
    path: String,
    size: Number,
    mimeType: String
  }],
  publishedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  publishedAt: {
    type: Date,
    default: Date.now
  },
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
  isPublished: {
    type: Boolean,
    default: true
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [String]
}, {
  timestamps: true
});

// Indexes
noticeSchema.index({ title: 1 });
noticeSchema.index({ type: 1 });
noticeSchema.index({ priority: 1 });
noticeSchema.index({ publishedAt: -1 });
noticeSchema.index({ validFrom: 1, validUntil: 1 });
noticeSchema.index({ isActive: 1, isPublished: 1 });

module.exports = mongoose.model('Notice', noticeSchema);
