const express = require('express');
const router = express.Router();
const Reminder = require('../models/Reminder');

// POST /api/reminders - Schedule a new pickup, refill, or expiry reminder
router.post('/', async (req, res) => {
  try {
    const { patientName, patientPhone, medicineName, type, remindAt, notes } = req.body;

    if (!patientName || !patientPhone || !medicineName || !type || !remindAt) {
      return res.status(400).json({
        error: 'patientName, patientPhone, medicineName, type, and remindAt are required.'
      });
    }

    const reminder = await Reminder.create({
      patientName,
      patientPhone,
      medicineName,
      type,
      remindAt: new Date(remindAt),
      notes
    });

    res.status(201).json({
      message: `${type} reminder scheduled successfully.`,
      reminder
    });
  } catch (error) {
    console.error('Create Reminder Error:', error);
    res.status(500).json({ error: 'Failed to create reminder.' });
  }
});

// GET /api/reminders - List all scheduled and sent reminders
router.get('/', async (req, res) => {
  try {
    const reminders = await Reminder.find().sort({ remindAt: 1 });
    res.json({ count: reminders.length, reminders });
  } catch (error) {
    console.error('Fetch Reminders Error:', error);
    res.status(500).json({ error: 'Failed to fetch reminders.' });
  }
});

// PATCH /api/reminders/:id/dismiss - Dismiss a reminder
router.patch('/:id/dismiss', async (req, res) => {
  try {
    const reminder = await Reminder.findByIdAndUpdate(
      req.params.id,
      { status: 'dismissed' },
      { new: true }
    );

    if (!reminder) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    res.json({ message: 'Reminder dismissed.', reminder });
  } catch (error) {
    console.error('Dismiss Reminder Error:', error);
    res.status(500).json({ error: 'Failed to dismiss reminder.' });
  }
});

module.exports = router;