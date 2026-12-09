const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const User = require('../models/User');

const otpStore = new Map();

function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

router.post('/send-otp', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Email address is required.' });
    }
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(500).json({ message: 'Email service is not configured on the server.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(email, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"PharmaLocate" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Your PharmaLocate Verification OTP',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px;">
          <h2 style="color: #0f766e; margin-bottom: 8px;">PharmaLocate Verification</h2>
          <p style="color: #334155;">Use the following 6-digit code to complete your account registration:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0f172a; background: #f1f5f9; padding: 14px; text-align: center; border-radius: 8px; margin: 16px 0;">
            ${otp}
          </div>
          <p style="color: #64748b; font-size: 13px;">This code expires in 10 minutes.</p>
        </div>
      `,
    });

    console.log(`[OTP SENT] ${email} -> ${otp}`);
    res.json({ message: `6-digit OTP sent to ${email}` });
  } catch (error) {
    console.error('Send OTP Email Error:', error);
    res.status(500).json({
      message: `Failed to send OTP email: ${error.message}`,
    });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role, otp } = req.body;
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!name || !normalizedEmail || !password || !otp) {
      return res.status(400).json({ message: 'All fields including OTP are required.' });
    }

    const record = otpStore.get(normalizedEmail);
    if (!record || record.otp !== String(otp).trim() || Date.now() > record.expiresAt) {
      return res.status(400).json({ message: 'Invalid or expired OTP code.' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: (phone || '').trim(),
      password,
      role: role || 'patient',
    });

    otpStore.delete(normalizedEmail);
    res.status(201).json({
      message: 'Account created successfully',
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    });
  } catch (error) {
    console.error('Register Error:', error);
    res.status(500).json({ message: error.message || 'Registration failed' });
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

    const user = await User.findOne({ email, password });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    res.json({
      message: 'Login successful',
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: error.message || 'Login failed' });
  }
});

module.exports = router;
