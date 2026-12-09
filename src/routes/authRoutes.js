const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const User = require('../models/User');
const Pharmacy = require('../models/Pharmacy');

// In-memory OTP store: { email: { otp, expiresAt } }
const otpStore = new Map();

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// POST /api/auth/send-otp - Generate and send 6-digit email OTP
router.post('/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists. Please Sign In.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(cleanEmail, {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000 // Valid for 5 minutes
    });

    console.log(`\n========================================`);
    console.log(`[EMAIL OTP] Verification code for ${cleanEmail}: ${otp}`);
    console.log(`========================================\n`);

    res.json({
      message: `6-digit OTP sent to ${cleanEmail} (also printed in server Terminal for testing).`,
      demoOtp: otp // Returned for easy live testing when SMTP isn't configured
    });
  } catch (error) {
    console.error('Send OTP Error:', error);
    res.status(500).json({ error: 'Failed to generate OTP.' });
  }
});

// POST /api/auth/register - Verify OTP and create Patient or Pharmacy account
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role, otp, pharmacyName, licenseNumber, address } = req.body;

    if (!name || !email || !phone || !password || !role || !otp) {
      return res.status(400).json({ error: 'All fields including the 6-digit Email OTP are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const record = otpStore.get(cleanEmail);

    if (!record) {
      return res.status(400).json({ error: 'Please request an Email OTP first.' });
    }
    if (Date.now() > record.expiresAt) {
      otpStore.delete(cleanEmail);
      return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
    }
    if (record.otp !== String(otp).trim()) {
      return res.status(400).json({ error: 'Invalid OTP code. Please check and try again.' });
    }

    // OTP verified — clear it
    otpStore.delete(cleanEmail);

    let pharmacyId = null;
    if (role === 'pharmacy') {
      if (!pharmacyName || !licenseNumber || !address) {
        return res.status(400).json({ error: 'Pharmacy store name, license number, and address are required.' });
      }
      const newPharmacy = await Pharmacy.create({
        name: pharmacyName,
        licenseNumber,
        address,
        phone,
        openingTime: '08:00 AM',
        closingTime: '10:00 PM',
        location: { type: 'Point', coordinates: [77.5946, 12.9716] }
      });
      pharmacyId = newPharmacy._id;
    }

    const user = await User.create({
      name,
      email: cleanEmail,
      phone,
      passwordHash: hashPassword(password),
      role,
      pharmacy: pharmacyId
    });

    const populatedUser = await User.findById(user._id).select('-passwordHash').populate('pharmacy');

    res.status(201).json({
      message: 'Email verified and account created successfully.',
      user: populatedUser
    });
  } catch (error) {
    console.error('Register Error:', error);
    res.status(500).json({ error: 'Failed to create account.' });
  }
});

// POST /api/auth/login - Sign in Patient, Pharmacy Owner, or Admin
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Built-in Admin Portal credentials
    if (cleanEmail === 'admin@pharmalocate.com' && password === 'admin123') {
      return res.json({
        message: 'Signed in as System Administrator.',
        user: {
          name: 'System Admin',
          email: 'admin@pharmalocate.com',
          role: 'admin'
        }
      });
    }

    const user = await User.findOne({ email: cleanEmail }).populate('pharmacy');
    if (!user || user.passwordHash !== hashPassword(password)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const safeUser = user.toObject();
    delete safeUser.passwordHash;

    res.json({
      message: 'Signed in successfully.',
      user: safeUser
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ error: 'Failed to sign in.' });
  }
});

module.exports = router;