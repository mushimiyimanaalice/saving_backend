const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: [true, 'Full name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [100, 'Name cannot exceed 100 characters'],
  },
  school: {
    type: String,
    required: [true, 'School name is required'],
    trim: true,
  },
  className: {
    type: String,
    required: [true, 'Class name is required'],
    trim: true,
  },
  status: {
    type: String,
    enum: ['active', 'on_holiday', 'graduated'],
    default: 'active',
  },
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
