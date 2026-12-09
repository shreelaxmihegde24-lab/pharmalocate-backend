const express = require('express');
const router = express.Router();
const Inventory = require('../models/Inventory');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');

// GET /api/inventory/pharmacy/:pharmacyId - View all stock for one pharmacy
router.get('/pharmacy/:pharmacyId', async (req, res) => {
  try {
    const stock = await Inventory.find({ pharmacy: req.params.pharmacyId })
      .populate('medicine', 'brandName genericName strength form');

    res.json({ count: stock.length, stock });
  } catch (error) {
    console.error('Fetch Pharmacy Inventory Error:', error);
    res.status(500).json({ error: 'Failed to fetch pharmacy inventory.' });
  }
});

// PATCH /api/inventory/:id - Update stockStatus or price for an inventory item
router.patch('/:id', async (req, res) => {
  try {
    const { stockStatus, price } = req.body;
    const allowedStatuses = ['in_stock', 'low_stock', 'out_of_stock'];

    const updates = { lastUpdatedAt: new Date() };

    if (stockStatus) {
      if (!allowedStatuses.includes(stockStatus)) {
        return res.status(400).json({ error: `Invalid stockStatus. Use: ${allowedStatuses.join(', ')}` });
      }
      updates.stockStatus = stockStatus;
    }

    if (price !== undefined) {
      updates.price = price;
    }

    const updatedItem = await Inventory.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    )
      .populate('pharmacy', 'name')
      .populate('medicine', 'brandName strength');

    if (!updatedItem) {
      return res.status(404).json({ error: 'Inventory record not found.' });
    }

    res.json({
      message: 'Inventory updated successfully.',
      inventory: updatedItem
    });
  } catch (error) {
    console.error('Update Inventory Error:', error);
    res.status(500).json({ error: 'Failed to update inventory.' });
  }
});

module.exports = router;