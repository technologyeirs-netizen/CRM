const SalesQuotation = require("../models/SalesQuotation");
const SalesInvoice = require("../models/SalesInvoice");
const SalesSetting = require("../models/SalesSetting");
const { logActivity } = require("../utils/activityLogger");
const { adjustProductStock } = require("../utils/stockHelper");
const { normalizePrefix, formatLineItems } = require("../utils/billingHelper");

// Fields whose changes are worth showing in the audit history
// when a quotation is edited.
const QUOTATION_TRACKED_FIELDS = [
  "party.name",
  "fullQuotationNumber",
  "quotationDate",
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
  "status",
];

// ============================================
// NOTE ON STOCK:
// Creating, editing or deleting a Sales Quotation NEVER touches
// product stock. Stock is only deducted once, when the quotation
// is converted into a Sales Invoice (see convertQuotationToInvoice
// below) - that is the only place this module reduces item quantity.
// ============================================

const buildFormattedItems = (quotationItems = [], options = {}) =>
  formatLineItems(quotationItems, options);

// ============================================
// CREATE SALES QUOTATION
// ============================================
exports.createSalesQuotation = async (req, res) => {
  try {
    const {
      party = {},
      quotationItems = [],

      quotationPrefix,
      quotationNumber,
      quotationDate,

      notes = "",
      termsAndConditions = [],

      globalDiscount = 0,
      totalDiscount = 0,

      additionalCharges = 0,

      subtotal = 0,
      taxableAmount = 0,
      totalTax = 0,

      autoRoundOff = false,
      roundOffDifference = 0,

      totalAmount = 0,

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
    } = req.body;

    const formattedParty = {
      clientId: party?._id || party?.clientId || null,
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

    const formattedItems = buildFormattedItems(quotationItems, { pricingMode });

    const salesSetting = await SalesSetting.findOne();

    if (!salesSetting) {
      return res.status(400).json({
        success: false,
        message: "Sales Settings not configured.",
      });
    }

    const preferences = salesSetting.quotationPreferences || {};

    const finalPrefix =
      quotationPrefix !== undefined && String(quotationPrefix).trim() !== ""
        ? normalizePrefix(quotationPrefix)
        : normalizePrefix(
            preferences.quotationPrefix || "ET/QT/",
            preferences.financialYear
          );

    const finalNumber =
      quotationNumber ||
      String(preferences.currentQuotationNumber || 1).padStart(4, "0");

    const fullQuotationNumber = `${finalPrefix}${finalNumber}`;

    const quotation = await SalesQuotation.create({
      createdBy: req.user?._id || null,
      party: formattedParty,
      items: formattedItems,

      quotationPrefix: finalPrefix,
      quotationNumber: finalNumber,
      fullQuotationNumber,
      quotationDate: quotationDate || new Date(),

      notes,
      termsAndConditions,

      globalDiscount,
      totalDiscount,
      additionalCharges,

      subtotal,
      taxableAmount,
      totalTax,

      autoRoundOff,
      roundOffDifference,

      totalAmount,

      billingOption,
      pricingMode,
      referenceNumber,
      referredBy,
      referenceNotes,
      showWatermark,
      watermarkText,

      status: "Open",

      company: {
        logo: company?.logo || "",
        name: company?.name || "",
        gstin: company?.gstin || "",
        panNumber: company?.panNumber || "",
        mobile: company?.mobile || "",
        email: company?.email || "",
        website: company?.website || "",
        businessType: company?.businessType || "",
        registrationType: company?.registrationType || "",
        address: {
          street: company?.address?.street || "",
          city: company?.address?.city || "",
          state: company?.address?.state || "",
          pincode: company?.address?.pincode || "",
          country: company?.address?.country || "",
        },
      },

      bankDetails: {
        accountName: bankDetails?.accountName || "",
        accountHolder: bankDetails?.accountHolder || "",
        accountNumber: bankDetails?.accountNumber || "",
        bankName: bankDetails?.bankName || "",
        ifsc: bankDetails?.ifsc || "",
        branchName: bankDetails?.branchName || "",
        upiId: bankDetails?.upiId || "",
      },

      signature: {
        imageUrl: signature?.imageUrl || "",
      },
    });

    logActivity({
      req,
      documentType: "Quotation",
      documentId: quotation._id,
      documentNumber: quotation.fullQuotationNumber,
      partyName: quotation.party?.name || "",
      action: "Create",
    });

    // NOTE: Stock is intentionally NOT touched here.
    // It is only deducted when this quotation is converted to an invoice.

    const currentNumber = Number(preferences.currentQuotationNumber || 1);
    const savedNumber = Number(finalNumber);

    if (savedNumber < currentNumber) {
      // User entered an older quotation number. Don't change settings.
    } else if (savedNumber === currentNumber) {
      await SalesSetting.findByIdAndUpdate(salesSetting._id, {
        $set: {
          "quotationPreferences.currentQuotationNumber": currentNumber + 1,
        },
      });
    } else {
      await SalesSetting.findByIdAndUpdate(salesSetting._id, {
        $set: {
          "quotationPreferences.currentQuotationNumber": savedNumber + 1,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "Sales Quotation Created Successfully",
      quotation,
    });
  } catch (error) {
    console.log("CREATE SALES QUOTATION ERROR =>", error);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(400).json({
        success: false,
        message: `${field} already exists.`,
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || "Failed To Create Sales Quotation",
    });
  }
};

// ============================================
// GET ALL SALES QUOTATIONS
// ============================================
exports.getAllSalesQuotations = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.clientId) filter["party.clientId"] = req.query.clientId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search && String(req.query.search).trim()) {
      const s = String(req.query.search).trim();
      filter.$or = [
        { fullQuotationNumber: { $regex: s, $options: "i" } },
        { convertedInvoiceNumber: { $regex: s, $options: "i" } },
        { referenceNumber: { $regex: s, $options: "i" } },
        { "party.name": { $regex: s, $options: "i" } },
      ];
    }

    const [quotations, total] = await Promise.all([
      SalesQuotation.find(filter)
        .select(
          "quotationDate quotationPrefix quotationNumber fullQuotationNumber party.name party.clientId totalAmount status convertedInvoiceId convertedInvoiceNumber convertedAt billingOption pricingMode referenceNumber referredBy createdAt"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SalesQuotation.countDocuments(filter),
    ]);

    const formattedQuotations = quotations.map((q) => ({
      _id: q._id,
      date: q.quotationDate || null,
      quotationPrefix: q.quotationPrefix || "",
      serialNumber: q.quotationNumber || "",
      quotationNumber: q.fullQuotationNumber || "",
      partyName: q.party?.name || "",
      clientId: q.party?.clientId || null,
      amount: q.totalAmount || 0,
      status: q.status || "Open",
      convertedInvoiceId: q.convertedInvoiceId || null,
      convertedInvoiceNumber: q.convertedInvoiceNumber || "",
      convertedAt: q.convertedAt || null,
      billingOption: q.billingOption || "Standard Supply",
      pricingMode: q.pricingMode || "without_tax",
      referenceNumber: q.referenceNumber || "",
      referredBy: q.referredBy || "",
    }));

    return res.status(200).json({
      success: true,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      quotations: formattedQuotations,
    });
  } catch (error) {
    console.log("GET SALES QUOTATIONS ERROR =>", error);
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch Sales Quotations",
      error: error.message,
    });
  }
};

// ============================================
// GET SINGLE SALES QUOTATION
// ============================================
exports.getSingleSalesQuotation = async (req, res) => {
  try {
    const quotation = await SalesQuotation.findById(req.params.id);

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation Not Found",
      });
    }

    return res.status(200).json({
      success: true,
      quotation,
    });
  } catch (error) {
    console.log("GET SINGLE SALES QUOTATION ERROR =>", error);
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch Quotation",
      error: error.message,
    });
  }
};

// ============================================
// UPDATE SALES QUOTATION
// (only allowed while the quotation is still "Open")
// ============================================
exports.updateSalesQuotation = async (req, res) => {
  try {
    const oldQuotation = await SalesQuotation.findById(req.params.id);

    if (!oldQuotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation Not Found",
      });
    }

    if (oldQuotation.status === "Converted") {
      return res.status(400).json({
        success: false,
        message:
          "This quotation has already been converted to an invoice and can no longer be edited.",
      });
    }

    const {
      party = {},
      quotationItems = [],

      quotationPrefix,
      quotationNumber,
      quotationDate,

      notes,
      termsAndConditions,

      globalDiscount,
      totalDiscount,
      additionalCharges,

      subtotal,
      taxableAmount,
      totalTax,

      autoRoundOff,
      roundOffDifference,

      totalAmount,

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

    const formattedItems = buildFormattedItems(quotationItems, {
      pricingMode: pricingMode || oldQuotation.pricingMode || "without_tax",
    });

    const cleanPrefix =
      quotationPrefix !== undefined && String(quotationPrefix).trim() !== ""
        ? normalizePrefix(quotationPrefix)
        : oldQuotation.quotationPrefix;

    const quotation = await SalesQuotation.findByIdAndUpdate(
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

        items: formattedItems,

        quotationPrefix: cleanPrefix,
        quotationNumber,
        fullQuotationNumber: `${cleanPrefix}${quotationNumber}`,
        quotationDate,

        notes,
        termsAndConditions,

        globalDiscount,
        totalDiscount,
        additionalCharges,

        subtotal,
        taxableAmount,
        totalTax,

        autoRoundOff,
        roundOffDifference,

        totalAmount,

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
      { new: true, runValidators: true }
    );

    // NOTE: Editing a quotation's items does not touch stock.
    // Stock only changes when the quotation is converted to an invoice.

    logActivity({
      req,
      documentType: "Quotation",
      documentId: quotation._id,
      documentNumber: quotation.fullQuotationNumber,
      partyName: quotation.party?.name || "",
      action: "Edited",
      before: oldQuotation.toObject(),
      after: quotation.toObject(),
      trackedFields: QUOTATION_TRACKED_FIELDS,
    });

    return res.status(200).json({
      success: true,
      quotation,
    });
  } catch (error) {
    console.log("UPDATE SALES QUOTATION ERROR =>", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed To Update Quotation",
    });
  }
};

// ============================================
// DELETE SALES QUOTATION
// (a quotation never held any stock, so deleting one never
// needs to restore stock - only a converted invoice would)
// ============================================
exports.deleteSalesQuotation = async (req, res) => {
  try {
    const quotation = await SalesQuotation.findById(req.params.id);

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation Not Found",
      });
    }

    if (quotation.status === "Converted") {
      return res.status(400).json({
        success: false,
        message:
          "This quotation has already been converted to an invoice and cannot be deleted.",
      });
    }

    await SalesQuotation.findByIdAndDelete(req.params.id);

    logActivity({
      req,
      documentType: "Quotation",
      documentId: quotation._id,
      documentNumber: quotation.fullQuotationNumber,
      partyName: quotation.party?.name || "",
      action: "Delete",
    });

    return res.status(200).json({
      success: true,
      message: "Quotation Deleted Successfully",
    });
  } catch (error) {
    console.log("DELETE SALES QUOTATION ERROR =>", error);
    return res.status(500).json({
      success: false,
      message: "Failed To Delete Quotation",
      error: error.message,
    });
  }
};

// ============================================
// CONVERT QUOTATION -> SALES INVOICE
// This is the ONLY place a Sales Quotation flow reduces
// product stock: the moment it becomes a real invoice.
// ============================================
exports.convertQuotationToInvoice = async (req, res) => {
  try {
    const quotation = await SalesQuotation.findById(req.params.id);

    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: "Quotation Not Found",
      });
    }

    if (quotation.status === "Converted") {
      return res.status(400).json({
        success: false,
        message: "This quotation has already been converted to an invoice",
        invoiceId: quotation.convertedInvoiceId,
      });
    }

    const salesSetting = await SalesSetting.findOne();

    if (!salesSetting) {
      return res.status(400).json({
        success: false,
        message: "Sales Settings not configured.",
      });
    }

    const preferences = salesSetting.invoicePreferences || {};

    // Extract the quotation's exact serial number (e.g. "0006" from "ET/QT//0006")
    // so the converted invoice retains the SAME serial number.
    const qtSerialMatch = String(quotation.fullQuotationNumber || "").match(/(\d+)$/);
    const quotationSerial =
      String(quotation.quotationNumber || "").trim() ||
      (qtSerialMatch ? qtSerialMatch[1] : "") ||
      String(preferences.currentInvoiceNumber || 1).padStart(4, "0");

    const finalPrefix = req.body?.invoicePrefix
      ? normalizePrefix(req.body.invoicePrefix)
      : normalizePrefix(preferences.invoicePrefix, preferences.financialYear);

    const finalNumber = req.body?.invoiceNumber
      ? String(req.body.invoiceNumber).trim()
      : quotationSerial;

    let fullInvoiceNumber = `${finalPrefix}${finalNumber}`;

    // If an unrelated legacy invoice already occupies that exact string,
    // disambiguate cleanly while still preserving the quotation's serial number.
    const existingCollision = await SalesInvoice.findOne({ fullInvoiceNumber }).select("_id").lean();
    if (existingCollision) {
      const qtCandidate = `${finalPrefix}${finalNumber}-QT`;
      const qtCollision = await SalesInvoice.findOne({ fullInvoiceNumber: qtCandidate }).select("_id").lean();
      fullInvoiceNumber = qtCollision
        ? `${finalPrefix}${finalNumber}-${String(quotation._id).slice(-4).toUpperCase()}`
        : qtCandidate;
    }

    const paymentTermsDays = Number(preferences.defaultPaymentTerms || 0);
    const invDate = req.body?.invoiceDate ? new Date(req.body.invoiceDate) : new Date();
    const dueDate = req.body?.dueDate
      ? new Date(req.body.dueDate)
      : paymentTermsDays > 0
      ? new Date(invDate.getTime() + paymentTermsDays * 86400000)
      : invDate;

    const invoice = await SalesInvoice.create({
      createdBy: req.user?._id || quotation.createdBy || null,
      party: quotation.party,
      items: quotation.items,

      invoicePrefix: finalPrefix,
      invoiceNumber: finalNumber,
      fullInvoiceNumber,
      invoiceDate: invDate,

      paymentTerms: paymentTermsDays,
      dueDate,

      // Preserve exact quotation relationship and reference (e.g. ET/QT/0006)
      quotationId: quotation._id,
      quotationPrefix: quotation.quotationPrefix,
      quotationNumber: quotationSerial,
      quotationReference: quotation.fullQuotationNumber,

      billingOption: quotation.billingOption || "Standard Supply",
      pricingMode: quotation.pricingMode || "without_tax",
      referenceNumber: quotation.referenceNumber || quotation.fullQuotationNumber,
      referredBy: quotation.referredBy || "",
      referenceNotes: quotation.referenceNotes || "",
      showWatermark: quotation.showWatermark !== undefined ? quotation.showWatermark : true,
      watermarkText: quotation.watermarkText || "",

      notes: quotation.notes,
      termsAndConditions:
        salesSetting?.termsAndConditions?.salesInvoice || [],

      globalDiscount: quotation.globalDiscount,
      totalDiscount: quotation.totalDiscount,
      additionalCharges: quotation.additionalCharges,

      subtotal: quotation.subtotal,
      taxableAmount: quotation.taxableAmount,
      totalTax: quotation.totalTax,

      autoRoundOff: quotation.autoRoundOff,
      roundOffDifference: quotation.roundOffDifference,

      totalAmount: quotation.totalAmount,

      amountReceived: 0,
      balanceAmount: quotation.totalAmount,

      paymentMode: preferences.defaultPaymentMode || "Cash",

      status: "Unpaid",

      company: quotation.company,
      bankDetails: quotation.bankDetails,
      signature: quotation.signature,
    });

    // =========================
    // DEDUCT STOCK
    // This is the only place a sales-quotation-related flow
    // reduces product quantity (services are skipped automatically).
    // =========================
    await adjustProductStock(quotation.items, -1);

    // Keep quotation's own serial number & prefix unchanged!
    quotation.status = "Converted";
    quotation.convertedInvoiceId = invoice._id;
    quotation.convertedInvoiceNumber = invoice.fullInvoiceNumber;
    quotation.convertedAt = new Date();
    await quotation.save();

    // Only advance currentInvoiceNumber if the saved number matches or exceeds it
    const currentNumber = Number(preferences.currentInvoiceNumber || 1);
    const savedNumeric = Number(finalNumber);
    if (Number.isFinite(savedNumeric) && savedNumeric >= currentNumber) {
      await SalesSetting.findByIdAndUpdate(salesSetting._id, {
        $set: {
          "invoicePreferences.currentInvoiceNumber": savedNumeric + 1,
        },
      });
    }

    logActivity({
      req,
      documentType: "Invoice",
      documentId: invoice._id,
      documentNumber: invoice.fullInvoiceNumber,
      partyName: invoice.party?.name || "",
      action: "Create",
      changes: [
        {
          field: "quotationReference",
          from: "",
          to: quotation.fullQuotationNumber,
        },
      ],
    });

    logActivity({
      req,
      documentType: "Quotation",
      documentId: quotation._id,
      documentNumber: quotation.fullQuotationNumber,
      partyName: quotation.party?.name || "",
      action: "Edited",
      changes: [
        {
          field: "convertedInvoiceNumber",
          from: "",
          to: invoice.fullInvoiceNumber,
        },
      ],
    });

    return res.status(201).json({
      success: true,
      message: "Quotation converted to Sales Invoice successfully",
      invoice,
      quotation,
    });
  } catch (error) {
    console.log("CONVERT QUOTATION TO INVOICE ERROR =>", error);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(400).json({
        success: false,
        message: `${field} already exists.`,
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || "Failed To Convert Quotation To Invoice",
    });
  }
};
