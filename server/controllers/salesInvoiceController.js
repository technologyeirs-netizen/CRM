const SalesInvoice = require("../models/SalesInvoice");
const SalesSetting = require("../models/SalesSetting");
const WebsiteProduct = require("../models/Products");
const { logActivity } = require("../utils/activityLogger");
const { adjustProductStock } = require("../utils/stockHelper");
const { getRevenueScopeFilter } = require("../middleware/permission");
const { normalizePrefix, formatLineItems } = require("../utils/billingHelper");

// Fields whose changes are worth showing in the audit history
// when an invoice is edited.
const INVOICE_TRACKED_FIELDS = [
  "party.name",
  "fullInvoiceNumber",
  "quotationReference",
  "invoiceDate",
  "dueDate",
  "paymentTerms",
  "billingOption",
  "pricingMode",
  "referenceNumber",
  "referredBy",
  "notes",
  "items",
  "globalDiscount",
  "totalDiscount",
  "totalTax",
  "subtotal",
  "totalAmount",
  "amountReceived",
  "balanceAmount",
  "paymentMode",
  "status",
];

// ============================================
// NOTE ON STOCK:
// Creating a Sales Invoice directly (Create Sales Invoice) is the
// moment a sale is treated as fulfilled from inventory, so it
// deducts item quantity from stock immediately. Deleting an
// invoice restores that stock.
//
// A Sales Quotation (see salesQuotationController.js) never
// touches stock - stock only moves once a quotation is converted
// into an invoice, which internally creates the SalesInvoice
// record and deducts stock itself (it does not call the
// createSalesInvoice controller below, so stock is only ever
// deducted once per sale).
// ============================================

// ============================================
// CREATE SALES INVOICE
// ============================================
exports.createSalesInvoice = async (req, res) => {
try {
console.log("REQ BODY =>", req.body);
const {
  party = {},
  invoiceItems = [],

  invoicePrefix,
  invoiceNumber,
  invoiceDate,
  paymentTerms = 0,
  dueDate,

  notes = "",
  termsAndConditions = [],

  globalDiscount = 0,
  totalDiscount = 0,

  additionalCharges = 0,

  subtotal = 0,
  taxableAmount = 0,
  totalTax = 0,

  applyTCS = false,
  selectedTCS = null,
  tcsAmount = 0,

  autoRoundOff = false,
  roundOffDifference = 0,

  totalAmount = 0,

  amountReceived = 0,
  balanceAmount = 0,

  paymentMode = "Cash",

  status = "Unpaid",

  markAsPaid = false,

  company = {},

  bankDetails = {},

  signature = {},

  billingOption = "Standard Supply",
  pricingMode = "without_tax",
  referenceNumber = "",
  referredBy = "",
  referenceNotes = "",
  showWatermark = true,
  watermarkText = "",
  quotationId = null,
  quotationPrefix = "",
  quotationNumber = "",
  quotationReference = "",

} = req.body;

const formattedParty = {
  clientId: party?._id || null,

  name:
    party?.name ||
    `${party?.firstName || ""} ${party?.lastName || ""}`.trim(),

  phone: party?.phone || "",

  email: party?.email || "",

  balance: Number(party?.balance || 0),

  address:
    typeof party?.address === "string"
      ? party.address
      : party?.address?.street || "",
};

const formattedItems = formatLineItems(invoiceItems, { pricingMode });
const salesSetting =
  await SalesSetting.findOne();

if (!salesSetting) {
  return res.status(400).json({
    success: false,
    message: "Sales Settings not configured.",
  });
}

const preferences =
  salesSetting.invoicePreferences || {};
  
const finalPrefix =
  invoicePrefix !== undefined && String(invoicePrefix).trim() !== ""
    ? normalizePrefix(invoicePrefix)
    : normalizePrefix(preferences.invoicePrefix, preferences.financialYear);

const finalNumber =
  invoiceNumber ||
  String(
    preferences.currentInvoiceNumber || 1
  ).padStart(4, "0");

const fullInvoiceNumber =
  `${finalPrefix}${finalNumber}`;

const invoice =
  await SalesInvoice.create({

    createdBy: req.user?._id || null,

    party: formattedParty,

    items: formattedItems,

    invoicePrefix: finalPrefix,

    invoiceNumber: finalNumber,

    fullInvoiceNumber,

    invoiceDate,

    paymentTerms,

    dueDate,

    notes,

    termsAndConditions,

    globalDiscount,

    totalDiscount,

    additionalCharges,

    subtotal,

    taxableAmount,

    totalTax,

    applyTCS,

    selectedTCS,

    tcsAmount,

    autoRoundOff,

    roundOffDifference,

    totalAmount,

    amountReceived,

    balanceAmount,

    paymentMode,

    markAsFullyPaid: markAsPaid,

    status,

    billingOption,
    pricingMode,
    referenceNumber,
    referredBy,
    referenceNotes,
    showWatermark,
    watermarkText,
    quotationId,
    quotationPrefix,
    quotationNumber,
    quotationReference,

    pdfUrl: "",

    company: {

      logo:
        company?.logo || "",

      name:
        company?.name || "",

      gstin:
        company?.gstin || "",

      panNumber:
        company?.panNumber || "",

      mobile:
        company?.mobile || "",

      email:
        company?.email || "",

      website:
        company?.website || "",

      businessType:
        company?.businessType || "",

      registrationType:
        company?.registrationType || "",

      address: {

        street:
          company?.address?.street || "",

        city:
          company?.address?.city || "",

        state:
          company?.address?.state || "",

        pincode:
          company?.address?.pincode || "",

        country:
          company?.address?.country || "",

      },

    },

    bankDetails: {

      accountName:
        bankDetails?.accountName || "",

      accountHolder:
        bankDetails?.accountHolder || "",

      accountNumber:
        bankDetails?.accountNumber || "",

      bankName:
        bankDetails?.bankName || "",

      ifsc:
        bankDetails?.ifsc || "",

      branchName:
        bankDetails?.branchName || "",

      upiId:
        bankDetails?.upiId || "",

    },

    signature: {

      imageUrl:
        signature?.imageUrl || "",

    },

  });

console.log(
  "INVOICE SAVED =>",
  invoice
);

logActivity({
  req,
  documentType: "Invoice",
  documentId: invoice._id,
  documentNumber: invoice.fullInvoiceNumber,
  partyName: invoice.party?.name || "",
  action: "Create",
});

// =========================
// DEDUCT STOCK
// Creating a Sales Invoice directly is a real sale, so the
// item quantity is deducted from stock right away.
// =========================
await adjustProductStock(formattedItems, -1);

const currentNumber = Number(
  preferences.currentInvoiceNumber || 1
);

const savedNumber = Number(finalNumber);

// User entered an older invoice number.
// Don't change settings.
if (savedNumber < currentNumber) {
  // do nothing
}

// User used current invoice number.
// Increment settings.
else if (savedNumber === currentNumber) {

  await SalesSetting.findByIdAndUpdate(
    salesSetting._id,
    {
      $set: {
        "invoicePreferences.currentInvoiceNumber":
          currentNumber + 1,
      },
    }
  );

}

// User entered a future invoice number.
// Move settings ahead by one.
else {

  await SalesSetting.findByIdAndUpdate(
    salesSetting._id,
    {
      $set: {
        "invoicePreferences.currentInvoiceNumber":
          savedNumber + 1,
      },
    }
  );

}
return res.status(201).json({

  success: true,

  message:
    "Sales Invoice Created Successfully",

  invoice,

});

} catch (error) {

  console.log(
    "CREATE INVOICE ERROR =>",
    error
  );

  // Duplicate invoice number
  if (error.code === 11000) {

    const field =
      Object.keys(error.keyPattern || {})[0];

    return res.status(400).json({

      success: false,

      message:
        `${field} already exists.`,

    });

  }

  return res.status(500).json({

    success: false,

    message:
      error.message ||
      "Failed To Create Sales Invoice",

  });

}
};


// ============================================
// GET ALL SALES INVOICES
// ============================================
exports.getAllSalesInvoices = async (req, res) => {
try {
// PAGINATION (was previously ignored, causing the whole
// collection - with full nested items/company/bank data - to
// be fetched on every call. That's what was making the API
// slow and triggering the axios timeout on the client.)
const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
const skip = (page - 1) * limit;

const filter = { ...getRevenueScopeFilter(req) };
if (req.query.clientId) {
  filter["party.clientId"] = req.query.clientId;
}
if (req.query.status && ["Paid", "Unpaid"].includes(req.query.status)) {
  filter.status = req.query.status;
}
if (req.query.quotationOnly === "true") {
  filter.quotationReference = { $exists: true, $ne: "" };
}
if (req.query.search && String(req.query.search).trim()) {
  const s = String(req.query.search).trim();
  filter.$or = [
    { fullInvoiceNumber: { $regex: s, $options: "i" } },
    { quotationReference: { $regex: s, $options: "i" } },
    { referenceNumber: { $regex: s, $options: "i" } },
    { referredBy: { $regex: s, $options: "i" } },
    { "party.name": { $regex: s, $options: "i" } },
    { "party.phone": { $regex: s, $options: "i" } },
  ];
}

if (req.query.dateFilter || req.query.startDate || req.query.endDate) {
  const dateRange = {};
  const now = new Date();
  if (req.query.dateFilter === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    dateRange.$gte = start;
  } else if (req.query.dateFilter === "last7") {
    dateRange.$gte = new Date(now.getTime() - 7 * 86400000);
  } else if (req.query.dateFilter === "last30") {
    dateRange.$gte = new Date(now.getTime() - 30 * 86400000);
  } else if (req.query.dateFilter === "thisMonth") {
    dateRange.$gte = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (req.query.dateFilter === "last365") {
    dateRange.$gte = new Date(now.getTime() - 365 * 86400000);
  }
  if (req.query.startDate) {
    dateRange.$gte = new Date(req.query.startDate);
  }
  if (req.query.endDate) {
    const end = new Date(req.query.endDate);
    end.setHours(23, 59, 59, 999);
    dateRange.$lte = end;
  }
  if (Object.keys(dateRange).length > 0) {
    filter.invoiceDate = dateRange;
  }
}

const [invoices, total, aggStats] = await Promise.all([
  SalesInvoice.find(filter)
    // Only fetch the fields the list view actually needs -
    // skips heavy nested arrays like items/company/bankDetails.
    .select(
      "invoiceDate fullInvoiceNumber quotationId quotationPrefix quotationNumber quotationReference billingOption pricingMode referenceNumber referredBy party.name party.clientId dueDate totalAmount status paymentMode amountReceived balanceAmount createdAt"
    )
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean(),
  SalesInvoice.countDocuments(filter),
  SalesInvoice.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalSales: { $sum: "$totalAmount" },
        paidAmount: {
          $sum: { $cond: [{ $eq: ["$status", "Paid"] }, "$totalAmount", 0] },
        },
        unpaidAmount: {
          $sum: { $cond: [{ $eq: ["$status", "Unpaid"] }, "$totalAmount", 0] },
        },
        paidCount: { $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] } },
        unpaidCount: { $sum: { $cond: [{ $eq: ["$status", "Unpaid"] }, 1, 0] } },
        quotationConvertedCount: {
          $sum: {
            $cond: [
              { $gt: [{ $strLenCP: { $ifNull: ["$quotationReference", ""] } }, 0] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]),
]);

const formattedInvoices = invoices.map((invoice) => ({
  _id: invoice._id,

  date: invoice.invoiceDate || null,

  invoiceNumber:
    invoice.fullInvoiceNumber || "",

  quotationId: invoice.quotationId || null,
  quotationReference: invoice.quotationReference || "",
  billingOption: invoice.billingOption || "Standard Supply",
  pricingMode: invoice.pricingMode || "without_tax",
  referenceNumber: invoice.referenceNumber || "",
  referredBy: invoice.referredBy || "",

  partyName:
    invoice.party?.name || "",

  clientId:
    invoice.party?.clientId || null,

  dueIn:
    invoice.dueDate || null,

  amount:
    invoice.totalAmount || 0,

  status:
    invoice.status || "Unpaid",

  paymentMode:
    invoice.paymentMode || "Cash",

  amountReceived:
    invoice.amountReceived || 0,

  balanceAmount:
    invoice.balanceAmount || 0,
}));

const summary = aggStats?.[0] || {
  totalSales: 0,
  paidAmount: 0,
  unpaidAmount: 0,
  paidCount: 0,
  unpaidCount: 0,
  quotationConvertedCount: 0,
};

return res.status(200).json({
  success: true,
  total,
  page,
  totalPages: Math.ceil(total / limit) || 1,
  invoices: formattedInvoices,
  stats: {
    totalSales: summary.totalSales || 0,
    paidAmount: summary.paidAmount || 0,
    unpaidAmount: summary.unpaidAmount || 0,
    totalCount: total,
    paidCount: summary.paidCount || 0,
    unpaidCount: summary.unpaidCount || 0,
    quotationConvertedCount: summary.quotationConvertedCount || 0,
  },
});

} catch (error) {
console.log("GET SALES INVOICES ERROR =>", error);

return res.status(500).json({
  success: false,
  message: "Failed To Fetch Invoices",
  error: error.message,
});

}
};

// ============================================
// GET SINGLE SALES INVOICE
// ============================================
exports.getSingleSalesInvoice = async (req, res) => {
try {
const invoice = await SalesInvoice.findById(req.params.id);

if (!invoice) {
  return res.status(404).json({
    success: false,
    message: "Invoice Not Found",
  });
}

return res.status(200).json({
  success: true,
  invoice,
});

} catch (error) {
console.log("GET SINGLE SALES INVOICE ERROR =>", error);

return res.status(500).json({
  success: false,
  message: "Failed To Fetch Invoice",
  error: error.message,
});

}
};

// ============================================
// DELETE SALES INVOICE
// ============================================
exports.deleteSalesInvoice = async (req, res) => {
try {
const existingInvoice = await SalesInvoice.findById(req.params.id);

if (!existingInvoice) {
  return res.status(404).json({
    success: false,
    message: "Invoice Not Found",
  });
}

const invoice = await SalesInvoice.findByIdAndDelete(
req.params.id
);
if (!invoice) {
  return res.status(404).json({
    success: false,
    message: "Invoice Not Found",
  });
}

// =========================
// RESTORE STOCK
// Creating this invoice deducted stock, so deleting it
// must give that quantity back.
// =========================
await adjustProductStock(invoice.items, 1);

logActivity({
  req,
  documentType: "Invoice",
  documentId: invoice._id,
  documentNumber: invoice.fullInvoiceNumber,
  partyName: invoice.party?.name || "",
  action: "Delete",
});

return res.status(200).json({
  success: true,
  message: "Invoice Deleted Successfully",
});

} catch (error) {
console.log("DELETE SALES INVOICE ERROR =>", error);

return res.status(500).json({
  success: false,
  message: "Failed To Delete Invoice",
  error: error.message,
});

}
};

// ============================================
// UPDATE SALES INVOICE
// ============================================
exports.updateSalesInvoice = async (req, res) => {

  try {

    const oldInvoice = await SalesInvoice.findById(req.params.id);

    const {

      party = {},

      invoiceItems = [],

      invoicePrefix,

      invoiceNumber,

      invoiceDate,

      paymentTerms,

      dueDate,

      notes,

      termsAndConditions,

      globalDiscount,

      totalDiscount,

      additionalCharges,

      subtotal,

      taxableAmount,

      totalTax,

      applyTCS,

      selectedTCS,

      tcsAmount,

      autoRoundOff,

      roundOffDifference,

      totalAmount,

      amountReceived,

      balanceAmount,

      paymentMode,

      status,

      markAsPaid,

      company,

      bankDetails,

      signature,

      billingOption,
      pricingMode,
      referenceNumber,
      referredBy,
      referenceNotes,
      showWatermark,
      watermarkText,

    } = req.body;

    const formattedItems = formatLineItems(invoiceItems, {
      pricingMode: pricingMode || oldInvoice?.pricingMode || "without_tax",
    });

    const invoice =
      await SalesInvoice.findByIdAndUpdate(

        req.params.id,

        {

          party: {

            clientId: party?._id || party?.clientId,

            name: party?.name,

            phone: party?.phone,

            email: party?.email,

            balance: party?.balance,

            address:
              typeof party?.address === "string"
                ? party.address
                : party?.address?.street || "",

          },

          items:
            formattedItems,

          invoicePrefix,

          invoiceNumber,

          fullInvoiceNumber:
            `${invoicePrefix}${invoiceNumber}`,

          invoiceDate,

          paymentTerms,

          dueDate,

          notes,

          termsAndConditions,

          globalDiscount,

          totalDiscount,

          additionalCharges,

          subtotal,

          taxableAmount,

          totalTax,

          applyTCS,

          selectedTCS,

          tcsAmount,

          autoRoundOff,

          roundOffDifference,

          totalAmount,

          amountReceived,

          balanceAmount,

          paymentMode,

          status,

          markAsFullyPaid:
            markAsPaid,

          company,

          bankDetails,

          signature,

          ...(billingOption !== undefined ? { billingOption } : {}),
          ...(pricingMode !== undefined ? { pricingMode } : {}),
          ...(referenceNumber !== undefined ? { referenceNumber } : {}),
          ...(referredBy !== undefined ? { referredBy } : {}),
          ...(referenceNotes !== undefined ? { referenceNotes } : {}),
          ...(showWatermark !== undefined ? { showWatermark } : {}),
          ...(watermarkText !== undefined ? { watermarkText } : {}),

        },

        {

          new: true,

          runValidators: true,

        }

      );

    // =========================
    // ADJUST STOCK FOR THE EDIT
    // Give back whatever the old item quantities had deducted,
    // then deduct the new item quantities. Net effect: stock
    // always reflects only the current (latest) items on this
    // invoice, never double-counted.
    // =========================
    if (oldInvoice) {
      await adjustProductStock(oldInvoice.items, 1);
    }
    if (invoice) {
      await adjustProductStock(invoice.items, -1);
    }

    if (oldInvoice && invoice) {
      logActivity({
        req,
        documentType: "Invoice",
        documentId: invoice._id,
        documentNumber: invoice.fullInvoiceNumber,
        partyName: invoice.party?.name || "",
        action: "Edited",
        before: oldInvoice.toObject(),
        after: invoice.toObject(),
        trackedFields: INVOICE_TRACKED_FIELDS,
      });
    }

    return res.json({

      success: true,

      invoice,

    });

  }

  catch (err) {

    console.log(err);

    return res.status(500).json({

      success: false,

      message:
        err.message,

    });

  }

};


// ============================================
// GET REVENUE SUMMARY (scoped)
// ------------------------------------------------
// Account Manager (canViewFullRevenue: true) -> whole team's revenue.
// An employee under them (canViewFullRevenue: false) -> only the revenue
// from invoices THEY created. Same data, different lens — enforced with
// getRevenueScopeFilter() so the restriction can never be bypassed from
// the client side.
// ============================================
exports.getRevenueSummary = async (req, res) => {
  try {
    const filter = { ...getRevenueScopeFilter(req) };

    const [result] = await SalesInvoice.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
          totalReceived: { $sum: "$amountReceived" },
          totalOutstanding: { $sum: "$balanceAmount" },
          invoiceCount: { $sum: 1 },
          paidCount: { $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] } },
          unpaidCount: { $sum: { $cond: [{ $eq: ["$status", "Unpaid"] }, 1, 0] } },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      scope: req.permissions?.canViewFullRevenue ? "team" : "own",
      summary: result || {
        totalRevenue: 0,
        totalReceived: 0,
        totalOutstanding: 0,
        invoiceCount: 0,
        paidCount: 0,
        unpaidCount: 0,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch Revenue Summary",
      error: error.message,
    });
  }
};
