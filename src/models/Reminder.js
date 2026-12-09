const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema({
  patientName: {
    type: String,
    required: true,
    trim: true
  },
  patientPhone: {
    type: String,
    required: true,
    trim: true
  },
  medicineName: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['pickup', 'refill', 'expiry'],
    required: true
  },
  remindAt: {
    type: Date,
    required: true
  },
  notes: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['scheduled', 'sent', 'dismissed'],
    default: 'scheduled'
  }
}, { timestamps: true });

module.exports = mongoose.model('Reminder', reminderSchema);