import React, { useLayoutEffect, useRef, useState } from "react";
import { toWords } from "number-to-words";

const fmt = (v) =>
  Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtWhole = (v) => Math.round(Number(v || 0)).toLocaleString("en-IN");

const fmtDate = (d) => {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function InvoiceTemplate({
  invoice,
  documentType = "invoice", // "invoice" | "quotation"
  watermarkOverride = null,
}) {
  const isQuotation = documentType === "quotation";
  const items = invoice?.items || [];

  const subtotal =
    invoice.subtotal ||
    items.reduce((sum, item) => sum + Number(item.finalAmount || 0), 0);

  const roundedAmount = Math.max(0, Math.round(Number(invoice.totalAmount || 0)));
  const amountInWords =
    toWords(roundedAmount).replace(/\b\w/g, (c) => c.toUpperCase()) +
    " Rupees Only";

  // Watermark resolution (status-aware or custom text)
  const showWatermark =
    watermarkOverride?.enabled !== undefined
      ? watermarkOverride.enabled
      : invoice?.showWatermark !== false;

  const resolvedWatermarkText = (() => {
    const custom =
      watermarkOverride?.text !== undefined
        ? watermarkOverride.text
        : invoice?.watermarkText;
    if (custom && String(custom).trim()) return String(custom).trim();
    if (isQuotation) {
      return invoice?.status === "Converted"
        ? "QUOTATION • CONVERTED"
        : "QUOTATION";
    }
    return invoice?.status === "Paid" ? "PAID" : "EIRS TECHNOLOGY";
  })();

  // ---------- one-page fit ----------
  const A4_PX = Math.floor((297 * 96) / 25.4) - 4;
  const itemCount = items.length;
  const baseLevel =
    itemCount <= 8
      ? 0
      : itemCount <= 14
      ? 1
      : itemCount <= 20
      ? 2
      : itemCount <= 28
      ? 3
      : itemCount <= 38
      ? 4
      : 5;

  const MAX_LEVEL = 5;

  const sig = [
    invoice._id,
    documentType,
    itemCount,
    invoice.totalAmount,
    invoice.termsAndConditions?.length || 0,
  ].join("|");

  const [extraLevel, setExtraLevel] = useState(0);
  const [fillerPx, setFillerPx] = useState(0);

  const rootRef = useRef(null);
  const fillerRef = useRef(null);

  const level = Math.min(MAX_LEVEL, baseLevel + extraLevel);

  const DENSITY = [
    { font: 13, py: 7 },
    { font: 12, py: 5 },
    { font: 11.5, py: 3 },
    { font: 10.5, py: 2 },
    { font: 10, py: 1 },
    { font: 9, py: 0 },
  ][level];

  const cellStyle = {
    paddingTop: DENSITY.py,
    paddingBottom: DENSITY.py,
    paddingLeft: 6,
    paddingRight: 6,
  };

  useLayoutEffect(() => {
    setExtraLevel(0);
  }, [sig]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const currentFiller = fillerRef.current?.offsetHeight || 0;
    const contentHeight = root.offsetHeight - currentFiller;

    if (contentHeight > A4_PX && level < MAX_LEVEL) {
      setExtraLevel((e) => e + 1);
      return;
    }

    setFillerPx(Math.max(0, A4_PX - contentHeight));
  }, [sig, level, A4_PX]);

  const docNumber = isQuotation
    ? invoice.fullQuotationNumber || invoice.fullInvoiceNumber
    : invoice.fullInvoiceNumber;

  const docDate = isQuotation
    ? invoice.quotationDate || invoice.invoiceDate
    : invoice.invoiceDate;

  const quotationRef = invoice.quotationReference || "";
  const hasBankDetails = Boolean(
    invoice.bankDetails?.accountNumber ||
      invoice.bankDetails?.bankName ||
      invoice.bankDetails?.upiId
  );

  const addressParts = [
    invoice.company?.address?.street,
    [
      invoice.company?.address?.city,
      invoice.company?.address?.state,
      invoice.company?.address?.country,
      invoice.company?.address?.pincode,
    ]
      .filter(Boolean)
      .join(", "),
  ].filter(Boolean);

  return (
    <div
      id="invoice-template"
      ref={rootRef}
      className="relative bg-white w-[210mm] shadow-xl p-3 rounded text-slate-900 overflow-hidden print:shadow-none print:p-2"
      style={{ fontSize: DENSITY.font }}
    >
      {/* ================= WATERMARK LAYER ================= */}
      {showWatermark && resolvedWatermarkText && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
        >
          <div
            className="text-center font-black uppercase tracking-[0.18em] whitespace-nowrap"
            style={{
              transform: "rotate(-34deg)",
              fontSize: resolvedWatermarkText.length > 16 ? "46px" : "64px",
              color: "rgba(100, 116, 139, 0.11)",
              border: "4px solid rgba(100, 116, 139, 0.08)",
              padding: "12px 32px",
              borderRadius: "12px",
            }}
          >
            {resolvedWatermarkText}
          </div>
        </div>
      )}

      {/* ================= DOCUMENT CONTENT ================= */}
      <div className="relative z-10">
        {/* ================= HEADER ================= */}
        <div className="border border-slate-800">
          <div className="grid grid-cols-12">
            {/* LEFT: ALIGNED LOGO + COMPANY DETAILS */}
            <div className="col-span-7 border-r border-slate-800 p-3 flex items-center gap-3.5">
              {invoice.company?.logo && (
                <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center border border-slate-200 rounded bg-white p-1">
                  <img
                    src={invoice.company.logo}
                    alt={invoice.company?.name || "EIRS Technology"}
                    className="max-w-full max-h-full object-contain"
                    crossOrigin="anonymous"
                  />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-900 leading-snug">
                  {invoice.company?.name || "EIRS TECHNOLOGY"}
                </h1>

                {addressParts.map((line, i) => (
                  <p key={i} className="text-[11px] text-slate-700 leading-snug">
                    {line}
                  </p>
                ))}

                <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">
                  {invoice.company?.gstin && (
                    <div className="truncate">
                      <span className="font-bold text-slate-800">GSTIN: </span>
                      <span>{invoice.company.gstin}</span>
                    </div>
                  )}
                  {invoice.company?.panNumber && (
                    <div className="truncate">
                      <span className="font-bold text-slate-800">PAN: </span>
                      <span>{invoice.company.panNumber}</span>
                    </div>
                  )}
                  {invoice.company?.mobile && (
                    <div className="truncate">
                      <span className="font-bold text-slate-800">Mobile: </span>
                      <span>{invoice.company.mobile}</span>
                    </div>
                  )}
                  {invoice.company?.email && (
                    <div className="truncate">
                      <span className="font-bold text-slate-800">Email: </span>
                      <span>{invoice.company.email}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT: COMPACT DOCUMENT TITLE & METADATA GRID */}
            <div className="col-span-5 flex flex-col">
              <div className="bg-slate-900 text-white px-3 py-1.5 flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-widest">
                  {isQuotation ? "QUOTATION" : "TAX INVOICE"}
                </span>
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/15">
                  {invoice.status || (isQuotation ? "Open" : "Unpaid")}
                </span>
              </div>

              <div className="grid grid-cols-2 flex-1 text-[11px] divide-x divide-y divide-slate-300">
                <div className="p-2 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                    {isQuotation ? "Quotation No." : "Invoice No."}
                  </span>
                  <span className="font-bold text-slate-900 text-xs mt-0.5 break-all">
                    {docNumber || "—"}
                  </span>
                </div>

                <div className="p-2 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                    {isQuotation ? "Quotation Date" : "Invoice Date"}
                  </span>
                  <span className="font-semibold text-slate-800 mt-0.5">
                    {fmtDate(docDate)}
                  </span>
                </div>

                {!isQuotation ? (
                  <>
                    <div className="p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        Quotation Ref.
                      </span>
                      <span className="font-bold text-indigo-700 mt-0.5 break-all">
                        {quotationRef || invoice.referenceNumber || "—"}
                      </span>
                    </div>
                    <div className="p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        Due Date / Mode
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5">
                        {invoice.dueDate ? fmtDate(invoice.dueDate) : "On Receipt"}
                        {invoice.paymentMode ? ` • ${invoice.paymentMode}` : ""}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        Reference No.
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5 break-all">
                        {invoice.referenceNumber || "—"}
                      </span>
                    </div>
                    <div className="p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        {invoice.convertedInvoiceNumber ? "Converted Invoice" : "Supply Option"}
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5">
                        {invoice.convertedInvoiceNumber ||
                          invoice.billingOption ||
                          "Standard Supply"}
                      </span>
                    </div>
                  </>
                )}

                <div className="p-2 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                    Billing Option
                  </span>
                  <span className="font-semibold text-slate-800 mt-0.5">
                    {invoice.billingOption || "Standard Supply"}
                  </span>
                </div>

                <div className="p-2 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                    {invoice.referredBy ? "Referred By" : "Tax Mode"}
                  </span>
                  <span className="font-semibold text-slate-800 mt-0.5">
                    {invoice.referredBy ||
                      (invoice.pricingMode === "with_tax"
                        ? "Inclusive of GST"
                        : "Exclusive of GST")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= BILL TO / SHIP TO ================= */}
        <div className="border-l border-r border-b border-slate-800">
          <div className="grid grid-cols-2 divide-x divide-slate-800">
            <div className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Bill To
              </div>
              <h3 className="font-bold text-sm text-slate-900 mt-0.5">
                {invoice.party?.name || "—"}
              </h3>
              {invoice.party?.address && (
                <p className="text-xs text-slate-700 leading-snug">
                  Address: {invoice.party.address}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 text-xs text-slate-700 mt-0.5">
                {invoice.party?.phone && <span>Mobile: {invoice.party.phone}</span>}
                {invoice.party?.email && <span>Email: {invoice.party.email}</span>}
              </div>
            </div>

            <div className="p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Ship To / Service Site
              </div>
              <h3 className="font-bold text-sm text-slate-900 mt-0.5">
                {invoice.party?.name || "—"}
              </h3>
              <p className="text-xs text-slate-700 leading-snug">
                Address: {invoice.party?.address || "Same as billing address"}
              </p>
              {invoice.referenceNotes && (
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Ref Note: {invoice.referenceNotes}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ================= ITEMS TABLE ================= */}
        <table className="w-full border border-t-0 border-slate-800 border-collapse table-fixed">
          <thead>
            <tr className="bg-slate-100 text-[11px] uppercase text-slate-700">
              <th style={cellStyle} className="border border-slate-800 w-[6%] text-center">
                S.No
              </th>
              <th style={cellStyle} className="border border-slate-800 text-left w-[36%]">
                Items / Services
              </th>
              <th style={cellStyle} className="border border-slate-800 w-[10%] text-center">
                HSN/SAC
              </th>
              <th style={cellStyle} className="border border-slate-800 w-[10%] text-center">
                Qty / Unit
              </th>
              <th style={cellStyle} className="border border-slate-800 w-[13%] text-right">
                Rate
              </th>
              <th style={cellStyle} className="border border-slate-800 w-[11%] text-right">
                Tax
              </th>
              <th style={cellStyle} className="border border-slate-800 w-[14%] text-right">
                Amount
              </th>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => (
              <tr key={index}>
                <td style={cellStyle} className="border border-slate-300 text-center align-top">
                  {index + 1}
                </td>

                <td style={cellStyle} className="border border-slate-300 align-top">
                  <div className="font-semibold text-slate-900">
                    {item.name}
                    {item.itemType === "service" && (
                      <span className="ml-1.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Service
                      </span>
                    )}
                  </div>

                  {(item.itemCode || item.serialNumber) && (
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {item.itemCode ? `Model: ${item.itemCode}` : ""}
                      {item.itemCode && item.serialNumber ? " • " : ""}
                      {item.serialNumber ? `S/N: ${item.serialNumber}` : ""}
                    </div>
                  )}
                </td>

                <td style={cellStyle} className="border border-slate-300 text-center align-top">
                  {item.hsnCode || "—"}
                </td>

                <td style={cellStyle} className="border border-slate-300 text-center align-top">
                  {item.qty} {item.measuringUnit || (item.itemType === "service" ? "Service" : "PCS")}
                </td>

                <td style={cellStyle} className="border border-slate-300 text-right align-top">
                  ₹ {fmt(item.salesPrice)}
                </td>

                <td style={cellStyle} className="border border-slate-300 text-right align-top">
                  <div>₹ {fmt(item.taxAmount)}</div>
                  <div className="text-[10px] text-slate-500">
                    ({item.tax || item.gstTaxRate || 0}%)
                  </div>
                </td>

                <td style={cellStyle} className="border border-slate-300 text-right align-top font-semibold">
                  ₹ {fmt(item.finalAmount)}
                </td>
              </tr>
            ))}

            {fillerPx > 4 && (
              <tr ref={fillerRef} style={{ height: fillerPx }}>
                <td colSpan={7} style={{ padding: 0, border: "none" }} />
              </tr>
            )}
          </tbody>

          <tfoot>
            <tr className="bg-slate-50 font-bold text-xs">
              <td className="border border-slate-800" />
              <td className="border border-slate-800 text-right pr-2 py-1.5">
                TOTAL
              </td>
              <td className="border border-slate-800" />
              <td className="border border-slate-800 text-center py-1.5">
                {items.reduce((sum, item) => sum + Number(item.qty || 0), 0)}
              </td>
              <td className="border border-slate-800 text-right pr-2 py-1.5 text-slate-600">
                Sub: ₹ {fmt(subtotal)}
              </td>
              <td className="border border-slate-800 text-right pr-2 py-1.5">
                ₹ {fmt(invoice.totalTax)}
              </td>
              <td className="border border-slate-800 text-right pr-2 py-1.5 text-slate-900">
                ₹ {invoice.autoRoundOff ? fmtWhole(invoice.totalAmount) : fmt(invoice.totalAmount)}
              </td>
            </tr>

            {Number(invoice.totalDiscount || 0) > 0 && (
              <tr>
                <td colSpan={6} className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  DISCOUNT
                </td>
                <td className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  ₹ {fmt(invoice.totalDiscount)}
                </td>
              </tr>
            )}

            {Number(invoice.additionalCharges || 0) > 0 && (
              <tr>
                <td colSpan={6} className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  ADDITIONAL CHARGES
                </td>
                <td className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  ₹ {fmt(invoice.additionalCharges)}
                </td>
              </tr>
            )}

            {Number(invoice.roundOffDifference || 0) !== 0 && (
              <tr>
                <td colSpan={6} className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  ROUND OFF
                </td>
                <td className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                  ₹ {fmt(invoice.roundOffDifference)}
                </td>
              </tr>
            )}

            {!isQuotation && (
              <>
                <tr>
                  <td colSpan={6} className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                    RECEIVED AMOUNT
                  </td>
                  <td className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold text-emerald-700">
                    ₹ {fmt(invoice.amountReceived)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={6} className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold">
                    BALANCE AMOUNT
                  </td>
                  <td className="border border-slate-300 text-right pr-2 py-1 text-xs font-semibold text-rose-700">
                    ₹ {fmt(invoice.balanceAmount)}
                  </td>
                </tr>
              </>
            )}
          </tfoot>
        </table>

        {/* ================= FOOTER ================= */}
        <table className="w-full border border-t-0 border-slate-800 border-collapse text-xs">
          <tbody>
            <tr>
              <td colSpan={2} className="border border-slate-800 p-2 bg-slate-50/70">
                <span className="font-bold">Total Amount (in words): </span>
                <span>{amountInWords}</span>
              </td>
            </tr>

            <tr>
              <td className="border border-slate-800 p-2.5 align-top w-[65%]">
                {hasBankDetails && (
                  <div className="mb-2 pb-2 border-b border-slate-200">
                    <div className="font-bold text-xs uppercase text-slate-700 mb-0.5">
                      Bank Details
                    </div>
                    <div className="text-[11px] text-slate-700 grid grid-cols-2 gap-x-3">
                      {invoice.bankDetails?.bankName && (
                        <span>Bank: {invoice.bankDetails.bankName}</span>
                      )}
                      {invoice.bankDetails?.accountNumber && (
                        <span>A/C No: {invoice.bankDetails.accountNumber}</span>
                      )}
                      {invoice.bankDetails?.ifsc && (
                        <span>IFSC: {invoice.bankDetails.ifsc}</span>
                      )}
                      {invoice.bankDetails?.upiId && (
                        <span>UPI: {invoice.bankDetails.upiId}</span>
                      )}
                    </div>
                  </div>
                )}

                {invoice.notes && (
                  <div className="mb-2 pb-1.5 border-b border-slate-200 text-[11px] text-slate-700">
                    <span className="font-bold">Notes: </span>
                    {invoice.notes}
                  </div>
                )}

                <div className="font-bold text-xs uppercase text-slate-700 mb-1">
                  Terms and Conditions
                </div>

                {invoice.termsAndConditions?.length > 0 ? (
                  invoice.termsAndConditions.map((term, index) => (
                    <div key={index} className="mb-0.5 text-[11px] text-slate-700">
                      {index + 1}. {term}
                    </div>
                  ))
                ) : (
                  <div className="text-[11px] text-slate-500">
                    1. Goods once sold will not be taken back. 2. Subject to Lucknow jurisdiction.
                  </div>
                )}
              </td>

              <td className="border border-slate-800 p-2.5 align-bottom text-center w-[35%]">
                <div className="h-16 flex items-end justify-center">
                  {invoice.signature?.imageUrl && (
                    <img
                      src={invoice.signature.imageUrl}
                      alt="Authorised Signatory"
                      className="max-h-14 object-contain"
                      crossOrigin="anonymous"
                    />
                  )}
                </div>

                <div className="mt-1.5 text-[11px] text-slate-600">
                  Authorised Signatory For
                </div>

                <div className="font-bold uppercase text-xs text-slate-900">
                  {invoice.company?.name || "EIRS TECHNOLOGY"}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
