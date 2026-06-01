const express = require('express');
const router = express.Router();
const {
  getStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  closeTerm,
  openTerm,
} = require('../controllers/studentController');
const { auth, adminOnly, patronOrAdmin } = require('../middleware/auth');

router.use(auth);

router.get('/', getStudents);
router.put('/term/close', adminOnly, closeTerm);
router.put('/term/open', adminOnly, openTerm);
router.get('/:id', getStudent);
router.post('/', adminOnly, createStudent);
router.put('/:id', adminOnly, updateStudent);
router.delete('/:id', adminOnly, deleteStudent);

module.exports = router;
