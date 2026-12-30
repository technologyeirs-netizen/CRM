import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  FiUsers,
  FiCalendar,
  FiTool,
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiEye,
  FiUpload,
  FiTrash2,
  FiFileText,
  FiPlus,
  FiClock,
} from "react-icons/fi";
import toast from "react-hot-toast";
import DataTable from "../components/common/DataTable";
import Modal from "../components/common/Modal";
import Spinner from "../components/common/Spinner";
import { hrService } from "../services/hrService";
import { employeeService } from "../services/employeeService";
import { ALL_TEAM_NAMES, CORE_TEAMS } from "../config/roles";

const HR_TABS = [
  { key: "employees", label: "Teams & Employees" },
  { key: "attendance", label: "Attendance Management" },
  { key: "leaves", label: "Leave Approvals" },
  { key: "technicians", label: "Technician Requests" },
];

const DOC_CATEGORIES = [
  "Aadhar Card",
  "PAN Card",
  "Offer Letter",
  "Resume",
  "ID Proof",
  "Experience Letter",
  "Other",
];

const initialEmpForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  role: "",
  team: "Sales Team",
  region: "",
  status: "active",
  notes: "",
  referenceName: "",
  referencePhone: "",
  referenceRelation: "",
  referenceNotes: "",
};

const HRDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("employees");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState("");
  const [overview, setOverview] = useState({
    stats: {},
    employees: [],
    employeeLeaves: [],
    fsmUsers: [],
    fsmLeaves: [],
  });

  // Attendance state
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attRows, setAttRows] = useState([]);
  const [attLoading, setAttLoading] = useState(false);

  // Employee Profile & Document Upload Modal
  const [profileEmp, setProfileEmp] = useState(null);
  const [docForm, setDocForm] = useState({
    title: "",
    category: "Aadhar Card",
    fileUrl: "",
    fileName: "",
    notes: "",
  });
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Create / Edit Employee Modal
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState(null);
  const [empForm, setEmpForm] = useState(initialEmpForm);

  // Apply / Record Leave Modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    employeeId: "",
    leaveType: "Casual",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
    autoApprove: false,
  });

  // Technician Documents Preview Modal
  const [selectedTech, setSelectedTech] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrService.getOverview();
      if (res?.data?.success) {
        setOverview(res.data);
      }
    } catch (error) {
      console.error("HR Overview Error:", error);
      toast.error("Failed to load HR dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    setAttLoading(true);
    try {
      const res = await hrService.getAttendance({
        date: attDate,
        ...(selectedTeamFilter ? { team: selectedTeamFilter } : {}),
      });
      if (res?.data?.success) {
        setAttRows(res.data.rows || []);
      }
    } catch {
      toast.error("Failed to load attendance");
    } finally {
      setAttLoading(false);
    }
  }, [attDate, selectedTeamFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "attendance") {
      loadAttendance();
    }
  }, [activeTab, loadAttendance]);

  // Team Counts
  const teamBuckets = useMemo(() => {
    const emps = overview.employees || [];
    const counts = {};
    CORE_TEAMS.forEach((t) => {
      counts[t.label] = 0;
    });
    emps.forEach((e) => {
      const t = e.team || e.department || "Unassigned";
      counts[t] = (counts[t] || 0) + 1;
    });
    return Object.entries(counts).map(([teamName, count]) => ({
      teamName,
      count,
      isCore: CORE_TEAMS.some((c) => c.label === teamName),
    }));
  }, [overview.employees]);

  const filteredEmployees = useMemo(() => {
    const list = overview.employees || [];
    if (!selectedTeamFilter) return list;
    return list.filter((e) => (e.team || e.department || "Unassigned") === selectedTeamFilter);
  }, [overview.employees, selectedTeamFilter]);

  // Open full employee profile
  const openEmployeeProfile = async (emp) => {
    setProfileEmp(emp);
    try {
      const res = await employeeService.getById(emp._id);
      if (res?.data?.employee) setProfileEmp(res.data.employee);
    } catch {
      // keep summary emp
    }
  };

  // Document file reader
  const handleDocFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      return toast.error("File must be under 5MB");
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((p) => ({
        ...p,
        fileUrl: reader.result,
        fileName: file.name,
        title: p.title || file.name.replace(/\.[^/.]+$/, ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!profileEmp?._id) return;
    if (!docForm.title || !docForm.fileUrl) {
      return toast.error("Please provide a title and select a file");
    }
    try {
      setUploadingDoc(true);
      const res = await employeeService.addDocument(profileEmp._id, docForm);
      toast.success("Document uploaded");
      setProfileEmp((prev) => ({ ...prev, documents: res.data.documents || [] }));
      setDocForm({ title: "", category: "Aadhar Card", fileUrl: "", fileName: "", notes: "" });
      loadOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!profileEmp?._id || !window.confirm("Remove this document?")) return;
    try {
      const res = await employeeService.deleteDocument(profileEmp._id, docId);
      toast.success("Document removed");
      setProfileEmp((prev) => ({ ...prev, documents: res.data.documents || [] }));
      loadOverview();
    } catch {
      toast.error("Failed to remove document");
    }
  };

  // Save Employee (Create/Edit)
  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    try {
      if (!editingEmpId && !empForm.password) {
        return toast.error("Password is required for new employee login");
      }
      if (editingEmpId) {
        await employeeService.update(editingEmpId, empForm);
        toast.success("Employee updated");
      } else {
        await employeeService.create(empForm);
        toast.success("Employee created");
      }
      setShowEmpModal(false);
      loadOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save employee");
    }
  };

  const handleQuickAssignTeam = async (employeeId, team) => {
    try {
      await employeeService.assignTeam(employeeId, team);
      toast.success(`Team updated to ${team}`);
      loadOverview();
    } catch {
      toast.error("Failed to assign team");
    }
  };

  // Attendance Actions
  const handleMarkSingleAttendance = async (employeeId, status) => {
    try {
      await hrService.markAttendance({ employeeId, date: attDate, status });
      toast.success(`Marked ${status}`);
      loadAttendance();
      loadOverview();
    } catch {
      toast.error("Failed to save attendance");
    }
  };

  const handleMarkAllPresent = async () => {
    if (attRows.length === 0) return;
    try {
      await hrService.markAttendance({
        date: attDate,
        bulk: attRows.map((r) => ({
          employeeId: r.employeeId,
          date: attDate,
          status: r.status === "on-leave" ? "on-leave" : "present",
        })),
      });
      toast.success("Bulk attendance saved");
      loadAttendance();
      loadOverview();
    } catch {
      toast.error("Bulk attendance failed");
    }
  };

  // Leave Actions
  const handleCreateLeave = async (e) => {
    e.preventDefault();
    try {
      await hrService.createLeave(leaveForm);
      toast.success("Leave request recorded");
      setShowLeaveModal(false);
      loadOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save leave");
    }
  };

  const handleReviewEmployeeLeave = async (id, status) => {
    try {
      await hrService.reviewLeave(id, { status });
      toast.success(`Leave ${status}`);
      loadOverview();
    } catch {
      toast.error("Failed to update leave");
    }
  };

  const handleReviewFsmLeave = async (id, status) => {
    try {
      await hrService.reviewFsmLeave(id, { status });
      toast.success(`Technician leave ${status}`);
      loadOverview();
    } catch {
      toast.error("Failed to update technician leave");
    }
  };

  const handleReviewTechnician = async (id, status) => {
    let rejectionReason = "";
    if (status === "rejected") {
      rejectionReason = window.prompt("Enter rejection reason (optional):") || "Documents incomplete";
    }
    try {
      await hrService.reviewTechnician(id, { status, rejectionReason });
      toast.success(`Technician ${status}`);
      loadOverview();
    } catch {
      toast.error("Failed to update technician");
    }
  };

  if (loading) return <Spinner text="Loading HR Management Hub..." />;

  const s = overview.stats || {};

  // DataTable Columns
  const employeeColumns = [
    {
      key: "name",
      label: "Employee",
      accessor: (e) => e.name,
      render: (e) => (
        <div>
          <div className="font-semibold text-slate-900">{e.name}</div>
          <div className="text-xs text-slate-500">{e.email}</div>
        </div>
      ),
    },
    {
      key: "team",
      label: "Team",
      accessor: (e) => e.team || e.department || "Unassigned",
      render: (e) => (
        <select
          value={e.team || ""}
          onClick={(ev) => ev.stopPropagation()}
          onChange={(ev) => handleQuickAssignTeam(e._id, ev.target.value)}
          className="border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium bg-white text-slate-700"
        >
          <option value="">Unassigned</option>
          {ALL_TEAM_NAMES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
          <option value="Other">Other</option>
        </select>
      ),
    },
    {
      key: "role",
      label: "Role / Region",
      accessor: (e) => `${e.role || ""} ${e.region || ""}`.trim(),
      render: (e) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{e.role || "—"}</div>
          <div className="text-slate-500">{e.region || "—"}</div>
        </div>
      ),
    },
    {
      key: "referenceName",
      label: "HR Reference",
      accessor: (e) => e.referenceName || "—",
      render: (e) =>
        e.referenceName ? (
          <div className="text-xs">
            <div className="font-medium text-slate-800">{e.referenceName}</div>
            <div className="text-slate-500">
              {[e.referenceRelation, e.referencePhone].filter(Boolean).join(" • ")}
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: "documents",
      label: "Docs",
      align: "center",
      accessor: (e) => (e.documents || []).length,
      render: (e) => (
        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
          {(e.documents || []).length}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      accessor: (e) => e.status,
      render: (e) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
            e.status === "active"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : e.status === "on-leave"
              ? "bg-amber-50 text-amber-700 border border-amber-200"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {e.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Profile & Actions",
      filterable: false,
      sortable: false,
      align: "right",
      render: (e) => (
        <div className="inline-flex gap-1.5" onClick={(ev) => ev.stopPropagation()}>
          <button
            type="button"
            onClick={() => openEmployeeProfile(e)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100"
          >
            <FiEye size={12} /> Profile & Docs
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingEmpId(e._id);
              setEmpForm({
                name: e.name || "",
                email: e.email || "",
                password: "",
                phone: e.phone || "",
                role: e.role || "",
                team: e.team || "Sales Team",
                region: e.region || "",
                status: e.status || "active",
                notes: e.notes || "",
                referenceName: e.referenceName || "",
                referencePhone: e.referencePhone || "",
                referenceRelation: e.referenceRelation || "",
                referenceNotes: e.referenceNotes || "",
              });
              setShowEmpModal(true);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Edit
          </button>
        </div>
      ),
    },
  ];

  const attendanceColumns = [
    {
      key: "name",
      label: "Employee",
      accessor: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.name}</div>
          <div className="text-xs text-slate-500">{r.email}</div>
        </div>
      ),
    },
    { key: "team", label: "Team", accessor: (r) => r.team },
    { key: "role", label: "Role", accessor: (r) => r.role },
    {
      key: "status",
      label: "Attendance Status",
      accessor: (r) => r.status,
      render: (r) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
            r.status === "present"
              ? "bg-emerald-50 text-emerald-700"
              : r.status === "absent"
              ? "bg-rose-50 text-rose-700"
              : r.status === "on-leave"
              ? "bg-amber-50 text-amber-700"
              : r.status === "remote" || r.status === "half-day"
              ? "bg-blue-50 text-blue-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: "mark",
      label: "Mark Attendance",
      filterable: false,
      sortable: false,
      align: "right",
      render: (r) => (
        <div className="inline-flex flex-wrap gap-1 justify-end">
          {["present", "half-day", "remote", "absent", "on-leave"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleMarkSingleAttendance(r.employeeId, st)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize border transition ${
                r.status === st
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      ),
    },
  ];

  const empLeaveColumns = [
    {
      key: "employee",
      label: "Employee",
      accessor: (l) => l.employee?.name || "Employee",
      render: (l) => (
        <div>
          <div className="font-semibold text-slate-900">{l.employee?.name || "Employee"}</div>
          <div className="text-xs text-slate-500">{l.team || l.employee?.team || "—"}</div>
        </div>
      ),
    },
    { key: "leaveType", label: "Type", accessor: (l) => l.leaveType },
    {
      key: "dates",
      label: "Leave Dates",
      accessor: (l) =>
        `${new Date(l.startDate).toLocaleDateString("en-IN")} - ${new Date(l.endDate).toLocaleDateString("en-IN")}`,
    },
    { key: "reason", label: "Reason", accessor: (l) => l.reason || "—" },
    {
      key: "status",
      label: "Status",
      accessor: (l) => l.status,
      render: (l) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
            l.status === "approved"
              ? "bg-emerald-50 text-emerald-700"
              : l.status === "rejected"
              ? "bg-rose-50 text-rose-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {l.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "HR Decision",
      filterable: false,
      sortable: false,
      align: "right",
      render: (l) =>
        l.status === "pending" ? (
          <div className="inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => handleReviewEmployeeLeave(l._id, "approved")}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => handleReviewEmployeeLeave(l._id, "rejected")}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              Reject
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">
            {l.reviewedBy?.name ? `By ${l.reviewedBy.name}` : "Reviewed"}
          </span>
        ),
    },
  ];

  const fsmLeaveColumns = [
    {
      key: "fsmUser",
      label: "Field Technician",
      accessor: (l) => l.fsmUser?.fullName || "Technician",
      render: (l) => (
        <div>
          <div className="font-semibold text-slate-900">{l.fsmUser?.fullName || "Technician"}</div>
          <div className="text-xs text-slate-500">{l.fsmUser?.phone || l.fsmUser?.email}</div>
        </div>
      ),
    },
    {
      key: "range",
      label: "Leave Dates",
      accessor: (l) =>
        `${new Date(l.fromDate).toLocaleDateString("en-IN")} - ${new Date(l.toDate).toLocaleDateString("en-IN")}`,
    },
    { key: "reason", label: "Reason", accessor: (l) => l.reason || "—" },
    {
      key: "status",
      label: "Status",
      accessor: (l) => l.status,
      render: (l) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
            l.status === "active"
              ? "bg-amber-50 text-amber-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {l.status}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      filterable: false,
      sortable: false,
      align: "right",
      render: (l) =>
        l.status === "active" ? (
          <button
            type="button"
            onClick={() => handleReviewFsmLeave(l._id, "cancelled")}
            className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
          >
            Cancel Leave
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleReviewFsmLeave(l._id, "active")}
            className="px-2.5 py-1 rounded-lg border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-50"
          >
            Restore
          </button>
        ),
    },
  ];

  const technicianColumns = [
    {
      key: "fullName",
      label: "Technician",
      accessor: (t) => t.fullName,
      render: (t) => (
        <div>
          <div className="font-semibold text-slate-900">{t.fullName}</div>
          <div className="text-xs text-slate-500">{t.email} • {t.phone}</div>
        </div>
      ),
    },
    {
      key: "documentsSubmitted",
      label: "Documents",
      accessor: (t) => (t.documentsSubmitted ? "Submitted" : "Pending"),
      render: (t) => (
        <button
          type="button"
          onClick={() => setSelectedTech(t)}
          className="text-xs font-semibold text-indigo-600 hover:underline"
        >
          {t.documentsSubmitted ? "View Docs" : "Check Docs"}
        </button>
      ),
    },
    {
      key: "status",
      label: "Status",
      accessor: (t) => t.status,
      render: (t) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
            t.status === "approved"
              ? "bg-emerald-50 text-emerald-700"
              : t.status === "rejected"
              ? "bg-rose-50 text-rose-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {t.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "HR Approval",
      filterable: false,
      sortable: false,
      align: "right",
      render: (t) => (
        <div className="inline-flex gap-1.5">
          {t.status !== "approved" && (
            <button
              type="button"
              onClick={() => handleReviewTechnician(t._id, "approved")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <FiCheckCircle size={12} /> Approve
            </button>
          )}
          {t.status !== "rejected" && (
            <button
              type="button"
              onClick={() => handleReviewTechnician(t._id, "rejected")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              <FiXCircle size={12} /> Reject
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-2 sm:p-4">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FiUsers size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">HR Management Hub</h1>
            <p className="text-sm text-slate-500">
              Manage Teams, Employee Profiles & Documents, Attendance, Leaves & Technician Approvals — all inside HR.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingEmpId(null);
              setEmpForm(initialEmpForm);
              setShowEmpModal(true);
            }}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 whitespace-nowrap"
          >
            <FiPlus size={15} /> Add Employee
          </button>
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 whitespace-nowrap"
          >
            <FiRefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {/* INTERACTIVE KPI CARDS (Switch HR Tabs Inline — Zero External Routing) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("employees")}
          className={`rounded-2xl border p-5 text-left bg-white shadow-sm transition ${
            activeTab === "employees" ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Total Employees</span>
            <FiUsers className="text-blue-600" size={20} />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">{s.totalEmployees || 0}</div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">
            {s.activeEmployees || 0} Active • {s.onLeaveEmployees || 0} On Leave
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("attendance")}
          className={`rounded-2xl border p-5 text-left bg-white shadow-sm transition ${
            activeTab === "attendance" ? "border-emerald-500 ring-2 ring-emerald-100" : "border-slate-200 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Present Today</span>
            <FiClock className="text-emerald-600" size={20} />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">{s.presentToday || 0}</div>
          <div className="mt-1 text-xs text-emerald-700 font-medium">
            Manage daily attendance →
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("leaves")}
          className={`rounded-2xl border p-5 text-left bg-white shadow-sm transition ${
            activeTab === "leaves" ? "border-orange-500 ring-2 ring-orange-100" : "border-slate-200 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Leave Requests</span>
            <FiCalendar className="text-orange-600" size={20} />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {(s.pendingEmployeeLeaves || 0) + (s.activeFsmLeaves || 0)}
          </div>
          <div className="mt-1 text-xs text-orange-600 font-medium">
            {s.pendingEmployeeLeaves || 0} Employee • {s.activeFsmLeaves || 0} Tech Active
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("technicians")}
          className={`rounded-2xl border p-5 text-left bg-white shadow-sm transition ${
            activeTab === "technicians" ? "border-purple-500 ring-2 ring-purple-100" : "border-slate-200 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Technician Requests</span>
            <FiTool className="text-purple-600" size={20} />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">{s.pendingTechnicians || 0}</div>
          <div className="mt-1 text-xs text-purple-600 font-medium">
            {s.totalTechnicians || 0} Total Registered Techs
          </div>
        </button>
      </div>

      {/* SECTION NAVIGATION TABS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-sm flex flex-wrap gap-2">
        {HR_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === t.key
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TEAMS & EMPLOYEE DIRECTORY */}
      {activeTab === "employees" && (
        <div className="space-y-5">
          {/* Separate Team Cards */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                Separate Team Structure (Click a team to filter employees)
              </h2>
              {selectedTeamFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedTeamFilter("")}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Show All Teams
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              <button
                type="button"
                onClick={() => setSelectedTeamFilter("")}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedTeamFilter === ""
                    ? "border-blue-600 bg-blue-50/70"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="text-xs font-bold text-slate-800">All Teams</div>
                <div className="mt-1 text-2xl font-extrabold text-blue-600">
                  {(overview.employees || []).length}
                </div>
              </button>

              {teamBuckets.map((tb) => (
                <button
                  key={tb.teamName}
                  type="button"
                  onClick={() => setSelectedTeamFilter(tb.teamName)}
                  className={`rounded-xl border p-3 text-left transition ${
                    selectedTeamFilter === tb.teamName
                      ? "border-blue-600 bg-blue-50/70"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-800 truncate">{tb.teamName}</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{tb.count}</div>
                  <div className="text-[11px] text-slate-500">Employees</div>
                </button>
              ))}
            </div>
          </div>

          <DataTable
            columns={employeeColumns}
            data={filteredEmployees}
            emptyMessage="No employees found in this team"
            searchPlaceholder="Search employee name, email, role, or HR reference..."
            onRowClick={openEmployeeProfile}
          />
        </div>
      )}

      {/* TAB 2: ATTENDANCE MANAGEMENT */}
      {activeTab === "attendance" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Attendance Date
                </label>
                <input
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="border border-slate-200 rounded-xl px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Filter by Team
                </label>
                <select
                  value={selectedTeamFilter}
                  onChange={(e) => setSelectedTeamFilter(e.target.value)}
                  className="border border-slate-200 rounded-xl px-3 py-1.5 text-sm bg-white"
                >
                  <option value="">All Teams</option>
                  {ALL_TEAM_NAMES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              Mark All Present for {attDate}
            </button>
          </div>

          <DataTable
            columns={attendanceColumns}
            data={attRows}
            loading={attLoading}
            emptyMessage="No employees available for attendance"
            searchPlaceholder="Search employee or team attendance..."
          />
        </div>
      )}

      {/* TAB 3: LEAVE APPROVALS (EMPLOYEES & TECHNICIANS) */}
      {activeTab === "leaves" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Employee Leave Requests</h2>
              <p className="text-xs text-slate-500">Approve or reject employee leaves directly here</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLeaveForm((p) => ({
                  ...p,
                  employeeId: overview.employees?.[0]?._id || "",
                }));
                setShowLeaveModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <FiPlus size={14} /> Record / Apply Leave
            </button>
          </div>

          <DataTable
            columns={empLeaveColumns}
            data={overview.employeeLeaves || []}
            emptyMessage="No employee leave requests recorded yet"
            searchPlaceholder="Search employee leave requests..."
          />

          <div className="space-y-2 pt-2">
            <h2 className="text-base font-bold text-slate-900">Field Technician Leaves</h2>
            <DataTable
              columns={fsmLeaveColumns}
              data={overview.fsmLeaves || []}
              emptyMessage="No field technician leave requests"
              searchPlaceholder="Search technician leaves..."
            />
          </div>
        </div>
      )}

      {/* TAB 4: TECHNICIAN ONBOARDING REQUESTS (IN-PLACE) */}
      {activeTab === "technicians" && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Field Technician Onboarding & Verification
          </h2>
          <DataTable
            columns={technicianColumns}
            data={overview.fsmUsers || []}
            emptyMessage="No field technician registrations found"
            searchPlaceholder="Search technicians by name, email, phone..."
          />
        </div>
      )}

      {/* ================= EMPLOYEE PROFILE & DOCUMENTS MODAL ================= */}
      <Modal
        isOpen={Boolean(profileEmp)}
        onClose={() => setProfileEmp(null)}
        title={profileEmp ? `Employee Profile — ${profileEmp.name}` : "Employee Profile"}
        size="xl"
      >
        {profileEmp && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">
                  Employee Details
                </div>
                <div className="space-y-1">
                  <div><b>Name:</b> {profileEmp.name}</div>
                  <div><b>Email:</b> {profileEmp.email}</div>
                  <div><b>Phone:</b> {profileEmp.phone || "—"}</div>
                  <div><b>Team:</b> {profileEmp.team || "Unassigned"}</div>
                  <div><b>Role:</b> {profileEmp.role}</div>
                  <div><b>Region:</b> {profileEmp.region || "—"}</div>
                  <div><b>Status:</b> <span className="capitalize font-semibold">{profileEmp.status}</span></div>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">
                  HR Reference & Notes
                </div>
                <div className="space-y-1">
                  <div><b>Reference Name:</b> {profileEmp.referenceName || "—"}</div>
                  <div><b>Reference Phone:</b> {profileEmp.referencePhone || "—"}</div>
                  <div><b>Relation:</b> {profileEmp.referenceRelation || "—"}</div>
                  <div><b>Ref Notes:</b> {profileEmp.referenceNotes || "—"}</div>
                  <div><b>Employee Notes:</b> {profileEmp.notes || "—"}</div>
                </div>
              </div>
            </div>

            {/* Documents List */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FiFileText /> Uploaded Documents ({(profileEmp.documents || []).length})
              </h3>

              {(profileEmp.documents || []).length === 0 ? (
                <p className="text-xs text-slate-400">No documents uploaded for this employee yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profileEmp.documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center justify-between border border-slate-200 rounded-xl p-3 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">{doc.title}</div>
                        <div className="text-xs text-slate-500">
                          {doc.category} • {new Date(doc.uploadedAt).toLocaleDateString("en-IN")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={doc.fileUrl}
                          download={doc.fileName || doc.title}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                        >
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc._id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upload New Document Form */}
            <form
              onSubmit={handleUploadDoc}
              className="border border-dashed border-blue-200 bg-blue-50/40 rounded-xl p-4 space-y-3"
            >
              <div className="text-xs font-bold uppercase text-blue-800 flex items-center gap-1.5">
                <FiUpload /> Upload New Document
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Document Title (e.g. Aadhar Front)"
                  value={docForm.title}
                  onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
                <select
                  value={docForm.category}
                  onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
                >
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={handleDocFileChange}
                  className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <input
                  placeholder="Optional notes..."
                  value={docForm.notes}
                  onChange={(e) => setDocForm((p) => ({ ...p, notes: e.target.value }))}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                />
                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60"
                >
                  {uploadingDoc ? "Uploading..." : "Upload Document"}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= ADD / EDIT EMPLOYEE MODAL ================= */}
      <Modal
        isOpen={showEmpModal}
        onClose={() => setShowEmpModal(false)}
        title={editingEmpId ? "Edit Employee" : "Add New Employee"}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEmpModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hr-emp-form"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              {editingEmpId ? "Update Employee" : "Save Employee"}
            </button>
          </div>
        }
      >
        <form id="hr-emp-form" onSubmit={handleSaveEmployee} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
              <input
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.name}
                onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
              <input
                type="email"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.email}
                onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {editingEmpId ? "New Password (optional)" : "Login Password *"}
              </label>
              <input
                type="text"
                required={!editingEmpId}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.password}
                onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.phone}
                onChange={(e) => setEmpForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Assigned Team *</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                value={empForm.team}
                onChange={(e) => setEmpForm((p) => ({ ...p, team: e.target.value }))}
              >
                {ALL_TEAM_NAMES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Designation / Role *</label>
              <input
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.role}
                onChange={(e) => setEmpForm((p) => ({ ...p, role: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Region</label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={empForm.region}
                onChange={(e) => setEmpForm((p) => ({ ...p, region: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                value={empForm.status}
                onChange={(e) => setEmpForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="active">active</option>
                <option value="on-leave">on-leave</option>
                <option value="inactive">inactive</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 text-xs font-bold uppercase text-slate-500">
              HR Reference Information
            </div>
            <input
              placeholder="Reference Name"
              className="border border-slate-300 rounded-lg px-3 py-2 bg-white text-xs"
              value={empForm.referenceName}
              onChange={(e) => setEmpForm((p) => ({ ...p, referenceName: e.target.value }))}
            />
            <input
              placeholder="Reference Phone"
              className="border border-slate-300 rounded-lg px-3 py-2 bg-white text-xs"
              value={empForm.referencePhone}
              onChange={(e) => setEmpForm((p) => ({ ...p, referencePhone: e.target.value }))}
            />
            <input
              placeholder="Relation (e.g. Internal Employee)"
              className="border border-slate-300 rounded-lg px-3 py-2 bg-white text-xs"
              value={empForm.referenceRelation}
              onChange={(e) => setEmpForm((p) => ({ ...p, referenceRelation: e.target.value }))}
            />
            <input
              placeholder="Reference Notes"
              className="border border-slate-300 rounded-lg px-3 py-2 bg-white text-xs"
              value={empForm.referenceNotes}
              onChange={(e) => setEmpForm((p) => ({ ...p, referenceNotes: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      {/* ================= APPLY / RECORD EMPLOYEE LEAVE MODAL ================= */}
      <Modal
        isOpen={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        title="Record / Apply Employee Leave"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLeaveModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hr-leave-form"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              Save Leave
            </button>
          </div>
        }
      >
        <form id="hr-leave-form" onSubmit={handleCreateLeave} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Employee *</label>
            <select
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              value={leaveForm.employeeId}
              onChange={(e) => setLeaveForm((p) => ({ ...p, employeeId: e.target.value }))}
            >
              <option value="">Select Employee</option>
              {(overview.employees || []).map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name} ({e.team || "Unassigned"})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Leave Type</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))}
              >
                {["Casual", "Sick", "Earned", "Unpaid", "Other"].map((lt) => (
                  <option key={lt} value={lt}>{lt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason</label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={leaveForm.autoApprove}
              onChange={(e) => setLeaveForm((p) => ({ ...p, autoApprove: e.target.checked }))}
            />
            Approve immediately & mark attendance as On-Leave
          </label>
        </form>
      </Modal>

      {/* ================= TECHNICIAN DOCUMENTS MODAL ================= */}
      <Modal
        isOpen={Boolean(selectedTech)}
        onClose={() => setSelectedTech(null)}
        title={selectedTech ? `Technician Verification — ${selectedTech.fullName}` : "Technician"}
        size="lg"
      >
        {selectedTech && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div><b>Phone:</b> {selectedTech.phone}</div>
              <div><b>Email:</b> {selectedTech.email}</div>
              <div><b>Bank Holder:</b> {selectedTech.accountHolderName || "—"}</div>
              <div><b>Account / IFSC:</b> {selectedTech.accountNumber || "—"} / {selectedTech.ifscCode || "—"}</div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(selectedTech.documents || {}).map(([docKey, docVal]) => {
                const url = typeof docVal === "string" ? docVal : docVal?.url;
                if (!url) return null;
                return (
                  <a
                    key={docKey}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-slate-200 rounded-xl p-2.5 text-center hover:border-indigo-400 bg-white"
                  >
                    <div className="text-xs font-semibold capitalize text-indigo-700">{docKey}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Open Document →</div>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default HRDashboard;
