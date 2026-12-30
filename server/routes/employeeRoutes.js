const express = require('express');
const router = express.Router();
const {
  getEmployees,
  getEmployeeById,
  getMyEmployeeProfile,
  updateMyEmployeeProfile,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getEmployeeStats,
  getTeamStructureSummary,
  assignEmployeeTeam,
  addEmployeeDocument,
  deleteEmployeeDocument,
} = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/auth');

router.get('/me', protect, getMyEmployeeProfile);
router.put('/me', protect, updateMyEmployeeProfile);
router.get('/stats', protect, authorize('admin', 'hr', 'sales', 'service', 'technical', 'marketing', 'delivery'), getEmployeeStats);
router.get(
  '/teams/summary',
  protect,
  authorize('admin', 'hr', 'sales', 'service', 'technical', 'marketing', 'delivery', 'account'),
  getTeamStructureSummary
);
router.put('/:id/team', protect, authorize('admin', 'hr'), assignEmployeeTeam);
router.post('/:id/documents', protect, authorize('admin', 'hr'), addEmployeeDocument);
router.delete('/:id/documents/:docId', protect, authorize('admin', 'hr'), deleteEmployeeDocument);
router
  .route('/')
  .get(protect, authorize('admin', 'hr', 'sales', 'service', 'technical', 'marketing', 'delivery', 'account'), getEmployees)
  .post(protect, authorize('admin', 'hr'), createEmployee);
router
  .route('/:id')
  .get(protect, authorize('admin', 'hr', 'sales', 'service', 'technical', 'marketing', 'delivery'), getEmployeeById)
  .put(protect, authorize('admin', 'hr'), updateEmployee)
  .delete(protect, authorize('admin', 'hr'), deleteEmployee);

module.exports = router;
