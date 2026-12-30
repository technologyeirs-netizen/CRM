const mongoose = require('mongoose');
const FsmUser = require('../models/FsmUser');
const FsmJob = require('../models/FsmJob');
const FsmLeave = require('../models/FsmLeave');
const cloudinary = require('../config/cloudinary');
const { getActiveLeaveForFsm, getOnLeaveMapForFsmIds } = require('../utils/fsmLeaveHelper');
const { logActivity } = require('../utils/activityLogger');

// Website ke leads raw "servicebookings" collection me padi hoti hain
// (websiteSyncController isi collection ko WebsiteSourceBooking naam se use karta hai).
const WebsiteSourceBooking =
  mongoose.models.WebsiteSourceBooking ||
  mongoose.model('WebsiteSourceBooking', new mongoose.Schema({}, { strict: false, collection: 'servicebookings' }));

// @desc    Get all FSM requests (optionally filter by status)
// @route   GET /api/fsm-admin/requests?status=pending
// @access  Private/Admin
exports.getAllFsmRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const fsmUsers = await FsmUser.find(filter).sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: fsmUsers.length, data: fsmUsers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single FSM request
// @route   GET /api/fsm-admin/requests/:id
// @access  Private/Admin
exports.getFsmRequestById = async (req, res) => {
  try {
    const fsmUser = await FsmUser.findById(req.params.id);
    if (!fsmUser) {
      return res.status(404).json({ success: false, message: 'FSM user not found' });
    }
    res.status(200).json({ success: true, data: fsmUser });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Approve an FSM request
// @route   PUT /api/fsm-admin/requests/:id/approve
// @access  Private/Admin
exports.approveFsmRequest = async (req, res) => {
  try {
    const fsmUser = await FsmUser.findById(req.params.id);
    if (!fsmUser) {
      return res.status(404).json({ success: false, message: 'FSM user not found' });
    }

    if (!fsmUser.documentsSubmitted) {
      return res.status(400).json({ success: false, message: 'Documents not submitted yet' });
    }

    fsmUser.status = 'approved';
    fsmUser.rejectionReason = null;
    fsmUser.reviewedAt = new Date();
    await fsmUser.save();

    res.status(200).json({ success: true, message: 'FSM approved successfully', data: fsmUser });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Reject an FSM request
// @route   PUT /api/fsm-admin/requests/:id/reject
// @access  Private/Admin
exports.rejectFsmRequest = async (req, res) => {
  try {
    const { reason } = req.body;
    const fsmUser = await FsmUser.findById(req.params.id);
    if (!fsmUser) {
      return res.status(404).json({ success: false, message: 'FSM user not found' });
    }

    // Rejected FSM ke documents Cloudinary se hata do (storage bachane ke liye)
    const docs = fsmUser.documents || {};
    const deletions = [
      docs.aadharCard?.publicId && cloudinary.uploader.destroy(docs.aadharCard.publicId),
      docs.panCard?.publicId && cloudinary.uploader.destroy(docs.panCard.publicId),
      docs.drivingLicense?.publicId && cloudinary.uploader.destroy(docs.drivingLicense.publicId),
      docs.passportPhoto?.publicId && cloudinary.uploader.destroy(docs.passportPhoto.publicId),
      docs.eirsIdCard?.publicId && cloudinary.uploader.destroy(docs.eirsIdCard.publicId),
      docs.videoClip?.publicId && cloudinary.uploader.destroy(docs.videoClip.publicId, { resource_type: 'video' }),
    ].filter(Boolean);
    await Promise.allSettled(deletions);

    fsmUser.status = 'rejected';
    fsmUser.rejectionReason = reason || 'Not specified';
    fsmUser.reviewedAt = new Date();
    fsmUser.isActive = false;
    await fsmUser.save();

    res.status(200).json({ success: true, message: 'FSM rejected', data: fsmUser });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================================
// FSM JOB REQUESTS (leads assigned to service men)
// ==========================================================

// @desc    Get all approved FSM technicians (for the "assign to" dropdown)
// @route   GET /api/fsm-admin/technicians
// @access  Private/Admin
exports.getFsmTechnicians = async (req, res) => {
  try {
    const technicians = await FsmUser.find({ status: 'approved' })
      .select('fullName phone email isActive')
      .sort({ fullName: 1 });

    const leaveMap = await getOnLeaveMapForFsmIds(technicians.map((t) => t._id));

    const data = technicians.map((t) => {
      const leave = leaveMap.get(String(t._id));
      return {
        ...t.toObject(),
        isOnLeave: Boolean(leave),
        currentLeave: leave
          ? { _id: leave._id, fromDate: leave.fromDate, toDate: leave.toDate, reason: leave.reason }
          : null,
      };
    });

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get website leads that don't have an active FSM job yet (ready to assign)
// @route   GET /api/fsm-admin/assignable-bookings
// @access  Private/Admin
exports.getAssignableBookings = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (search) {
      const regex = { $regex: String(search).trim(), $options: 'i' };
      filter.$or = [
        { serviceName: regex },
        { customerName: regex },
        { email: regex },
        { phoneNumber: regex },
      ];
    }

    const [bookings, assignedJobs] = await Promise.all([
      WebsiteSourceBooking.find(filter).sort({ createdAt: -1 }).limit(500),
      FsmJob.find({ status: { $ne: 'cancelled' } }).select('bookingId'),
    ]);

    const assignedBookingIds = new Set(assignedJobs.map((job) => String(job.bookingId)));
    const unassignedBookings = bookings.filter((booking) => !assignedBookingIds.has(String(booking._id)));

    res.status(200).json({ success: true, count: unassignedBookings.length, data: unassignedBookings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Assign a website lead to a service man (creates an FSM job with "pending" status)
// @route   POST /api/fsm-admin/jobs/assign
// @access  Private/Admin
exports.assignJob = async (req, res) => {
  try {
    const { bookingId, fsmUserId } = req.body;

    if (!bookingId || !fsmUserId) {
      return res.status(400).json({ success: false, message: 'bookingId and fsmUserId are required' });
    }

    const fsmUser = await FsmUser.findById(fsmUserId);
    if (!fsmUser || fsmUser.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Select a valid, approved service man' });
    }

    const activeLeave = await getActiveLeaveForFsm(fsmUser._id);
    if (activeLeave) {
      return res.status(400).json({
        success: false,
        message: `${fsmUser.fullName} is on leave (${activeLeave.fromDate.toDateString()} - ${activeLeave.toDate.toDateString()}). Choose another service man.`,
      });
    }

    const existingJob = await FsmJob.findOne({ bookingId: String(bookingId), status: { $ne: 'cancelled' } });
    if (existingJob) {
      return res.status(400).json({ success: false, message: 'This lead is already assigned to a service man' });
    }

    const booking = await WebsiteSourceBooking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Website booking/lead not found' });
    }

    const job = await FsmJob.create({
      bookingId: String(booking._id),
      serviceName: booking.serviceName || '',
      servicePrice: booking.servicePrice || 0,
      customerName: booking.customerName || '',
      customerEmail: booking.email || '',
      customerPhone: booking.phoneNumber || '',
      address: booking.address || '',
      notes: booking.notes || '',
      preferredDate: booking.preferredDate || null,
      assignedTo: fsmUser._id,
      assignedBy: req.user._id,
      status: 'pending',
    });

    logActivity({
      req,
      documentType: 'FSM Job',
      documentId: job._id,
      documentNumber: job.serviceName || String(job._id),
      partyName: job.customerName || '',
      action: 'Create',
      details: `Job Assigned To ${fsmUser.fullName}`,
    });

    res.status(201).json({
      success: true,
      message: `Lead assigned to ${fsmUser.fullName}. Status: pending`,
      data: job,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all FSM job requests (optionally filter by status / technician)
// @route   GET /api/fsm-admin/jobs?status=pending&fsmUserId=...
// @access  Private/Admin
exports.getAllFsmJobs = async (req, res) => {
  try {
    const { status, fsmUserId, search, startDate, endDate } = req.query;
    const filter = {};
    if (status === 'overdue') {
      filter.status = { $in: ['pending', 'accepted', 'in_progress'] };
      filter.preferredDate = { $lt: new Date(), $ne: null };
    } else if (status) {
      filter.status = status;
    }
    if (fsmUserId) filter.assignedTo = fsmUserId;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (search && String(search).trim()) {
      const s = String(search).trim();
      filter.$or = [
        { customerName: { $regex: s, $options: 'i' } },
        { serviceName: { $regex: s, $options: 'i' } },
        { customerPhone: { $regex: s, $options: 'i' } },
        { customerEmail: { $regex: s, $options: 'i' } },
      ];
    }

    const jobs = await FsmJob.find(filter)
      .populate('assignedTo', 'fullName phone email isActive')
      .populate('assignedBy', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: jobs.length, data: jobs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get a single FSM job request in detail
// @route   GET /api/fsm-admin/jobs/:id
// @access  Private/Admin
exports.getFsmJobById = async (req, res) => {
  try {
    const job = await FsmJob.findById(req.params.id)
      .populate('assignedTo', 'fullName phone email isActive')
      .populate('assignedBy', 'name email');

    if (!job) {
      return res.status(404).json({ success: false, message: 'FSM job not found' });
    }
    res.status(200).json({ success: true, data: job });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Reassign a job to a different service man (only before work has started)
// @route   PUT /api/fsm-admin/jobs/:id/reassign
// @access  Private/Admin
exports.reassignFsmJob = async (req, res) => {
  try {
    const { fsmUserId } = req.body;
    if (!fsmUserId) {
      return res.status(400).json({ success: false, message: 'fsmUserId is required' });
    }

    const job = await FsmJob.findById(req.params.id).populate('assignedTo', 'fullName');
    if (!job) {
      return res.status(404).json({ success: false, message: 'FSM job not found' });
    }

    if (['in_progress', 'completed'].includes(job.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot reassign - service man has already started/completed work on this job',
      });
    }

    const fsmUser = await FsmUser.findById(fsmUserId);
    if (!fsmUser || fsmUser.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Select a valid, approved service man' });
    }

    const activeLeave = await getActiveLeaveForFsm(fsmUser._id);
    if (activeLeave) {
      return res.status(400).json({
        success: false,
        message: `${fsmUser.fullName} is on leave (${activeLeave.fromDate.toDateString()} - ${activeLeave.toDate.toDateString()}). Choose another service man.`,
      });
    }

    const previousFsmName = job.assignedTo?.fullName || 'Unassigned';
    const previousStatus = job.status;

    job.assignedTo = fsmUser._id;
    job.assignedBy = req.user._id;
    job.status = 'pending';
    job.acceptedAt = null;
    await job.save();

    logActivity({
      req,
      documentType: 'FSM Job',
      documentId: job._id,
      documentNumber: job.serviceName || String(job._id),
      partyName: job.customerName || '',
      action: 'Edited',
      changes: [
        {
          field: 'assignedTo',
          label: 'Assigned To (Service Man)',
          oldValue: previousFsmName,
          newValue: fsmUser.fullName,
        },
        {
          field: 'status',
          label: 'Status',
          oldValue: previousStatus,
          newValue: 'pending',
        },
      ],
    });

    res.status(200).json({ success: true, message: `Reassigned to ${fsmUser.fullName}`, data: job });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Cancel an FSM job (frees up the lead so it can be assigned again)
// @route   PUT /api/fsm-admin/jobs/:id/cancel
// @access  Private/Admin
exports.cancelFsmJob = async (req, res) => {
  try {
    const job = await FsmJob.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'FSM job not found' });
    }
    if (job.status === 'completed') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a completed job' });
    }

    const previousStatus = job.status;

    job.status = 'cancelled';
    job.cancelReason = req.body.reason || 'Cancelled by admin';
    job.cancelledBy = 'admin';
    job.cancelledAt = new Date();
    await job.save();

    logActivity({
      req,
      documentType: 'FSM Job',
      documentId: job._id,
      documentNumber: job.serviceName || String(job._id),
      partyName: job.customerName || '',
      action: 'Edited',
      changes: [
        { field: 'status', label: 'Status', oldValue: previousStatus, newValue: 'cancelled' },
        { field: 'cancelReason', label: 'Cancel Reason', oldValue: '—', newValue: job.cancelReason },
      ],
      details: `Job Cancelled By Admin: ${job.cancelReason}`,
    });

    res.status(200).json({ success: true, message: 'FSM job cancelled', data: job });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================================
// FSM LEAVE REQUESTS
// ==========================================================

// @desc    Get all leave requests (optionally filter by fsmUserId / status)
// @route   GET /api/fsm-admin/leaves?fsmUserId=...&status=active
// @access  Private/Admin
exports.getAllFsmLeaves = async (req, res) => {
  try {
    const { fsmUserId, status } = req.query;
    const filter = {};
    if (fsmUserId) filter.fsmUser = fsmUserId;
    if (status) filter.status = status;

    const leaves = await FsmLeave.find(filter)
      .populate('fsmUser', 'fullName phone email isActive')
      .sort({ fromDate: -1 });

    const today = new Date();
    const data = leaves.map((leave) => {
      const obj = leave.toObject();
      const isCurrentlyOnLeave =
        leave.status === 'active' && leave.fromDate <= today && leave.toDate >= today;
      obj.isCurrentlyOnLeave = isCurrentlyOnLeave;
      return obj;
    });

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
