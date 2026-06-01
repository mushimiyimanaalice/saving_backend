const express = require('express');
const router = express.Router();
const { getSystemStats, getRecentErrors, getApiHealth, toggleMaintenance } = require('../controllers/developerController');
const { auth, developerOnly } = require('../middleware/auth');

router.use(auth, developerOnly);

router.get('/stats', getSystemStats);
router.get('/errors', getRecentErrors);
router.get('/health', getApiHealth);
router.post('/maintenance/toggle', toggleMaintenance);

module.exports = router;
