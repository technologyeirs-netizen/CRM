import API from '../api/axios';

export const employeeService = {
  getAll: (params) => API.get('/employees', { params }),
  getById: (id) => API.get(`/employees/${id}`),
  getMe: () => API.get('/employees/me'),
  updateMe: (data) => API.put('/employees/me', data),
  create: (data) => API.post('/employees', data),
  update: (id, data) => API.put(`/employees/${id}`, data),
  delete: (id) => API.delete(`/employees/${id}`),
  getStats: () => API.get('/employees/stats'),
  getTeamSummary: () => API.get('/employees/teams/summary'),
  assignTeam: (id, team) => API.put(`/employees/${id}/team`, { team }),
  addDocument: (id, data) => API.post(`/employees/${id}/documents`, data),
  deleteDocument: (id, docId) => API.delete(`/employees/${id}/documents/${docId}`),
};
