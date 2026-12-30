const Prospect = require('../models/Prospect');
const XLSX = require('xlsx');
const { logActivity } = require('../utils/activityLogger');

const PROSPECT_TRACKED_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'company',
  'stage',
  'source',
  'estimatedValue',
  'notes',
  'assignedTo.name',
];

const VALID_STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
const VALID_SOURCES = ['referral', 'website', 'social_media', 'cold_call', 'market', 'other'];

const toSafeString = (value) => (value === undefined || value === null ? '' : String(value).trim());
const toLower = (value) => toSafeString(value).toLowerCase();

const normalizeStage = (value) => {
  const stage = toLower(value);
  return VALID_STAGES.includes(stage) ? stage : 'new';
};

const normalizeSource = (value) => {
  const source = toLower(value).replace(/[\s-]+/g, '_');
  return VALID_SOURCES.includes(source) ? source : 'other';
};

const splitName = (name) => {
  const normalized = toSafeString(name);
  if (!normalized) return { firstName: '', lastName: '' };

  const parts = normalized.split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '-' };

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
};

const mapExcelRowToProspect = (row) => {
  const firstName = toSafeString(row.firstName || row['First Name']);
  const lastName = toSafeString(row.lastName || row['Last Name']);
  const fullName = toSafeString(row.name || row.Name);
  const nameParts = splitName(fullName);

  const estimatedValueRaw = row.estimatedValue || row['Estimated Value'] || 0;
  const estimatedValue = Number(estimatedValueRaw);

  return {
    firstName: firstName || nameParts.firstName,
    lastName: lastName || nameParts.lastName,
    email: toLower(row.email || row.Email),
    phone: toSafeString(row.phone || row.Phone),
    company: toSafeString(row.company || row.Company),
    stage: normalizeStage(row.stage || row.Stage),
    source: normalizeSource(row.source || row.Source),
    estimatedValue: Number.isFinite(estimatedValue) ? estimatedValue : 0,
    notes: toSafeString(row.notes || row.Notes),
  };
};

// @desc    Get all prospects
// @route   GET /api/prospects
// @access  Private
exports.getProspects = async (req, res) => {
  try {
    const {
      stage,
      source,
      search,
      serviceStatus,
      assignedTeam,
      assignedTo,
      priority,
      serviceType,
      startDate,
      endDate,
      page = 1,
      limit = 10,
    } = req.query;

    // Auto-flag overdue scheduled/pending service tasks whose scheduledDate has passed
    await Prospect.updateMany(
      {
        isDeleted: false,
        scheduledDate: { $lt: new Date(), $ne: null },
        serviceStatus: { $in: ['scheduled', 'pending', 'assigned'] },
        stage: { $nin: ['won', 'lost'] },
      },
      { $set: { serviceStatus: 'overdue' } }
    );

    const query = { isDeleted: false };

    if (stage) query.stage = stage;
    if (source) query.source = source;
    if (serviceStatus) query.serviceStatus = serviceStatus;
    if (assignedTeam) query.assignedTeam = assignedTeam;
    if (assignedTo) query.assignedTo = assignedTo;
    if (priority) query.priority = priority;
    if (serviceType) query.serviceType = { $regex: serviceType, $options: 'i' };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { serviceType: { $regex: search, $options: 'i' } },
      ];
    }

    const total = await Prospect.countDocuments(query);
    const prospects = await Prospect.find(query)
      .populate('assignedTo', 'name email role team')
      .populate('assignedEmployee', 'name email role team')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: prospects.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      prospects,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create prospect
// @route   POST /api/prospects
// @access  Private
exports.createProspect = async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.stage === 'won') {
      payload.closedAt = payload.closedAt || new Date();
      if (!payload.serviceStatus || payload.serviceStatus === 'pending') {
        payload.serviceStatus = 'completed';
        payload.completedAt = payload.completedAt || new Date();
      }
    }
    if (payload.serviceStatus === 'completed' && !payload.completedAt) {
      payload.completedAt = new Date();
    }
    if (payload.assignedTo && !payload.serviceStatus) {
      payload.serviceStatus = 'assigned';
    }

    const prospect = await Prospect.create(payload);

    logActivity({
      req,
      documentType: 'Prospect',
      documentId: prospect._id,
      documentNumber: `${prospect.firstName} ${prospect.lastName}`.trim(),
      partyName: `${prospect.firstName} ${prospect.lastName}`.trim(),
      action: 'Create',
    });

    res.status(201).json({ success: true, message: 'Prospect created successfully', prospect });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update prospect
// @route   PUT /api/prospects/:id
// @access  Private
exports.updateProspect = async (req, res) => {
  try {
    const oldProspect = await Prospect.findOne({ _id: req.params.id, isDeleted: false })
      .populate('assignedTo', 'name email role team');

    const payload = { ...req.body };
    if (payload.stage === 'won' && oldProspect?.stage !== 'won') {
      payload.closedAt = payload.closedAt || new Date();
      if (!payload.serviceStatus) {
        payload.serviceStatus = 'completed';
        payload.completedAt = payload.completedAt || new Date();
      }
    }
    if (payload.serviceStatus === 'completed' && !oldProspect?.completedAt) {
      payload.completedAt = payload.completedAt || new Date();
    }

    const prospect = await Prospect.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      payload,
      { new: true, runValidators: true }
    )
      .populate('assignedTo', 'name email role team')
      .populate('assignedEmployee', 'name email role team');

    if (!prospect) {
      return res.status(404).json({ success: false, message: 'Prospect not found' });
    }

    if (oldProspect) {
      logActivity({
        req,
        documentType: 'Prospect',
        documentId: prospect._id,
        documentNumber: `${prospect.firstName} ${prospect.lastName}`.trim(),
        partyName: `${prospect.firstName} ${prospect.lastName}`.trim(),
        action: 'Edited',
        before: oldProspect.toObject(),
        after: prospect.toObject(),
        trackedFields: PROSPECT_TRACKED_FIELDS,
      });
    }

    res.status(200).json({ success: true, message: 'Prospect updated successfully', prospect });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete prospect (soft delete)
// @route   DELETE /api/prospects/:id
// @access  Private/Admin
exports.deleteProspect = async (req, res) => {
  try {
    const prospect = await Prospect.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );

    if (!prospect) {
      return res.status(404).json({ success: false, message: 'Prospect not found' });
    }

    logActivity({
      req,
      documentType: 'Prospect',
      documentId: prospect._id,
      documentNumber: `${prospect.firstName} ${prospect.lastName}`.trim(),
      partyName: `${prospect.firstName} ${prospect.lastName}`.trim(),
      action: 'Delete',
    });

    res.status(200).json({ success: true, message: 'Prospect deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get prospect stats
// @route   GET /api/prospects/stats
// @access  Private
exports.getProspectStats = async (req, res) => {
  try {
    const [total, qualified, negotiation, won, byStage, byServiceStatus] = await Promise.all([
      Prospect.countDocuments({ isDeleted: false }),
      Prospect.countDocuments({ isDeleted: false, stage: 'qualified' }),
      Prospect.countDocuments({ isDeleted: false, stage: 'negotiation' }),
      Prospect.countDocuments({ isDeleted: false, stage: 'won' }),
      Prospect.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$stage', count: { $sum: 1 }, totalValue: { $sum: '$estimatedValue' } } },
        { $sort: { count: -1 } },
      ]),
      Prospect.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: { $ifNull: ['$serviceStatus', 'pending'] }, count: { $sum: 1 } } },
      ]),
    ]);

    const statusMap = byServiceStatus.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      stats: {
        total,
        qualified,
        negotiation,
        won,
        scheduled: statusMap.scheduled || 0,
        pending: statusMap.pending || 0,
        overdue: statusMap.overdue || 0,
        completed: statusMap.completed || 0,
        assigned: statusMap.assigned || 0,
        inProgress: statusMap.in_progress || 0,
      },
      byStage,
      byServiceStatus,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Import prospects from Excel
// @route   POST /api/prospects/import
// @access  Private/Admin
exports.importProspectsFromExcel = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: 'Excel file is required' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheet = workbook.SheetNames[0];

    if (!firstSheet) {
      return res.status(400).json({ success: false, message: 'Excel file has no sheets' });
    }

    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' });
    if (!rows.length) {
      return res.status(400).json({ success: false, message: 'Excel sheet is empty' });
    }

    let created = 0;
    let updated = 0;
    const skipped = [];

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const payload = mapExcelRowToProspect(row);

      if (!payload.firstName || !payload.lastName || !payload.email || !payload.phone) {
        skipped.push({ row: index + 2, reason: 'Missing required fields: firstName, lastName, email or phone' });
        continue;
      }

      const emailRegex = /^\S+@\S+\.\S+$/;
      if (!emailRegex.test(payload.email)) {
        skipped.push({ row: index + 2, reason: 'Invalid email format' });
        continue;
      }

      const existingProspect = await Prospect.findOne({ email: payload.email });
      if (existingProspect) {
        const updatePayload = {
          ...payload,
          isDeleted: false,
          company: payload.company || existingProspect.company,
          notes: payload.notes || existingProspect.notes,
        };
        await Prospect.findByIdAndUpdate(existingProspect._id, updatePayload, { runValidators: true });
        updated += 1;
      } else {
        await Prospect.create(payload);
        created += 1;
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Prospect import completed',
      summary: {
        totalRows: rows.length,
        created,
        updated,
        skipped: skipped.length,
      },
      skipped,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export prospects to Excel
// @route   GET /api/prospects/export
// @access  Private/Admin
exports.exportProspectsToExcel = async (req, res) => {
  try {
    const prospects = await Prospect.find({ isDeleted: false }).sort({ createdAt: -1 }).lean();

    const excelRows = prospects.map((prospect) => ({
      firstName: prospect.firstName,
      lastName: prospect.lastName,
      email: prospect.email,
      phone: prospect.phone,
      company: prospect.company || '',
      stage: prospect.stage,
      source: prospect.source,
      estimatedValue: prospect.estimatedValue || 0,
      notes: prospect.notes || '',
      createdAt: prospect.createdAt,
      updatedAt: prospect.updatedAt,
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Prospects');

    const fileBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const fileName = `prospects-${new Date().toISOString().slice(0, 10)}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.status(200).send(fileBuffer);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
