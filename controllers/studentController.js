const Student = require('../models/Student');
const Transaction = require('../models/Transaction');
const User = require('../models/User');

exports.getStudents = async (req, res) => {
  try {
    const { search, status, term } = req.query;
    let filter = {};
    if (req.user.role !== 'developer' && req.user.school) {
      filter.school = req.user.school;
    }
    if (status && ['active', 'on_holiday', 'graduated'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { className: { $regex: search, $options: 'i' } },
      ];
    }

    const students = await Student.find(filter).sort({ createdAt: -1 });

    const result = await Promise.all(
      students.map(async (student) => {
        const txFilter = { studentId: student._id };
        if (req.user.role !== 'admin' && req.user.role !== 'developer') {
          txFilter.createdBy = req.user._id;
        }
        if (term && term !== 'all') {
          txFilter.term = parseInt(term);
        }

        const deposits = await Transaction.aggregate([
          { $match: { ...txFilter, type: 'deposit' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);
        const withdrawals = await Transaction.aggregate([
          { $match: { ...txFilter, type: 'withdrawal' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);
        const totalDeposits = deposits[0]?.total || 0;
        const totalWithdrawals = withdrawals[0]?.total || 0;
        const balance = totalDeposits - totalWithdrawals;

        return {
          ...student.toObject(),
          totalDeposits,
          totalWithdrawals,
          balance,
        };
      })
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudent = async (req, res) => {
  try {
    const { term } = req.query;
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const txFilter = { studentId: student._id };
    if (req.user.role !== 'admin' && req.user.role !== 'developer') {
      txFilter.createdBy = req.user._id;
    }
    const showTerm = term || 'current';
    if (showTerm === 'all') {
    } else if (showTerm === 'current') {
      txFilter.term = req.user.currentTerm || 1;
    } else {
      txFilter.term = parseInt(showTerm);
    }

    const deposits = await Transaction.aggregate([
      { $match: { ...txFilter, type: 'deposit' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const withdrawals = await Transaction.aggregate([
      { $match: { ...txFilter, type: 'withdrawal' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const totalDeposits = deposits[0]?.total || 0;
    const totalWithdrawals = withdrawals[0]?.total || 0;
    const balance = totalDeposits - totalWithdrawals;

    const transactions = await Transaction.find(txFilter)
      .populate('createdBy', 'username role')
      .sort({ createdAt: -1 });

    res.json({
      ...student.toObject(),
      totalDeposits,
      totalWithdrawals,
      balance,
      transactions,
      term: txFilter.term || 'all',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createStudent = async (req, res) => {
  try {
    const { fullName, className, school } = req.body;
    const studentSchool = req.user.role === 'developer' ? (school || req.user.school || '') : (req.user.school || '');
    const student = await Student.create({ fullName, school: studentSchool, className });
    res.status(201).json(student);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.updateStudent = async (req, res) => {
  try {
    const { fullName, className, status, school } = req.body;
    const updates = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (className !== undefined) updates.className = className;
    if (status !== undefined) updates.status = status;
    if (req.user.role === 'developer' && school !== undefined) updates.school = school;

    const student = await Student.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json(student);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.deleteStudent = async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    await Transaction.deleteMany({ studentId: student._id });
    res.json({ message: 'Student deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.closeTerm = async (req, res) => {
  try {
    const filter = { status: 'active' };
    if (req.user.role !== 'developer') filter.school = req.user.school;
    const result = await Student.updateMany(filter, { $set: { status: 'on_holiday' } });
    res.json({
      message: 'Term closed',
      studentsAffected: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.openTerm = async (req, res) => {
  try {
    const newTerm = (req.user.currentTerm || 1) + 1;

    await User.findByIdAndUpdate(req.user._id, { currentTerm: newTerm });

    const filter = { status: 'on_holiday' };
    if (req.user.role !== 'developer') filter.school = req.user.school;
    const result = await Student.updateMany(filter, { $set: { status: 'active' } });

    res.json({
      message: 'New term opened',
      currentTerm: newTerm,
      studentsAffected: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
