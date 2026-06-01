const mongoose = require('mongoose');
const User = require('../models/User');
const Student = require('../models/Student');
const Transaction = require('../models/Transaction');
const connectDB = require('../config/db');

async function seed() {
  await connectDB();

  await User.deleteMany({});
  await Student.deleteMany({});
  await Transaction.deleteMany({});

  const developer = await User.create({
    username: 'developer',
    email: 'dev@savings.app',
    password: 'dev123456',
    role: 'developer',
    permissions: 'both',
    school: '',
    currentTerm: 1,
  });
  console.log('Developer created:', developer.username);

  const school1Admin = await User.create({
    username: 'admin1',
    email: 'admin1@school.com',
    password: 'admin123',
    role: 'admin',
    school: 'Green Valley Academy',
    currentTerm: 1,
  });
  console.log('Admin (School 1) created:', school1Admin.username);

  const school2Admin = await User.create({
    username: 'admin2',
    email: 'admin2@school.com',
    password: 'admin123',
    role: 'admin',
    school: 'Sunrise International',
    currentTerm: 1,
  });
  console.log('Admin (School 2) created:', school2Admin.username);

  const student1 = await Student.create({ fullName: 'Alice M.', school: 'Green Valley Academy', className: 'P5' });
  const student2 = await Student.create({ fullName: 'Bob K.', school: 'Green Valley Academy', className: 'P6' });
  const student3 = await Student.create({ fullName: 'Charlie D.', school: 'Sunrise International', className: 'S1' });
  console.log('Students created');

  await Transaction.create({ studentId: student1._id, type: 'deposit', amount: 50000, term: 1, createdBy: school1Admin._id });
  await Transaction.create({ studentId: student2._id, type: 'deposit', amount: 75000, term: 1, createdBy: school1Admin._id });
  await Transaction.create({ studentId: student3._id, type: 'deposit', amount: 100000, term: 1, createdBy: school2Admin._id });
  console.log('Transactions created');

  console.log('\nSeed complete!');
  console.log('--- Developer ---');
  console.log('  Email: dev@savings.app / Password: dev123456');
  console.log('--- School 1 (Green Valley Academy) ---');
  console.log('  Email: admin1@school.com / Password: admin123');
  console.log('--- School 2 (Sunrise International) ---');
  console.log('  Email: admin2@school.com / Password: admin123');

  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
