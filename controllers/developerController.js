const User = require('../models/User');
const Student = require('../models/Student');
const Transaction = require('../models/Transaction');
const SystemConfig = require('../models/SystemConfig');
const ErrorLog = require('../models/ErrorLog');

exports.getSystemStats = async (req, res) => {
  try {
    const schools = await Student.distinct('school');
    const schoolNames = schools.filter(Boolean);

    const totalStudents = await Student.countDocuments({});
    const totalTransactions = await Transaction.countDocuments({});

    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);
    const roleCounts = { developer: 0, admin: 0, patron: 0, matron: 0 };
    usersByRole.forEach((r) => { roleCounts[r._id] = r.count; });

    const depositsAgg = await Transaction.aggregate([
      { $match: { type: 'deposit' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const withdrawalsAgg = await Transaction.aggregate([
      { $match: { type: 'withdrawal' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const totalDeposits = depositsAgg[0]?.total || 0;
    const totalWithdrawals = withdrawalsAgg[0]?.total || 0;

    const schoolsDetail = await Promise.all(
      schoolNames.map(async (name) => {
        const studentCount = await Student.countDocuments({ school: name });
        const studentIds = (await Student.find({ school: name }, '_id')).map((s) => s._id);
        const dep = await Transaction.aggregate([
          { $match: { studentId: { $in: studentIds }, type: 'deposit' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);
        const wd = await Transaction.aggregate([
          { $match: { studentId: { $in: studentIds }, type: 'withdrawal' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);
        const txCount = await Transaction.countDocuments({ studentId: { $in: studentIds } });
        const adminUsers = await User.countDocuments({ school: name, role: 'admin' });
        return {
          school: name,
          students: studentCount,
          transactions: txCount,
          deposits: dep[0]?.total || 0,
          withdrawals: wd[0]?.total || 0,
          admins: adminUsers,
        };
      })
    );

    res.json({
      system: {
        schools: schoolNames.length,
        students: totalStudents,
        transactions: totalTransactions,
        totalDeposits,
        totalWithdrawals,
        totalBalance: totalDeposits - totalWithdrawals,
        users: roleCounts,
      },
      schools: schoolsDetail,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getRecentErrors = async (req, res) => {
  try {
    const errors = await ErrorLog.find().sort({ createdAt: -1 }).limit(50);
    res.json(errors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getApiHealth = async (req, res) => {
  try {
    const config = await SystemConfig.findOne({ key: 'server_start' });
    const startTime = config ? new Date(config.value) : new Date();
    const uptimeMs = Date.now() - startTime.getTime();
    const days = Math.floor(uptimeMs / 86400000);
    const hours = Math.floor((uptimeMs % 86400000) / 3600000);
    const minutes = Math.floor((uptimeMs % 3600000) / 60000);

    const recentErrors = await ErrorLog.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 86400000) },
    });
    const totalErrors = await ErrorLog.countDocuments({});
    const totalRequests = await SystemConfig.findOne({ key: 'total_requests' });

    res.json({
      uptime: `${days}d ${hours}h ${minutes}m`,
      uptimeMs,
      startTime,
      recentErrors24h: recentErrors,
      totalErrors,
      totalRequests: totalRequests?.value || 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleMaintenance = async (req, res) => {
  try {
    const config = await SystemConfig.findOne({ key: 'maintenance_mode' });
    const current = config ? config.value : false;
    await SystemConfig.findOneAndUpdate(
      { key: 'maintenance_mode' },
      { value: !current },
      { upsert: true }
    );
    res.json({ maintenanceMode: !current });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMaintenanceStatus = async (req, res) => {
  try {
    const config = await SystemConfig.findOne({ key: 'maintenance_mode' });
    res.json({ maintenanceMode: config ? config.value : false });
  } catch (error) {
    res.status(500).json({ message: false });
  }
};
