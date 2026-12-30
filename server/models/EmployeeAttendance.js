const mongoose = require('mongoose');

const EmployeeAttendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    team: {
      type: String,
      trim: true,
      default: '',
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'half-day', 'on-leave', 'remote'],
      default: 'present',
    },
    checkIn: { type: String, trim: true, default: '09:30' },
    checkOut: { type: String, trim: true, default: '18:30' },
    notes: { type: String, trim: true, default: '' },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

EmployeeAttendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('EmployeeAttendance', EmployeeAttendanceSchema);
