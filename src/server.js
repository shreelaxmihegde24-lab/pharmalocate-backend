const express = require('express');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./config/db');
const searchRoutes = require('./routes/searchRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const cron = require('node-cron');
const Reservation = require('./models/Reservation');
const inventoryRoutes = require('./routes/inventoryRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const Reminder = require('./models/Reminder');
const path =require('path');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Connect to MongoDB Atlas
connectDB();

// Routes
app.use('/api/search', searchRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
// Health Check Route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    project: 'PharmaLocate Backend',
    timestamp: new Date().toISOString()
  });
});
// Background job: Automatically expire unclaimed reservations every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  try {
    const result = await Reservation.updateMany(
      { status: { $in: ['pending', 'confirmed'] }, expiresAt: { $lt: new Date() } },
      { $set: { status: 'expired' } }
    );
    if (result.modifiedCount > 0) {
      console.log(`Auto-expired ${result.modifiedCount} unclaimed reservation(s).`);
    }
  } catch (error) {
    console.error('Auto-Expiry Cron Error:', error);
  }
});
// Background job: Process due medicine reminders every minute
cron.schedule('*/5 * * * *', async () => {
  try {
    const dueReminders = await Reminder.find({
      status: 'scheduled',
      remindAt: { $lte: new Date() }
    });

    for (const reminder of dueReminders) {
      console.log(`[REMINDER ALERT] To ${reminder.patientName} (${reminder.patientPhone}): ${reminder.type.toUpperCase()} reminder for ${reminder.medicineName}`);
      reminder.status = 'sent';
      await reminder.save();
    }
  } catch (error) {
    console.error('Reminder Cron Error:', error);
  }
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});