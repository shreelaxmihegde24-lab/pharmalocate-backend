const express = require('express');
const router = express.Router();
const Reservation = require('../models/Reservation');
const Inventory = require('../models/Inventory');
const Reminder = require('../models/Reminder');
const User = require('../models/User');

// POST /api/reservations - Create a pending medicine reservation (requires pharmacy owner acceptance)
router.post('/', async (req, res) => {
  try {
    const { patientName, patientPhone, pharmacyId, medicineId, quantity = 1 } = req.body;

    if (!patientName || !patientPhone || !pharmacyId || !medicineId) {
      return res.status(400).json({ error: 'patientName, patientPhone, pharmacyId, and medicineId are required.' });
    }

    const inventoryItem = await Inventory.findOne({
      pharmacy: pharmacyId,
      medicine: medicineId
    });

    if (!inventoryItem || inventoryItem.stockStatus === 'out_of_stock') {
      return res.status(400).json({ error: 'Selected medicine is currently out of stock at this pharmacy.' });
    }

    const shopOwner = await User.findOne({ pharmacy: pharmacyId, role: 'pharmacy' });
    if (!shopOwner) {
      return res.status(400).json({ error: 'This pharmacy does not have an active owner account to approve reservations yet.' });
    }

    const pickupCode = `PL-${Math.floor(1000 + Math.random() * 9000)}`;

    const reservation = await Reservation.create({
      patientName,
      patientPhone,
      pharmacy: pharmacyId,
      medicine: medicineId,
      quantity,
      pickupCode,
      status: 'pending'
    });

    const populatedReservation = await Reservation.findById(reservation._id)
      .populate('pharmacy', 'name address phone')
      .populate('medicine', 'brandName genericName strength');

    res.status(201).json({
      message: `Reservation request sent! Awaiting pharmacy acceptance. Pickup Code: ${pickupCode}`,
      pickupCode,
      reservation: populatedReservation
    });
  } catch (error) {
    console.error('Reservation Error:', error);
    res.status(500).json({ error: 'Internal server error while creating reservation.' });
  }
});

// GET /api/reservations - View all reservations
router.get('/', async (req, res) => {
  try {
    const reservations = await Reservation.find()
      .populate('pharmacy', 'name address')
      .populate('medicine', 'brandName strength')
      .sort({ createdAt: -1 });

    res.json({ count: reservations.length, reservations });
  } catch (error) {
    console.error('Fetch Reservations Error:', error);
    res.status(500).json({ error: 'Failed to fetch reservations.' });
  }
});

// PATCH /api/reservations/:id/status - Update reservation status (creates Pickup Alert upon pharmacy acceptance)
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['confirmed', 'picked_up', 'cancelled'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Use one of: ${allowedStatuses.join(', ')}` });
    }

    const updatePayload = { status };
    if (status === 'picked_up') {
      updatePayload.pickedUpAt = new Date();
    }

    const updatedReservation = await Reservation.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      { new: true }
    )
      .populate('pharmacy', 'name address')
      .populate('medicine', 'brandName strength');

    if (!updatedReservation) {
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    if (status === 'confirmed') {
      const medLabel = updatedReservation.medicine
        ? `${updatedReservation.medicine.brandName} (Code: ${updatedReservation.pickupCode})`
        : `Reserved Medicine (Code: ${updatedReservation.pickupCode})`;
      const pharmLabel = updatedReservation.pharmacy ? updatedReservation.pharmacy.name : 'Pharmacy';

      await Reminder.create({
        patientName: updatedReservation.patientName,
        patientPhone: updatedReservation.patientPhone,
        medicineName: medLabel,
        type: 'pickup',
        remindAt: updatedReservation.expiresAt,
        notes: `Accepted by ${pharmLabel}. Pickup before hold expires. Code: ${updatedReservation.pickupCode}. Prescription is mandatory at pickup.`
      });
    }

    res.json({
      message: status === 'confirmed'
        ? 'Reservation accepted! Pickup alert scheduled for patient.'
        : `Reservation marked as ${status}.`,
      reservation: updatedReservation
    });
  } catch (error) {
    console.error('Update Reservation Error:', error);
    res.status(500).json({ error: 'Failed to update reservation status.' });
  }
});

module.exports = router;
