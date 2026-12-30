import React, { useEffect, useState } from 'react';
import { FiCalendar, FiEdit2, FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import DataTable from '../components/common/DataTable';
import { websiteSyncService } from '../services/websiteSyncService';

const initialForm = {
  serviceName: '',
  servicePrice: 0,
  customerName: '',
  email: '',
  phoneNumber: '',
  address: '',
  preferredDate: '',
  notes: '',
};

const WebsiteBookingsPage = () => {
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    setLoading(true);
    try {
      const [bookingsRes, statsRes] = await Promise.all([
        websiteSyncService.getBookings({ page: 1, limit: 500, search }),
        websiteSyncService.getStats(),
      ]);
      setBookings(Array.isArray(bookingsRes.data?.bookings) ? bookingsRes.data.bookings : []);
      setStats(statsRes.data?.stats || null);
    } catch (_) {
      toast.error('Failed to load service bookings');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [search]);

  const openCreate = () => {
    setEditData(null);
    setFormData(initialForm);
    setShowForm(true);
  };

  const openEdit = (booking) => {
    setEditData(booking);
    setFormData({
      serviceName: booking.serviceName || '',
      servicePrice: Number(booking.servicePrice || 0),
      customerName: booking.customerName || '',
      email: booking.email || '',
      phoneNumber: booking.phoneNumber || '',
      address: booking.address || '',
      preferredDate: booking.preferredDate ? new Date(booking.preferredDate).toISOString().slice(0, 10) : '',
      notes: booking.notes || '',
    });
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      const payload = {
        ...formData,
        servicePrice: Number(formData.servicePrice || 0),
        preferredDate: formData.preferredDate || null,
      };

      if (editData?._id) {
        await websiteSyncService.updateBooking(editData._id, payload);
        toast.success('Website booking updated');
      } else {
        await websiteSyncService.createBooking(payload);
        toast.success('Website booking created');
      }
      setShowForm(false);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save website booking');
    }
  };

  const handleDelete = async (id, serviceName) => {
    if (!window.confirm(`Delete booking for "${serviceName || 'service'}"?`)) return;
    try {
      await websiteSyncService.deleteBooking(id);
      toast.success('Website booking deleted');
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete website booking');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Website Service Bookings</h1>
          <p>Service booking requests synced from website</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <FiPlus /> Add Booking
        </button>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-light)' }}>
            <FiCalendar color="var(--primary)" />
          </div>
          <div className="stat-info">
            <h4>{stats?.bookings ?? bookings.length}</h4>
            <p>Total Website Bookings</p>
          </div>
        </div>
      </div>

      <div className="filters-bar">
        <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
          <FiSearch style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search by service, customer, phone, email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Spinner text="Loading website bookings..." />
        </div>
      ) : (
        <DataTable
          columns={[
            {
              key: 'serviceName',
              label: 'Service',
              accessor: (b) => b.serviceName || 'N/A',
              render: (booking) => (
                <div>
                  <div className="font-semibold text-slate-900">{booking.serviceName || 'N/A'}</div>
                  <div className="text-xs text-slate-500">
                    Rs {Number(booking.servicePrice || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              ),
            },
            {
              key: 'customerName',
              label: 'Customer',
              accessor: (b) => b.customerName || 'N/A',
            },
            {
              key: 'phoneNumber',
              label: 'Phone',
              accessor: (b) => b.phoneNumber || 'N/A',
            },
            {
              key: 'email',
              label: 'Email',
              accessor: (b) => b.email || 'N/A',
            },
            {
              key: 'preferredDate',
              label: 'Preferred Date',
              accessor: (b) =>
                b.preferredDate ? format(new Date(b.preferredDate), 'dd MMM yyyy') : 'N/A',
            },
            {
              key: 'address',
              label: 'Address',
              accessor: (b) => b.address || 'N/A',
            },
            {
              key: 'createdAt',
              label: 'Booked At',
              accessor: (b) =>
                b.createdAt ? format(new Date(b.createdAt), 'dd MMM yyyy, hh:mm a') : 'N/A',
            },
            {
              key: 'actions',
              label: 'Actions',
              filterable: false,
              sortable: false,
              align: 'right',
              render: (booking) => (
                <div className="inline-flex gap-1.5">
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon btn-sm"
                    onClick={() => openEdit(booking)}
                    title="Edit"
                  >
                    <FiEdit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-icon btn-sm"
                    onClick={() => handleDelete(booking._id, booking.serviceName)}
                    title="Delete"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              ),
            },
          ]}
          data={bookings}
          emptyMessage="No website bookings found"
          showGlobalSearch={false}
        />
      )}

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={editData ? 'Edit Website Booking' : 'Add Website Booking'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" form="website-booking-form" className="btn btn-primary">
              {editData ? 'Update Booking' : 'Create Booking'}
            </button>
          </>
        }
      >
        <form id="website-booking-form" onSubmit={handleSave}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Service Name</label>
              <input
                className="form-control"
                required
                value={formData.serviceName}
                onChange={(event) => setFormData((prev) => ({ ...prev, serviceName: event.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Service Price</label>
              <input
                type="number"
                className="form-control"
                min="0"
                value={formData.servicePrice}
                onChange={(event) => setFormData((prev) => ({ ...prev, servicePrice: event.target.value }))}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Customer Name</label>
              <input
                className="form-control"
                required
                value={formData.customerName}
                onChange={(event) => setFormData((prev) => ({ ...prev, customerName: event.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                className="form-control"
                value={formData.phoneNumber}
                onChange={(event) => setFormData((prev) => ({ ...prev, phoneNumber: event.target.value }))}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-control"
                value={formData.email}
                onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Preferred Date</label>
              <input
                type="date"
                className="form-control"
                value={formData.preferredDate}
                onChange={(event) => setFormData((prev) => ({ ...prev, preferredDate: event.target.value }))}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Address</label>
            <textarea
              className="form-control"
              rows={2}
              value={formData.address}
              onChange={(event) => setFormData((prev) => ({ ...prev, address: event.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea
              className="form-control"
              rows={3}
              value={formData.notes}
              onChange={(event) => setFormData((prev) => ({ ...prev, notes: event.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WebsiteBookingsPage;
