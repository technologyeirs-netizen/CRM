// Shared GST classification and tax rate helper.
// Used by Products, Services, Invoices, and Quotations to avoid duplicating tax logic.

const GST_CLASSIFICATIONS = [
  { label: 'GST 0%', rate: 0 },
  { label: 'GST 5%', rate: 5 },
  { label: 'GST 12%', rate: 12 },
  { label: 'GST 18%', rate: 18 },
  { label: 'GST 28%', rate: 28 },
  { label: 'Exempt', rate: 0 },
  { label: 'Nil Rated', rate: 0 },
  { label: 'Non-GST', rate: 0 },
];

const CLASSIFICATION_TO_RATE = GST_CLASSIFICATIONS.reduce((acc, item) => {
  acc[item.label.toLowerCase()] = item.rate;
  return acc;
}, {});

const RATE_TO_CLASSIFICATION = {
  0: 'GST 0%',
  5: 'GST 5%',
  12: 'GST 12%',
  18: 'GST 18%',
  28: 'GST 28%',
};

/**
 * Resolves consistent { gstClassification, gstTaxRate } from user input.
 */
const resolveGstDetails = ({ gstClassification, gstTaxRate } = {}) => {
  const rawClass = String(gstClassification || '').trim();
  const hasExplicitRate =
    gstTaxRate !== undefined && gstTaxRate !== null && gstTaxRate !== '';

  if (rawClass) {
    const mapped = CLASSIFICATION_TO_RATE[rawClass.toLowerCase()];
    if (mapped !== undefined) {
      return {
        gstClassification:
          GST_CLASSIFICATIONS.find(
            (c) => c.label.toLowerCase() === rawClass.toLowerCase()
          )?.label || rawClass,
        gstTaxRate: mapped,
      };
    }
    const numeric = Number(gstTaxRate);
    return {
      gstClassification: rawClass,
      gstTaxRate: Number.isFinite(numeric) && numeric >= 0 ? numeric : 0,
    };
  }

  if (hasExplicitRate) {
    const numeric = Number(gstTaxRate);
    const safeRate = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
    return {
      gstClassification: RATE_TO_CLASSIFICATION[safeRate] || `GST ${safeRate}%`,
      gstTaxRate: safeRate,
    };
  }

  return {
    gstClassification: '',
    gstTaxRate: 0,
  };
};

module.exports = {
  GST_CLASSIFICATIONS,
  resolveGstDetails,
};
