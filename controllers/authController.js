const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');

exports.register = async (req, res) => {
  try {
    const { username, email, password, school } = req.body;

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Username or email already exists' });
    }

    const user = await User.create({ username, email, password, school });

    const token = jwt.sign({ id: user._id }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });

    res.status(201).json({
      token,
      user: userResponse(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const userResponse = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  school: user.school,
  currentTerm: user.currentTerm,
  permissions: user.permissions,
});

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user._id }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });

    res.json({
      token,
      user: userResponse(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};

exports.createUser = async (req, res) => {
  try {
    const { username, email, password, role, permissions, school } = req.body;

    if (req.user.role === 'developer') {
      if (!['developer', 'admin', 'patron', 'matron'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role' });
      }
    } else {
      if (!['patron', 'matron'].includes(role)) {
        return res.status(400).json({ message: 'Role must be patron or matron' });
      }
    }

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Username or email already exists' });
    }

    const user = await User.create({
      username,
      email,
      password,
      role,
      permissions: permissions || 'both',
      school: req.user.role === 'developer' ? (school || '') : (req.user.school || ''),
    });
    res.status(201).json({
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      permissions: user.permissions,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role !== 'developer' && req.user.school) filter.school = req.user.school;
    const users = await User.find(filter, '-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({ message: 'Cannot delete yourself' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const { school, username } = req.body;
    const updates = {};
    if (school !== undefined) updates.school = school;
    if (username !== undefined) updates.username = username;

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      user: userResponse(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
