const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const config = require('./config');
const SystemConfig = require('./models/SystemConfig');

const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const transactionRoutes = require('./routes/transactions');
const dashboardRoutes = require('./routes/dashboard');
const developerRoutes = require('./routes/developer');

const app = express();

app.use(cors());
app.use(express.json());

let requestCount = 0;
let requestInterval;

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) requestCount++;
  next();
});

setInterval(() => {
  SystemConfig.findOneAndUpdate(
    { key: 'total_requests' },
    { $inc: { value: requestCount } },
    { upsert: true }
  ).catch(() => {});
  requestCount = 0;
}, 60000);

app.get('/api/health', async (req, res) => {
  const maintenance = await SystemConfig.findOne({ key: 'maintenance_mode' });
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    maintenanceMode: maintenance ? maintenance.value : false,
  });
});

app.get('/api/maintenance', async (req, res) => {
  const config = await SystemConfig.findOne({ key: 'maintenance_mode' });
  res.json({ maintenanceMode: config ? config.value : false });
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/developer', developerRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  const ErrorLog = require('./models/ErrorLog');
  ErrorLog.create({
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    userId: req.user?._id,
  }).catch(() => {});
  res.status(500).json({ message: 'Internal server error' });
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

connectDB().then(async () => {
  await SystemConfig.findOneAndUpdate(
    { key: 'server_start' },
    { value: new Date().toISOString() },
    { upsert: true }
  );
  app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });
});

module.exports = app;
