const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role, pharmacyName, licenseNumber, address } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!name || !normalizedEmail || !phone || !password) {
      const msg = 'Name, email, phone number, and password are required.';
      return res.status(400).json({ message: msg, error: msg });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      const msg = 'An account with this email already exists.';
      return res.status(400).json({ message: msg, error: msg });
    }

    let pharmacyId = null;
    if (role === 'pharmacy') {
      const branch = await Pharmacy.create({
        name: (pharmacyName || name).trim(),
        licenseNumber: (licenseNumber || `LIC-${Date.now()}`).trim(),
        address: (address || 'Bengaluru').trim(),
        phone: phone.trim(),
      });
      pharmacyId = branch._id;
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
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
    const msg = error.message || 'Registration failed';
    res.status(500).json({ message: msg, error: msg });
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
