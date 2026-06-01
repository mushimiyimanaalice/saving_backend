const express = require('express');
const router = express.Router();
const {
  getTransactions,
  getStudentTransactions,
  createTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');
const { auth, adminOnly, patronOrAdmin } = require('../middleware/auth');

router.use(auth);

router.get('/', getTransactions);
router.get('/student/:studentId', getStudentTransactions);
router.post('/', patronOrAdmin, createTransaction);
router.delete('/:id', adminOnly, deleteTransaction);

module.exports = router;
