import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiUserCheck,
  FiActivity,
  FiRefreshCw,
} from "react-icons/fi";
import toast from "react-hot-toast";
import DataTable from "../components/common/DataTable";
import { analyticsService } from "../services/analyticsService";

const WORK_STATUS_FILTERS = [
  { key: "all", label: "All Work" },
  { key: "scheduled", label: "Scheduled Work" },
  { key: "pending", label: "Pending Work" },
  { key: "overdue", label: "Overdue Work" },
  { key: "assigned", label: "Assigned Work" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed Work" },
];

const ServiceTeamDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [workStatus, setWorkStatus] = useState("all");
  const [filters, setFilters] = useState({
    team: "",
    employeeId: "",
    serviceType: "",
    priority: "",
    startDate: "",
    endDate: "",
  });

  const [data, setData] = useState({
    summary: {
      total: 0,
      scheduled: 0,
      pending: 0,
      overdue: 0,
      completed: 0,
      assigned: 0,
      inProgress: 0,
      cancelled: 0,
    },
    teamPerformance: [],
    technicianPerformance: [],
    workItems: [],
    filterOptions: { teams: [], employees: [], serviceTypes: [] },
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsService.getServiceDashboard({
        workStatus,
        ...(filters.team ? { team: filters.team } : {}),
        ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
        ...(filters.serviceType ? { serviceType: filters.serviceType } : {}),
        ...(filters.priority ? { priority: filters.priority } : {}),
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
        ...(filters.endDate ? { endDate: filters.endDate } : {}),
      });

      if (res?.data?.success) {
        setData(res.data);
      }
    } catch (error) {
      console.error("Service Dashboard Error:", error);
      toast.error("Failed to load service operations");
    } finally {
      setLoading(false);
    }
  }, [workStatus, filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const s = data.summary || {};

  const workCards = [
    { key: "scheduled", label: "Scheduled Work", value: s.scheduled || 0, icon: FiCalendar, style: "bg-blue-50 text-blue-700 border-blue-200" },
    { key: "pending", label: "Pending Work", value: s.pending || 0, icon: FiClock, style: "bg-amber-50 text-amber-700 border-amber-200" },
    { key: "overdue", label: "Overdue Work", value: s.overdue || 0, icon: FiAlertTriangle, style: "bg-rose-50 text-rose-700 border-rose-200" },
    { key: "assigned", label: "Assigned Work", value: s.assigned || 0, icon: FiUserCheck, style: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    { key: "in_progress", label: "In Progress", value: s.inProgress || 0, icon: FiActivity, style: "bg-violet-50 text-violet-700 border-violet-200" },
    { key: "completed", label: "Completed Work", value: s.completed || 0, icon: FiCheckCircle, style: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  ];

  const teamColumns = [
    { key: "team", label: "Team", accessor: (r) => r.team, render: (r) => <span className="font-bold text-slate-800">{r.team}</span> },
    { key: "assigned", label: "Assigned", align: "center", accessor: (r) => Number(r.assigned || 0) },
    { key: "completed", label: "Completed", align: "center", accessor: (r) => Number(r.completed || 0), render: (r) => <span className="font-semibold text-emerald-700">{r.completed}</span> },
    { key: "pending", label: "Pending", align: "center", accessor: (r) => Number(r.pending + r.scheduled + r.inProgress || 0), render: (r) => <span className="font-semibold text-amber-600">{r.pending + r.scheduled + r.inProgress}</span> },
    { key: "overdue", label: "Overdue", align: "center", accessor: (r) => Number(r.overdue || 0), render: (r) => <span className="font-semibold text-rose-600">{r.overdue}</span> },
    { key: "completionRate", label: "Rate", align: "right", accessor: (r) => Number(r.completionRate || 0), render: (r) => <span className="font-bold text-slate-900">{r.completionRate}%</span> },
  ];

  const techColumns = [
    {
      key: "name",
      label: "Technician / Employee",
      accessor: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-bold text-slate-800">{r.name}</div>
          <div className="text-[11px] text-slate-500">{r.team}</div>
        </div>
      ),
    },
    { key: "assigned", label: "Assigned", align: "center", accessor: (r) => Number(r.assigned || 0) },
    { key: "completed", label: "Completed", align: "center", accessor: (r) => Number(r.completed || 0), render: (r) => <span className="font-semibold text-emerald-700">{r.completed}</span> },
    { key: "overdue", label: "Overdue", align: "center", accessor: (r) => Number(r.overdue || 0), render: (r) => <span className="font-semibold text-rose-600">{r.overdue}</span> },
    { key: "completionRate", label: "Rate", align: "right", accessor: (r) => Number(r.completionRate || 0), render: (r) => <span className="font-bold text-slate-900">{r.completionRate}%</span> },
  ];

  const workColumns = [
    {
      key: "title",
      label: "Service / Title",
      accessor: (r) => r.title,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.title}</div>
          <div className="text-xs text-slate-500">
            {r.serviceType} • {r.source === "fsm_job" ? "Field Job" : "Service Request"}
          </div>
        </div>
      ),
    },
    {
      key: "customerName",
      label: "Customer",
      accessor: (r) => r.customerName,
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{r.customerName}</div>
          <div className="text-slate-500">{r.customerPhone || r.customerEmail}</div>
        </div>
      ),
    },
    {
      key: "assigneeName",
      label: "Team & Assignee",
      accessor: (r) => `${r.assigneeName} ${r.team}`.trim(),
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{r.assigneeName}</div>
          <div className="text-slate-500">{r.team}</div>
        </div>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      accessor: (r) => r.priority,
      render: (r) => (
        <span
          className={`px-2 py-0.5 rounded text-xs font-semibold capitalize ${
            ["urgent", "critical", "high"].includes(r.priority)
              ? "bg-rose-50 text-rose-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {r.priority}
        </span>
      ),
    },
    {
      key: "scheduledDate",
      label: "Scheduled Date",
      accessor: (r) =>
        r.scheduledDate ? new Date(r.scheduledDate).toLocaleDateString("en-IN") : "—",
    },
    {
      key: "workStatus",
      label: "Work Status",
      accessor: (r) => r.workStatus.replace("_", " "),
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-emerald-50 text-emerald-700 border border-emerald-200">
          {r.workStatus.replace("_", " ")}
        </span>
      ),
    },
  ];

  return (
    <div className="min-h-full bg-[#f6f8fc] p-4 md:p-6 lg:p-7 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
            <span>Dashboard</span>
            <span>/</span>
            <span className="text-emerald-600">Service Management</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-800">
            Service <span className="text-emerald-600">Operations & Performance</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Team-wise & technician performance, real-time work queues, and column filters across service requests & field jobs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/service-management"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Service Requests
          </Link>
          <Link
            to="/fsm-jobs"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Assign Field Jobs
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap"
          >
            <FiRefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* CLICKABLE WORK-STATUS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {workCards.map((card) => {
          const Icon = card.icon;
          const active = workStatus === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setWorkStatus(card.key)}
              className={`rounded-2xl border p-4 text-left transition min-w-0 ${card.style} ${
                active ? "ring-2 ring-emerald-500 shadow-md" : "hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase truncate">{card.label}</span>
                <Icon size={16} className="shrink-0" />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums">{card.value}</div>
            </button>
          );
        })}
      </div>

      {/* WORK-WISE FILTERS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-2">
          {WORK_STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setWorkStatus(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                workStatus === f.key
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t border-slate-100">
          <select
            value={filters.team}
            onChange={(e) => setFilters((p) => ({ ...p, team: e.target.value }))}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none text-slate-700"
          >
            <option value="">All Teams</option>
            {(data.filterOptions?.teams || []).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={filters.employeeId}
            onChange={(e) => setFilters((p) => ({ ...p, employeeId: e.target.value }))}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none text-slate-700"
          >
            <option value="">All Employees / Technicians</option>
            {(data.filterOptions?.employees || []).map((emp) => (
              <option key={`${emp.id}-${emp.name}`} value={emp.id}>{emp.name}</option>
            ))}
          </select>

          <select
            value={filters.serviceType}
            onChange={(e) => setFilters((p) => ({ ...p, serviceType: e.target.value }))}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none text-slate-700"
          >
            <option value="">All Service Types</option>
            {(data.filterOptions?.serviceTypes || []).map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <select
            value={filters.priority}
            onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none text-slate-700"
          >
            <option value="">All Priorities</option>
            {["low", "medium", "high", "urgent", "critical"].map((pr) => (
              <option key={pr} value={pr}>{pr}</option>
            ))}
          </select>

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            className="border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none text-slate-700"
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none text-slate-700"
            />
            <button
              type="button"
              onClick={() => {
                setWorkStatus("all");
                setFilters({ team: "", employeeId: "", serviceType: "", priority: "", startDate: "", endDate: "" });
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* TEAM-WISE & TECHNICIAN PERFORMANCE DATATABLES */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">Team-wise Service Performance</h2>
          <DataTable
            columns={teamColumns}
            data={data.teamPerformance || []}
            loading={loading}
            emptyMessage="No team service records yet"
            searchPlaceholder="Filter teams..."
          />
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">Technician / Employee Performance</h2>
          <DataTable
            columns={techColumns}
            data={data.technicianPerformance || []}
            loading={loading}
            emptyMessage="No assigned technician work yet"
            searchPlaceholder="Filter technicians..."
          />
        </div>
      </div>

      {/* SERVICE WORK QUEUE DATATABLE */}
      <div className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          Service Work Queue ({data.workItems.length})
        </h2>
        <DataTable
          columns={workColumns}
          data={data.workItems || []}
          loading={loading}
          emptyMessage="No service work items match the selected filters"
          searchPlaceholder="Filter work queue by service, customer, team, or status..."
        />
      </div>
    </div>
  );
};

export default ServiceTeamDashboard;
