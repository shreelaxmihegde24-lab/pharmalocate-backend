const mongoose = require('mongoose');
require('dotenv').config();

const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const Inventory = require('../models/Inventory');

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB Atlas for seeding.');

    // Clear old data to prevent duplicates
    await Pharmacy.deleteMany({});
    await Medicine.deleteMany({});
    await Inventory.deleteMany({});
    console.log('Cleared existing collections.');

    // 1. Insert Sample Pharmacies (coordinates: [longitude, latitude])
    const pharmacies = await Pharmacy.insertMany([
      {
        name: 'Apollo Pharmacy - MG Road',
        licenseNumber: 'KA-BLR-001',
        phone: '+91 80 2558 1122',
        address: '42 MG Road, Ashok Nagar, Bengaluru',
        location: { type: 'Point', coordinates: [77.6090, 12.9756] },
        openingTime: '08:00 AM',
        closingTime: '11:00 PM',
        isVerified: true
      },
      {
        name: 'MedPlus - Indiranagar',
        licenseNumber: 'KA-BLR-002',
        phone: '+91 80 4110 5566',
        address: '100ft Road, HAL 2nd Stage, Indiranagar, Bengaluru',
        location: { type: 'Point', coordinates: [77.6408, 12.9784] },
        openingTime: '08:00 AM',
        closingTime: '10:30 PM',
        isVerified: true
      },
      {
        name: 'Lifecare 24/7 Meds - Koramangala',
        licenseNumber: 'KA-BLR-003',
        phone: '+91 80 6621 4433',
        address: '80ft Road, 4th Block, Koramangala, Bengaluru',
        location: { type: 'Point', coordinates: [77.6245, 12.9352] },
        openingTime: '12:00 AM',
        closingTime: '11:59 PM',
        isVerified: true
      }
    ]);
    console.log(`Seeded ${pharmacies.length} pharmacies.`);

    // 2. Insert Sample Medicines
    const medicines = await Medicine.insertMany([
      {
        brandName: 'Augmentin 625 Duo',
        genericName: 'Amoxicillin + Clavulanic Acid',
        strength: '625 mg',
        form: 'Tablet',
        packSize: '10 Tablets/Strip',
        isRxRequired: true,
        storageInfo: 'Store below 25°C in a dry place'
      },
      {
        brandName: 'Dolo 650',
        genericName: 'Paracetamol',
        strength: '650 mg',
        form: 'Tablet',
        packSize: '15 Tablets/Strip',
        isRxRequired: false,
        storageInfo: 'Store at room temperature'
      },
      {
        brandName: 'Lantus Solostar',
        genericName: 'Insulin Glargine',
        strength: '100 IU/mL',
        form: 'Pre-filled Pen',
        packSize: '3 mL Pen',
        isRxRequired: true,
        storageInfo: 'Refrigerate (2°C - 8°C). Do not freeze.'
      },
      {
        brandName: 'Azithral 500',
        genericName: 'Azithromycin',
        strength: '500 mg',
        form: 'Tablet',
        packSize: '5 Tablets/Strip',
        isRxRequired: true,
        storageInfo: 'Store in a cool, dry place'
      }
    ]);
    console.log(`Seeded ${medicines.length} medicines.`);

    // 3. Insert Inventory Links
    const now = new Date();
    await Inventory.insertMany([
      // Apollo MG Road stock
      { pharmacy: pharmacies[0]._id, medicine: medicines[0]._id, stockStatus: 'in_stock', price: 204.50, lastUpdatedAt: now },
      { pharmacy: pharmacies[0]._id, medicine: medicines[1]._id, stockStatus: 'in_stock', price: 32.00, lastUpdatedAt: now },
      { pharmacy: pharmacies[0]._id, medicine: medicines[2]._id, stockStatus: 'low_stock', price: 680.00, lastUpdatedAt: now },
      
      // MedPlus Indiranagar stock
      { pharmacy: pharmacies[1]._id, medicine: medicines[0]._id, stockStatus: 'low_stock', price: 198.00, lastUpdatedAt: now },
      { pharmacy: pharmacies[1]._id, medicine: medicines[1]._id, stockStatus: 'in_stock', price: 30.50, lastUpdatedAt: now },
      { pharmacy: pharmacies[1]._id, medicine: medicines[3]._id, stockStatus: 'in_stock', price: 115.00, lastUpdatedAt: now },

      // Lifecare Koramangala stock
      { pharmacy: pharmacies[2]._id, medicine: medicines[0]._id, stockStatus: 'out_of_stock', price: 205.00, lastUpdatedAt: now },
      { pharmacy: pharmacies[2]._id, medicine: medicines[2]._id, stockStatus: 'in_stock', price: 670.00, lastUpdatedAt: now }
    ]);
    console.log('Seeded inventory records successfully.');

    process.exit(0);
  } catch (error) {
    console.error('Seeding Error:', error);
    process.exit(1);
  }
}

seedDatabase();