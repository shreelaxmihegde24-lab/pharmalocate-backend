const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  brandName: { type: String, required: true },
  genericName: { type: String, required: true },
  strength: { type: String, required: true },
  form: { type: String, required: true }, // e.g. Tablet, Syrup, Injection
  packSize: { type: String, default: 'Standard Pack' },
  isRxRequired: { type: Boolean, default: false },
  storageInfo: { type: String, default: 'Store below 25°C' }
}, { timestamps: true });

// Text index for fast brand/generic searching
medicineSchema.index({ brandName: 'text', genericName: 'text' });

module.exports = mongoose.model('Medicine', medicineSchema);