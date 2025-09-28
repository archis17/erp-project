const mongoose = require('mongoose');

const feeSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Student is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required'],
    min: 1,
    max: 16
  },
  feeStructure: {
    tuitionFee: {
      amount: { type: Number, required: true, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    libraryFee: {
      amount: { type: Number, default: 0, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    labFee: {
      amount: { type: Number, default: 0, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    examFee: {
      amount: { type: Number, default: 0, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    sportsFee: {
      amount: { type: Number, default: 0, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    developmentFee: {
      amount: { type: Number, default: 0, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    },
    otherFees: [{
      name: String,
      amount: { type: Number, min: 0 },
      paid: { type: Number, default: 0, min: 0 },
      due: { type: Number, default: 0, min: 0 }
    }]
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  totalPaid: {
    type: Number,
    default: 0,
    min: 0
  },
  totalDue: {
    type: Number,
    default: 0,
    min: 0
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  status: {
    type: String,
    enum: ['pending', 'partial', 'paid', 'overdue'],
    default: 'pending'
  },
  paymentHistory: [{
    amount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'cheque', 'online', 'bank_transfer', 'card'],
      required: true
    },
    transactionId: String,
    paymentDate: { type: Date, default: Date.now },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    remarks: String
  }],
  lateFee: {
    amount: { type: Number, default: 0, min: 0 },
    applied: { type: Boolean, default: false },
    appliedDate: Date
  },
  concessions: [{
    type: {
      type: String,
      enum: ['scholarship', 'fee_waiver', 'discount', 'installment']
    },
    amount: { type: Number, required: true, min: 0 },
    reason: String,
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedDate: Date
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
feeSchema.index({ student: 1, academicYear: 1, semester: 1 });
feeSchema.index({ status: 1 });
feeSchema.index({ dueDate: 1 });
feeSchema.index({ totalDue: 1 });

// Virtual for payment percentage
feeSchema.virtual('paymentPercentage').get(function() {
  if (this.totalAmount === 0) return 100;
  return Math.round((this.totalPaid / this.totalAmount) * 100);
});

// Pre-save middleware to calculate totals
feeSchema.pre('save', function(next) {
  const fees = this.feeStructure;
  let totalAmount = 0;
  let totalPaid = 0;
  let totalDue = 0;

  // Calculate totals for standard fees
  Object.keys(fees).forEach(key => {
    if (key !== 'otherFees' && fees[key].amount !== undefined) {
      totalAmount += fees[key].amount;
      totalPaid += fees[key].paid;
      totalDue += fees[key].due;
    }
  });

  // Calculate totals for other fees
  if (fees.otherFees && fees.otherFees.length > 0) {
    fees.otherFees.forEach(fee => {
      totalAmount += fee.amount;
      totalPaid += fee.paid;
      totalDue += fee.due;
    });
  }

  this.totalAmount = totalAmount;
  this.totalPaid = totalPaid;
  this.totalDue = totalDue;

  // Update status based on payment
  if (this.totalDue === 0) {
    this.status = 'paid';
  } else if (this.totalPaid > 0) {
    this.status = 'partial';
  } else if (new Date() > this.dueDate) {
    this.status = 'overdue';
  } else {
    this.status = 'pending';
  }

  next();
});

module.exports = mongoose.model('Fee', feeSchema);
