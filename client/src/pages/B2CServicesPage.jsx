import React, { useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiSearch, FiTool, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import SingleImageUploader from '../components/common/SingleImageUploader';
import DataTable from '../components/common/DataTable';
import { b2cServiceService } from '../services/b2cServiceService';

const initialForm = {
  name: '',
  description: '',
  price: 0,
  image: '',
};

const B2CServicesPage = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editData, setEditData] = useState(null);
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await b2cServiceService.getAll({ search });
      setServices(Array.isArray(res.data?.services) ? res.data.services : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load services');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const openCreate = () => {
    setEditData(null);
    setFormData(initialForm);
    setShowForm(true);
  };

  const openEdit = (service) => {
    setEditData(service);
    setFormData({
      name: service.name || '',
      description: service.description || '',
      price: Number(service.price || 0),
      image: service.image || '',
    });
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      const payload = { ...formData, price: Number(formData.price || 0) };
      if (editData?._id) {
        await b2cServiceService.update(editData._id, payload);
        toast.success('Service updated');
      } else {
        await b2cServiceService.create(payload);
        toast.success('Service created');
      }
      setShowForm(false);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save service');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete service "${name}"? It will disappear from the website and app.`)) return;
    try {
      await b2cServiceService.delete(id);
      toast.success('Service deleted');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete service');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Services</h1>
          <p>Bookable services shown on the website and the app — add/edit/delete reflects instantly on both.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <FiPlus /> Add Service
        </button>
      </div>

      <div className="filters-bar">
        <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
          <FiSearch style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Spinner text="Loading services..." />
        </div>
      ) : (
        <DataTable
          columns={[
            {
              key: 'name',
              label: 'Service',
              accessor: (s) => s.name || '',
              render: (service) => (
                <div className="flex items-center gap-2.5">
                  {service.image ? (
                    <img
                      src={service.image}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className="stat-icon shrink-0"
                      style={{ background: 'var(--primary-light)', width: 40, height: 40 }}
                    >
                      <FiTool color="var(--primary)" />
                    </div>
                  )}
                  <span className="font-semibold text-slate-900">{service.name}</span>
                </div>
              ),
            },
            {
              key: 'price',
              label: 'Price',
              accessor: (s) => Number(s.price || 0),
              render: (s) => (
                <span className="font-semibold tabular-nums">
                  Rs {Number(s.price || 0).toLocaleString('en-IN')}
                </span>
              ),
            },
            {
              key: 'description',
              label: 'Description',
              accessor: (s) => s.description || '',
              render: (s) => (
                <div className="max-w-sm truncate text-slate-600">{s.description}</div>
              ),
            },
            {
              key: 'actions',
              label: 'Actions',
              filterable: false,
              sortable: false,
              align: 'right',
              render: (service) => (
                <div className="inline-flex gap-1.5">
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon btn-sm"
                    onClick={() => openEdit(service)}
                    title="Edit"
                  >
                    <FiEdit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-icon btn-sm"
                    onClick={() => handleDelete(service._id, service.name)}
                    title="Delete"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              ),
            },
          ]}
          data={services}
          emptyMessage="No services found"
          showGlobalSearch={false}
        />
      )}

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={editData ? 'Edit Service' : 'Add Service'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" form="service-form" className="btn btn-primary">
              {editData ? 'Update Service' : 'Create Service'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Service Name</label>
            <input
              className="form-control"
              required
              value={formData.name}
              onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Price (Rs)</label>
            <input
              type="number"
              className="form-control"
              required
              min="0"
              value={formData.price}
              onChange={(e) => setFormData((p) => ({ ...p, price: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              rows={3}
              required
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <SingleImageUploader
              title="Service Image"
              subtitle="Shown on the website and app service card"
              image={formData.image}
              onChange={(img) => setFormData((p) => ({ ...p, image: img }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default B2CServicesPage;
