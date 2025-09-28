const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Student is required']
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty is required']
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: [true, 'Subject is required']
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
  ratings: {
    teachingQuality: {
      type: Number,
      required: [true, 'Teaching quality rating is required'],
      min: 1,
      max: 5
    },
    communicationSkills: {
      type: Number,
      required: [true, 'Communication skills rating is required'],
      min: 1,
      max: 5
    },
    punctuality: {
      type: Number,
      required: [true, 'Punctuality rating is required'],
      min: 1,
      max: 5
    },
    subjectKnowledge: {
      type: Number,
      required: [true, 'Subject knowledge rating is required'],
      min: 1,
      max: 5
    },
    interactionWithStudents: {
      type: Number,
      required: [true, 'Interaction with students rating is required'],
      min: 1,
      max: 5
    },
    useOfTechnology: {
      type: Number,
      required: [true, 'Use of technology rating is required'],
      min: 1,
      max: 5
    }
  },
  comments: {
    strengths: {
      type: String,
      trim: true,
      maxlength: [500, 'Strengths cannot exceed 500 characters']
    },
    improvements: {
      type: String,
      trim: true,
      maxlength: [500, 'Improvements cannot exceed 500 characters']
    },
    additionalComments: {
      type: String,
      trim: true,
      maxlength: [1000, 'Additional comments cannot exceed 1000 characters']
    }
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['submitted', 'reviewed', 'archived'],
    default: 'submitted'
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes
feedbackSchema.index({ student: 1, faculty: 1, subject: 1 });
feedbackSchema.index({ faculty: 1, semester: 1 });
feedbackSchema.index({ submittedAt: 1 });
feedbackSchema.index({ status: 1 });

// Virtual for overall rating
feedbackSchema.virtual('overallRating').get(function() {
  const ratings = Object.values(this.ratings);
  return ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
});

module.exports = mongoose.model('Feedback', feedbackSchema);
