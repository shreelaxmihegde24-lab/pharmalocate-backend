const express = require('express');
const router = express.Router();
const Reservation = require('../models/Reservation');
const Inventory = require('../models/Inventory');
const Reminder = require('../models/Reminder');

// POST /api/reservations - Create a new medicine reservation + automatic pickup alert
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

    const pickupCode = `PL-${Math.floor(1000 + Math.random() * 9000)}`;

    const reservation = await Reservation.create({
      patientName,
      patientPhone,
      pharmacy: pharmacyId,
      medicine: medicineId,
      quantity,
      pickupCode
    });

    const populatedReservation = await Reservation.findById(reservation._id)
      .populate('pharmacy', 'name address phone')
      .populate('medicine', 'brandName genericName strength');

    const medLabel = populatedReservation.medicine
      ? `${populatedReservation.medicine.brandName} (Code: ${pickupCode})`
      : `Reserved Medicine (Code: ${pickupCode})`;
    const pharmLabel = populatedReservation.pharmacy ? populatedReservation.pharmacy.name : 'Pharmacy';

    await Reminder.create({
      patientName,
      patientPhone,
      medicineName: medLabel,
      type: 'pickup',
      remindAt: reservation.expiresAt,
      notes: `Pickup from ${pharmLabel} before hold expires. Pickup Code: ${pickupCode}. Prescription is mandatory at pickup.`
    });

    res.status(201).json({
      message: `Medicine reserved successfully! Pickup Code: ${pickupCode}`,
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

// PATCH /api/reservations/:id/status - Update reservation status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['confirmed', 'picked_up', 'cancelled'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Use one of: ${allowedStatuses.join(', ')}` });
    }

    const updatedReservation = await Reservation.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    )
      .populate('pharmacy', 'name address')
      .populate('medicine', 'brandName strength');

    if (!updatedReservation) {
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    res.json({
      message: `Reservation marked as ${status}.`,
      reservation: updatedReservation
    });
  } catch (error) {
    console.error('Update Reservation Error:', error);
    res.status(500).json({ error: 'Failed to update reservation status.' });
  }
});

module.exports = router;
