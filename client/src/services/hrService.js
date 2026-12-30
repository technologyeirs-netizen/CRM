import API from '../api/axios';

export const hrService = {
  getOverview: () => API.get('/hr/overview'),
  getAttendance: (params) => API.get('/hr/attendance', { params }),
  markAttendance: (data) => API.post('/hr/attendance', data),
  getLeaves: (params) => API.get('/hr/leaves', { params }),
  createLeave: (data) => API.post('/hr/leaves', data),
  reviewLeave: (id, data) => API.put(`/hr/leaves/${id}/review`, data),
  reviewTechnician: (id, data) => API.put(`/hr/technicians/${id}/review`, data),
  reviewFsmLeave: (id, data) => API.put(`/hr/fsm-leaves/${id}/review`, data),
};
