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

// POST /api/inventory/add-medicine - Add a new medicine (if not already present) and link to pharmacy stock
router.post('/add-medicine', async (req, res) => {
  try {
    const { pharmacyId, brandName, genericName, strength, form, stockStatus, price, isRxRequired } = req.body;

    if (!pharmacyId || !brandName || !genericName || !strength || price === undefined) {
      return res.status(400).json({
        error: 'pharmacyId, brandName, genericName, strength, and price are required.'
      });
    }

    const cleanBrand = brandName.trim();
    const cleanGeneric = genericName.trim();
    const cleanStrength = strength.trim();
    const cleanForm = (form || 'Tablet').trim();

    let medicine = await Medicine.findOne({
      brandName: { $regex: new RegExp(`^${cleanBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      strength: { $regex: new RegExp(`^${cleanStrength.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });

    if (!medicine) {
      medicine = await Medicine.create({
        brandName: cleanBrand,
        genericName: cleanGeneric,
        strength: cleanStrength,
        form: cleanForm,
        isRxRequired: Boolean(isRxRequired)
      });
    }

    let inventoryItem = await Inventory.findOne({
      pharmacy: pharmacyId,
      medicine: medicine._id
    });

    if (inventoryItem) {
      inventoryItem.stockStatus = stockStatus || 'in_stock';
      inventoryItem.price = Number(price);
      inventoryItem.lastUpdatedAt = new Date();
      await inventoryItem.save();
    } else {
      inventoryItem = await Inventory.create({
        pharmacy: pharmacyId,
        medicine: medicine._id,
        stockStatus: stockStatus || 'in_stock',
        price: Number(price)
      });
    }

    const populated = await Inventory.findById(inventoryItem._id)
      .populate('medicine', 'brandName genericName strength form');

    res.status(201).json({
      message: `${cleanBrand} (${cleanStrength}) added to your store inventory!`,
      inventory: populated
    });
  } catch (error) {
    console.error('Add Medicine Error:', error);
    res.status(500).json({ error: 'Failed to add new medicine to store inventory.' });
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
