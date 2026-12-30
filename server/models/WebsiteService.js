// Talks directly to the SAME "services" collection the website/app use.
const mongoose = require('mongoose');

const WebsiteServiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    availableDates: { type: [Date], default: [] },
    image: { type: String, default: null },
    features: {
      type: [
        {
          title: String,
          description: String,
          imageUrl: String,
        },
      ],
      default: [],
    },
    // CRM Service Inventory enhancements (optional, backward-compatible with website/app)
    sacCode: { type: String, trim: true, default: '' },
    gstClassification: { type: String, trim: true, default: '' },
    gstTaxRate: { type: Number, default: 0, min: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    serviceType: { type: String, trim: true, default: 'General Service' },
    measuringUnit: { type: String, trim: true, default: 'Service' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WebsiteService', WebsiteServiceSchema, 'services');
