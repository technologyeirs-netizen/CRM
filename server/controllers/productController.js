// Product controller (CRM) — talks directly to the SAME "products" collection
// that the website backend (web-server) uses. Preserves all website fields while
// adding CRM inventory fields (GST classification, godown, serial number, SKU).
const mongoose = require('mongoose');
const WebsiteProduct = require('../models/Products'); // maps to the shared "products" collection
const Godown = require('../models/Godown');
const { resolveGstDetails } = require('../utils/gstHelper');

const buildUniqueSerialNumber = async () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `EIRS-SN-${datePart}-${rand}`;
    const exists = await WebsiteProduct.exists({ serialNumber: candidate });
    if (!exists) return candidate;
  }
  return `EIRS-SN-${datePart}-${Date.now().toString().slice(-5)}`;
};

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureUniqueSerial = async (serialNumber, excludeId = null) => {
  const trimmed = String(serialNumber || '').trim();
  if (!trimmed) return '';

  const query = {
    serialNumber: { $regex: `^${escapeRegex(trimmed)}$`, $options: 'i' },
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const duplicate = await WebsiteProduct.findOne(query).select('_id productName serialNumber');
  if (duplicate) {
    const err = new Error(`Serial number "${trimmed}" is already assigned to "${duplicate.productName}"`);
    err.statusCode = 400;
    throw err;
  }
  return trimmed;
};

const resolveGodown = async (godownId) => {
  if (!godownId) return { godown: null, godownName: '' };
  if (!mongoose.Types.ObjectId.isValid(godownId)) {
    const err = new Error('Invalid godown ID selected');
    err.statusCode = 400;
    throw err;
  }
  const godownDoc = await Godown.findOne({ _id: godownId, isDeleted: { $ne: true } }).select('name');
  if (!godownDoc) {
    const err = new Error('Selected godown not found');
    err.statusCode = 404;
    throw err;
  }
  return { godown: godownDoc._id, godownName: godownDoc.name };
};

exports.generateSerialNumber = async (req, res) => {
  try {
    const serialNumber = await buildUniqueSerialNumber();
    res.status(200).json({ success: true, serialNumber });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProducts = async (req, res) => {
  try {
    const { search, category, godown, gstClassification, page = 1, limit = 500 } = req.query;

    const query = {};

    if (category && mongoose.Types.ObjectId.isValid(category)) {
      query.category = category;
    }

    if (godown && mongoose.Types.ObjectId.isValid(godown)) {
      query.godown = godown;
    }

    if (gstClassification) {
      query.gstClassification = gstClassification;
    }

    if (search) {
      query.$or = [
        { productName: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { modelNo: { $regex: search, $options: 'i' } },
        { hsn: { $regex: search, $options: 'i' } },
        { serialNumber: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { godownName: { $regex: search, $options: 'i' } },
      ];
    }

    const total = await WebsiteProduct.countDocuments(query);

    const products = await WebsiteProduct.find(query)
      .populate({ path: 'category', model: 'Category', select: 'name' })
      .populate({ path: 'godown', model: 'Godown', select: 'name city state pincode' })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      count: products.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const product = await WebsiteProduct.findById(req.params.id)
      .populate({ path: 'category', model: 'Category', select: 'name' })
      .populate({ path: 'godown', model: 'Godown', select: 'name city state pincode' });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createProduct = async (req, res) => {
  try {
    const data = req.body;

    if (!data.productName || !String(data.productName).trim()) {
      return res.status(400).json({ success: false, message: 'Product name is required' });
    }

    if (!data.category || !mongoose.Types.ObjectId.isValid(data.category)) {
      return res.status(400).json({ success: false, message: 'A valid category is required' });
    }

    const images = Array.isArray(data.images) ? data.images.filter(Boolean) : [];
    const { gstClassification, gstTaxRate } = resolveGstDetails({
      gstClassification: data.gstClassification,
      gstTaxRate: data.gstTaxRate,
    });

    const { godown, godownName } = await resolveGodown(data.godown);

    let serialNumber = String(data.serialNumber || '').trim();
    if (!serialNumber && data.autoGenerateSerial) {
      serialNumber = await buildUniqueSerialNumber();
    } else if (serialNumber) {
      serialNumber = await ensureUniqueSerial(serialNumber);
    }

    const product = await WebsiteProduct.create({
      productName: String(data.productName).trim(),
      hsn: data.hsn || '',
      category: data.category,
      subcategory: data.subcategory || '',
      submenu: data.submenu || '',
      channels: data.channels || '',
      brand: data.brand || '',
      description: data.description || '',
      modelNo: data.modelNo || '',
      images,
      image: images[0] || '',
      price: Number(data.price) || 0,
      stock: Math.max(0, Number(data.stock) || 0),
      discount: Number(data.discount) || 0,
      isFeatured: Boolean(data.isFeatured),
      gstClassification,
      gstTaxRate,
      godown,
      godownName,
      serialNumber,
      sku: String(data.sku || '').trim(),
      measuringUnit: String(data.measuringUnit || 'PCS').trim() || 'PCS',
    });

    const populated = await WebsiteProduct.findById(product._id)
      .populate({ path: 'category', model: 'Category', select: 'name' })
      .populate({ path: 'godown', model: 'Godown', select: 'name city state pincode' });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A product with this serial number already exists',
      });
    }
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const data = req.body;

    if (data.category && !mongoose.Types.ObjectId.isValid(data.category)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID sent' });
    }

    const images = Array.isArray(data.images) ? data.images.filter(Boolean) : undefined;

    const updatePayload = {
      productName: data.productName !== undefined ? String(data.productName).trim() : undefined,
      hsn: data.hsn,
      category: data.category,
      subcategory: data.subcategory,
      submenu: data.submenu,
      channels: data.channels,
      brand: data.brand,
      description: data.description,
      modelNo: data.modelNo,
      price: data.price !== undefined ? Number(data.price) || 0 : undefined,
      stock: data.stock !== undefined ? Math.max(0, Number(data.stock) || 0) : undefined,
      discount: data.discount !== undefined ? Number(data.discount) || 0 : undefined,
      isFeatured: data.isFeatured,
      sku: data.sku !== undefined ? String(data.sku).trim() : undefined,
      measuringUnit:
        data.measuringUnit !== undefined
          ? String(data.measuringUnit || 'PCS').trim() || 'PCS'
          : undefined,
    };

    if (data.gstClassification !== undefined || data.gstTaxRate !== undefined) {
      const gst = resolveGstDetails({
        gstClassification: data.gstClassification,
        gstTaxRate: data.gstTaxRate,
      });
      updatePayload.gstClassification = gst.gstClassification;
      updatePayload.gstTaxRate = gst.gstTaxRate;
    }

    if (data.godown !== undefined) {
      const { godown, godownName } = await resolveGodown(data.godown);
      updatePayload.godown = godown;
      updatePayload.godownName = godownName;
    }

    if (data.serialNumber !== undefined || data.autoGenerateSerial) {
      let serialNumber = String(data.serialNumber || '').trim();
      if (!serialNumber && data.autoGenerateSerial) {
        serialNumber = await buildUniqueSerialNumber();
      } else if (serialNumber) {
        serialNumber = await ensureUniqueSerial(serialNumber, req.params.id);
      }
      updatePayload.serialNumber = serialNumber;
    }

    if (images) {
      updatePayload.images = images;
      updatePayload.image = images[0] || '';
    }

    Object.keys(updatePayload).forEach(
      (key) => updatePayload[key] === undefined && delete updatePayload[key]
    );

    const product = await WebsiteProduct.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true,
    })
      .populate({ path: 'category', model: 'Category', select: 'name' })
      .populate({ path: 'godown', model: 'Godown', select: 'name city state pincode' });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A product with this serial number already exists',
      });
    }
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const product = await WebsiteProduct.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
