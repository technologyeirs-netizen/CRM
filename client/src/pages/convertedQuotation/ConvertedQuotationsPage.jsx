import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MoreVertical,
  FileText,
  Trash2,
  HelpCircle,
} from "lucide-react";

import { convertedQuotationService } from "../../services/convertedQuotationService";
import { toast } from "react-hot-toast";
import DataTable from "../../components/common/DataTable";

export default function ConvertedQuotationsPage() {
  const navigate = useNavigate();

  // =========================
  // STATES
  // =========================
  const [activeMenuIndex, setActiveMenuIndex] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(false);

  // PAGINATION (client side, matches CreditNote list pattern)
  const [page, setPage] = useState(1);
  const limit = 10;
  const totalPages = 1;

  const menuRef = useRef(null);

  const fetchQuotations = async () => {
    try {
      setLoading(true);

      const response = await convertedQuotationService.getAll();

      setQuotations(response.data.quotations || []);
    } catch (error) {
      console.error("FETCH CONVERTED QUOTATIONS ERROR =>", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotations();
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setActiveMenuIndex(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // =========================
  // FORMAT DATE
  // =========================
  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // =========================
  // MENU
  // =========================
  const toggleActionMenu = (index, e) => {
    e.stopPropagation();

    setActiveMenuIndex((prev) => (prev === index ? null : index));
  };

  // =========================
  // VIEW
  // =========================
  const handleViewQuotation = (id) => {
    navigate(`/converted-quotations/view/${id}`);
  };

  // =========================
  // DELETE
  // =========================
  const handleDeleteQuotation = async (id) => {
    try {
      const ok = window.confirm(
        "Delete this quotation? The stock deducted for it will be restored."
      );
      if (!ok) return;

      await convertedQuotationService.delete(id);

      setQuotations((prev) => prev.filter((item) => item._id !== id));

      toast.success("Quotation deleted");
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to delete quotation"
      );
    }
  };

  return (
    <div className="bg-[#f8f9fa] min-h-screen p-6 font-sans relative select-none">
      {/* Top Header Row */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-800">
            Quotations
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Quotations linked with sales invoices.
          </p>
        </div>
      </div>

      {/* Table */}
      <DataTable
        columns={[
          {
            key: "quotationDate",
            label: "Date",
            accessor: (q) => formatDate(q.quotationDate),
            render: (q) => (
              <span className="text-gray-500">{formatDate(q.quotationDate)}</span>
            ),
          },
          {
            key: "fullQuotationNumber",
            label: "Quotation Number",
            accessor: (q) => q.fullQuotationNumber || "",
            render: (q) => (
              <span className="font-medium text-indigo-700">
                {q.fullQuotationNumber}
              </span>
            ),
          },
          {
            key: "party",
            label: "Party Name",
            accessor: (q) => q.party?.name || "—",
            render: (q) => (
              <span className="font-medium text-gray-800">
                {q.party?.name || "—"}
              </span>
            ),
          },
          {
            key: "salesInvoiceNumber",
            label: "Invoice No",
            accessor: (q) => q.salesInvoiceNumber || "—",
          },
          {
            key: "totalAmount",
            label: "Amount",
            accessor: (q) => Number(q.totalAmount || 0),
            render: (q) => (
              <span className="font-semibold text-gray-800 tabular-nums">
                ₹ {Number(q.totalAmount || 0).toLocaleString("en-IN")}
              </span>
            ),
          },
          {
            key: "status",
            label: "Status",
            accessor: (q) => q.status || "Quotation",
            render: (q) => (
              <span className="px-2.5 py-1 rounded text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {q.status}
              </span>
            ),
          },
          {
            key: "actions",
            label: "Actions",
            filterable: false,
            sortable: false,
            align: "right",
            render: (quotation) => (
              <div
                className="inline-flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => handleViewQuotation(quotation._id)}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-indigo-50 hover:text-indigo-700"
                  title="View Quotation"
                >
                  <FileText size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteQuotation(quotation._id)}
                  className="p-1.5 rounded-lg border border-gray-200 text-red-500 hover:bg-red-50"
                  title="Delete Quotation"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ),
          },
        ]}
        data={quotations}
        loading={loading}
        emptyMessage="No quotations found."
        onRowClick={(q) => handleViewQuotation(q._id)}
        searchPlaceholder="Search quotation number, party, invoice no..."
      />

      {/* Floating Bottom Help Icon */}
      <div className="absolute bottom-6 right-6">
        <button className="bg-slate-800 text-white p-3 rounded-full shadow-lg hover:bg-slate-700 transition-colors">
          <HelpCircle size={22} />
        </button>
      </div>
    </div>
  );
}
