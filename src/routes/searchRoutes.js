const express = require('express');
const router = express.Router();
const Medicine = require('../models/Medicine');
const Inventory = require('../models/Inventory');
const Pharmacy = require('../models/Pharmacy');

// GET /api/search?q=dolo&lat=12.9756&lng=77.6066&radius=10
router.get('/', async (req, res) => {
  try {
    const { q: query, lat, lng, radius = 10 } = req.query;
    const inventoryFilter = {};

    // 1. If a search query is typed, filter by matching medicines; otherwise show all medicines
    if (query && query.trim() !== '') {
      const matchedMedicines = await Medicine.find({
        $or: [
          { brandName: { $regex: query.trim(), $options: 'i' } },
          { genericName: { $regex: query.trim(), $options: 'i' } }
        ]
      });

      if (matchedMedicines.length === 0) {
        return res.json({ count: 0, results: [] });
      }
      inventoryFilter.medicine = { $in: matchedMedicines.map(m => m._id) };
    }

    // 2. Filter by nearby pharmacies if lat & lng are provided
    if (lat && lng) {
      const maxDistanceMeters = parseFloat(radius) * 1000;
      const nearbyPharmacies = await Pharmacy.find({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [parseFloat(lng), parseFloat(lat)]
            },
            $maxDistance: maxDistanceMeters
          }
        }
      });
      inventoryFilter.pharmacy = { $in: nearbyPharmacies.map(p => p._id) };
    }

    // 3. Lookup matching inventory records
    const inventoryRecords = await Inventory.find(inventoryFilter)
      .populate('pharmacy')
      .populate('medicine');

    res.json({
      count: inventoryRecords.length,
      results: inventoryRecords
    });
  } catch (error) {
    console.error('Search Route Error:', error);
    res.status(500).json({ error: 'Internal server error while searching.' });
  }
});

// GET /api/search/pharmacies - List all registered pharmacies for the Shop Portal selector
router.get('/pharmacies', async (req, res) => {
  try {
    const pharmacies = await Pharmacy.find().sort({ name: 1 });
    res.json({ pharmacies });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load pharmacies.' });
  }
});

module.exports = router;