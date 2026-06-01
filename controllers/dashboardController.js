const Student = require('../models/Student');
const Transaction = require('../models/Transaction');

exports.getStats = async (req, res) => {
  try {
    const { term } = req.query;
    const currentTerm = req.user.currentTerm || 1;
    const txFilter = term === 'all' ? {} : { term: parseInt(term) || currentTerm };
    const schoolFilter = req.user.role !== 'developer' && req.user.school ? { school: req.user.school } : {};

    const totalStudents = await Student.countDocuments(schoolFilter);

    const schoolStudents = await Student.find(schoolFilter, '_id');
    const studentIds = schoolStudents.map((s) => s._id);
    const scopedFilter = { ...txFilter };
    if (req.user.role !== 'developer') {
      scopedFilter.studentId = { $in: studentIds };
    }
    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      scopedFilter.createdBy = req.user._id;
    }

    const depositsAgg = await Transaction.aggregate([
      { $match: { ...scopedFilter, type: 'deposit' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const withdrawalsAgg = await Transaction.aggregate([
      { $match: { ...scopedFilter, type: 'withdrawal' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    const totalDeposits = depositsAgg[0]?.total || 0;
    const totalWithdrawals = withdrawalsAgg[0]?.total || 0;
    const totalBalance = totalDeposits - totalWithdrawals;

    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const monthlyData = await Transaction.aggregate([
      {
        $match: {
          ...scopedFilter,
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        month: d.toLocaleString('default', { month: 'short' }),
        deposits: 0,
        withdrawals: 0,
      });
    }

    monthlyData.forEach((item) => {
      const monthName = new Date(item._id.year, item._id.month - 1).toLocaleString('default', { month: 'short' });
      const idx = months.findIndex((m) => m.month === monthName);
      if (idx !== -1) {
        if (item._id.type === 'deposit') months[idx].deposits = item.total;
        else months[idx].withdrawals = item.total;
      }
    });

    const recentTransactions = await Transaction.find({ ...scopedFilter })
      .populate('studentId', 'fullName')
      .populate('createdBy', 'username role')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      currentTerm,
      totalStudents,
      totalDeposits,
      totalWithdrawals,
      totalBalance,
      monthlyChart: months,
      recentTransactions,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getWeeklyStats = async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const schoolFilter = req.user.role !== 'developer' && req.user.school ? { school: req.user.school } : {};
    const schoolStudents = await Student.find(schoolFilter, '_id');
    const studentIds = schoolStudents.map((s) => s._id);

    const filter = {};
    if (req.user.role !== 'developer') filter.studentId = { $in: studentIds };
    if (req.user.role !== 'admin' && req.user.role !== 'developer') filter.createdBy = req.user._id;
    filter.createdAt = { $gte: sevenDaysAgo };

    const deposits = await Transaction.aggregate([
      { $match: { ...filter, type: 'deposit' } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    const withdrawals = await Transaction.aggregate([
      { $match: { ...filter, type: 'withdrawal' } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    const daily = await Transaction.aggregate([
      { $match: filter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          deposits: { $sum: { $cond: [{ $eq: ['$type', 'deposit'] }, '$amount', 0] } },
          withdrawals: { $sum: { $cond: [{ $eq: ['$type', 'withdrawal'] }, '$amount', 0] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      weeklyDeposits: deposits[0]?.total || 0,
      weeklyWithdrawals: withdrawals[0]?.total || 0,
      depositCount: deposits[0]?.count || 0,
      withdrawalCount: withdrawals[0]?.count || 0,
      daily,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getReports = async (req, res) => {
  try {
    const { period, term } = req.query;
    const now = new Date();
    let startDate;

    switch (period) {
      case 'daily':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'weekly':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      default:
        startDate = new Date(0);
    }

    const filter = { createdAt: { $gte: startDate } };
    if (req.user.role !== 'developer') {
      const schoolFilter = req.user.school ? { school: req.user.school } : {};
      const schoolStudents = await Student.find(schoolFilter, '_id');
      const studentIds = schoolStudents.map((s) => s._id);
      filter.studentId = { $in: studentIds };
    }
    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      filter.createdBy = req.user._id;
    }
    if (term && term !== 'all') {
      filter.term = parseInt(term);
    }

    const transactions = await Transaction.find(filter)
      .populate('studentId', 'fullName school className')
      .populate('createdBy', 'username role')
      .sort({ createdAt: -1 });

    const depositsTotal = transactions
      .filter((t) => t.type === 'deposit')
      .reduce((sum, t) => sum + t.amount, 0);

    const withdrawalsTotal = transactions
      .filter((t) => t.type === 'withdrawal')
      .reduce((sum, t) => sum + t.amount, 0);

    res.json({
      period,
      term: term || 'all',
      from: startDate,
      to: now,
      transactions,
      depositsTotal,
      withdrawalsTotal,
      balance: depositsTotal - withdrawalsTotal,
      count: transactions.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
