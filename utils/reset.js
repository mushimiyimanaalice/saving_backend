require('dotenv').config();
const mongoose = require('mongoose');
const Student = require('../models/Student');
const Transaction = require('../models/Transaction');
const config = require('../config');

async function reset() {
  try {
    await mongoose.connect(config.mongodbUri);
    console.log('MongoDB connected');

    const studentsDeleted = (await Student.deleteMany({})).deletedCount;
    const txDeleted = (await Transaction.deleteMany({})).deletedCount;

    console.log(`Deleted ${studentsDeleted} students`);
    console.log(`Deleted ${txDeleted} transactions`);
    console.log('\nAll student data has been reset. Admin user is preserved.');
    console.log('You can now add new students and transactions.');

    process.exit(0);
  } catch (error) {
    console.error('Reset error:', error);
    process.exit(1);
  }
}

reset();
