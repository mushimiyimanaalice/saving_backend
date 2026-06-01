const Transaction = require('../models/Transaction');
const Student = require('../models/Student');

exports.getTransactions = async (req, res) => {
  try {
    const { type, startDate, endDate, studentId, term } = req.query;
    let filter = {};

    if (req.user.role !== 'developer') {
      const schoolFilter = req.user.school ? { school: req.user.school } : {};
      const schoolStudents = await Student.find(schoolFilter, '_id');
      const studentIds = schoolStudents.map((s) => s._id);
      filter.studentId = { $in: studentIds };
    }

    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      filter.createdBy = req.user._id;
    }

    if (term === 'all') {
    } else {
      filter.term = parseInt(term) || req.user.currentTerm || 1;
    }

    if (type && ['deposit', 'withdrawal'].includes(type)) {
      filter.type = type;
    }
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }
    if (studentId) {
      filter.studentId = studentId;
    }

    const transactions = await Transaction.find(filter)
      .populate('studentId', 'fullName school className')
      .populate('createdBy', 'username role')
      .sort({ createdAt: -1 });

    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentTransactions = async (req, res) => {
  try {
    const { term } = req.query;

    const student = await Student.findById(req.params.studentId);
    if (!student || (req.user.role !== 'developer' && req.user.school && student.school !== req.user.school)) {
      return res.status(404).json({ message: 'Student not found' });
    }

    let filter = { studentId: student._id };
    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      filter.createdBy = req.user._id;
    }

    if (term !== 'all') {
      filter.term = parseInt(term) || req.user.currentTerm || 1;
    }

    const transactions = await Transaction.find(filter).populate('createdBy', 'username role').sort({ createdAt: -1 });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createTransaction = async (req, res) => {
  try {
    const { studentId, type, amount, description } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    if (req.user.role !== 'developer' && req.user.school && student.school !== req.user.school) {
      return res.status(403).json({ message: 'Student does not belong to your school' });
    }

    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      const perms = req.user.permissions || 'both';
      if (type === 'deposit' && !['deposit', 'both'].includes(perms)) {
        return res.status(403).json({ message: 'You do not have deposit permission' });
      }
      if (type === 'withdrawal' && !['withdrawal', 'both'].includes(perms)) {
        return res.status(403).json({ message: 'You do not have withdrawal permission' });
      }
    }

    if (type === 'withdrawal') {
      const filter = { studentId: student._id };
      const deposits = await Transaction.aggregate([
        { $match: { ...filter, type: 'deposit' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const withdrawals = await Transaction.aggregate([
        { $match: { ...filter, type: 'withdrawal' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      const balance = (deposits[0]?.total || 0) - (withdrawals[0]?.total || 0);

      if (amount > balance) {
        return res.status(400).json({
          message: `Insufficient balance. Current balance: ${balance}, attempted withdrawal: ${amount}`,
        });
      }
    }

    const term = req.user.currentTerm || 1;
    const transaction = await Transaction.create({ studentId, type, amount, description, term, createdBy: req.user._id });
    const populated = await transaction.populate([
      { path: 'studentId', select: 'fullName school className' },
      { path: 'createdBy', select: 'username role' },
    ]);
    res.status(201).json(populated);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.deleteTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findByIdAndDelete(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
