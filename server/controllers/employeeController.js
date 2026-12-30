const Employee = require('../models/Employee');
const User = require('../models/User');
const FsmUser = require('../models/FsmUser');
const { TEAM_LABELS } = require('../config/roles');
const { decryptPassword } = require('../utils/passwordCrypto');

const CORE_TEAM_NAMES = [
  'Sales Team',
  'Technical Team',
  'Marketing Team',
  'Delivery Team / Field Team',
];

const inferTeamName = ({ team, department, role } = {}) => {
  if (team && String(team).trim()) return String(team).trim();
  const haystack = `${department || ''} ${role || ''}`.toLowerCase();
  if (haystack.includes('sales')) return 'Sales Team';
  if (haystack.includes('tech') || haystack.includes('engineer') || haystack.includes('support') || haystack.includes('service')) {
    return 'Technical Team';
  }
  if (haystack.includes('market') || haystack.includes('campaign') || haystack.includes('promo')) {
    return 'Marketing Team';
  }
  if (haystack.includes('deliver') || haystack.includes('field') || haystack.includes('dispatch') || haystack.includes('driver')) {
    return 'Delivery Team / Field Team';
  }
  if (haystack.includes('account') || haystack.includes('finance') || haystack.includes('billing')) {
    return 'Account Team';
  }
  if (haystack.includes('hr') || haystack.includes('human')) {
    return 'HR Team';
  }
  return 'Other';
};

// Converts an Employee doc into a plain object and swaps the hidden hashed
// password for the decrypted, human-readable password so the frontend can
// show it (and let admins edit it directly) in the Add/Edit Employee form.
const withVisiblePassword = (employeeDoc) => {
  if (!employeeDoc) return employeeDoc;
  const employee = employeeDoc.toObject ? employeeDoc.toObject() : { ...employeeDoc };
  employee.password = decryptPassword(employeeDoc.passwordEncrypted);
  delete employee.passwordEncrypted;
  return employee;
};

// @desc    Get all employees
// @route   GET /api/employees
// @access  Private
exports.getEmployees = async (req, res) => {
  try {
    const { status, region, team, search, page = 1, limit = 10 } = req.query;
    const query = { isDeleted: false };

    if (status) query.status = status;
    if (region) query.region = region;
    if (team) {
      if (team === 'Unassigned') {
        query.$or = [{ team: '' }, { team: { $exists: false } }];
      } else {
        query.team = team;
      }
    }
    if (search) {
      const searchConditions = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { role: { $regex: search, $options: 'i' } },
        { region: { $regex: search, $options: 'i' } },
        { team: { $regex: search, $options: 'i' } },
        { referenceName: { $regex: search, $options: 'i' } },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const total = await Employee.countDocuments(query);
    const employees = await Employee.find(query)
      .select('+passwordEncrypted')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: employees.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      employees: employees.map(withVisiblePassword),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current employee profile
// @route   GET /api/employees/me
// @access  Private
exports.getMyEmployeeProfile = async (req, res) => {
  try {
    const employee = await Employee.findOne({ email: req.user.email, isDeleted: false }).select('+passwordEncrypted');

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee profile not found' });
    }

    res.status(200).json({ success: true, employee: withVisiblePassword(employee) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update current employee profile
// @route   PUT /api/employees/me
// @access  Private
exports.updateMyEmployeeProfile = async (req, res) => {
  try {
    const { name, email, phone, department, region, notes, currentPassword, newPassword } = req.body;
    const normalizedEmail = email ? String(email).trim().toLowerCase() : undefined;

    const employee = await Employee.findOne({ email: req.user.email, isDeleted: false });
    const user = await User.findById(req.user.id).select('+password');

    if (!employee || !user) {
      return res.status(404).json({ success: false, message: 'Employee profile not found' });
    }

    if (normalizedEmail && normalizedEmail !== employee.email) {
      const emailConflict = await Promise.all([
        User.findOne({ email: normalizedEmail }),
        Employee.findOne({ email: normalizedEmail, isDeleted: { $ne: true } }),
      ]);

      if (emailConflict[0] || (emailConflict[1] && String(emailConflict[1]._id) !== String(employee._id))) {
        return res.status(400).json({ success: false, message: 'Email already in use' });
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, message: 'Current password is required to change password' });
      }

      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect' });
      }

      user.password = newPassword;
    }

    if (name) {
      employee.name = name;
      user.name = name;
    }
    if (normalizedEmail) {
      employee.email = normalizedEmail;
      user.email = normalizedEmail;
    }
    if (phone !== undefined) employee.phone = phone;
    if (department !== undefined) employee.department = department;
    if (region !== undefined) employee.region = region;
    if (notes !== undefined) employee.notes = notes;

    await employee.save();
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      employee,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create employee
// @route   POST /api/employees
// @access  Private
exports.createEmployee = async (req, res) => {
  try {
    const { password, email, ...employeeData } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required for employee login' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'A login account with this email already exists' });
    }

    const resolvedTeam = employeeData.team !== undefined ? employeeData.team : inferTeamName(employeeData);

    const employee = await Employee.create({
      ...employeeData,
      team: resolvedTeam,
      email: normalizedEmail,
      password,
    });

    try {
      const user = await User.create({
        name: employee.name,
        email: normalizedEmail,
        password,
        role: 'employee',
        team: resolvedTeam,
        referenceName: employee.referenceName || '',
        referencePhone: employee.referencePhone || '',
        isAdmin: false,
        isActive: employee.status !== 'inactive',
      });
      employee.userId = user._id;
      await employee.save();
    } catch (userError) {
      await Employee.findByIdAndDelete(employee._id);
      throw userError;
    }

    const employeeWithPassword = await Employee.findById(employee._id).select('+passwordEncrypted');

    res.status(201).json({ success: true, message: 'Employee created successfully', employee: withVisiblePassword(employeeWithPassword) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Employee with this email already exists' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
// @access  Private
exports.updateEmployee = async (req, res) => {
  try {
    const { password, email, ...employeeData } = req.body;
    const normalizedEmail = email ? String(email).trim().toLowerCase() : undefined;
    const existingEmployee = await Employee.findOne({ _id: req.params.id, isDeleted: false });

    if (!existingEmployee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    if (normalizedEmail && normalizedEmail !== existingEmployee.email) {
      const emailInUse = await User.findOne({ email: normalizedEmail });
      if (emailInUse) {
        return res.status(400).json({ success: false, message: 'A login account with this email already exists' });
      }
    }

    existingEmployee.set({
      ...employeeData,
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
    });

    if (password && String(password).trim()) {
      existingEmployee.password = password;
    }

    const employee = await existingEmployee.save();

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const user = await User.findOne({
      $or: [
        ...(employee.userId ? [{ _id: employee.userId }] : []),
        { email: existingEmployee.email },
      ],
    });
    if (user) {
      user.name = employee.name;
      user.email = employee.email;
      user.team = employee.team || '';
      user.referenceName = employee.referenceName || '';
      user.referencePhone = employee.referencePhone || '';
      user.isActive = employee.status !== 'inactive';
      if (password && String(password).trim()) {
        user.password = password;
      }
      await user.save();
      if (!employee.userId) {
        employee.userId = user._id;
        await employee.save();
      }
    } else if (password && String(password).trim()) {
      const createdUser = await User.create({
        name: employee.name,
        email: employee.email,
        password,
        role: 'employee',
        team: employee.team || '',
        referenceName: employee.referenceName || '',
        referencePhone: employee.referencePhone || '',
        isAdmin: false,
        isActive: employee.status !== 'inactive',
      });
      employee.userId = createdUser._id;
      await employee.save();
    }

    const employeeWithPassword = await Employee.findById(employee._id).select('+passwordEncrypted');

    res.status(200).json({ success: true, message: 'Employee updated successfully', employee: withVisiblePassword(employeeWithPassword) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete employee (soft delete)
// @route   DELETE /api/employees/:id
// @access  Private/Admin
exports.deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    await User.findOneAndUpdate(
      { email: employee.email },
      { isActive: false },
      { new: true }
    );

    res.status(200).json({ success: true, message: 'Employee deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get employee stats
// @route   GET /api/employees/stats
// @access  Private
exports.getEmployeeStats = async (req, res) => {
  try {
    const total = await Employee.countDocuments({ isDeleted: false });
    const active = await Employee.countDocuments({ isDeleted: false, status: 'active' });
    const onLeave = await Employee.countDocuments({ isDeleted: false, status: 'on-leave' });

    const [byRegion, byTeam] = await Promise.all([
      Employee.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$region', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Employee.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: { $ifNull: ['$team', 'Unassigned'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.status(200).json({ success: true, stats: { total, active, onLeave }, byRegion, byTeam });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get team-wise employee and user breakdown (Sales, Technical, Marketing, Delivery/Field, etc.)
// @route   GET /api/employees/teams/summary
// @access  Private
exports.getTeamStructureSummary = async (req, res) => {
  try {
    const [employees, teamUsers, fsmTechs] = await Promise.all([
      Employee.find({ isDeleted: false })
        .select('name email phone role department team region status userId referenceName referencePhone referenceRelation joinedAt')
        .sort({ name: 1 })
        .lean(),
      User.find({ accountType: 'team', status: 'active', isActive: true, role: { $nin: ['admin', 'superadmin', 'employee'] } })
        .select('name email role team status')
        .sort({ name: 1 })
        .lean(),
      FsmUser.find({ status: 'approved' })
        .select('fullName email phone isActive')
        .sort({ fullName: 1 })
        .lean(),
    ]);

    const teamMap = new Map();
    CORE_TEAM_NAMES.forEach((name) => {
      teamMap.set(name, {
        teamName: name,
        isCoreTeam: true,
        employees: [],
        teamUsers: [],
        fieldTechnicians: [],
      });
    });

    const ensureBucket = (name) => {
      if (!teamMap.has(name)) {
        teamMap.set(name, {
          teamName: name,
          isCoreTeam: CORE_TEAM_NAMES.includes(name),
          employees: [],
          teamUsers: [],
          fieldTechnicians: [],
        });
      }
      return teamMap.get(name);
    };

    employees.forEach((emp) => {
      const tName = inferTeamName(emp);
      ensureBucket(tName).employees.push({ ...emp, resolvedTeam: tName });
    });

    teamUsers.forEach((u) => {
      const tName = u.team || TEAM_LABELS[u.role] || 'Other';
      ensureBucket(tName).teamUsers.push(u);
    });

    // Field service technicians belong operationally under Delivery Team / Field Team
    fsmTechs.forEach((tech) => {
      ensureBucket('Delivery Team / Field Team').fieldTechnicians.push(tech);
    });

    const teams = Array.from(teamMap.values()).map((bucket) => {
      const activeEmployees = bucket.employees.filter((e) => e.status === 'active').length;
      const totalMembers =
        bucket.employees.length + bucket.teamUsers.length + bucket.fieldTechnicians.length;
      return {
        ...bucket,
        counts: {
          employees: bucket.employees.length,
          activeEmployees,
          teamUsers: bucket.teamUsers.length,
          fieldTechnicians: bucket.fieldTechnicians.length,
          totalMembers,
        },
      };
    });

    res.status(200).json({
      success: true,
      coreTeams: CORE_TEAM_NAMES,
      teams,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Assign or change an employee's team
// @route   PUT /api/employees/:id/team
// @access  Private (Admin / HR)
exports.assignEmployeeTeam = async (req, res) => {
  try {
    const { team } = req.body;
    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    employee.team = team || '';
    await employee.save();

    await User.findOneAndUpdate(
      { $or: [...(employee.userId ? [{ _id: employee.userId }] : []), { email: employee.email }] },
      { $set: { team: employee.team } }
    );

    res.status(200).json({
      success: true,
      message: `Employee assigned to ${employee.team || 'Unassigned'}`,
      employee,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single employee full profile (including documents)
// @route   GET /api/employees/:id
// @access  Private
exports.getEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false }).select('+passwordEncrypted');
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }
    res.status(200).json({ success: true, employee: withVisiblePassword(employee) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Upload / attach a document to an employee profile
// @route   POST /api/employees/:id/documents
// @access  Private (Admin / HR)
exports.addEmployeeDocument = async (req, res) => {
  try {
    const { title, category = 'Other', fileUrl, fileName = '', notes = '' } = req.body;
    if (!title || !fileUrl) {
      return res.status(400).json({ success: false, message: 'Document title and file are required' });
    }

    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    employee.documents.push({
      title: String(title).trim(),
      category: String(category || 'Other').trim(),
      fileUrl,
      fileName: String(fileName || title).trim(),
      notes: String(notes || '').trim(),
      uploadedBy: req.user?._id || null,
      uploadedAt: new Date(),
    });

    await employee.save();

    res.status(201).json({
      success: true,
      message: 'Document uploaded to employee profile',
      documents: employee.documents,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a document from an employee profile
// @route   DELETE /api/employees/:id/documents/:docId
// @access  Private (Admin / HR)
exports.deleteEmployeeDocument = async (req, res) => {
  try {
    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false });
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    employee.documents = (employee.documents || []).filter(
      (doc) => String(doc._id) !== String(req.params.docId)
    );
    await employee.save();

    res.status(200).json({
      success: true,
      message: 'Document removed',
      documents: employee.documents,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
