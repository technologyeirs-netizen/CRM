export const BILLING_OPTIONS = [
  "Standard Supply",
  "Pump Plate",
  "Service & Installation",
];

export const MEASURING_UNITS = [
  "PCS",
  "Nos",
  "Set",
  "Box",
  "Meter",
  "Sq. Ft",
  "Kg",
  "Pump Plate",
  "Service",
  "Job",
  "Month",
  "Year",
];

export const normalizePrefix = (rawPrefix = "", financialYear = "") => {
  const cleanPrefix = String(rawPrefix || "").trim().replace(/\/+$/, "");
  const cleanFy = String(financialYear || "").trim().replace(/^\/+|\/+$/g, "");
  if (cleanPrefix && cleanFy) return `${cleanPrefix}/${cleanFy}/`;
  if (cleanPrefix) return `${cleanPrefix}/`;
  if (cleanFy) return `${cleanFy}/`;
  return "";
};

export const computeLineItemMetrics = (
  item,
  globalDiscount = 0,
  defaultPricingMode = "without_tax"
) => {
  const qty = Number(item.qty || 1);
  const salesPrice = Number(item.salesPrice || 0);
  const gross = salesPrice * qty;

  const itemDiscPct = Number(item.discountOnSalesPrice || 0);
  const globalDiscPct = Number(globalDiscount || 0);
  const discountAmount =
    (gross * itemDiscPct) / 100 + (gross * globalDiscPct) / 100;
  const afterDiscount = gross - discountAmount;

  const taxRate = Number(item.tax ?? item.gstTaxRate ?? 0);
  const mode = item.pricingMode || defaultPricingMode || "without_tax";

  let taxable = afterDiscount;
  let taxAmount = 0;
  let finalAmount = afterDiscount;

  if (mode === "with_tax" && taxRate > 0) {
    taxable = afterDiscount / (1 + taxRate / 100);
    taxAmount = afterDiscount - taxable;
    finalAmount = afterDiscount;
  } else {
    taxable = afterDiscount;
    taxAmount = (taxable * taxRate) / 100;
    finalAmount = taxable + taxAmount;
  }

  return {
    gross,
    discountAmount,
    taxable,
    taxAmount,
    finalAmount,
  };
};

export const useInvoiceCalculations = ({
  invoiceItems,
  globalDiscount,
  additionalCharges,
  applyTCS,
  selectedTCS,
  autoRoundOff,
  amountReceived,
  pricingMode = "without_tax",
}) => {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;

  invoiceItems.forEach((item) => {
    const metrics = computeLineItemMetrics(item, globalDiscount, pricingMode);
    subtotal += metrics.finalAmount;
    totalDiscount += metrics.discountAmount;
    totalTax += metrics.taxAmount;
  });

  const taxableAmount = subtotal + Number(additionalCharges || 0);

  const tcsAmount =
    applyTCS && selectedTCS
      ? (taxableAmount * selectedTCS.rate) / 100
      : 0;

  const amountBeforeRound = taxableAmount + tcsAmount;

  const roundedTotal = autoRoundOff
    ? Math.round(amountBeforeRound)
    : amountBeforeRound;

  const roundOffDifference = roundedTotal - amountBeforeRound;

  const totalAmount = roundedTotal;

  const balanceAmount = totalAmount - Number(amountReceived || 0);

  return {
    subtotal,
    taxableAmount,
    tcsAmount,
    roundOffDifference,
    totalAmount,
    balanceAmount,
    totalDiscount,
    totalTax,
  };
};
