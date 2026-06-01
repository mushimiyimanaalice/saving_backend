require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Student = require('../models/Student');
const Transaction = require('../models/Transaction');
const config = require('../config');

async function seed() {
  try {
    await mongoose.connect(config.mongodbUri);
    console.log('MongoDB connected for seeding');

    await User.deleteMany({});
    await Student.deleteMany({});
    await Transaction.deleteMany({});

    const admin = await User.create({
      username: 'admin',
      email: 'admin@example.com',
      password: 'admin123',
      role: 'admin',
    });
    console.log('Admin user created:', admin.email);

    const patron = await User.create({
      username: 'patron',
      email: 'patron@example.com',
      password: 'patron123',
      role: 'patron',
      school: 'GS Remera',
    });
    console.log('Patron created:', patron.email);

    const matron = await User.create({
      username: 'matron',
      email: 'matron@example.com',
      password: 'matron123',
      role: 'matron',
      school: 'GS Remera',
    });
    console.log('Matron created:', matron.email);

    const students = await Student.insertMany([
      { fullName: 'Alice Uwimana', school: 'GS Remera', className: 'S6' },
      { fullName: 'Bob Habimana', school: 'GS Remera', className: 'S5' },
      { fullName: 'Carol Mukamana', school: 'GS Remera', className: 'S4' },
      { fullName: 'David Niyonzima', school: 'GS Remera', className: 'S6' },
      { fullName: 'Eve Uwase', school: 'GS Remera', className: 'S3' },
    ]);
    console.log('Students created:', students.length);

    const transactions = [];
    const amounts = [50000, 30000, 20000, 15000, 10000, 25000, 40000, 35000, 18000, 12000];
    const descs = ['School fees deposit', 'Monthly savings', 'Parent deposit', 'Term fees', 'Pocket money'];

    for (const student of students) {
      for (let i = 0; i < 3; i++) {
        transactions.push({
          studentId: student._id,
          type: 'deposit',
          amount: amounts[Math.floor(Math.random() * amounts.length)],
          description: descs[Math.floor(Math.random() * descs.length)],
          createdAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000),
        });
      }
      transactions.push({
        studentId: student._id,
        type: 'withdrawal',
        amount: 10000,
        description: 'Book allowance',
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      });
    }

    await Transaction.insertMany(transactions);
    console.log('Transactions created:', transactions.length);

    console.log('\nSeed completed successfully!');
    console.log('Admin:   admin@example.com / admin123');
    console.log('Patron:  patron@example.com / patron123');
    console.log('Matron:  matron@example.com / matron123');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
}

seed();
