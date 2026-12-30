import React, { useCallback, useEffect, useState } from 'react';
import { FiCheckCircle, FiClock, FiEdit2, FiEye, FiPlus, FiTrash2, FiUsers } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import DataTable from '../components/common/DataTable';
import { employeeService } from '../services/employeeService';
import { useAuth } from '../context/AuthContext';
import { ALL_TEAM_NAMES } from '../config/roles';

const initialForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  role: '',
  team: 'Sales Team',
  department: '',
  region: '',
  status: 'active',
  notes: '',
  referenceName: '',
  referencePhone: '',
  referenceRelation: '',
  referenceNotes: '',
};

const EmployeesPage = () => {
  const { isAdmin } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);
  const [formData, setFormData] = useState(initialForm);
  const [teamFilter, setTeamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        employeeService.getAll({
          page: 1,
          limit: 500,
          ...(teamFilter ? { team: teamFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        employeeService.getStats(),
      ]);
      const employeeList = Array.isArray(listRes?.data?.employees) ? listRes.data.employees : [];
      setEmployees(employeeList);
      setStats(statsRes.data.stats);
    } catch (_) {
      toast.error('Failed to load employees');
    }
    setLoading(false);
  }, [teamFilter, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditData(null);
    setFormData(initialForm);
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditData(item);
    setFormData({
      name: item.name || '',
      email: item.email || '',
      password: item.password || '',
      phone: item.phone || '',
      role: item.role || '',
      team: item.team || '',
      department: item.department || '',
      region: item.region || '',
      status: item.status || 'active',
      notes: item.notes || '',
      referenceName: item.referenceName || '',
      referencePhone: item.referencePhone || '',
      referenceRelation: item.referenceRelation || '',
      referenceNotes: item.referenceNotes || '',
    });
    setShowForm(true);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!editData && !formData.password) {
        toast.error('Password is required for employee login');
        return;
      }

      const payload = { ...formData };

      if (editData?._id) {
        await employeeService.update(editData._id, payload);
        toast.success('Employee updated successfully');
      } else {
        await employeeService.create(payload);
        toast.success('Employee added successfully');
      }
      setShowForm(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save employee');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete employee "${name}"?`)) return;
    try {
      await employeeService.delete(id);
      toast.success('Employee deleted successfully');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      accessor: (e) => e.name,
      render: (e) => (
        <div>
          <div className="font-semibold text-slate-900">{e.name}</div>
          <div className="text-xs text-slate-500">{e.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      accessor: (e) => e.phone || '—',
    },
    {
      key: 'team',
      label: 'Team',
      accessor: (e) => e.team || e.department || 'Unassigned',
      render: (e) => (
        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
          {e.team || e.department || 'Unassigned'}
        </span>
      ),
    },
    { key: 'role', label: 'Role', accessor: (e) => e.role },
    { key: 'region', label: 'Region', accessor: (e) => e.region || '—' },
    {
      key: 'referenceName',
      label: 'HR Reference',
      accessor: (e) => e.referenceName || '—',
      render: (e) =>
        e.referenceName ? (
          <div className="text-xs">
            <div className="font-medium">{e.referenceName}</div>
            <div className="text-slate-500">
              {[e.referenceRelation, e.referencePhone].filter(Boolean).join(' • ') || '—'}
            </div>
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'status',
      label: 'Status',
      accessor: (e) => e.status,
      render: (e) => (
        <span className={`badge ${e.status === 'active' ? 'badge-success' : e.status === 'on-leave' ? 'badge-warning' : 'badge-secondary'}`}>
          {e.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      filterable: false,
      sortable: false,
      align: 'right',
      render: (employee) => (
        <div className="inline-flex gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button className="btn btn-secondary btn-icon btn-sm" onClick={() => openEdit(employee)} title="Edit / View">
            <FiEdit2 size={14} />
          </button>
          {isAdmin && (
            <button className="btn btn-danger btn-icon btn-sm" onClick={() => handleDelete(employee._id, employee.name)} title="Delete">
              <FiTrash2 size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1>Employees & Team Structure</h1>
          <p>Manage team members, department teams, references, and availability</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <FiPlus /> Add Employee
        </button>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-light)' }}>
            <FiUsers color="var(--primary)" />
          </div>
          <div className="stat-info">
            <h4>{stats?.total ?? 0}</h4>
            <p>Total Employees</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-light)' }}>
            <FiCheckCircle color="var(--success)" />
          </div>
          <div className="stat-info">
            <h4>{stats?.active ?? 0}</h4>
            <p>Available Today</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--warning-light)' }}>
            <FiClock color="var(--warning)" />
          </div>
          <div className="stat-info">
            <h4>{stats?.onLeave ?? 0}</h4>
            <p>On Leave</p>
          </div>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <DataTable
          columns={columns}
          data={employees}
          emptyMessage="No employees found"
          searchPlaceholder="Search by name, email, role, team or reference..."
          toolbarExtra={
            <div className="flex flex-wrap gap-2">
              <select
                className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white text-slate-700"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="">All Teams</option>
                {ALL_TEAM_NAMES.map((team) => (
                  <option key={team} value={team}>{team}</option>
                ))}
              </select>
              <select
                className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white text-slate-700"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                {['active', 'on-leave', 'inactive'].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
          }
        />
      )}

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={editData ? 'Edit Employee' : 'Add Employee'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" form="employee-form" className="btn btn-primary">{editData ? 'Update' : 'Create'}</button>
          </>
        }
      >
        <form id="employee-form" onSubmit={onSubmit} className="space-y-4">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Name *</label>
              <input className="form-control" required value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input type="email" className="form-control" required value={formData.email} onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Password {editData ? '(leave blank to keep)' : '*'}</label>
              <input
                type="text"
                className="form-control"
                placeholder="Employee login password"
                autoComplete="off"
                value={formData.password}
                onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input className="form-control" value={formData.phone} onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Assigned Team *</label>
              <select
                className="form-control"
                value={formData.team}
                onChange={(e) => setFormData((p) => ({ ...p, team: e.target.value, department: e.target.value }))}
              >
                <option value="">Select Team</option>
                {ALL_TEAM_NAMES.map((team) => (
                  <option key={team} value={team}>{team}</option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Designation / Role *</label>
              <input className="form-control" required placeholder="e.g. Sales Executive, Technician" value={formData.role} onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value }))} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Region</label>
              <input className="form-control" value={formData.region} onChange={(e) => setFormData((p) => ({ ...p, region: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={formData.status} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}>
                {['active', 'on-leave', 'inactive'].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
          </div>

          {/* HR Reference Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              HR Reference Details
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Reference Name</label>
                <input
                  className="form-control"
                  placeholder="Referred by / Contact person"
                  value={formData.referenceName}
                  onChange={(e) => setFormData((p) => ({ ...p, referenceName: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Reference Phone</label>
                <input
                  className="form-control"
                  placeholder="Reference contact number"
                  value={formData.referencePhone}
                  onChange={(e) => setFormData((p) => ({ ...p, referencePhone: e.target.value }))}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Reference Type / Relation</label>
                <select
                  className="form-control"
                  value={formData.referenceRelation}
                  onChange={(e) => setFormData((p) => ({ ...p, referenceRelation: e.target.value }))}
                >
                  <option value="">Select Relation</option>
                  <option value="Internal Employee">Internal Employee</option>
                  <option value="Business Partner">Business Partner</option>
                  <option value="Client Referral">Client Referral</option>
                  <option value="Recruitment Agency">Recruitment Agency</option>
                  <option value="Direct">Direct</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reference Notes</label>
                <input
                  className="form-control"
                  placeholder="Optional reference verification notes"
                  value={formData.referenceNotes}
                  onChange={(e) => setFormData((p) => ({ ...p, referenceNotes: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea className="form-control" value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default EmployeesPage;
