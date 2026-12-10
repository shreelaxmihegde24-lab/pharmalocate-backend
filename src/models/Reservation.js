const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  patientName: { type: String, required: true, trim: true },
  patientPhone: { type: String, required: true, trim: true },
  pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
  quantity: { type: Number, default: 1, min: 1 },
  pickupCode: {
    type: String,
    default: () => `PL-${Math.floor(1000 + Math.random() * 9000)}`
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'picked_up', 'cancelled', 'expired'],
    default: 'pending'
  },
  pickedUpAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 2 * 60 * 60 * 1000)
  }
}, { timestamps: true });

module.exports = mongoose.model('Reservation', reservationSchema);
