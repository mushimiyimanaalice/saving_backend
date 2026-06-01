const express = require('express');
const router = express.Router();
const { login, register, getMe, updateSettings, createUser, getUsers, deleteUser } = require('../controllers/authController');
const { auth, adminOnly } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', auth, getMe);
router.put('/settings', auth, updateSettings);
router.get('/users', auth, adminOnly, getUsers);
router.post('/users', auth, adminOnly, createUser);
router.delete('/users/:id', auth, adminOnly, deleteUser);

module.exports = router;
