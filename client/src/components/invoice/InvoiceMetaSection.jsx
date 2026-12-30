import { BILLING_OPTIONS } from "../../hooks/useInvoiceCalculations";

export default function InvoiceMetaSection({
  settings,
  isEditMode,

  invoicePrefix,
  setInvoicePrefix,

  invoiceNumber,
  setInvoiceNumber,

  invoiceDate,
  setInvoiceDate,

  paymentTerms,
  setPaymentTerms,

  dueDate,
  setDueDate,

  billingOption = "Standard Supply",
  setBillingOption,
  pricingMode = "without_tax",
  setPricingMode,
  referenceNumber = "",
  setReferenceNumber,
  referredBy = "",
  setReferredBy,
  showWatermark = true,
  setShowWatermark,
  watermarkText = "",
  setWatermarkText,
  quotationReference = "",
}) {
  const displayPrefix = invoicePrefix || "";

  return (
    <div className="lg:col-span-5 grid grid-cols-3 gap-3 border-l border-gray-100 pl-4">
      <div>
        <label className="text-xs text-gray-400 block mb-1">
          Invoice Prefix:
        </label>
        <input
          type="text"
          value={displayPrefix}
          disabled={isEditMode}
          onChange={(e) => setInvoicePrefix(e.target.value)}
          className={`w-full border rounded px-2 py-1.5 outline-none ${
            isEditMode
              ? "bg-gray-200 cursor-not-allowed text-gray-500"
              : "bg-gray-100 border-transparent"
          }`}
        />
      </div>

      <div>
        <label className="text-xs text-gray-400 block mb-1">
          Invoice Number:
        </label>
        <input
          type="text"
          value={invoiceNumber}
          disabled={isEditMode}
          onChange={(e) => setInvoiceNumber(e.target.value)}
          className={`w-full border rounded px-2 py-1.5 outline-none ${
            isEditMode
              ? "bg-gray-200 cursor-not-allowed text-gray-500"
              : "bg-gray-100 border-transparent"
          }`}
        />
      </div>

      <div>
        <label className="text-xs text-gray-400 block mb-1">
          Sales Invoice Date:
        </label>
        <input
          type="date"
          value={invoiceDate}
          onChange={(e) => setInvoiceDate(e.target.value)}
          className="w-full border border-gray-300 rounded px-2 py-1 outline-none text-gray-700"
        />
      </div>

      {/* Payment & Due Date */}
      <div className="col-span-3 border border-dashed border-gray-300 rounded p-2.5 grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Payment Terms:
          </label>
          <div className="flex items-center border border-gray-300 rounded overflow-hidden">
            <input
              type="number"
              value={
                paymentTerms ??
                settings?.invoicePreferences?.defaultPaymentTerms ??
                0
              }
              onChange={(e) => setPaymentTerms(Number(e.target.value))}
              className="w-full px-2 py-1 outline-none text-right"
            />
            <span className="bg-gray-100 px-2 py-1 text-xs text-gray-500 border-l">
              days
            </span>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">
            Due Date:
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full border border-gray-300 rounded px-2 py-1 outline-none text-gray-700"
          />
        </div>
      </div>

      {/* Billing Options, Reference & Watermark */}
      {setBillingOption && (
        <div className="col-span-3 bg-slate-50 border border-slate-200 rounded p-2.5 grid grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="text-[11px] text-gray-500 block mb-1 font-medium">
              Billing Option
            </label>
            <select
              value={billingOption}
              onChange={(e) => setBillingOption(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-1.5 bg-white outline-none text-gray-700"
            >
              {BILLING_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] text-gray-500 block mb-1 font-medium">
              Rate / GST Mode
            </label>
            <select
              value={pricingMode}
              onChange={(e) => setPricingMode(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-1.5 bg-white outline-none text-gray-700"
            >
              <option value="without_tax">Exclusive of GST</option>
              <option value="with_tax">Inclusive of GST</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] text-gray-500 block mb-1 font-medium">
              Reference / PO No.
            </label>
            <input
              type="text"
              placeholder={quotationReference || "e.g. PO-104 / Ref"}
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-1 bg-white outline-none text-gray-700"
            />
          </div>

          <div>
            <label className="text-[11px] text-gray-500 block mb-1 font-medium">
              Referred By
            </label>
            <input
              type="text"
              placeholder="Salesperson / Partner"
              value={referredBy}
              onChange={(e) => setReferredBy(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-1 bg-white outline-none text-gray-700"
            />
          </div>

          <div className="col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
            <label className="flex items-center gap-1.5 font-medium text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="rounded text-indigo-600"
              />
              Show Watermark
            </label>
            {showWatermark && (
              <input
                type="text"
                placeholder="Auto (Status / EIRS TECHNOLOGY)"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="flex-1 max-w-[200px] border border-gray-300 rounded px-2 py-1 bg-white outline-none text-gray-700"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
