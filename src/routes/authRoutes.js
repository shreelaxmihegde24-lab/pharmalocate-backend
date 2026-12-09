const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role, pharmacyName, licenseNumber, address } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();
    const normalizedPhone = (phone || '').trim();

    if (!name || !normalizedEmail || !normalizedPhone || !password) {
      const msg = 'Name, email, phone number, and password are required.';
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

    let pharmacyId = null;
    if (role === 'pharmacy') {
      const branch = await Pharmacy.create({
        name: (pharmacyName || name).trim(),
        licenseNumber: (licenseNumber || `LIC-${Date.now()}`).trim(),
        address: (address || 'Bengaluru').trim(),
        phone: normalizedPhone,
        location: {
          type: 'Point',
          coordinates: [77.5946, 12.9716]
        }
      });
      pharmacyId = branch._id;
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash: password,
      role: role || 'patient',
      pharmacy: pharmacyId,
    });

    res.status(201).json({
      message: 'Account created successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        pharmacy: user.pharmacy,
      },
    });
  } catch (error) {
    console.error('Register Error:', error);
    const msg = error.code === 11000
      ? 'An account with this email ID or phone number already exists.'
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

    const user = await User.findOne({ email, passwordHash: password });
    if (!user) {
      const msg = 'Invalid email or password.';
      return res.status(401).json({ message: msg, error: msg });
    }

    res.json({
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        pharmacy: user.pharmacy,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    const msg = error.message || 'Login failed';
    res.status(500).json({ message: msg, error: msg });
  }
});

module.exports = router;
