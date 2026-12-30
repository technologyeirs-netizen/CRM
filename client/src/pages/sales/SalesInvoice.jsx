import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  FileText,
  Edit,
  History,
  FileMinus,
  Trash2,
  FileCheck,
  Plus,
} from "lucide-react";

import { salesInvoiceService } from "../../services/salesInvoiceService";
import { creditNoteService } from "../../services/creditNoteService";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { salesSettingService } from "../../services/salesSettingService";
import { normalizePrefix } from "../../hooks/useInvoiceCalculations";
import DataTable from "../../components/common/DataTable";

export default function SalesInvoicesDashboard() {
  const [salesSettings, setSalesSettings] = useState(null);
  const [loading, setLoading] = useState(false);

  const [invoices, setInvoices] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("last365");
  const [quotationOnly, setQuotationOnly] = useState(false);

  const [page, setPage] = useState(1);
  const limit = 25;
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const navigate = useNavigate();

  const [summaryStats, setSummaryStats] = useState({
    totalSales: 0,
    paidAmount: 0,
    unpaidAmount: 0,
    totalCount: 0,
    paidCount: 0,
    unpaidCount: 0,
    quotationConvertedCount: 0,
  });

  const fetchSalesSettings = async () => {
    try {
      const { data } = await salesSettingService.get();
      setSalesSettings(data.setting);
    } catch (error) {
      console.log(error);
    }
  };

  const handleDeleteInvoice = async (invoiceId) => {
    try {
      const ok = window.confirm("Are you sure you want to delete this invoice? Stock will be restored.");
      if (!ok) return;
      await salesInvoiceService.remove(invoiceId);
      toast.success("Invoice deleted successfully");
      fetchInvoices();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to delete invoice");
    }
  };

  const handleIssueCreditNote = async (invoiceId) => {
    try {
      if (!salesSettings) return toast.error("Sales settings not loaded");
      const pref = salesSettings.creditNotePreferences || {};
      const payload = {
        creditNotePrefix: normalizePrefix(
          pref.creditNotePrefix || "ET/CN/",
          pref.financialYear
        ),
        creditNoteNumber: String(pref.currentCreditNoteNumber || 1).padStart(4, "0"),
        creditNoteDate: new Date().toISOString().split("T")[0],
        notes: "",
        termsAndConditions: salesSettings?.termsAndConditions?.creditNote || [],
      };
      const res = await creditNoteService.createFromInvoice(invoiceId, payload);
      if (res.data.success) {
        toast.success("Credit Note Created Successfully");
        navigate("/credit-note");
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to create credit note");
    }
  };

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const response = await salesInvoiceService.getAll({
        page,
        limit,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(dateFilter ? { dateFilter } : {}),
        ...(quotationOnly ? { quotationOnly: "true" } : {}),
      });

      setInvoices(response?.data?.invoices || []);
      const tot = response?.data?.total || 0;
      setTotal(tot);
      setTotalPages(Math.ceil(tot / limit) || 1);
      if (response?.data?.stats) {
        setSummaryStats(response.data.stats);
      }
    } catch (error) {
      console.log("FETCH INVOICE ERROR => ", error);
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, dateFilter, quotationOnly]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    fetchSalesSettings();
  }, []);

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getDueIn = (dueDate, status) => {
    if (status === "Paid") return "Settled";
    if (!dueDate) return "-";
    const diffDays = Math.ceil((new Date(dueDate) - new Date()) / 86400000);
    if (diffDays <= 0) return "Overdue";
    return `${diffDays} Days`;
  };

  const stats = [
    {
      label: `Total Sales (${summaryStats.totalCount})`,
      value: `₹ ${Math.round(Number(summaryStats.totalSales || 0)).toLocaleString("en-IN")}`,
      color: "border-purple-300 bg-purple-50/30 text-slate-800",
      onClick: () => {
        setStatusFilter("");
        setQuotationOnly(false);
        setPage(1);
      },
    },
    {
      label: `Paid (${summaryStats.paidCount})`,
      value: `₹ ${Math.round(Number(summaryStats.paidAmount || 0)).toLocaleString("en-IN")}`,
      color: "border-emerald-200 bg-white text-emerald-600",
      onClick: () => {
        setStatusFilter("Paid");
        setPage(1);
      },
    },
    {
      label: `Unpaid (${summaryStats.unpaidCount})`,
      value: `₹ ${Math.round(Number(summaryStats.unpaidAmount || 0)).toLocaleString("en-IN")}`,
      color: "border-rose-200 bg-white text-rose-600",
      onClick: () => {
        setStatusFilter("Unpaid");
        setPage(1);
      },
    },
    {
      label: "From Quotations",
      value: `${summaryStats.quotationConvertedCount || 0} Invoices`,
      color: "border-indigo-200 bg-white text-indigo-600",
      onClick: () => {
        setQuotationOnly((v) => !v);
        setPage(1);
      },
    },
  ];

  const columns = [
    {
      key: "date",
      label: "Date",
      accessor: (inv) => formatDate(inv.date),
    },
    {
      key: "invoiceNumber",
      label: "Invoice Number",
      accessor: (inv) => inv.invoiceNumber || "",
      render: (inv) => (
        <div>
          <div className="font-semibold text-indigo-600 hover:underline">
            {inv.invoiceNumber}
          </div>
          {inv.billingOption && inv.billingOption !== "Standard Supply" && (
            <div className="text-[11px] text-slate-500 mt-0.5">{inv.billingOption}</div>
          )}
        </div>
      ),
    },
    {
      key: "quotationReference",
      label: "Quotation / Ref",
      accessor: (inv) =>
        inv.quotationReference || inv.referenceNumber || inv.referredBy || "—",
      render: (inv) => (
        <div>
          {inv.quotationReference ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
              <FileCheck size={12} />
              {inv.quotationReference}
            </span>
          ) : inv.referenceNumber ? (
            <span className="text-xs text-slate-600 font-medium">{inv.referenceNumber}</span>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          )}
          {inv.referredBy && (
            <div className="text-[11px] text-slate-400 mt-0.5">By: {inv.referredBy}</div>
          )}
        </div>
      ),
    },
    {
      key: "partyName",
      label: "Party Name",
      accessor: (inv) => inv.partyName || "",
      render: (inv) => <span className="font-medium text-slate-800">{inv.partyName}</span>,
    },
    {
      key: "dueIn",
      label: "Due In",
      accessor: (inv) => getDueIn(inv.dueIn, inv.status),
    },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      accessor: (inv) => Number(inv.amount || 0),
      render: (inv) => (
        <div>
          <div className="font-semibold text-slate-900 tabular-nums">
            ₹ {Math.round(Number(inv.amount || 0)).toLocaleString("en-IN")}
          </div>
          {inv.status === "Unpaid" && (
            <div className="text-[11px] text-rose-500">
              ₹ {Math.round(Number(inv.balanceAmount ?? inv.amount ?? 0)).toLocaleString("en-IN")} due
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      accessor: (inv) => inv.status || "Unpaid",
      render: (inv) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            inv.status === "Paid"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {inv.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      filterable: false,
      sortable: false,
      align: "right",
      render: (inv) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/invoice/view/${inv._id}`)}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            title="View Invoice"
          >
            <FileText size={14} />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/invoice/create?id=${inv._id}`)}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            title="Edit Invoice"
          >
            <Edit size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleIssueCreditNote(inv._id)}
            className="p-1.5 rounded-lg border border-slate-200 text-indigo-600 hover:bg-indigo-50"
            title="Issue Credit Note"
          >
            <FileMinus size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteInvoice(inv._id)}
            className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
            title="Delete"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="bg-[#f8f9fa] min-h-screen p-4 sm:p-6 font-sans space-y-5">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Invoices</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track invoices, quotation references, payment statuses, and filter every column.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => navigate("/history?type=Invoice")}
            className="flex items-center gap-1.5 border border-slate-200 bg-white text-slate-700 px-3.5 py-2.5 rounded-xl text-sm font-medium shadow-sm hover:bg-slate-50 whitespace-nowrap"
          >
            <History size={15} /> History
          </button>

          <button
            onClick={() => navigate("/invoice/create")}
            className="inline-flex items-center gap-1.5 bg-[#4f46e5] text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm hover:bg-[#4338ca] whitespace-nowrap"
          >
            <Plus size={16} /> Create Sales Invoice
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <button
            type="button"
            key={idx}
            onClick={stat.onClick}
            className={`p-4 rounded-2xl border text-left shadow-sm flex flex-col justify-between min-w-0 transition hover:shadow-md ${stat.color}`}
          >
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
              {stat.label}
            </span>
            <span className="text-xl font-extrabold tabular-nums mt-2 truncate">{stat.value}</span>
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={invoices}
        loading={loading}
        emptyMessage="No invoices found"
        searchPlaceholder="Search invoice number, quotation ref, party..."
        onRowClick={(inv) => navigate(`/invoice/view/${inv._id}`)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 bg-white outline-none"
            >
              <option value="">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>

            <div className="flex items-center gap-1.5 border border-slate-200 rounded-xl px-3 py-2 bg-white">
              <Calendar size={14} className="text-slate-400" />
              <select
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-semibold text-slate-700 bg-transparent outline-none"
              >
                <option value="">All Dates</option>
                <option value="today">Today</option>
                <option value="last7">Last 7 Days</option>
                <option value="last30">Last 30 Days</option>
                <option value="thisMonth">This Month</option>
                <option value="last365">Last 365 Days</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuotationOnly((v) => !v);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                quotationOnly
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              With Quotation Ref
            </button>
          </div>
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
