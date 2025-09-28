const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  employeeId: {
    type: String,
    required: [true, 'Employee ID is required'],
    unique: true,
    uppercase: true,
    trim: true
  },
  joiningDate: {
    type: Date,
    required: [true, 'Joining date is required'],
    default: Date.now
  },
  designation: {
    type: String,
    required: [true, 'Designation is required'],
    enum: ['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty', 'guest_faculty']
  },
  qualification: {
    type: String,
    required: [true, 'Qualification is required'],
    trim: true
  },
  specialization: {
    type: String,
    required: [true, 'Specialization is required'],
    trim: true
  },
  experience: {
    type: Number,
    required: [true, 'Experience is required'],
    min: 0
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: [true, 'Department is required']
  },
  subjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  salary: {
    type: Number,
    min: 0
  },
  workSchedule: {
    startTime: String,
    endTime: String,
    workingDays: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }]
  },
  officeLocation: {
    building: String,
    room: String,
    floor: String
  },
  isActive: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'on_leave', 'terminated'],
    default: 'active'
  },
  lastAttendance: {
    date: Date,
    checkIn: Date,
    checkOut: Date,
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'half_day']
    }
  }
}, {
  timestamps: true
});

// Indexes
facultySchema.index({ employeeId: 1 });
facultySchema.index({ department: 1 });
facultySchema.index({ designation: 1 });
facultySchema.index({ status: 1 });

// Virtual for faculty info
facultySchema.virtual('facultyInfo').get(function() {
  return {
    employeeId: this.employeeId,
    name: this.user?.fullName,
    email: this.user?.email,
    designation: this.designation,
    department: this.department,
    specialization: this.specialization
  };
});

module.exports = mongoose.model('Faculty', facultySchema);
