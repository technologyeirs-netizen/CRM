// Shared billing, numbering, and line-item calculation helpers
// Used across SalesInvoice, SalesQuotation, and Settings controllers.

const BILLING_OPTIONS = [
  'Standard Supply',
  'Pump Plate',
  'Service & Installation',
];

const PRICING_MODES = ['without_tax', 'with_tax'];

const MEASURING_UNITS = [
  'PCS',
  'Nos',
  'Set',
  'Box',
  'Meter',
  'Sq. Ft',
  'Kg',
  'Pump Plate',
  'Service',
  'Job',
  'Month',
  'Year',
];

/**
 * Normalizes prefix + financialYear into a clean trailing-slash prefix
 * without producing double slashes such as "ET/QT//".
 */
const normalizePrefix = (rawPrefix = '', financialYear = '') => {
  const cleanPrefix = String(rawPrefix || '').trim().replace(/\/+$/, '');
  const cleanFy = String(financialYear || '').trim().replace(/^\/+|\/+$/g, '');

  if (cleanPrefix && cleanFy) {
    return `${cleanPrefix}/${cleanFy}/`;
  }
  if (cleanPrefix) {
    return `${cleanPrefix}/`;
  }
  if (cleanFy) {
    return `${cleanFy}/`;
  }
  return '';
};

/**
 * Formats line items consistently for both exclusive (without_tax) and
 * inclusive (with_tax) GST billing modes.
 */
const formatLineItems = (rawItems = [], { pricingMode = 'without_tax' } = {}) =>
  rawItems.map((item) => {
    const qty = Math.max(Number(item.qty || 1), 0);
    const salesPrice = Math.max(Number(item.salesPrice || 0), 0);
    const purchasePrice = Math.max(Number(item.purchasePrice || 0), 0);
    const gstTaxRate = Math.max(Number(item.gstTaxRate ?? item.tax ?? 0), 0);
    const discountPercent = Math.min(Math.max(Number(item.discountOnSalesPrice || 0), 0), 100);
    const itemPricingMode = item.pricingMode || pricingMode || 'without_tax';

    const grossAmount = qty * salesPrice;
    const discountAmount = (grossAmount * discountPercent) / 100;
    const afterDiscount = grossAmount - discountAmount;

    let taxableAmount = afterDiscount;
    let taxAmount = 0;
    let finalAmount = afterDiscount;

    if (itemPricingMode === 'with_tax' && gstTaxRate > 0) {
      taxableAmount = afterDiscount / (1 + gstTaxRate / 100);
      taxAmount = afterDiscount - taxableAmount;
      finalAmount = afterDiscount;
    } else {
      taxableAmount = afterDiscount;
      taxAmount = (taxableAmount * gstTaxRate) / 100;
      finalAmount = taxableAmount + taxAmount;
    }

    const itemType = item.itemType === 'service' ? 'service' : 'product';
    const itemRefModel =
      item.itemRefModel ||
      (itemType === 'service' ? 'WebsiteService' : 'WebsiteProduct');

    return {
      itemId: item._id || item.itemId || null,
      itemType,
      itemRefModel,
      name: item.name || '',
      itemCode: item.itemCode || '',
      serialNumber: item.serialNumber || '',
      hsnCode: item.hsnCode || item.hsn || item.sacCode || '',
      measuringUnit:
        item.measuringUnit || (itemType === 'service' ? 'Service' : 'PCS'),
      gstClassification: item.gstClassification || '',
      pricingMode: itemPricingMode,
      qty,
      salesPrice,
      purchasePrice,
      tax: gstTaxRate,
      gstTaxRate,
      discountOnSalesPrice: discountPercent,
      grossAmount: Number(grossAmount.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      taxableAmount: Number(taxableAmount.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      finalAmount: Number(finalAmount.toFixed(2)),
    };
  });

module.exports = {
  BILLING_OPTIONS,
  PRICING_MODES,
  MEASURING_UNITS,
  normalizePrefix,
  formatLineItems,
};
