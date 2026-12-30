const express = require('express');
const router = express.Router();
const {
  getHrOverview,
  getAttendance,
  markAttendance,
  getEmployeeLeaves,
  createEmployeeLeave,
  reviewEmployeeLeave,
  reviewFsmTechnician,
  reviewFsmLeave,
} = require('../controllers/hrController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin', 'hr'));

router.get('/overview', getHrOverview);
router.get('/attendance', getAttendance);
router.post('/attendance', markAttendance);
router.get('/leaves', getEmployeeLeaves);
router.post('/leaves', createEmployeeLeave);
router.put('/leaves/:id/review', reviewEmployeeLeave);
router.put('/technicians/:id/review', reviewFsmTechnician);
router.put('/fsm-leaves/:id/review', reviewFsmLeave);

module.exports = router;
