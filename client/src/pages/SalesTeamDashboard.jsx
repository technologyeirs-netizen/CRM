import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  FiUsers,
  FiCalendar,
  FiMessageSquare,
  FiTrendingUp,
  FiPhoneCall,
  FiCheckCircle,
  FiAlertCircle,
  FiClock,
  FiAward,
  FiRefreshCw,
} from "react-icons/fi";
import toast from "react-hot-toast";
import DataTable from "../components/common/DataTable";
import { analyticsService } from "../services/analyticsService";

const fmtINR = (v) => `₹${Math.round(Number(v || 0)).toLocaleString("en-IN")}`;

const VIEW_TABS = [
  { key: "overview", label: "Sales Summary", desc: "Pipeline & activity snapshot" },
  { key: "completed_deals", label: "Won & Completed Deals", desc: "Closed deals & paid invoices" },
  { key: "performance", label: "Team & Rep Leaderboard", desc: "Calls, tasks & revenue by rep" },
  { key: "scheduled", label: "Scheduled Work", desc: "Upcoming planned follow-ups" },
  { key: "pending", label: "Pending Work", desc: "Open tasks needing action" },
  { key: "overdue", label: "Overdue Work", desc: "Past-due items needing attention" },
  { key: "completed", label: "Completed Work", desc: "Finished calls & follow-ups" },
];

const SalesTeamDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState("overview");
  const [filters, setFilters] = useState({
    team: "",
    employeeId: "",
    startDate: "",
    endDate: "",
  });

  const [data, setData] = useState({
    summary: {
      totalClients: 0,
      totalDeals: 0,
      completedDealsCount: 0,
      completedDealsValue: 0,
      activePipelineCount: 0,
      activePipelineValue: 0,
      totalQuotations: 0,
      convertedQuotations: 0,
      totalInvoices: 0,
      paidInvoicesAmount: 0,
      totalRevenue: 0,
      callsMade: 0,
      followUps: { scheduled: 0, overdue: 0, completed: 0, pending: 0, total: 0 },
      interactions: { total: 0, calls: 0, open: 0, resolved: 0, escalated: 0 },
    },
    completedDeals: [],
    teamPerformance: [],
    employeePerformance: [],
    statusRecords: [],
    filterOptions: { teams: [], employees: [] },
  });

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam = ["scheduled", "overdue", "completed", "pending"].includes(
        activeView
      )
        ? activeView
        : "";

      const res = await analyticsService.getSalesDashboard({
        ...(filters.team ? { team: filters.team } : {}),
        ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
        ...(filters.endDate ? { endDate: filters.endDate } : {}),
        ...(statusParam ? { status: statusParam } : {}),
      });

      if (res?.data?.success) {
        setData(res.data);
      }
    } catch (error) {
      console.error("Sales Team Dashboard Error:", error);
      toast.error("Failed to load sales analytics");
    } finally {
      setLoading(false);
    }
  }, [filters, activeView]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const s = data.summary || {};
  const fu = s.followUps || {};

  const statusCards = [
    {
      key: "scheduled",
      label: "Scheduled Follow-Ups",
      count: fu.scheduled || 0,
      icon: FiCalendar,
      color: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      key: "pending",
      label: "Pending Tasks",
      count: fu.pending || 0,
      icon: FiClock,
      color: "bg-amber-50 text-amber-700 border-amber-200",
    },
    {
      key: "overdue",
      label: "Overdue Follow-Ups",
      count: fu.overdue || 0,
      icon: FiAlertCircle,
      color: "bg-rose-50 text-rose-700 border-rose-200",
    },
    {
      key: "completed",
      label: "Completed Work",
      count: fu.completed || 0,
      icon: FiCheckCircle,
      color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
  ];

  const completedDealColumns = [
    {
      key: "title",
      label: "Deal / Invoice",
      accessor: (r) => r.title,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.title}</div>
          <div className="text-[11px] text-slate-500">{r.sourceType}</div>
        </div>
      ),
    },
    {
      key: "customerName",
      label: "Customer",
      accessor: (r) => r.customerName,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-800">{r.customerName}</div>
          {r.company && <div className="text-xs text-slate-500">{r.company}</div>}
        </div>
      ),
    },
    {
      key: "salespersonName",
      label: "Handled By",
      accessor: (r) => r.salespersonName,
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{r.salespersonName}</div>
          <div className="text-slate-500">{r.team}</div>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Deal Value",
      accessor: (r) => Number(r.amount || 0),
      render: (r) => (
        <span className="font-bold text-emerald-700 tabular-nums">{fmtINR(r.amount)}</span>
      ),
    },
    {
      key: "completionDate",
      label: "Closed On",
      accessor: (r) =>
        r.completionDate
          ? new Date(r.completionDate).toLocaleDateString("en-IN")
          : "—",
    },
    {
      key: "status",
      label: "Status",
      accessor: (r) => r.status,
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {r.status}
        </span>
      ),
    },
  ];

  const teamPerfColumns = [
    {
      key: "team",
      label: "Team",
      accessor: (r) => r.team,
      render: (r) => <span className="font-bold text-slate-800">{r.team}</span>,
    },
    {
      key: "callsMade",
      label: "Calls Made",
      align: "center",
      accessor: (r) => Number(r.callsMade || 0),
    },
    {
      key: "workCompleted",
      label: "Tasks Done",
      align: "center",
      accessor: (r) => Number(r.workCompleted || 0),
      render: (r) => (
        <span className="font-semibold text-emerald-700">{r.workCompleted}</span>
      ),
    },
    {
      key: "dealsCompleted",
      label: "Deals Won",
      align: "center",
      accessor: (r) => Number(r.dealsCompleted || 0),
      render: (r) => (
        <span className="font-semibold text-indigo-700">{r.dealsCompleted}</span>
      ),
    },
    {
      key: "revenueGenerated",
      label: "Revenue",
      align: "right",
      accessor: (r) => Number(r.revenueGenerated || r.dealsValue || 0),
      render: (r) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {fmtINR(r.revenueGenerated || r.dealsValue)}
        </span>
      ),
    },
  ];

  const empPerfColumns = [
    {
      key: "name",
      label: "Team Member",
      accessor: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-bold text-slate-800">{r.name}</div>
          <div className="text-[11px] text-slate-500">{r.team}</div>
        </div>
      ),
    },
    {
      key: "callsMade",
      label: "Calls",
      align: "center",
      accessor: (r) => Number(r.callsMade || 0),
    },
    {
      key: "workCompleted",
      label: "Done",
      align: "center",
      accessor: (r) => Number(r.workCompleted || 0),
      render: (r) => (
        <span className="font-semibold text-emerald-700">{r.workCompleted}</span>
      ),
    },
    {
      key: "followUpsPending",
      label: "Pending",
      align: "center",
      accessor: (r) => Number(r.followUpsPending || 0),
      render: (r) => (
        <span className="font-semibold text-amber-600">{r.followUpsPending}</span>
      ),
    },
    {
      key: "revenueGenerated",
      label: "Deals & Revenue",
      align: "right",
      accessor: (r) => Number(r.revenueGenerated || r.dealsValue || 0),
      render: (r) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          {r.dealsCompleted} deals • {fmtINR(r.revenueGenerated || r.dealsValue)}
        </span>
      ),
    },
  ];

  const statusRecordColumns = [
    {
      key: "recordType",
      label: "Type",
      accessor: (r) => r.recordType,
      render: (r) => (
        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-50 text-indigo-700">
          {r.recordType}
        </span>
      ),
    },
    {
      key: "title",
      label: "Task / Subject",
      accessor: (r) => r.title,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.title}</div>
          {r.label && <div className="text-[11px] text-slate-500">{r.label}</div>}
        </div>
      ),
    },
    {
      key: "clientName",
      label: "Customer",
      accessor: (r) => r.clientName,
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{r.clientName}</div>
          <div className="text-slate-500">{r.clientPhone}</div>
        </div>
      ),
    },
    {
      key: "assigneeName",
      label: "Assigned Rep",
      accessor: (r) => r.assigneeName,
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{r.assigneeName}</div>
          <div className="text-slate-500">{r.team}</div>
        </div>
      ),
    },
    {
      key: "dueDate",
      label: "Due Date",
      accessor: (r) =>
        r.dueDate ? new Date(r.dueDate).toLocaleDateString("en-IN") : "—",
    },
    {
      key: "status",
      label: "Status",
      accessor: (r) => r.status,
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-slate-100 text-slate-700">
          {r.status}
        </span>
      ),
    },
  ];

  const isStatusView = ["scheduled", "overdue", "completed", "pending"].includes(
    activeView
  );
  const currentTabInfo = VIEW_TABS.find((t) => t.key === activeView);

  return (
    <div className="min-h-full bg-[#f6f8fc] p-4 md:p-6 lg:p-7 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
            <span>Dashboard</span>
            <span>/</span>
            <span className="text-[#6c63ff]">Sales Operations</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-800">
            Sales <span className="text-[#6c63ff]">Dashboard</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track leads, customer calls, quotations, won deals, and team productivity in plain view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/clients"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Clients ({s.totalClients || 0})
          </Link>
          <Link
            to="/followups"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Follow-Ups
          </Link>
          <Link
            to="/interactions"
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Call Logs
          </Link>
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6c63ff] text-white text-xs font-semibold hover:bg-indigo-700 whitespace-nowrap"
          >
            <FiRefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* CLEAR NON-TECHNICAL WORKFLOW NAVIGATION */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-sm flex flex-wrap gap-2">
        {VIEW_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveView(tab.key)}
            title={tab.desc}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeView === tab.key
                ? "bg-[#6c63ff] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* FILTERS BAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <select
          value={filters.team}
          onChange={(e) => setFilters((p) => ({ ...p, team: e.target.value }))}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none text-slate-700"
        >
          <option value="">All Teams</option>
          {(data.filterOptions?.teams || []).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={filters.employeeId}
          onChange={(e) => setFilters((p) => ({ ...p, employeeId: e.target.value }))}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none text-slate-700"
        >
          <option value="">All Team Members</option>
          {(data.filterOptions?.employees || []).map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-none"
        />

        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-none"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 truncate">
            {currentTabInfo?.desc}
          </span>
          {(filters.team || filters.employeeId || filters.startDate || filters.endDate) && (
            <button
              type="button"
              onClick={() =>
                setFilters({ team: "", employeeId: "", startDate: "", endDate: "" })
              }
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* TOP KPI CARDS (ZERO OVERFLOW) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase truncate">
              Open Pipeline
            </span>
            <FiTrendingUp className="text-indigo-600 shrink-0" size={18} />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-extrabold text-slate-900 tabular-nums truncate">
            {fmtINR(s.activePipelineValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {s.activePipelineCount || 0} Active Deals
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveView("completed_deals")}
          className="bg-white rounded-2xl border border-emerald-200 p-4 text-left shadow-sm hover:shadow-md transition min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-700 uppercase truncate">
              Won Deals
            </span>
            <FiAward className="text-emerald-600 shrink-0" size={18} />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-extrabold text-emerald-700 tabular-nums truncate">
            {s.completedDealsCount || 0} Deals
          </div>
          <div className="mt-1 text-xs text-emerald-600 font-medium truncate">
            Value: {fmtINR(s.completedDealsValue)}
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase truncate">
              Calls & Outreach
            </span>
            <FiPhoneCall className="text-blue-600 shrink-0" size={18} />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-extrabold text-slate-900 tabular-nums truncate">
            {s.callsMade || 0} Calls
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {s.interactions?.total || 0} Logged Interactions
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase truncate">
              Quotations
            </span>
            <FiMessageSquare className="text-violet-600 shrink-0" size={18} />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-extrabold text-slate-900 tabular-nums truncate">
            {s.totalQuotations || 0} Total
          </div>
          <div className="mt-1 text-xs text-violet-600 font-medium truncate">
            {s.convertedQuotations || 0} Converted to Invoice
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase truncate">
              Total Billed
            </span>
            <FiUsers className="text-amber-600 shrink-0" size={18} />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-extrabold text-slate-900 tabular-nums truncate">
            {fmtINR(s.totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {s.totalInvoices || 0} Invoices Issued
          </div>
        </div>
      </div>

      {/* CLICKABLE STATUS TRACKER CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statusCards.map((card) => {
          const Icon = card.icon;
          const isActive = activeView === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveView(card.key)}
              className={`rounded-2xl border p-4 text-left transition min-w-0 ${card.color} ${
                isActive ? "ring-2 ring-indigo-400 shadow-md" : "hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase truncate">{card.label}</span>
                <Icon size={18} className="shrink-0" />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums">{card.count}</div>
              <div className="mt-1 text-[11px] opacity-80 truncate">
                Click to inspect {card.label.toLowerCase()}
              </div>
            </button>
          );
        })}
      </div>

      {/* COMPLETED DEALS TABLE */}
      {(activeView === "overview" || activeView === "completed_deals") && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Won & Completed Deals ({data.completedDeals.length})
            </h2>
          </div>
          <DataTable
            columns={completedDealColumns}
            data={data.completedDeals || []}
            loading={loading}
            emptyMessage="No completed deals found for selected filters"
            searchPlaceholder="Search completed deals, customers, or sales reps..."
          />
        </div>
      )}

      {/* TEAM & REP LEADERBOARD TABLES */}
      {(activeView === "overview" || activeView === "performance") && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">Team-wise Performance</h2>
            <DataTable
              columns={teamPerfColumns}
              data={data.teamPerformance || []}
              loading={loading}
              emptyMessage="No team activity recorded yet"
              searchPlaceholder="Filter teams..."
              initialPageSize={10}
            />
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">Individual Sales Rep Performance</h2>
            <DataTable
              columns={empPerfColumns}
              data={data.employeePerformance || []}
              loading={loading}
              emptyMessage="No individual member activity recorded yet"
              searchPlaceholder="Search team members..."
              initialPageSize={10}
            />
          </div>
        </div>
      )}

      {/* SEPARATE STATUS VIEW DATATABLE */}
      {isStatusView && (
        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 capitalize">
            {activeView} Records ({data.statusRecords.length})
          </h2>
          <DataTable
            columns={statusRecordColumns}
            data={data.statusRecords || []}
            loading={loading}
            emptyMessage={`No ${activeView} records found`}
            searchPlaceholder={`Search ${activeView} follow-ups, calls, or deals...`}
          />
        </div>
      )}
    </div>
  );
};

export default SalesTeamDashboard;
