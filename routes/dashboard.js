const express = require('express');
const router = express.Router();
const { getStats, getWeeklyStats, getReports } = require('../controllers/dashboardController');
const { auth } = require('../middleware/auth');

router.use(auth);

router.get('/stats', getStats);
router.get('/weekly', getWeeklyStats);
router.get('/reports', getReports);

module.exports = router;
