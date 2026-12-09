const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
  pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
  stockStatus: { 
    type: String, 
    enum: ['in_stock', 'low_stock', 'out_of_stock'], 
    required: true 
  },
  price: { type: Number, required: true },
  lastUpdatedAt: { type: Date, default: Date.now }
});

// Ensures a pharmacy has only one record per medicine
inventorySchema.index({ pharmacy: 1, medicine: 1 }, { unique: true });

module.exports = mongoose.model('Inventory', inventorySchema);