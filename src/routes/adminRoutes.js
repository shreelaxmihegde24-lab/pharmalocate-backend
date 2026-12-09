const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');
const Reservation = require('../models/Reservation');
const Inventory = require('../models/Inventory');
const Feedback = require('../models/Feedback');

// POST /api/admin/feedback - Submit patient feedback for a pharmacy or the platform
router.post('/feedback', async (req, res) => {
  try {
    const { patientName, patientEmail, pharmacyId, rating, comment } = req.body;
    if (!patientName || !patientEmail || !rating || !comment) {
      return res.status(400).json({ error: 'Name, email, rating, and comment are required.' });
    }

    const feedback = await Feedback.create({
      patientName,
      patientEmail,
      pharmacy: pharmacyId || null,
      rating: Number(rating),
      comment
    });

    res.status(201).json({ message: 'Thank you! Your feedback has been saved.', feedback });
  } catch (error) {
    console.error('Feedback Submit Error:', error);
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
});

// GET /api/admin/feedback - View all feedback entries
router.get('/feedback', async (req, res) => {
  try {
    const feedbacks = await Feedback.find()
      .populate('pharmacy', 'name address')
      .sort({ createdAt: -1 });
    res.json({ count: feedbacks.length, feedbacks });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch feedback.' });
  }
});

// GET /api/admin/overview - Complete system snapshot for the Admin Dashboard
router.get('/overview', async (req, res) => {
  try {
    const [users, pharmacies, reservations, feedbacks] = await Promise.all([
      User.find().select('-passwordHash').populate('pharmacy', 'name').sort({ createdAt: -1 }),
      Pharmacy.find().sort({ createdAt: -1 }),
      Reservation.find().populate('pharmacy', 'name').populate('medicine', 'brandName strength').sort({ createdAt: -1 }),
      Feedback.find().populate('pharmacy', 'name').sort({ createdAt: -1 })
    ]);

    res.json({
      stats: {
        totalPatients: users.filter(u => u.role === 'patient').length,
        totalShopOwners: users.filter(u => u.role === 'pharmacy').length,
        totalPharmacies: pharmacies.length,
        totalReservations: reservations.length,
        totalFeedbacks: feedbacks.length
      },
      users,
      pharmacies,
      reservations,
      feedbacks
    });
  } catch (error) {
    console.error('Admin Overview Error:', error);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

// DELETE /api/admin/users/:id - Remove a user account (and linked pharmacy if shop owner)
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (user.pharmacy) {
      await Inventory.deleteMany({ pharmacy: user.pharmacy });
      await Pharmacy.findByIdAndDelete(user.pharmacy);
    }
    await User.findByIdAndDelete(req.params.id);

    res.json({ message: 'User account removed.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// DELETE /api/admin/pharmacies/:id - Remove a pharmacy branch and its inventory
router.delete('/pharmacies/:id', async (req, res) => {
  try {
    await Inventory.deleteMany({ pharmacy: req.params.id });
    await Pharmacy.findByIdAndDelete(req.params.id);
    res.json({ message: 'Pharmacy branch removed.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete pharmacy.' });
  }
});


// POST /api/admin/sync-pharmacy-accounts - Create a pharmacy login account for every unlinked shop
router.post('/sync-pharmacy-accounts', async (req, res) => {
  try {
    const pharmacies = await Pharmacy.find();
    const createdAccounts = [];

    for (const shop of pharmacies) {
      const existingOwner = await User.findOne({ pharmacy: shop._id, role: 'pharmacy' });
      if (!existingOwner) {
        const slug = shop.name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'shop';
        let email = `${slug}@pharmalocate.com`;
        let counter = 1;
        while (await User.findOne({ email })) {
          email = `${slug}${counter}@pharmalocate.com`;
          counter++;
        }

        const defaultPassword = 'shop1234';
        const owner = await User.create({
          name: `${shop.name} Manager`,
          email,
          phone: shop.phone || `900000${Math.floor(1000 + Math.random() * 9000)}`,
          passwordHash: defaultPassword,
          role: 'pharmacy',
          pharmacy: shop._id
        });

        createdAccounts.push({
          shopName: shop.name,
          email: owner.email,
          password: defaultPassword
        });
      }
    }

    res.json({
      message: createdAccounts.length
        ? `Created ${createdAccounts.length} pharmacy account(s).`
        : 'All existing pharmacy shops already have linked accounts.',
      createdAccounts
    });
  } catch (error) {
    console.error('Sync Pharmacy Accounts Error:', error);
    res.status(500).json({ error: 'Failed to sync pharmacy accounts.' });
  }
});

module.exports = router;