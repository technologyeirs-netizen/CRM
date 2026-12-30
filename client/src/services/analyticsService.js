import API from '../api/axios';

export const analyticsService = {
  getMasterDashboard: () => API.get('/analytics/master-dashboard'),
  getSalesDashboard: (params) => API.get('/analytics/sales-dashboard', { params }),
  getServiceDashboard: (params) => API.get('/analytics/service-dashboard', { params }),
  getDeliveryDashboard: () => API.get('/analytics/delivery-dashboard'),
};
