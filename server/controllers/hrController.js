const Employee = require('../models/Employee');
const EmployeeAttendance = require('../models/EmployeeAttendance');
const EmployeeLeave = require('../models/EmployeeLeave');
const FsmUser = require('../models/FsmUser');
const FsmLeave = require('../models/FsmLeave');

const todayYMD = () => new Date().toISOString().slice(0, 10);

const enumerateDates = (start, end) => {
  const dates = [];
  const cur = new Date(start);
  cur.setUTCHours(0, 0, 0, 0);
  const stop = new Date(end);
  stop.setUTCHours(0, 0, 0, 0);
  while (cur <= stop && dates.length < 60) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
};

// ===================================================
// HR UNIFIED OVERVIEW (No redirecting away to FSM)
// GET /api/hr/overview
// ===================================================
exports.getHrOverview = async (req, res) => {
  try {
    const today = todayYMD();
    const [
      employees,
      todayAttendance,
      employeeLeaves,
      fsmUsers,
      fsmLeaves,
    ] = await Promise.all([
      Employee.find({ isDeleted: false })
        .select('name email phone role team department region status referenceName referencePhone referenceRelation referenceNotes documents joinedAt')
        .sort({ createdAt: -1 })
        .lean(),
      EmployeeAttendance.find({ date: today }).lean(),
      EmployeeLeave.find()
        .populate('employee', 'name email phone team role status')
        .populate('reviewedBy', 'name email')
        .sort({ createdAt: -1 })
        .lean(),
      FsmUser.find().sort({ createdAt: -1 }).lean(),
      FsmLeave.find()
        .populate('fsmUser', 'fullName phone email isActive')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const presentToday = todayAttendance.filter((a) =>
      ['present', 'remote', 'half-day'].includes(a.status)
    ).length;

    const pendingEmployeeLeaves = employeeLeaves.filter((l) => l.status === 'pending').length;
    const activeFsmLeaves = fsmLeaves.filter((l) => l.status === 'active').length;
    const pendingTechnicians = fsmUsers.filter((u) => u.status === 'pending').length;

    res.status(200).json({
      success: true,
      stats: {
        totalEmployees: employees.length,
        activeEmployees: employees.filter((e) => e.status === 'active').length,
        onLeaveEmployees: employees.filter((e) => e.status === 'on-leave').length,
        presentToday,
        attendanceMarkedToday: todayAttendance.length,
        pendingEmployeeLeaves,
        activeFsmLeaves,
        pendingTechnicians,
        totalTechnicians: fsmUsers.length,
      },
      employees,
      todayAttendance,
      employeeLeaves,
      fsmUsers,
      fsmLeaves,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===================================================
// ATTENDANCE MANAGEMENT
// GET /api/hr/attendance?date=YYYY-MM-DD&team=...
// ===================================================
exports.getAttendance = async (req, res) => {
  try {
    const date = req.query.date || todayYMD();
    const { team = '', employeeId = '', status = '' } = req.query;

    const empFilter = { isDeleted: false };
    if (team) empFilter.team = team;
    if (employeeId) empFilter._id = employeeId;

    const [employees, records] = await Promise.all([
      Employee.find(empFilter).select('name email phone role team region status').sort({ name: 1 }).lean(),
      EmployeeAttendance.find({ date }).populate('markedBy', 'name').lean(),
    ]);

    const recMap = new Map(records.map((r) => [String(r.employee), r]));

    const rows = employees
      .map((emp) => {
        const rec = recMap.get(String(emp._id));
        const resolvedStatus =
          rec?.status || (emp.status === 'on-leave' ? 'on-leave' : 'unmarked');
        return {
          _id: rec?._id || `${emp._id}-${date}`,
          employeeId: emp._id,
          name: emp.name,
          email: emp.email,
          phone: emp.phone || '',
          role: emp.role,
          team: emp.team || 'Unassigned',
          region: emp.region || '',
          date,
          status: resolvedStatus,
          checkIn: rec?.checkIn || '',
          checkOut: rec?.checkOut || '',
          notes: rec?.notes || '',
          markedBy: rec?.markedBy?.name || '',
        };
      })
      .filter((row) => !status || row.status === status);

    res.status(200).json({ success: true, date, rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/hr/attendance (single or bulk)
exports.markAttendance = async (req, res) => {
  try {
    const { employeeId, date = todayYMD(), status = 'present', checkIn = '09:30', checkOut = '18:30', notes = '', bulk = [] } = req.body;

    const items = Array.isArray(bulk) && bulk.length > 0
      ? bulk
      : employeeId
      ? [{ employeeId, date, status, checkIn, checkOut, notes }]
      : [];

    if (items.length === 0) {
      return res.status(400).json({ success: false, message: 'employeeId or bulk array is required' });
    }

    const updated = [];
    for (const entry of items) {
      const emp = await Employee.findById(entry.employeeId).select('team');
      if (!emp) continue;

      const doc = await EmployeeAttendance.findOneAndUpdate(
        { employee: entry.employeeId, date: entry.date || date },
        {
          employee: entry.employeeId,
          team: emp.team || '',
          date: entry.date || date,
          status: entry.status || status,
          checkIn: entry.checkIn !== undefined ? entry.checkIn : checkIn,
          checkOut: entry.checkOut !== undefined ? entry.checkOut : checkOut,
          notes: entry.notes !== undefined ? entry.notes : notes,
          markedBy: req.user?._id || null,
        },
        { upsert: true, new: true, runValidators: true }
      );
      updated.push(doc);
    }

    res.status(200).json({
      success: true,
      message: `Attendance saved for ${updated.length} employee(s)`,
      records: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===================================================
// EMPLOYEE LEAVE MANAGEMENT (Approve / Reject inside HR)
// ===================================================
exports.getEmployeeLeaves = async (req, res) => {
  try {
    const { status = '', team = '' } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (team) filter.team = team;

    const leaves = await EmployeeLeave.find(filter)
      .populate('employee', 'name email phone team role status')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({ success: true, leaves });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createEmployeeLeave = async (req, res) => {
  try {
    const { employeeId, leaveType = 'Casual', startDate, endDate, reason = '', autoApprove = false } = req.body;
    if (!employeeId || !startDate || !endDate) {
      return res.status(400).json({ success: false, message: 'employeeId, startDate and endDate are required' });
    }

    const emp = await Employee.findOne({ _id: employeeId, isDeleted: false });
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const leave = await EmployeeLeave.create({
      employee: emp._id,
      team: emp.team || '',
      leaveType,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      status: autoApprove ? 'approved' : 'pending',
      reviewedBy: autoApprove ? req.user?._id : null,
      reviewedAt: autoApprove ? new Date() : null,
    });

    if (autoApprove) {
      const dates = enumerateDates(leave.startDate, leave.endDate);
      for (const d of dates) {
        await EmployeeAttendance.findOneAndUpdate(
          { employee: emp._id, date: d },
          { employee: emp._id, team: emp.team || '', date: d, status: 'on-leave', notes: `${leaveType} Leave`, markedBy: req.user?._id },
          { upsert: true }
        );
      }
      if (dates.includes(todayYMD())) {
        emp.status = 'on-leave';
        await emp.save();
      }
    }

    const populated = await EmployeeLeave.findById(leave._id)
      .populate('employee', 'name email phone team role status')
      .populate('reviewedBy', 'name email');

    res.status(201).json({ success: true, message: 'Leave request recorded', leave: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reviewEmployeeLeave = async (req, res) => {
  try {
    const { status, reviewNotes = '' } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be approved or rejected' });
    }

    const leave = await EmployeeLeave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    leave.status = status;
    leave.reviewNotes = reviewNotes;
    leave.reviewedBy = req.user?._id || null;
    leave.reviewedAt = new Date();
    await leave.save();

    const emp = await Employee.findById(leave.employee);
    if (emp && status === 'approved') {
      const dates = enumerateDates(leave.startDate, leave.endDate);
      for (const d of dates) {
        await EmployeeAttendance.findOneAndUpdate(
          { employee: emp._id, date: d },
          { employee: emp._id, team: emp.team || '', date: d, status: 'on-leave', notes: `${leave.leaveType} Leave Approved`, markedBy: req.user?._id },
          { upsert: true }
        );
      }
      if (dates.includes(todayYMD())) {
        emp.status = 'on-leave';
        await emp.save();
      }
    }

    const populated = await EmployeeLeave.findById(leave._id)
      .populate('employee', 'name email phone team role status')
      .populate('reviewedBy', 'name email');

    res.status(200).json({
      success: true,
      message: `Leave request ${status}`,
      leave: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===================================================
// HR APPROVAL FOR FIELD TECHNICIAN ONBOARDING & LEAVES
// ===================================================
exports.reviewFsmTechnician = async (req, res) => {
  try {
    const { status, rejectionReason = '' } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be approved or rejected' });
    }

    const tech = await FsmUser.findById(req.params.id);
    if (!tech) {
      return res.status(404).json({ success: false, message: 'Technician not found' });
    }

    tech.status = status;
    tech.rejectionReason = status === 'rejected' ? rejectionReason : '';
    tech.reviewedAt = new Date();
    await tech.save();

    res.status(200).json({
      success: true,
      message: `Technician ${tech.fullName} ${status}`,
      technician: tech,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reviewFsmLeave = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be active or cancelled' });
    }

    const leave = await FsmLeave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Technician leave not found' });
    }

    leave.status = status;
    leave.cancelledAt = status === 'cancelled' ? new Date() : null;
    await leave.save();

    res.status(200).json({
      success: true,
      message: `Technician leave updated to ${status}`,
      leave,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
