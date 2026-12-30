import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  FileText,
  Edit,
  Trash2,
  ArrowRightLeft,
  Plus,
} from "lucide-react";

import { salesQuotationService } from "../../services/salesQuotationService";
import { toast } from "react-hot-toast";
import DataTable from "../../components/common/DataTable";

export default function SalesQuotationsPage() {
  const navigate = useNavigate();
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const limit = 25;
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchQuotations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await salesQuotationService.getAll({
        page,
        limit,
        ...(statusFilter ? { status: statusFilter } : {}),
      });

      setQuotations(response?.data?.quotations || []);
      const tot = response?.data?.total || 0;
      setTotal(tot);
      setTotalPages(Math.ceil(tot / limit) || 1);
    } catch (error) {
      console.error("FETCH SALES QUOTATIONS ERROR =>", error);
      toast.error("Failed to load quotations");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleDeleteQuotation = async (id) => {
    try {
      const ok = window.confirm("Are you sure you want to delete this quotation?");
      if (!ok) return;
      await salesQuotationService.remove(id);
      toast.success("Quotation deleted successfully");
      fetchQuotations();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to delete quotation");
    }
  };

  const handleConvertToInvoice = async (quotation) => {
    try {
      const ok = window.confirm(
        `Convert Quotation ${quotation.quotationNumber} to a Sales Invoice?\n\nThe created invoice will use the SAME serial number (${quotation.serialNumber || quotation.quotationNumber}) and retain ${quotation.quotationNumber} as its Quotation Reference. Product stock will be deducted.`
      );
      if (!ok) return;

      const res = await salesQuotationService.convertToInvoice(quotation._id, {});
      if (res.data.success) {
        toast.success(
          `Converted! Invoice ${res.data.invoice?.fullInvoiceNumber} created with matching serial number.`
        );
        fetchQuotations();
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to convert quotation to invoice"
      );
    }
  };

  const columns = [
    {
      key: "date",
      label: "Date",
      accessor: (q) => formatDate(q.date),
    },
    {
      key: "quotationNumber",
      label: "Quotation No.",
      accessor: (q) => q.quotationNumber || "",
      render: (q) => (
        <div>
          <span className="font-semibold text-indigo-600 hover:underline">
            {q.quotationNumber}
          </span>
          <div className="text-[11px] text-slate-400">
            Serial: {q.serialNumber || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "partyName",
      label: "Party",
      accessor: (q) => q.partyName || "",
      render: (q) => <span className="font-medium text-slate-800">{q.partyName}</span>,
    },
    {
      key: "billingOption",
      label: "Billing / Ref",
      accessor: (q) => `${q.billingOption || "Standard Supply"} ${q.referenceNumber || ""}`.trim(),
      render: (q) => (
        <div className="text-xs text-slate-600">
          <div>{q.billingOption || "Standard Supply"}</div>
          {q.referenceNumber && <div className="text-slate-400">Ref: {q.referenceNumber}</div>}
        </div>
      ),
    },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      accessor: (q) => Number(q.amount || 0),
      render: (q) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          ₹ {Number(q.amount || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      accessor: (q) => `${q.status} ${q.convertedInvoiceNumber || ""}`.trim(),
      render: (q) => (
        <div onClick={(e) => e.stopPropagation()}>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              q.status === "Converted"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-indigo-50 text-indigo-700 border border-indigo-200"
            }`}
          >
            {q.status === "Converted" ? "Quotation • Converted" : "Quotation • Open"}
          </span>
          {q.status === "Converted" && q.convertedInvoiceNumber && (
            <div className="text-[11px] text-blue-600 font-semibold mt-1">
              {q.convertedInvoiceId ? (
                <Link to={`/invoice/view/${q.convertedInvoiceId}`} className="hover:underline">
                  Invoice: {q.convertedInvoiceNumber}
                </Link>
              ) : (
                `Invoice: ${q.convertedInvoiceNumber}`
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      filterable: false,
      sortable: false,
      align: "right",
      render: (q) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/sales-quotations/view/${q._id}`)}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            title="View Quotation"
          >
            <FileText size={14} />
          </button>

          {q.status !== "Converted" ? (
            <>
              <button
                type="button"
                onClick={() => navigate(`/sales-quotations/create?id=${q._id}`)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                title="Edit"
              >
                <Edit size={14} />
              </button>
              <button
                type="button"
                onClick={() => handleConvertToInvoice(q)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 whitespace-nowrap"
                title="Convert to Invoice with same serial number"
              >
                <ArrowRightLeft size={12} /> Convert
              </button>
              <button
                type="button"
                onClick={() => handleDeleteQuotation(q._id)}
                className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </>
          ) : (
            q.convertedInvoiceId && (
              <button
                type="button"
                onClick={() => navigate(`/invoice/view/${q.convertedInvoiceId}`)}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap"
              >
                Open Invoice
              </button>
            )
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="bg-[#f8f9fa] min-h-screen p-4 sm:p-6 font-sans space-y-5">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quotations</h1>
          <p className="text-sm text-slate-500 mt-1">
            Converting a quotation to an invoice keeps the exact same serial number and quotation reference.
          </p>
        </div>

        <button
          onClick={() => navigate("/sales-quotations/create")}
          className="inline-flex items-center gap-2 bg-[#4f46e5] text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm hover:bg-[#4338ca] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus size={16} /> Create Quotation
        </button>
      </div>

      {/* DataTable with Column Filter Icons */}
      <DataTable
        columns={columns}
        data={quotations}
        loading={loading}
        emptyMessage="No quotations found"
        searchPlaceholder="Search quotation number, party, invoice or reference..."
        onRowClick={(q) => navigate(`/sales-quotations/view/${q._id}`)}
        toolbarExtra={
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 bg-white outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Converted">Converted</option>
          </select>
        }
        serverPagination={{
          page,
          totalPages,
          total,
          onPageChange: setPage,
        }}
      />
    </div>
  );
}
