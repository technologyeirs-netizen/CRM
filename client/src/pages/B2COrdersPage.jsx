import React, { useEffect, useState } from 'react';
import { FiSearch, FiShoppingBag, FiEye } from 'react-icons/fi';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import DataTable from '../components/common/DataTable';
import { b2cOrderService } from '../services/b2cOrderService';

const statusOptions = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

const B2COrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [viewOrder, setViewOrder] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await b2cOrderService.getAll({ page: 1, limit: 200, search, status });
      setOrders(Array.isArray(res.data?.orders) ? res.data.orders : []);
      setStats(res.data?.stats || null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load orders');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status]);

  const handleStatusChange = async (order, newStatus) => {
    try {
      await b2cOrderService.updateStatus(order._id, { status: newStatus });
      toast.success('Order status updated');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update order');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Orders</h1>
          <p>Live orders placed from the website and the app (same database — read-only on money/refund fields here).</p>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-light)' }}>
            <FiShoppingBag color="var(--primary)" />
          </div>
          <div className="stat-info">
            <h4>{stats?.count ?? orders.length}</h4>
            <p>Total Orders</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-light)' }}>
            <FiShoppingBag color="var(--success)" />
          </div>
          <div className="stat-info">
            <h4>Rs {Math.round(stats?.totalRevenue || 0).toLocaleString()}</h4>
            <p>Total Order Value</p>
          </div>
        </div>
      </div>

      <div className="filters-bar">
        <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
          <FiSearch style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-control"
            style={{ paddingLeft: 34 }}
            placeholder="Search by customer name, email, phone, invoice no."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="form-control" style={{ maxWidth: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card">
          <Spinner text="Loading orders..." />
        </div>
      ) : (
        <DataTable
          columns={[
            {
              key: 'customer',
              label: 'Customer',
              accessor: (o) =>
                `${o.shippingAddress?.fullName || 'N/A'} ${o.customerEmail || o.customerPhone || ''}`.trim(),
              render: (order) => (
                <div>
                  <div className="font-medium text-slate-900">
                    {order.shippingAddress?.fullName || 'N/A'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {order.customerEmail || order.customerPhone || 'N/A'}
                  </div>
                </div>
              ),
            },
            {
              key: 'itemsCount',
              label: 'Items',
              accessor: (o) => (Array.isArray(o.items) ? o.items.length : 0),
            },
            {
              key: 'totalPrice',
              label: 'Total',
              accessor: (o) => Number(o.totalPrice || 0),
              render: (o) => (
                <span className="font-semibold tabular-nums">
                  Rs {Number(o.totalPrice || 0).toLocaleString('en-IN')}
                </span>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              accessor: (o) => o.status || '',
              render: (order) => (
                <select
                  className="form-control"
                  style={{ maxWidth: 140 }}
                  value={order.status}
                  onChange={(e) => handleStatusChange(order, e.target.value)}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ),
            },
            {
              key: 'paymentStatus',
              label: 'Payment',
              accessor: (o) => o.paymentStatus || '',
              render: (order) => (
                <StatusBadge value={String(order.paymentStatus || '').toLowerCase()} />
              ),
            },
            {
              key: 'orderDate',
              label: 'Date',
              accessor: (o) =>
                o.orderDate ? format(new Date(o.orderDate), 'dd MMM yyyy, hh:mm a') : 'N/A',
            },
            {
              key: 'actions',
              label: 'Actions',
              filterable: false,
              sortable: false,
              align: 'right',
              render: (order) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-icon btn-sm"
                  onClick={() => setViewOrder(order)}
                  title="View details"
                >
                  <FiEye size={14} />
                </button>
              ),
            },
          ]}
          data={orders}
          showGlobalSearch={false}
          emptyMessage="No orders found"
        />
      )}

      <Modal isOpen={!!viewOrder} onClose={() => setViewOrder(null)} title="Order Details" size="lg">
        {viewOrder && (
          <div className="space-y-3">
            <p><strong>Customer:</strong> {viewOrder.shippingAddress?.fullName} — {viewOrder.customerPhone}</p>
            <p><strong>Address:</strong> {[viewOrder.shippingAddress?.address, viewOrder.shippingAddress?.city, viewOrder.shippingAddress?.state, viewOrder.shippingAddress?.zipCode].filter(Boolean).join(', ')}</p>
            <p><strong>Payment:</strong> {viewOrder.paymentMethod} — {viewOrder.paymentStatus}</p>
            {viewOrder.refundInfo?.status && viewOrder.refundInfo.status !== 'None' && (
              <p><strong>Refund:</strong> {viewOrder.refundInfo.status} (manage the actual refund from the website admin panel)</p>
            )}
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 mt-3">
              <div className="grid grid-cols-12 px-4 py-2 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <span className="col-span-7">Product</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-3 text-right">Price</span>
              </div>
              {(viewOrder.items || []).map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 px-4 py-2.5 text-sm">
                  <span className="col-span-7 font-medium text-slate-800">{item.productName}</span>
                  <span className="col-span-2 text-center">{item.quantity}</span>
                  <span className="col-span-3 text-right font-semibold tabular-nums">
                    Rs {Number(item.price || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default B2COrdersPage;
