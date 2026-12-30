import React, { useEffect, useState } from "react";
import InvoiceTemplate from "../../components/invoiceTemplate/InvoiceTemplate";
import { downloadInvoicePdf, openInvoicePdf } from "../../utils/invoicePdf";
import {
  ArrowLeft,
  Download,
  Printer,
  Pencil,
  FileCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { salesInvoiceService } from "../../services/salesInvoiceService";

export default function ViewInvoicePage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [invoice, setInvoice] = useState(null);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [watermarkText, setWatermarkText] = useState("");

  useEffect(() => {
    loadInvoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadInvoice = async () => {
    const res = await salesInvoiceService.getById(id);
    const inv = res.data.invoice;
    setInvoice(inv);
    setWatermarkEnabled(inv?.showWatermark !== false);
    setWatermarkText(inv?.watermarkText || "");
  };

  if (!invoice) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center text-slate-500 font-medium">
        Loading invoice details...
      </div>
    );
  }

  const generateFileName = () => {
    const customer = invoice.party?.name
      ?.trim()
      .replace(/\s+/g, "_")
      .toUpperCase();
    const invoiceNo = invoice.fullInvoiceNumber?.replace(/\//g, "_");
    return `${customer || "CUSTOMER"}_Invoice_${invoiceNo}`;
  };

  const downloadPDF = () => {
    downloadInvoicePdf(generateFileName(), "invoice-template");
  };

  const printInvoice = () => {
    openInvoicePdf("invoice-template");
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] p-6">
      {/* HEADER */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100"
          >
            <ArrowLeft size={18} />
          </button>

          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-800">
                Invoice Details
              </h1>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  invoice.status === "Paid"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {invoice.status}
              </span>
              {invoice.quotationReference && (
                <Link
                  to={
                    invoice.quotationId
                      ? `/sales-quotations/view/${invoice.quotationId}`
                      : "/sales-quotations"
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                >
                  <FileCheck size={13} />
                  Quotation Ref: {invoice.quotationReference}
                </Link>
              )}
            </div>

            <div className="text-slate-500 text-xs mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span>Invoice: <b>{invoice.fullInvoiceNumber}</b></span>
              <span>Billing Option: <b>{invoice.billingOption || "Standard Supply"}</b></span>
              <span>Tax Mode: <b>{invoice.pricingMode === "with_tax" ? "Inclusive GST" : "Exclusive GST"}</b></span>
              {invoice.referenceNumber && <span>Ref No: <b>{invoice.referenceNumber}</b></span>}
              {invoice.referredBy && <span>Referred By: <b>{invoice.referredBy}</b></span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Watermark Controls */}
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 h-10">
            <button
              type="button"
              onClick={() => setWatermarkEnabled((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-600"
              title="Toggle document watermark"
            >
              {watermarkEnabled ? <Eye size={14} className="text-indigo-600" /> : <EyeOff size={14} className="text-slate-400" />}
              Watermark
            </button>
            {watermarkEnabled && (
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder={invoice.status === "Paid" ? "PAID" : "EIRS TECHNOLOGY"}
                className="w-32 text-xs border-l border-slate-200 pl-2 outline-none text-slate-700"
              />
            )}
          </div>

          <button
            onClick={printInvoice}
            className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-2 text-sm font-medium"
          >
            <Printer size={15} />
            Print
          </button>

          <button
            onClick={downloadPDF}
            className="h-10 px-4 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-2 text-sm font-medium"
          >
            <Download size={15} />
            Download PDF
          </button>

          <button
            onClick={() => navigate(`/invoice/create?id=${invoice._id}`)}
            className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-2 text-sm font-medium"
          >
            <Pencil size={14} />
            Edit Invoice
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <InvoiceTemplate
          invoice={invoice}
          documentType="invoice"
          watermarkOverride={{ enabled: watermarkEnabled, text: watermarkText }}
        />
      </div>
    </div>
  );
}
