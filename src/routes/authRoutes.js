const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const Inventory = require('../models/Inventory');

async function seedShopInventory(pharmacyId) {
  const existingCount = await Inventory.countDocuments({ pharmacy: pharmacyId });
  if (existingCount > 0) return;

  const medicines = await Medicine.find();
  if (medicines.length === 0) return;

  const items = medicines.map((med, idx) => ({
    pharmacy: pharmacyId,
    medicine: med._id,
    stockStatus: 'in_stock',
    price: 45 + (idx * 15)
  }));
  await Inventory.insertMany(items);
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role, pharmacyName, licenseNumber, address } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    const normalizedPhone = (phone || '').trim();

    if (!name || !normalizedEmail || !normalizedPhone || !password) {
      const msg = 'Name, email, phone number, and password are required.';
      return res.status(400).json({ message: msg, error: msg });
    }

    if (!normalizedEmail.includes('@') || !normalizedEmail.includes('.')) {
      const msg = 'Please enter a valid email address (e.g., name@gmail.com).';
      return res.status(400).json({ message: msg, error: msg });
    }

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      const msg = 'An account with this email ID already exists.';
      return res.status(400).json({ message: msg, error: msg });
    }

    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      const msg = 'An account with this phone number already exists.';
      return res.status(400).json({ message: msg, error: msg });
    }

    let pharmacyDoc = null;
    if (role === 'pharmacy') {
      pharmacyDoc = await Pharmacy.create({
        name: (pharmacyName || name).trim(),
        licenseNumber: (licenseNumber || `LIC-${Date.now()}`).trim(),
        address: (address || 'Bengaluru').trim(),
        phone: normalizedPhone,
        location: {
          type: 'Point',
          coordinates: [77.5946, 12.9716]
        }
      });
      await seedShopInventory(pharmacyDoc._id);
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash: password,
      role: role || 'patient',
      pharmacy: pharmacyDoc ? pharmacyDoc._id : null,
    });

    res.status(201).json({
      message: 'Account created successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        pharmacy: pharmacyDoc
          ? {
              _id: pharmacyDoc._id,
              name: pharmacyDoc.name,
              licenseNumber: pharmacyDoc.licenseNumber,
              address: pharmacyDoc.address,
              phone: pharmacyDoc.phone
            }
          : null,
      },
    });
  } catch (error) {
    console.error('Register Error:', error);
    const msg = error.code === 11000
      ? 'An account with this email ID, phone number, or license number already exists.'
      : (error.message || 'Registration failed');
    res.status(400).json({ message: msg, error: msg });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const { password } = req.body;

    if (email === 'admin@pharmalocate.com' && password === 'admin123') {
      return res.json({
        message: 'Admin login successful',
        user: { id: 'admin-root', name: 'PharmaLocate Admin', email, role: 'admin' },
      });
    }

    const user = await User.findOne({ email, passwordHash: password }).populate('pharmacy');
    if (!user) {
      const msg = 'Invalid email or password.';
      return res.status(401).json({ message: msg, error: msg });
    }

    if (user.role === 'pharmacy' && user.pharmacy) {
      await seedShopInventory(user.pharmacy._id);
    }

    res.json({
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        pharmacy: user.pharmacy || null,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    const msg = error.message || 'Login failed';
    res.status(500).json({ message: msg, error: msg });
  }
});

module.exports = router;
