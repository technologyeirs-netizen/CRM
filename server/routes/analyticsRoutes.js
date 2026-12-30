const express = require('express');
const router = express.Router();
const {
  getSalesDashboardAnalytics,
  getServiceDashboardAnalytics,
  getDeliveryDashboardAnalytics,
  getMasterDashboardAnalytics,
} = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

router.get(
  '/master-dashboard',
  protect,
  authorize('admin'),
  getMasterDashboardAnalytics
);

router.get(
  '/sales-dashboard',
  protect,
  authorize('admin', 'sales', 'marketing', 'account', 'hr'),
  getSalesDashboardAnalytics
);

router.get(
  '/service-dashboard',
  protect,
  authorize('admin', 'service', 'technical', 'delivery', 'hr'),
  getServiceDashboardAnalytics
);

router.get(
  '/delivery-dashboard',
  protect,
  authorize('admin', 'delivery', 'hr'),
  getDeliveryDashboardAnalytics
);

module.exports = router;
