import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Calendar,
  ChevronDown,
  MoreVertical,
  FileText,
  Settings,
  Grid,
  Edit,
  History,
  Trash2,
  HelpCircle,
  Download,
} from "lucide-react";

import { salesInvoiceService } from "../../services/salesInvoiceService";
import { creditNoteService } from "../../services/creditNoteService";
import { toast } from "react-hot-toast";
import DataTable from "../../components/common/DataTable";
export default function CreditInvoiceNote() {
  const navigate = useNavigate();
  // =========================
  // STATES
  // =========================
  const [activeMenuIndex, setActiveMenuIndex] = useState(null);
  const [creditNotes, setCreditNotes] = useState([]);
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showBulkDropdown, setShowBulkDropdown] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [selectedDateFilter, setSelectedDateFilter] = useState("Last 365 Days");

  const [loading, setLoading] = useState(false);

  // REAL API DATA


  // PAGINATION
  const [page, setPage] = useState(1);
  const limit = 10;
  const [totalPages, setTotalPages] = useState(1);

  // STATS


  const dateDropdownRef = useRef(null);
  const bulkDropdownRef = useRef(null);
  const searchRef = useRef(null);

    const fetchCreditNotes = async () => {
  try {
    setLoading(true);

    const response = await creditNoteService.getAll({ page, limit });
    console.log("CREDIT NOTES =>", response.data.creditNotes);

    console.log(response.data);

    setCreditNotes(
      response.data.creditNotes || []
    );

    const total = response?.data?.total || 0;
    setTotalPages(Math.ceil(total / limit) || 1);
  } catch (error) {
    console.error(error);
  } finally {
    setLoading(false);
  }
};
useEffect(() => {
  fetchCreditNotes();
}, [page]);


  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dateDropdownRef.current &&
        !dateDropdownRef.current.contains(event.target)
      ) {
        setShowDateDropdown(false);
      }

      if (
        bulkDropdownRef.current &&
        !bulkDropdownRef.current.contains(event.target)
      ) {
        setShowBulkDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // =========================
  // REDIRECT
  // =========================
  const handleCreateInvoiceRedirect = () => {
    window.location.href = "/credit-note/create";
  };


  

  // =========================
  // DATE OPTIONS
  // =========================
  const dateOptions = [
    "Today",
    "Yesterday",
    "This Week",
    "Last Week",
    "7 Days",
    "30 Days",
    "This Month",
    "Previous Month",
    "This Quarter",
    "Previous Quarter",
    "Current Fiscal Year",
    "Previous Fiscal Year",
    "Last 365 Days",
    "Custom",
  ];

  // =========================
  // MENU
  // =========================
  const toggleActionMenu = (index, e) => {
    e.stopPropagation();

    if (activeMenuIndex === index) {
      setActiveMenuIndex(null);
    } else {
      setActiveMenuIndex(index);
    }
  };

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
  // DUE DAYS
  // =========================

const handleDeleteCreditNote = async (id) => {
  try {
    const ok = window.confirm("Delete this credit note?");
    if (!ok) return;

    await creditNoteService.delete(id);

    setCreditNotes((prev) =>
      prev.filter((item) => item._id !== id)
    );

    toast.success("Credit note deleted");
  } catch (error) {
    toast.error(
      error?.response?.data?.message || "Delete failed"
    );
  }
};
  

const handleEditCreditNote = (id) => {
  navigate(`/credit-note/edit/${id}`);
};
const handleViewCreditNote = (id) => {
  navigate(`/credit-note/view/${id}`);
};

  return (
    <div className="bg-[#f8f9fa] min-h-screen p-6 font-sans relative select-none">
      {/* Top Header Row */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl font-semibold text-gray-800">Credit Notes</h1>

        
      </div>

      {/* Stats Cards */}


      {/* Interactive Filters & Actions Bar */}
      <div className="flex justify-between items-center mb-4 gap-4">
        {/* <div className="flex items-center gap-3 flex-1">
          <div ref={searchRef} className="transition-all duration-300">
            {!isSearchExpanded ? (
              <button
                onClick={() => setIsSearchExpanded(true)}
                className="p-2.5 border border-gray-200 bg-white rounded-lg text-gray-500 hover:bg-gray-50 shadow-sm flex items-center justify-center"
              >
                <Search size={18} />
              </button>
            ) : (
              <div className="flex items-center border border-purple-400 bg-white rounded-lg shadow-sm overflow-hidden w-80 h-[40px]">
                <div className="pl-3 text-gray-400">
                  <Search size={18} />
                </div>

                <input
                  type="text"
                  placeholder="Search Credit Notes"
                  className="w-full px-3 py-1.5 text-sm text-gray-700 placeholder-gray-400 focus:outline-none"
                  autoFocus
                />

                <div className="border-l border-gray-200 h-full flex items-center px-3 bg-gray-50 text-gray-600 text-xs font-medium cursor-pointer gap-1 whitespace-nowrap">
                  <span>Invoice No. & Pa...</span>
                  <ChevronDown size={14} className="text-gray-400" />
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={dateDropdownRef}>
            <button
              onClick={() => setShowDateDropdown(!showDateDropdown)}
              className="flex items-center gap-2 border border-gray-200 bg-white px-4 py-2.5 rounded-lg text-sm text-gray-600 font-medium shadow-sm hover:bg-gray-50 h-[40px]"
            >
              <Calendar size={16} className="text-gray-400" />

              <span>{selectedDateFilter}</span>

              <ChevronDown size={14} className="text-gray-400" />
            </button>

            {showDateDropdown && (
              <div className="absolute left-0 mt-1 w-56 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto py-1.5 divide-y divide-gray-50">
                <div className="py-1">
                  {dateOptions.map((option) => (
                    <button
                      key={option}
                      onClick={() => {
                        setSelectedDateFilter(option);
                        setShowDateDropdown(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 transition-colors ${
                        selectedDateFilter === option
                          ? "bg-indigo-50/60 font-semibold text-indigo-600"
                          : ""
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div> */}

        <div className="flex items-center gap-3">
          {/* Bulk Actions */}
          {/* <div className="relative" ref={bulkDropdownRef}>
            <button
              onClick={() => setShowBulkDropdown(!showBulkDropdown)}
              className="flex items-center gap-2 border border-gray-200 bg-white px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 shadow-sm hover:bg-gray-50 h-[40px]"
            >
              <span>Bulk Actions</span>

              <ChevronDown size={14} className="text-gray-400" />
            </button>

            {showBulkDropdown && (
              <div className="absolute right-0 mt-1 w-56 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1">
                <button
                  onClick={() => handleCreateInvoiceRedirect()}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 font-normal"
                >
                  <Download size={16} className="text-gray-500" />
                  Download Bulk Upload
                </button>
              </div>
            )}
          </div> */}

          {/* History Button */}
          <button
            onClick={() => navigate("/history?type=Credit%20Note")}
            className="flex items-center gap-2 border border-gray-200 bg-white text-gray-600 px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm hover:bg-gray-50 transition-colors whitespace-nowrap h-[40px]"
          >
            <History size={16} />
            History
          </button>

          {/* Create Button */}
          <button
            onClick={handleCreateInvoiceRedirect}
            className="bg-[#4f46e5] text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-sm hover:bg-[#4338ca] transition-colors whitespace-nowrap h-[40px]"
          >
            Create Credit Note
          </button>
        </div>
      </div>

      {/* Credit Notes Table */}
      <DataTable
        columns={[
          {
            key: "creditNoteDate",
            label: "Date",
            accessor: (r) => formatDate(r.creditNoteDate),
            render: (r) => (
              <span className="text-gray-500">{formatDate(r.creditNoteDate)}</span>
            ),
          },
          {
            key: "fullCreditNoteNumber",
            label: "Credit Note Number",
            accessor: (r) => r.fullCreditNoteNumber || "",
            render: (r) => (
              <span className="font-medium text-indigo-700">
                {r.fullCreditNoteNumber}
              </span>
            ),
          },
          {
            key: "party",
            label: "Party Name",
            accessor: (r) => r.party?.name || "—",
            render: (r) => (
              <span className="font-medium text-gray-800">
                {r.party?.name || "—"}
              </span>
            ),
          },
          {
            key: "salesInvoiceNumber",
            label: "Invoice No",
            accessor: (r) => r.salesInvoiceNumber || "—",
          },
          {
            key: "totalAmount",
            label: "Amount",
            accessor: (r) => Number(r.invoiceData?.totalAmount || 0),
            render: (r) => (
              <span className="font-semibold text-gray-800 tabular-nums">
                ₹ {Number(r.invoiceData?.totalAmount || 0).toLocaleString("en-IN")}
              </span>
            ),
          },
          {
            key: "status",
            label: "Status",
            accessor: (r) => r.status || "",
            render: (creditNote) => (
              <span
                className={`px-2.5 py-1 rounded text-xs font-semibold ${
                  creditNote.status === "Refunded"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : creditNote.status === "Unpaid"
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : "bg-gray-50 text-gray-700 border border-gray-200"
                }`}
              >
                {creditNote.status}
              </span>
            ),
          },
          {
            key: "actions",
            label: "Actions",
            filterable: false,
            sortable: false,
            align: "right",
            render: (creditNote) => (
              <div
                className="inline-flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => handleViewCreditNote(creditNote._id)}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-indigo-50 hover:text-indigo-700"
                  title="View Credit Note"
                >
                  <FileText size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCreditNote(creditNote._id)}
                  className="p-1.5 rounded-lg border border-gray-200 text-red-500 hover:bg-red-50"
                  title="Delete Credit Note"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ),
          },
        ]}
        data={creditNotes}
        loading={loading}
        emptyMessage="No credit notes found"
        onRowClick={(creditNote) => handleViewCreditNote(creditNote._id)}
        searchPlaceholder="Search credit notes, party, invoice no..."
        serverPagination={{
          page,
          totalPages,
          total: creditNotes.length < limit && page === 1 ? creditNotes.length : totalPages * limit,
          onPageChange: setPage,
        }}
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
