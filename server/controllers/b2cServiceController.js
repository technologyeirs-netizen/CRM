const mongoose = require('mongoose');
const Service = require('../models/WebsiteService');
const { resolveGstDetails } = require('../utils/gstHelper');

exports.getServices = async (req, res) => {
  try {
    const { search, category, gstClassification } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { sacCode: { $regex: search, $options: 'i' } },
        { serviceType: { $regex: search, $options: 'i' } },
      ];
    }
    if (category && mongoose.Types.ObjectId.isValid(category)) {
      query.category = category;
    }
    if (gstClassification) {
      query.gstClassification = gstClassification;
    }

    const services = await Service.find(query)
      .populate({ path: 'category', model: 'Category', select: 'name' })
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: services.length, services });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id).populate({
      path: 'category',
      model: 'Category',
      select: 'name',
    });
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.status(200).json({ success: true, service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createService = async (req, res) => {
  try {
    const data = req.body;
    if (!data.name || !data.description || data.price === undefined) {
      return res.status(400).json({ success: false, message: 'name, description and price are required' });
    }

    const { gstClassification, gstTaxRate } = resolveGstDetails({
      gstClassification: data.gstClassification,
      gstTaxRate: data.gstTaxRate,
    });

    const categoryId =
      data.category && mongoose.Types.ObjectId.isValid(data.category)
        ? data.category
        : null;

    const service = await Service.create({
      name: String(data.name).trim(),
      description: String(data.description).trim(),
      price: Number(data.price) || 0,
      availableDates: Array.isArray(data.availableDates) ? data.availableDates : [],
      image: data.image || null,
      features: Array.isArray(data.features) ? data.features : [],
      sacCode: String(data.sacCode || '').trim(),
      gstClassification,
      gstTaxRate,
      category: categoryId,
      serviceType: String(data.serviceType || 'General Service').trim() || 'General Service',
      measuringUnit: String(data.measuringUnit || 'Service').trim() || 'Service',
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    });

    const populated = await Service.findById(service._id).populate({
      path: 'category',
      model: 'Category',
      select: 'name',
    });

    res.status(201).json({ success: true, message: 'Service created successfully', service: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'A service with this name already exists' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateService = async (req, res) => {
  try {
    const data = req.body;
    const update = {
      name: data.name !== undefined ? String(data.name).trim() : undefined,
      description: data.description !== undefined ? String(data.description).trim() : undefined,
      price: data.price !== undefined ? Number(data.price) || 0 : undefined,
      availableDates: data.availableDates,
      image: data.image,
      features: data.features,
      sacCode: data.sacCode !== undefined ? String(data.sacCode).trim() : undefined,
      serviceType: data.serviceType !== undefined ? String(data.serviceType).trim() : undefined,
      measuringUnit: data.measuringUnit !== undefined ? String(data.measuringUnit).trim() : undefined,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : undefined,
    };

    if (data.category !== undefined) {
      update.category =
        data.category && mongoose.Types.ObjectId.isValid(data.category)
          ? data.category
          : null;
    }

    if (data.gstClassification !== undefined || data.gstTaxRate !== undefined) {
      const gst = resolveGstDetails({
        gstClassification: data.gstClassification,
        gstTaxRate: data.gstTaxRate,
      });
      update.gstClassification = gst.gstClassification;
      update.gstTaxRate = gst.gstTaxRate;
    }

    Object.keys(update).forEach((k) => update[k] === undefined && delete update[k]);

    const service = await Service.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).populate({ path: 'category', model: 'Category', select: 'name' });

    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.status(200).json({ success: true, message: 'Service updated successfully', service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteService = async (req, res) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.status(200).json({ success: true, message: 'Service deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
