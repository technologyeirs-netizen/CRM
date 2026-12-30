const mongoose = require('mongoose');
const Client = require('../models/Client');
const Prospect = require('../models/Prospect');
const SalesInvoice = require('../models/SalesInvoice');
const SalesQuotation = require('../models/SalesQuotation');
const FollowUp = require('../models/FollowUp');
const Interaction = require('../models/Interaction');
const Employee = require('../models/Employee');
const User = require('../models/User');
const FsmJob = require('../models/FsmJob');
const FsmUser = require('../models/FsmUser');
const DeliveryChallan = require('../models/DeliveryChallan');
const Distribution = require('../models/Distribution');
const EmployeeLeave = require('../models/EmployeeLeave');
const FsmLeave = require('../models/FsmLeave');
const WebsiteOrderLive = require('../models/WebsiteOrderLive');
const WebsiteServiceBooking = require('../models/WebsiteServiceBooking');
const WebsiteService = require('../models/WebsiteService');
const WebsiteProduct = require('../models/Products');
const { TEAM_LABELS } = require('../config/roles');
const { getRevenueScopeFilter } = require('../middleware/permission');

const WebsiteSourceUser =
  mongoose.models.WebsiteSourceUser ||
  mongoose.model('WebsiteSourceUser', new mongoose.Schema({}, { strict: false, collection: 'users' }));
const WebsiteSourceContact =
  mongoose.models.WebsiteSourceContact ||
  mongoose.model('WebsiteSourceContact', new mongoose.Schema({}, { strict: false, collection: 'contacts' }));

const parseDateRange = (startDate, endDate) => {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) range.$gte = start;
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length ? range : null;
};

const resolveTeamForUser = (user) => {
  if (!user) return 'Unassigned';
  if (user.team && String(user.team).trim()) return String(user.team).trim();
  return TEAM_LABELS[user.role] || 'Sales Team';
};

// =====================================================
// SALES MODULE ANALYTICS & TEAM / STATUS WORKBENCH
// GET /api/analytics/sales-dashboard
// =====================================================
exports.getSalesDashboardAnalytics = async (req, res) => {
  try {
    const {
      team = '',
      employeeId = '',
      startDate = '',
      endDate = '',
      status = '',
      search = '',
    } = req.query;

    const dateRange = parseDateRange(startDate, endDate);

    // Ensure overdue follow-ups are flagged accurately
    await FollowUp.updateMany(
      { status: 'scheduled', scheduledDate: { $lt: new Date() }, isDeleted: false },
      { status: 'overdue' }
    );

    const [
      users,
      employees,
      clientsCount,
      prospects,
      followUps,
      interactions,
      quotations,
      invoices,
    ] = await Promise.all([
      User.find({ status: 'active', isActive: true })
        .select('_id name email role team')
        .lean(),
      Employee.find({ isDeleted: false })
        .select('_id name email role team userId status')
        .lean(),
      Client.countDocuments({
        isDeleted: false,
        ...(dateRange ? { createdAt: dateRange } : {}),
      }),
      Prospect.find({
        isDeleted: false,
        ...(dateRange ? { createdAt: dateRange } : {}),
      })
        .populate('assignedTo', 'name email role team')
        .populate('assignedEmployee', 'name email role team')
        .sort({ updatedAt: -1 })
        .lean(),
      FollowUp.find({
        isDeleted: false,
        ...(dateRange ? { scheduledDate: dateRange } : {}),
      })
        .populate('client', 'firstName lastName phone email company')
        .populate('assignedTo', 'name email role team')
        .populate('scheduledBy', 'name email role team')
        .sort({ scheduledDate: 1 })
        .lean(),
      Interaction.find({
        isDeleted: false,
        ...(dateRange ? { createdAt: dateRange } : {}),
      })
        .populate('client', 'firstName lastName phone email company')
        .populate('loggedBy', 'name email role team')
        .populate('resolvedBy', 'name email role team')
        .sort({ createdAt: -1 })
        .lean(),
      SalesQuotation.find({
        ...(dateRange ? { quotationDate: dateRange } : {}),
      })
        .select('fullQuotationNumber quotationDate party.name totalAmount status convertedInvoiceNumber createdBy referredBy')
        .populate('createdBy', 'name email role team')
        .sort({ createdAt: -1 })
        .lean(),
      SalesInvoice.find({
        ...getRevenueScopeFilter(req),
        ...(dateRange ? { invoiceDate: dateRange } : {}),
      })
        .select('fullInvoiceNumber invoiceDate party.name totalAmount status quotationReference createdBy referredBy')
        .populate('createdBy', 'name email role team')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const userMap = new Map();
    users.forEach((u) => {
      userMap.set(String(u._id), {
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        team: resolveTeamForUser(u),
      });
    });

    employees.forEach((emp) => {
      const uid = emp.userId ? String(emp.userId) : String(emp._id);
      if (!userMap.has(uid)) {
        userMap.set(uid, {
          id: uid,
          name: emp.name,
          email: emp.email,
          role: emp.role,
          team: emp.team || 'Sales Team',
        });
      } else if (emp.team) {
        userMap.get(uid).team = emp.team;
      }
    });

    // Helper to match team & employee filters
    const matchesOwnerFilters = (ownerObj, explicitTeam = '') => {
      const ownerId = ownerObj?._id ? String(ownerObj._id) : ownerObj ? String(ownerObj) : '';
      const mapped = ownerId ? userMap.get(ownerId) : null;
      const ownerTeam = explicitTeam || mapped?.team || resolveTeamForUser(ownerObj);

      if (team && ownerTeam !== team) return false;
      if (employeeId && ownerId !== employeeId) return false;
      return true;
    };

    const filteredProspects = prospects.filter((p) =>
      matchesOwnerFilters(p.assignedTo || p.assignedEmployee, p.assignedTeam)
    );
    const filteredFollowUps = followUps.filter((f) =>
      matchesOwnerFilters(f.assignedTo || f.scheduledBy)
    );
    const filteredInteractions = interactions.filter((i) =>
      matchesOwnerFilters(i.loggedBy || i.resolvedBy)
    );
    const filteredQuotations = quotations.filter((q) =>
      matchesOwnerFilters(q.createdBy)
    );
    const filteredInvoices = invoices.filter((inv) =>
      matchesOwnerFilters(inv.createdBy)
    );

    // Build Completed Deals (Won Prospects + Paid/Converted Invoices)
    const wonDeals = filteredProspects
      .filter((p) => p.stage === 'won')
      .map((p) => {
        const owner = p.assignedTo || p.assignedEmployee;
        const ownerTeam = p.assignedTeam || (owner ? resolveTeamForUser(owner) : 'Sales Team');
        return {
          _id: p._id,
          sourceType: 'Deal',
          title: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.company || 'Deal',
          customerName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.company || '-',
          company: p.company || '',
          salespersonName: owner?.name || p.referredBy || 'Unassigned',
          team: ownerTeam,
          amount: Number(p.estimatedValue || 0),
          completionDate: p.closedAt || p.completedAt || p.updatedAt,
          status: 'Completed',
          source: p.source || 'other',
        };
      });

    const paidInvoiceDeals = filteredInvoices
      .filter((inv) => inv.status === 'Paid')
      .map((inv) => ({
        _id: inv._id,
        sourceType: 'Invoice',
        title: inv.fullInvoiceNumber,
        customerName: inv.party?.name || '-',
        company: inv.quotationReference ? `Quotation: ${inv.quotationReference}` : '',
        salespersonName: inv.createdBy?.name || inv.referredBy || 'Account / Sales',
        team: inv.createdBy ? resolveTeamForUser(inv.createdBy) : 'Sales Team',
        amount: Number(inv.totalAmount || 0),
        completionDate: inv.invoiceDate || inv.createdAt,
        status: 'Paid',
        source: inv.quotationReference ? 'quotation' : 'invoice',
      }));

    const completedDeals = [...wonDeals, ...paidInvoiceDeals].sort(
      (a, b) => new Date(b.completionDate || 0) - new Date(a.completionDate || 0)
    );

    // FollowUp status breakdown
    const followUpCounts = {
      total: filteredFollowUps.length,
      scheduled: filteredFollowUps.filter((f) => f.status === 'scheduled').length,
      overdue: filteredFollowUps.filter((f) => f.status === 'overdue').length,
      completed: filteredFollowUps.filter((f) => f.status === 'completed').length,
      inProgress: filteredFollowUps.filter((f) => f.status === 'in-progress').length,
      pending: filteredFollowUps.filter((f) =>
        ['scheduled', 'rescheduled', 'in-progress'].includes(f.status)
      ).length,
      cancelled: filteredFollowUps.filter((f) => f.status === 'cancelled').length,
    };

    const callsFromInteractions = filteredInteractions.filter(
      (i) => i.type === 'call' || i.channel === 'phone'
    ).length;
    const callsFromFollowUps = filteredFollowUps.filter(
      (f) => f.label === 'Scheduled Call' || f.channel === 'phone'
    ).length;

    // Team-wise & Individual performance aggregation
    const teamPerfMap = new Map();
    const empPerfMap = new Map();

    const ensureTeamPerf = (teamName) => {
      const key = teamName || 'Unassigned';
      if (!teamPerfMap.has(key)) {
        teamPerfMap.set(key, {
          team: key,
          callsMade: 0,
          followUpsCompleted: 0,
          followUpsPending: 0,
          followUpsOverdue: 0,
          interactionsResolved: 0,
          dealsCompleted: 0,
          dealsValue: 0,
          invoicesCount: 0,
          revenueGenerated: 0,
          workCompleted: 0,
        });
      }
      return teamPerfMap.get(key);
    };

    const ensureEmpPerf = (ownerObj, fallbackTeam = 'Sales Team') => {
      if (!ownerObj?._id && !ownerObj?.id) return null;
      const id = String(ownerObj._id || ownerObj.id);
      const info = userMap.get(id) || {
        id,
        name: ownerObj.name || 'Team Member',
        email: ownerObj.email || '',
        team: resolveTeamForUser(ownerObj) || fallbackTeam,
      };
      if (!empPerfMap.has(id)) {
        empPerfMap.set(id, {
          employeeId: id,
          name: info.name,
          email: info.email,
          team: info.team || fallbackTeam,
          callsMade: 0,
          followUpsCompleted: 0,
          followUpsPending: 0,
          interactionsResolved: 0,
          dealsCompleted: 0,
          dealsValue: 0,
          revenueGenerated: 0,
          workCompleted: 0,
        });
      }
      return empPerfMap.get(id);
    };

    filteredInteractions.forEach((inter) => {
      const actor = inter.loggedBy || inter.resolvedBy;
      const tName = actor ? resolveTeamForUser(actor) : 'Sales Team';
      const tp = ensureTeamPerf(tName);
      const ep = ensureEmpPerf(actor, tName);
      const isCall = inter.type === 'call' || inter.channel === 'phone';
      const isDone = ['resolved', 'closed'].includes(inter.status);
      if (isCall) {
        tp.callsMade += 1;
        if (ep) ep.callsMade += 1;
      }
      if (isDone) {
        tp.interactionsResolved += 1;
        tp.workCompleted += 1;
        if (ep) {
          ep.interactionsResolved += 1;
          ep.workCompleted += 1;
        }
      }
    });

    filteredFollowUps.forEach((fu) => {
      const actor = fu.assignedTo || fu.scheduledBy;
      const tName = actor ? resolveTeamForUser(actor) : 'Sales Team';
      const tp = ensureTeamPerf(tName);
      const ep = ensureEmpPerf(actor, tName);
      const isCall = fu.label === 'Scheduled Call' || fu.channel === 'phone';
      if (isCall && fu.status === 'completed') {
        tp.callsMade += 1;
        if (ep) ep.callsMade += 1;
      }
      if (fu.status === 'completed') {
        tp.followUpsCompleted += 1;
        tp.workCompleted += 1;
        if (ep) {
          ep.followUpsCompleted += 1;
          ep.workCompleted += 1;
        }
      } else if (fu.status === 'overdue') {
        tp.followUpsOverdue += 1;
      } else if (fu.status !== 'cancelled') {
        tp.followUpsPending += 1;
        if (ep) ep.followUpsPending += 1;
      }
    });

    filteredProspects.forEach((p) => {
      if (p.stage !== 'won') return;
      const actor = p.assignedTo || p.assignedEmployee;
      const tName = p.assignedTeam || (actor ? resolveTeamForUser(actor) : 'Sales Team');
      const tp = ensureTeamPerf(tName);
      const ep = ensureEmpPerf(actor, tName);
      tp.dealsCompleted += 1;
      tp.dealsValue += Number(p.estimatedValue || 0);
      tp.workCompleted += 1;
      if (ep) {
        ep.dealsCompleted += 1;
        ep.dealsValue += Number(p.estimatedValue || 0);
        ep.workCompleted += 1;
      }
    });

    filteredInvoices.forEach((inv) => {
      const actor = inv.createdBy;
      const tName = actor ? resolveTeamForUser(actor) : 'Account Team';
      const tp = ensureTeamPerf(tName);
      const ep = ensureEmpPerf(actor, tName);
      tp.invoicesCount += 1;
      tp.revenueGenerated += Number(inv.totalAmount || 0);
      if (inv.status === 'Paid') {
        tp.workCompleted += 1;
        if (ep) ep.workCompleted += 1;
      }
      if (ep) {
        ep.revenueGenerated += Number(inv.totalAmount || 0);
      }
    });

    // Unified status records for separate status views (scheduled, overdue, completed, pending, etc.)
    const normalizedStatus = String(status || '').toLowerCase();
    const searchLower = String(search || '').trim().toLowerCase();

    const unifiedStatusItems = [
      ...filteredFollowUps.map((f) => ({
        _id: f._id,
        recordType: 'Follow-Up',
        title: f.title,
        clientName: f.client
          ? `${f.client.firstName || ''} ${f.client.lastName || ''}`.trim()
          : '-',
        clientPhone: f.client?.phone || '',
        assigneeName: f.assignedTo?.name || f.scheduledBy?.name || 'Unassigned',
        team: resolveTeamForUser(f.assignedTo || f.scheduledBy),
        status: f.status === 'in-progress' ? 'in_progress' : f.status,
        priority: f.priority || 'medium',
        label: f.label || '',
        dueDate: f.scheduledDate,
        createdAt: f.createdAt,
        amount: 0,
      })),
      ...filteredInteractions.map((i) => {
        const mappedStatus =
          i.status === 'resolved' || i.status === 'closed'
            ? 'completed'
            : i.status === 'in-progress'
            ? 'in_progress'
            : 'pending';
        return {
          _id: i._id,
          recordType: i.type === 'call' ? 'Call Log' : 'Interaction',
          title: i.subject,
          clientName: i.client
            ? `${i.client.firstName || ''} ${i.client.lastName || ''}`.trim()
            : '-',
          clientPhone: i.client?.phone || '',
          assigneeName: i.loggedBy?.name || i.resolvedBy?.name || 'Unassigned',
          team: resolveTeamForUser(i.loggedBy || i.resolvedBy),
          status: mappedStatus,
          priority: i.priority || 'medium',
          label: i.type,
          dueDate: i.createdAt,
          createdAt: i.createdAt,
          amount: 0,
        };
      }),
      ...filteredProspects.map((p) => ({
        _id: p._id,
        recordType: 'Deal / Lead',
        title: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.company || 'Deal',
        clientName: p.company || `${p.firstName || ''} ${p.lastName || ''}`.trim(),
        clientPhone: p.phone || '',
        assigneeName: p.assignedTo?.name || p.assignedEmployee?.name || 'Unassigned',
        team: p.assignedTeam || resolveTeamForUser(p.assignedTo),
        status:
          p.stage === 'won'
            ? 'completed'
            : p.stage === 'lost'
            ? 'cancelled'
            : p.serviceStatus || 'pending',
        priority: p.priority || 'medium',
        label: `Stage: ${p.stage}`,
        dueDate: p.scheduledDate || p.createdAt,
        createdAt: p.createdAt,
        amount: Number(p.estimatedValue || 0),
      })),
    ]
      .filter((item) => {
        if (normalizedStatus && normalizedStatus !== 'all') {
          if (normalizedStatus === 'pending') {
            if (!['pending', 'rescheduled', 'in_progress'].includes(item.status)) return false;
          } else if (item.status !== normalizedStatus) {
            return false;
          }
        }
        if (searchLower) {
          const hay = `${item.title} ${item.clientName} ${item.assigneeName} ${item.label} ${item.recordType}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.dueDate || b.createdAt) - new Date(a.dueDate || a.createdAt));

    const activeDeals = filteredProspects.filter((p) => !['won', 'lost'].includes(p.stage));

    res.status(200).json({
      success: true,
      summary: {
        totalClients: clientsCount,
        totalDeals: filteredProspects.length,
        completedDealsCount: wonDeals.length,
        completedDealsValue: wonDeals.reduce((s, d) => s + d.amount, 0),
        activePipelineCount: activeDeals.length,
        activePipelineValue: activeDeals.reduce((s, p) => s + Number(p.estimatedValue || 0), 0),
        totalQuotations: filteredQuotations.length,
        convertedQuotations: filteredQuotations.filter((q) => q.status === 'Converted').length,
        totalInvoices: filteredInvoices.length,
        paidInvoicesCount: paidInvoiceDeals.length,
        paidInvoicesAmount: paidInvoiceDeals.reduce((s, d) => s + d.amount, 0),
        totalRevenue: filteredInvoices.reduce((s, i) => s + Number(i.totalAmount || 0), 0),
        callsMade: callsFromInteractions + callsFromFollowUps,
        followUps: followUpCounts,
        interactions: {
          total: filteredInteractions.length,
          calls: callsFromInteractions,
          open: filteredInteractions.filter((i) => i.status === 'open').length,
          resolved: filteredInteractions.filter((i) => ['resolved', 'closed'].includes(i.status)).length,
          escalated: filteredInteractions.filter((i) => i.status === 'escalated').length,
        },
      },
      completedDeals,
      teamPerformance: Array.from(teamPerfMap.values()).sort(
        (a, b) => b.workCompleted - a.workCompleted
      ),
      employeePerformance: Array.from(empPerfMap.values()).sort(
        (a, b) => b.workCompleted - a.workCompleted
      ),
      statusRecords: unifiedStatusItems,
      filterOptions: {
        teams: Array.from(new Set(Array.from(userMap.values()).map((u) => u.team).filter(Boolean))),
        employees: Array.from(userMap.values()),
      },
    });
  } catch (error) {
    console.error('SALES DASHBOARD ANALYTICS ERROR =>', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// =====================================================
// SERVICE MANAGEMENT ANALYTICS & WORK QUEUE
// GET /api/analytics/service-dashboard
// =====================================================
exports.getServiceDashboardAnalytics = async (req, res) => {
  try {
    const {
      team = '',
      employeeId = '',
      customer = '',
      serviceType = '',
      workStatus = '',
      priority = '',
      startDate = '',
      endDate = '',
      search = '',
    } = req.query;

    const dateRange = parseDateRange(startDate, endDate);
    const now = new Date();

    // Auto-flag overdue service prospects
    await Prospect.updateMany(
      {
        isDeleted: false,
        scheduledDate: { $lt: now, $ne: null },
        serviceStatus: { $in: ['scheduled', 'pending', 'assigned'] },
        stage: { $nin: ['won', 'lost'] },
      },
      { $set: { serviceStatus: 'overdue' } }
    );

    const [fsmJobs, fsmTechs, prospects, employees, users] = await Promise.all([
      FsmJob.find(dateRange ? { createdAt: dateRange } : {})
        .populate('assignedTo', 'fullName phone email isActive')
        .populate('assignedBy', 'name email role team')
        .sort({ createdAt: -1 })
        .lean(),
      FsmUser.find({ status: 'approved' }).select('fullName phone email isActive').lean(),
      Prospect.find({
        isDeleted: false,
        ...(dateRange ? { createdAt: dateRange } : {}),
      })
        .populate('assignedTo', 'name email role team')
        .populate('assignedEmployee', 'name email role team')
        .sort({ createdAt: -1 })
        .lean(),
      Employee.find({ isDeleted: false }).select('name email role team').lean(),
      User.find({ status: 'active', isActive: true }).select('name email role team').lean(),
    ]);

    const normalizedFsmItems = fsmJobs.map((job) => {
      const isOverdue =
        job.preferredDate &&
        new Date(job.preferredDate) < now &&
        !['completed', 'cancelled'].includes(job.status);

      let normalizedStatus = job.status;
      if (isOverdue) {
        normalizedStatus = 'overdue';
      } else if (job.status === 'accepted') {
        normalizedStatus = 'scheduled';
      } else if (job.status === 'pending' && job.assignedTo) {
        normalizedStatus = 'assigned';
      }

      return {
        _id: job._id,
        source: 'fsm_job',
        title: job.serviceName || 'Field Service Job',
        serviceType: job.serviceName || 'Field Service',
        customerName: job.customerName || '-',
        customerPhone: job.customerPhone || '',
        customerEmail: job.customerEmail || '',
        team: 'Delivery Team / Field Team',
        assigneeId: job.assignedTo?._id ? String(job.assignedTo._id) : '',
        assigneeName: job.assignedTo?.fullName || 'Unassigned',
        workStatus: normalizedStatus,
        rawStatus: job.status,
        priority: isOverdue ? 'urgent' : 'medium',
        scheduledDate: job.preferredDate || job.createdAt,
        completedAt: job.completedAt || null,
        createdAt: job.createdAt,
        amount: Number(job.servicePrice || 0),
      };
    });

    const normalizedProspectItems = prospects.map((p) => {
      const owner = p.assignedTo || p.assignedEmployee;
      const derivedTeam =
        p.assignedTeam ||
        (owner ? resolveTeamForUser(owner) : 'Technical Team');

      let workSt = p.serviceStatus || 'pending';
      if (p.stage === 'won') workSt = 'completed';
      else if (p.stage === 'lost') workSt = 'cancelled';
      else if (
        p.scheduledDate &&
        new Date(p.scheduledDate) < now &&
        ['scheduled', 'pending', 'assigned'].includes(workSt)
      ) {
        workSt = 'overdue';
      } else if (owner && workSt === 'pending') {
        workSt = 'assigned';
      }

      return {
        _id: p._id,
        source: 'service_request',
        title: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.company || 'Service Request',
        serviceType: p.serviceType || 'Service Request',
        customerName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.company || '-',
        customerPhone: p.phone || '',
        customerEmail: p.email || '',
        team: derivedTeam,
        assigneeId: owner?._id ? String(owner._id) : '',
        assigneeName: owner?.name || 'Unassigned',
        workStatus: workSt,
        rawStatus: p.stage,
        priority: p.priority || 'medium',
        scheduledDate: p.scheduledDate || p.createdAt,
        completedAt: p.completedAt || p.closedAt || null,
        createdAt: p.createdAt,
        amount: Number(p.estimatedValue || 0),
      };
    });

    const allWorkItems = [...normalizedFsmItems, ...normalizedProspectItems].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    // Compute counts across all items BEFORE workStatus filter (respecting team/date filters)
    const teamScopedItems = allWorkItems.filter((item) => {
      if (team && item.team !== team) return false;
      if (employeeId && item.assigneeId !== employeeId) return false;
      if (serviceType && !item.serviceType.toLowerCase().includes(serviceType.toLowerCase())) {
        return false;
      }
      if (priority && item.priority !== priority) return false;
      if (customer) {
        const c = customer.toLowerCase();
        if (
          !item.customerName.toLowerCase().includes(c) &&
          !item.customerPhone.toLowerCase().includes(c) &&
          !item.customerEmail.toLowerCase().includes(c)
        ) {
          return false;
        }
      }
      if (search) {
        const s = search.toLowerCase();
        const hay = `${item.title} ${item.customerName} ${item.customerPhone} ${item.serviceType} ${item.assigneeName}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });

    const statusCounts = {
      total: teamScopedItems.length,
      scheduled: teamScopedItems.filter((i) => i.workStatus === 'scheduled').length,
      pending: teamScopedItems.filter((i) => i.workStatus === 'pending').length,
      overdue: teamScopedItems.filter((i) => i.workStatus === 'overdue').length,
      completed: teamScopedItems.filter((i) => i.workStatus === 'completed').length,
      assigned: teamScopedItems.filter((i) => i.workStatus === 'assigned').length,
      inProgress: teamScopedItems.filter((i) => i.workStatus === 'in_progress').length,
      cancelled: teamScopedItems.filter((i) => i.workStatus === 'cancelled').length,
    };

    const filteredWorkItems = teamScopedItems.filter((item) => {
      if (!workStatus || workStatus === 'all') return true;
      return item.workStatus === workStatus;
    });

    // Team-wise service performance
    const teamMap = new Map();
    const techMap = new Map();

    allWorkItems.forEach((item) => {
      const tName = item.team || 'Technical Team';
      if (!teamMap.has(tName)) {
        teamMap.set(tName, {
          team: tName,
          assigned: 0,
          scheduled: 0,
          pending: 0,
          inProgress: 0,
          overdue: 0,
          completed: 0,
          cancelled: 0,
          totalRevenue: 0,
        });
      }
      const tb = teamMap.get(tName);
      if (item.assigneeName !== 'Unassigned') tb.assigned += 1;
      if (item.workStatus === 'scheduled') tb.scheduled += 1;
      else if (item.workStatus === 'pending') tb.pending += 1;
      else if (item.workStatus === 'in_progress') tb.inProgress += 1;
      else if (item.workStatus === 'overdue') tb.overdue += 1;
      else if (item.workStatus === 'completed') {
        tb.completed += 1;
        tb.totalRevenue += item.amount;
      } else if (item.workStatus === 'cancelled') tb.cancelled += 1;

      if (item.assigneeId) {
        if (!techMap.has(item.assigneeId)) {
          techMap.set(item.assigneeId, {
            employeeId: item.assigneeId,
            name: item.assigneeName,
            team: tName,
            assigned: 0,
            completed: 0,
            pending: 0,
            inProgress: 0,
            overdue: 0,
            revenue: 0,
          });
        }
        const tp = techMap.get(item.assigneeId);
        tp.assigned += 1;
        if (item.workStatus === 'completed') {
          tp.completed += 1;
          tp.revenue += item.amount;
        } else if (item.workStatus === 'overdue') {
          tp.overdue += 1;
        } else if (item.workStatus === 'in_progress') {
          tp.inProgress += 1;
        } else if (item.workStatus !== 'cancelled') {
          tp.pending += 1;
        }
      }
    });

    const teamPerformance = Array.from(teamMap.values()).map((t) => ({
      ...t,
      totalWork: t.scheduled + t.pending + t.inProgress + t.overdue + t.completed + t.cancelled,
      completionRate:
        t.scheduled + t.pending + t.inProgress + t.overdue + t.completed > 0
          ? Math.round(
              (t.completed /
                (t.scheduled + t.pending + t.inProgress + t.overdue + t.completed)) *
                100
            )
          : 0,
    }));

    const technicianPerformance = Array.from(techMap.values()).map((t) => ({
      ...t,
      completionRate: t.assigned > 0 ? Math.round((t.completed / t.assigned) * 100) : 0,
    }));

    const serviceTypes = Array.from(
      new Set(allWorkItems.map((i) => i.serviceType).filter(Boolean))
    );

    const teamFilterOptions = Array.from(
      new Set([
        'Technical Team',
        'Service Team',
        'Delivery Team / Field Team',
        ...allWorkItems.map((i) => i.team).filter(Boolean),
      ])
    );

    const employeeOptions = [
      ...fsmTechs.map((t) => ({ id: String(t._id), name: t.fullName, team: 'Delivery Team / Field Team' })),
      ...users.map((u) => ({ id: String(u._id), name: u.name, team: resolveTeamForUser(u) })),
      ...employees.map((e) => ({ id: String(e._id), name: e.name, team: e.team || 'Technical Team' })),
    ];

    res.status(200).json({
      success: true,
      summary: statusCounts,
      teamPerformance,
      technicianPerformance,
      workItems: filteredWorkItems,
      filterOptions: {
        teams: teamFilterOptions,
        employees: employeeOptions,
        serviceTypes,
      },
    });
  } catch (error) {
    console.error('SERVICE DASHBOARD ANALYTICS ERROR =>', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// =====================================================
// DELIVERY TEAM REAL DASHBOARD STATS
// GET /api/analytics/delivery-dashboard
// =====================================================
exports.getDeliveryDashboardAnalytics = async (req, res) => {
  try {
    const [
      totalChallans,
      totalDistributions,
      activeDistributions,
      completedDistributions,
      fsmJobsPending,
      fsmJobsInProgress,
      fsmJobsCompleted,
      recentChallans,
      recentDistributions,
    ] = await Promise.all([
      DeliveryChallan.countDocuments(),
      Distribution.countDocuments(),
      Distribution.countDocuments({ status: { $in: ['assigned', 'in_progress', 'contacted'] } }),
      Distribution.countDocuments({ status: { $in: ['converted', 'closed'] } }),
      FsmJob.countDocuments({ status: { $in: ['pending', 'accepted'] } }),
      FsmJob.countDocuments({ status: 'in_progress' }),
      FsmJob.countDocuments({ status: 'completed' }),
      DeliveryChallan.find()
        .select('fullDeliveryChallanNumber deliveryChallanDate party.name totalAmount')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Distribution.find()
        .populate('client', 'firstName lastName phone')
        .populate('assignedTo', 'name team')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalChallans,
        totalDistributions,
        activeDistributions,
        completedDistributions,
        fsmJobsPending,
        fsmJobsInProgress,
        fsmJobsCompleted,
      },
      recentChallans,
      recentDistributions,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// =====================================================
// MASTER SUPER ADMIN DASHBOARD (ALL MODULES + FLOW)
// GET /api/analytics/master-dashboard
// =====================================================
exports.getMasterDashboardAnalytics = async (req, res) => {
  try {
    const [
      invoiceAgg,
      quotationsTotal,
      quotationsConverted,
      clientsTotal,
      prospectsTotal,
      prospectsWon,
      fsmJobsTotal,
      fsmJobsInProgress,
      fsmJobsCompleted,
      fsmTechPending,
      fsmTechApproved,
      challansTotal,
      distributionsTotal,
      distributionsActive,
      employeesTotal,
      employeesActive,
      empLeavesPending,
      fsmLeavesActive,
      b2cOrdersTotal,
      b2cOrdersPending,
      b2cBookingsTotal,
      b2cServicesTotal,
      productsTotal,
      websiteUsersTotal,
      websiteContactsTotal,
      teamUsersTotal,
      teamUsersPending,
      recentBookings,
      recentOrders,
    ] = await Promise.all([
      SalesInvoice.aggregate([
        {
          $group: {
            _id: null,
            totalSales: { $sum: '$totalAmount' },
            paidAmount: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, '$totalAmount', 0] } },
            count: { $sum: 1 },
          },
        },
      ]),
      SalesQuotation.countDocuments(),
      SalesQuotation.countDocuments({ status: 'Converted' }),
      Client.countDocuments({ isDeleted: false }),
      Prospect.countDocuments({ isDeleted: false }),
      Prospect.countDocuments({ isDeleted: false, stage: 'won' }),
      FsmJob.countDocuments(),
      FsmJob.countDocuments({ status: 'in_progress' }),
      FsmJob.countDocuments({ status: 'completed' }),
      FsmUser.countDocuments({ status: 'pending' }),
      FsmUser.countDocuments({ status: 'approved' }),
      DeliveryChallan.countDocuments(),
      Distribution.countDocuments(),
      Distribution.countDocuments({ status: { $in: ['assigned', 'in_progress', 'contacted'] } }),
      Employee.countDocuments({ isDeleted: false }),
      Employee.countDocuments({ isDeleted: false, status: 'active' }),
      EmployeeLeave.countDocuments({ status: 'pending' }),
      FsmLeave.countDocuments({ status: 'active' }),
      WebsiteOrderLive.countDocuments(),
      WebsiteOrderLive.countDocuments({ status: { $in: ['Pending', 'Confirmed'] } }),
      WebsiteServiceBooking.countDocuments(),
      WebsiteService.countDocuments(),
      WebsiteProduct.countDocuments(),
      WebsiteSourceUser.countDocuments({ $or: [{ isAdmin: false }, { isAdmin: { $exists: false } }] }),
      WebsiteSourceContact.countDocuments(),
      User.countDocuments({ accountType: 'team', role: { $nin: ['admin', 'superadmin', 'employee'] } }),
      User.countDocuments({ accountType: 'team', status: 'pending' }),
      WebsiteServiceBooking.find().sort({ createdAt: -1 }).limit(6).lean(),
      WebsiteOrderLive.find().sort({ createdAt: -1 }).limit(6).lean(),
    ]);

    const inv = invoiceAgg?.[0] || { totalSales: 0, paidAmount: 0, count: 0 };

    res.status(200).json({
      success: true,
      cards: {
        accounts: {
          totalSales: Math.round(inv.totalSales || 0),
          paidAmount: Math.round(inv.paidAmount || 0),
          invoiceCount: inv.count || 0,
          quotationCount: quotationsTotal,
        },
        sales: {
          totalClients: clientsTotal,
          totalDeals: prospectsTotal,
          wonDeals: prospectsWon,
          quotationsTotal,
          quotationsConverted,
        },
        services: {
          totalRequests: prospectsTotal + fsmJobsTotal,
          activeJobs: fsmJobsInProgress,
          completedJobs: fsmJobsCompleted + prospectsWon,
          approvedTechnicians: fsmTechApproved,
        },
        delivery: {
          totalDeliveries: distributionsTotal + challansTotal,
          activeDeliveries: distributionsActive,
          challansCount: challansTotal,
        },
        hr: {
          totalEmployees: employeesTotal,
          activeEmployees: employeesActive,
          pendingLeaves: empLeavesPending + fsmLeavesActive,
          pendingTechnicians: fsmTechPending,
        },
        b2c: {
          totalOrders: b2cOrdersTotal,
          pendingOrders: b2cOrdersPending,
          totalServices: b2cServicesTotal,
          totalProducts: productsTotal,
        },
        website: {
          totalUsers: websiteUsersTotal,
          totalOrders: b2cOrdersTotal,
          totalBookings: b2cBookingsTotal,
          totalContacts: websiteContactsTotal,
        },
        teamAccess: {
          totalUsers: teamUsersTotal,
          pendingApprovals: teamUsersPending,
        },
      },
      workflowFlow: {
        websiteLeadsAndOrders: websiteContactsTotal + b2cOrdersTotal + b2cBookingsTotal,
        assignedToProvidersAndTeams: fsmJobsTotal + distributionsTotal,
        quotationsCreated: quotationsTotal,
        convertedInvoices: inv.count || 0,
        completedFulfillments: fsmJobsCompleted + prospectsWon,
      },
      recentBookings,
      recentOrders,
    });
  } catch (error) {
    console.error('MASTER DASHBOARD ERROR =>', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
