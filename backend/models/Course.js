const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Course name is required'],
    trim: true,
    maxlength: [100, 'Course name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Course code is required'],
    unique: true,
    uppercase: true,
    trim: true,
    maxlength: [10, 'Course code cannot exceed 10 characters']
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
  duration: {
    type: Number,
    required: [true, 'Duration is required'],
    min: 1,
    max: 8 // years
  },
  totalSemesters: {
    type: Number,
    required: [true, 'Total semesters is required'],
    min: 1,
    max: 16
  },
  credits: {
    type: Number,
    required: [true, 'Total credits is required'],
    min: 1
  },
  eligibility: {
    type: String,
    required: [true, 'Eligibility criteria is required'],
    trim: true
  },
  fees: {
    tuitionFee: {
      type: Number,
      required: [true, 'Tuition fee is required'],
      min: 0
    },
    otherFees: {
      libraryFee: { type: Number, default: 0 },
      labFee: { type: Number, default: 0 },
      examFee: { type: Number, default: 0 },
      sportsFee: { type: Number, default: 0 },
      developmentFee: { type: Number, default: 0 }
    }
  },
  subjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  intakeCapacity: {
    type: Number,
    required: [true, 'Intake capacity is required'],
    min: 1
  },
  currentIntake: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes
courseSchema.index({ name: 1 });
courseSchema.index({ code: 1 });
courseSchema.index({ department: 1 });
courseSchema.index({ isActive: 1 });

// Virtual for total fees
courseSchema.virtual('totalFees').get(function() {
  const otherFeesTotal = Object.values(this.fees.otherFees).reduce((sum, fee) => sum + fee, 0);
  return this.fees.tuitionFee + otherFeesTotal;
});

module.exports = mongoose.model('Course', courseSchema);
