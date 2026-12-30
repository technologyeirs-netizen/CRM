import React, { useEffect, useState } from 'react';
import { FiStar, FiTrash2 } from 'react-icons/fi';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Spinner from '../components/common/Spinner';
import DataTable from '../components/common/DataTable';
import { b2cReviewService } from '../services/b2cReviewService';

const B2CReviewsPage = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await b2cReviewService.getAll({ page: 1, limit: 200 });
      setReviews(Array.isArray(res.data?.reviews) ? res.data.reviews : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reviews');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review? It will be removed from the website and app.')) return;
    try {
      await b2cReviewService.delete(id);
      toast.success('Review deleted');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete review');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reviews</h1>
          <p>Customer product reviews from the website and the app. Use this to moderate spam or inappropriate reviews.</p>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Spinner text="Loading reviews..." />
        </div>
      ) : (
        <DataTable
          columns={[
            {
              key: 'product',
              label: 'Product',
              accessor: (r) => r.productId?.productName || 'N/A',
            },
            {
              key: 'customer',
              label: 'Customer',
              accessor: (r) => `${r.userName || ''} ${r.userEmail || ''}`.trim(),
              render: (r) => (
                <div>
                  <div className="font-medium text-slate-900">{r.userName}</div>
                  <div className="text-xs text-slate-500">{r.userEmail}</div>
                </div>
              ),
            },
            {
              key: 'rating',
              label: 'Rating',
              accessor: (r) => Number(r.rating || 0),
              render: (r) => (
                <div className="flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <FiStar
                      key={i}
                      size={14}
                      color={i < r.rating ? '#f5a623' : '#d0d0d0'}
                      fill={i < r.rating ? '#f5a623' : 'none'}
                    />
                  ))}
                </div>
              ),
            },
            {
              key: 'comment',
              label: 'Comment',
              accessor: (r) => r.comment || '',
              render: (r) => (
                <div className="max-w-xs truncate text-slate-600">{r.comment}</div>
              ),
            },
            {
              key: 'createdAt',
              label: 'Date',
              accessor: (r) =>
                r.createdAt ? format(new Date(r.createdAt), 'dd MMM yyyy') : 'N/A',
            },
            {
              key: 'actions',
              label: 'Actions',
              filterable: false,
              sortable: false,
              align: 'right',
              render: (r) => (
                <button
                  type="button"
                  className="btn btn-danger btn-icon btn-sm"
                  onClick={() => handleDelete(r._id)}
                  title="Delete review"
                >
                  <FiTrash2 size={14} />
                </button>
              ),
            },
          ]}
          data={reviews}
          emptyMessage="No reviews found"
          searchPlaceholder="Search product, customer, rating, comment..."
        />
      )}
    </div>
  );
};

export default B2CReviewsPage;
