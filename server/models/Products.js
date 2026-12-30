// models/WebsiteProduct.js

const mongoose = require('mongoose');

const WebsiteProductSchema = new mongoose.Schema(
{
  productName: String,
  hsn: String,
  category: mongoose.Schema.Types.ObjectId,
  subcategory: String,
  submenu: String,
  channels: String,
  brand: String,
  description: String,
  modelNo: String,
  image: String,
  images: [String],
  price: Number,
  stock: Number,
  isFeatured: Boolean,
  discount: Number,
  // CRM Inventory enhancements (optional, backward-compatible with shared Website collection)
  gstClassification: { type: String, trim: true, default: '' },
  gstTaxRate: { type: Number, default: 0, min: 0 },
  godown: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', default: null },
  godownName: { type: String, trim: true, default: '' },
  serialNumber: { type: String, trim: true, default: '' },
  sku: { type: String, trim: true, default: '' },
  measuringUnit: { type: String, trim: true, default: 'PCS' },
},
{
  timestamps: true
});

// Partial unique index ensures non-empty serial numbers are unique while allowing legacy/website records without serialNumber
WebsiteProductSchema.index(
  { serialNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { serialNumber: { $type: 'string', $gt: '' } },
  }
);

module.exports = mongoose.model(
  'WebsiteProduct',
  WebsiteProductSchema,
  'products'
);