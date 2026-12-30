import React, { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiDollarSign,
  FiTrendingUp,
  FiTool,
  FiTruck,
  FiUsers,
  FiSmartphone,
  FiGlobe,
  FiShield,
  FiArrowRight,
  FiRefreshCw,
} from "react-icons/fi";
import toast from "react-hot-toast";
import Spinner from "../components/common/Spinner";
import DataTable from "../components/common/DataTable";
import { analyticsService } from "../services/analyticsService";

const fmtINR = (val) => `₹${Math.round(Number(val || 0)).toLocaleString("en-IN")}`;

const DashboardPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activeFeed, setActiveFeed] = useState("bookings"); // "bookings" | "orders"
  const [data, setData] = useState({
    cards: {
      accounts: { totalSales: 0, paidAmount: 0, invoiceCount: 0, quotationCount: 0 },
      sales: { totalClients: 0, totalDeals: 0, wonDeals: 0, quotationsTotal: 0, quotationsConverted: 0 },
      services: { totalRequests: 0, activeJobs: 0, completedJobs: 0, approvedTechnicians: 0 },
      delivery: { totalDeliveries: 0, activeDeliveries: 0, challansCount: 0 },
      hr: { totalEmployees: 0, activeEmployees: 0, pendingLeaves: 0, pendingTechnicians: 0 },
      b2c: { totalOrders: 0, pendingOrders: 0, totalServices: 0, totalProducts: 0 },
      website: { totalUsers: 0, totalOrders: 0, totalBookings: 0, totalContacts: 0 },
      teamAccess: { totalUsers: 0, pendingApprovals: 0 },
    },
    workflowFlow: {
      websiteLeadsAndOrders: 0,
      assignedToProvidersAndTeams: 0,
      quotationsCreated: 0,
      convertedInvoices: 0,
      completedFulfillments: 0,
    },
    recentBookings: [],
    recentOrders: [],
  });

  const loadMaster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsService.getMasterDashboard();
      if (res?.data?.success) {
        setData(res.data);
      }
    } catch (error) {
      console.error("Master Dashboard Error:", error);
      toast.error("Failed to load dashboard overview");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  if (loading) {
    return <Spinner text="Loading CRM overview..." />;
  }

  const c = data.cards || {};
  const flow = data.workflowFlow || {};

  const cards = [
    {
      title: "Accounts & Billing",
      value: fmtINR(c.accounts?.totalSales),
      subtitle: `${c.accounts?.invoiceCount || 0} Invoices • ${c.accounts?.quotationCount || 0} Quotations`,
      footer: "Open Accounts",
      to: "/account",
      icon: FiDollarSign,
      iconBg: "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white",
      accent: "text-blue-600",
    },
    {
      title: "Sales Team",
      value: c.sales?.totalClients || 0,
      subtitle: `${c.sales?.totalDeals || 0} Deals • ${c.sales?.wonDeals || 0} Won`,
      footer: "Sales Dashboard",
      to: "/sales-team",
      icon: FiTrendingUp,
      iconBg: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
      accent: "text-emerald-600",
    },
    {
      title: "Services & Providers",
      value: c.services?.totalRequests || 0,
      subtitle: `${c.services?.activeJobs || 0} Active • ${c.services?.approvedTechnicians || 0} Techs`,
      footer: "Service Operations",
      to: "/services-team",
      icon: FiTool,
      iconBg: "bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white",
      accent: "text-purple-600",
    },
    {
      title: "Delivery & Field",
      value: c.delivery?.totalDeliveries || 0,
      subtitle: `${c.delivery?.activeDeliveries || 0} In Progress • ${c.delivery?.challansCount || 0} Challans`,
      footer: "Delivery Overview",
      to: "/delivery-team",
      icon: FiTruck,
      iconBg: "bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white",
      accent: "text-orange-600",
    },
    {
      title: "HR & Attendance",
      value: c.hr?.totalEmployees || 0,
      subtitle: `${c.hr?.pendingLeaves || 0} Leaves • ${c.hr?.pendingTechnicians || 0} Tech Req`,
      footer: "HR Hub",
      to: "/hr",
      icon: FiUsers,
      iconBg: "bg-pink-50 text-pink-600 group-hover:bg-pink-600 group-hover:text-white",
      accent: "text-pink-600",
    },
    {
      title: "B2C Orders & Catalog",
      value: c.b2c?.totalOrders || 0,
      subtitle: `${c.b2c?.pendingOrders || 0} Pending • ${c.b2c?.totalProducts || 0} Products`,
      footer: "B2C Overview",
      to: "/b2c",
      icon: FiSmartphone,
      iconBg: "bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white",
      accent: "text-cyan-600",
    },
    {
      title: "Website Leads & Sync",
      value: (c.website?.totalBookings || 0) + (c.website?.totalContacts || 0),
      subtitle: `${c.website?.totalUsers || 0} Users • ${c.website?.totalBookings || 0} Bookings`,
      footer: "Website Sync",
      to: "/website-bookings",
      icon: FiGlobe,
      iconBg: "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white",
      accent: "text-indigo-600",
    },
    {
      title: "Team Access",
      value: c.teamAccess?.totalUsers || 0,
      subtitle: `${c.teamAccess?.pendingApprovals || 0} Pending Approvals`,
      footer: "Manage Users",
      to: "/user-approvals",
      icon: FiShield,
      iconBg: "bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white",
      accent: "text-amber-600",
    },
  ];

  const workflowStages = [
    {
      step: "1",
      title: "Website Orders & Bookings",
      count: flow.websiteLeadsAndOrders || 0,
      desc: "Incoming website orders, bookings & enquiries",
      to: "/website-bookings",
      color: "border-indigo-200 bg-indigo-50/60 text-indigo-700",
    },
    {
      step: "2",
      title: "Assigned to Providers / Teams",
      count: flow.assignedToProvidersAndTeams || 0,
      desc: "Dispatched to Technicians, Field & Delivery teams",
      to: "/fsm-jobs",
      color: "border-purple-200 bg-purple-50/60 text-purple-700",
    },
    {
      step: "3",
      title: "Quotations Created",
      count: flow.quotationsCreated || 0,
      desc: "Proposals sent with fixed serial numbers",
      to: "/sales-quotations",
      color: "border-amber-200 bg-amber-50/60 text-amber-700",
    },
    {
      step: "4",
      title: "Converted Invoices",
      count: flow.convertedInvoices || 0,
      desc: "Billed invoices with stock deducted",
      to: "/invoice",
      color: "border-blue-200 bg-blue-50/60 text-blue-700",
    },
    {
      step: "5",
      title: "Completed Fulfillments",
      count: flow.completedFulfillments || 0,
      desc: "Completed service jobs & won deals",
      to: "/services-team",
      color: "border-emerald-200 bg-emerald-50/60 text-emerald-700",
    },
  ];

  const bookingColumns = [
    {
      key: "customerName",
      label: "Customer",
      accessor: (r) => r.customerName || r.name || "Guest",
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.customerName || r.name || "Guest"}</div>
          <div className="text-xs text-slate-500">{r.customerPhone || r.phone || r.customerEmail || "—"}</div>
        </div>
      ),
    },
    {
      key: "serviceName",
      label: "Requested Service",
      accessor: (r) => r.serviceName || r.service?.name || "Service Booking",
    },
    {
      key: "preferredDate",
      label: "Booking Date",
      accessor: (r) =>
        r.preferredDate || r.createdAt
          ? new Date(r.preferredDate || r.createdAt).toLocaleDateString("en-IN")
          : "—",
    },
    {
      key: "status",
      label: "Status",
      accessor: (r) => r.status || "Pending",
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          {r.status || "Pending"}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      filterable: false,
      sortable: false,
      align: "right",
      render: () => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate("/fsm-jobs");
          }}
          className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
        >
          Assign Provider
        </button>
      ),
    },
  ];

  const orderColumns = [
    {
      key: "orderNo",
      label: "Order / Ref",
      accessor: (r) => r.invoice?.invoiceNumber || String(r._id).slice(-6).toUpperCase(),
      render: (r) => (
        <span className="font-mono font-semibold text-indigo-600">
          #{r.invoice?.invoiceNumber || String(r._id).slice(-6).toUpperCase()}
        </span>
      ),
    },
    {
      key: "customer",
      label: "Customer",
      accessor: (r) => r.shippingAddress?.fullName || r.customerEmail || "Customer",
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">
            {r.shippingAddress?.fullName || r.customerEmail || "Customer"}
          </div>
          <div className="text-xs text-slate-500">{r.customerPhone || r.customerEmail || "—"}</div>
        </div>
      ),
    },
    {
      key: "totalPrice",
      label: "Amount",
      accessor: (r) => Number(r.totalPrice || 0),
      render: (r) => (
        <span className="font-bold text-slate-900">{fmtINR(r.totalPrice)}</span>
      ),
    },
    {
      key: "status",
      label: "Order Status",
      accessor: (r) => r.status || "Pending",
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          {r.status || "Pending"}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      filterable: false,
      sortable: false,
      align: "right",
      render: () => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate("/b2c/orders");
          }}
          className="px-3 py-1 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
        >
          Manage Order
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">EIRS CRM Control Center</h1>
          <p className="text-sm text-slate-500">
            Live overview across Website Leads, Orders, Provider Assignments, Billing, HR & Inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMaster}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
        >
          <FiRefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Interactive Module KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg flex flex-col justify-between min-w-0"
            >
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                    {card.title}
                  </p>
                  <h3 className="mt-2 text-xl xl:text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums truncate">
                    {card.value}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 truncate">{card.subtitle}</p>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${card.iconBg}`}
                >
                  <Icon size={20} />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-medium text-slate-600">{card.footer}</span>
                <span
                  className={`text-xs font-semibold inline-flex items-center gap-1 transition-transform group-hover:translate-x-0.5 ${card.accent}`}
                >
                  View <FiArrowRight size={13} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* End-to-End Business Workflow Flow */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Live Business Workflow (Website → Teams & Providers → Billing → Completion)
            </h2>
            <p className="text-xs text-slate-500">
              Click any stage below to jump directly into that operational queue.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {workflowStages.map((stage) => (
            <Link
              key={stage.step}
              to={stage.to}
              className={`rounded-xl border p-4 transition hover:shadow-md ${stage.color}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Step {stage.step}
                </span>
                <FiArrowRight size={14} />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums">{stage.count}</div>
              <div className="mt-1 text-xs font-bold">{stage.title}</div>
              <div className="mt-0.5 text-[11px] opacity-80">{stage.desc}</div>
            </Link>
          ))}
        </div>
      </div>

      {/* Incoming Website Bookings & Orders Feed with DataTable */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveFeed("bookings")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                activeFeed === "bookings"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Website Service Bookings ({data.recentBookings?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveFeed("orders")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                activeFeed === "orders"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Website Product Orders ({data.recentOrders?.length || 0})
            </button>
          </div>
        </div>

        {activeFeed === "bookings" ? (
          <DataTable
            columns={bookingColumns}
            data={data.recentBookings || []}
            emptyMessage="No incoming website service bookings"
            searchPlaceholder="Search website bookings..."
            onRowClick={() => navigate("/fsm-jobs")}
          />
        ) : (
          <DataTable
            columns={orderColumns}
            data={data.recentOrders || []}
            emptyMessage="No incoming website orders"
            searchPlaceholder="Search website product orders..."
            onRowClick={() => navigate("/b2c/orders")}
          />
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
