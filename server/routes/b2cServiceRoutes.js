const express = require('express');
const router = express.Router();
const {
  getServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
} = require('../controllers/b2cServiceController');
const { protect, authorize } = require('../middleware/auth');

router
  .route('/')
  .get(protect, authorize('admin', 'b2c', 'account', 'delivery', 'sales', 'service'), getServices)
  .post(protect, authorize('admin', 'b2c', 'account'), createService);

router
  .route('/:id')
  .get(protect, authorize('admin', 'b2c', 'account', 'delivery', 'sales', 'service'), getServiceById)
  .put(protect, authorize('admin', 'b2c', 'account'), updateService)
  .delete(protect, authorize('admin', 'b2c', 'account'), deleteService);

module.exports = router;
