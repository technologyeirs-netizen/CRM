import React, { useEffect, useState } from "react";
import { downloadInvoicePdf, openInvoicePdf } from "../../utils/invoicePdf";
import {
  ArrowLeft,
  Download,
  Printer,
  ArrowRightLeft,
  Eye,
  EyeOff,
  FileText,
} from "lucide-react";
import { useNavigate, useParams, Link } from "react-router-dom";

import { salesQuotationService } from "../../services/salesQuotationService";
import InvoiceTemplate from "../../components/invoiceTemplate/InvoiceTemplate";
import { toast } from "react-hot-toast";

export default function ViewSalesQuotationPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [quotation, setQuotation] = useState(null);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [watermarkText, setWatermarkText] = useState("");
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    if (id) {
      loadQuotation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadQuotation = async () => {
    try {
      const res = await salesQuotationService.getById(id);
      const q = res.data.quotation;
      setQuotation(q);
      setWatermarkEnabled(q?.showWatermark !== false);
      setWatermarkText(q?.watermarkText || "");
    } catch (error) {
      console.log("LOAD SALES QUOTATION ERROR =>", error);
    }
  };

  const handleConvertToInvoice = async () => {
    try {
      const ok = window.confirm(
        `Convert Quotation ${quotation.fullQuotationNumber} to a Sales Invoice? The quotation number (${quotation.fullQuotationNumber}) will be preserved as the reference, and product stock will be deducted.`
      );
      if (!ok) return;

      setConverting(true);
      const res = await salesQuotationService.convertToInvoice(id, {});

      if (res.data.success) {
        toast.success(
          `Converted! Quotation reference ${quotation.fullQuotationNumber} retained on Invoice ${res.data.invoice?.fullInvoiceNumber}`
        );
        navigate(`/invoice/view/${res.data.invoice?._id || ""}`);
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          "Failed to convert quotation to invoice"
      );
    } finally {
      setConverting(false);
    }
  };

  if (!quotation) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center text-slate-500 font-medium">
        Loading quotation details...
      </div>
    );
  }

  const templateData = {
    ...quotation,
    fullInvoiceNumber: quotation.fullQuotationNumber,
    invoiceDate: quotation.quotationDate,
  };

  const generateFileName = () => {
    const customer = quotation.party?.name
      ?.trim()
      ?.replace(/\s+/g, "_")
      ?.toUpperCase();
    const quotationNo = quotation.fullQuotationNumber?.replace(/\//g, "_");
    return `${customer || "CUSTOMER"}_Quotation_${quotationNo}`;
  };

  const downloadPDF = () => {
    downloadInvoicePdf(generateFileName(), "invoice-template");
  };

  const printQuotation = () => {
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
                Quotation Details
              </h1>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  quotation.status === "Converted"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                }`}
              >
                {quotation.status === "Converted" ? "Quotation • Converted" : "Quotation • Open"}
              </span>
              {quotation.status === "Converted" && quotation.convertedInvoiceId && (
                <Link
                  to={`/invoice/view/${quotation.convertedInvoiceId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                >
                  <FileText size={13} />
                  Linked Invoice: {quotation.convertedInvoiceNumber}
                </Link>
              )}
            </div>

            <p className="text-slate-500 text-xs mt-1">
              {quotation.status === "Converted"
                ? `Quotation ${quotation.fullQuotationNumber} retained as reference on Invoice ${quotation.convertedInvoiceNumber}`
                : "Quotation number and prefix remain unchanged after invoice conversion. Stock is deducted upon conversion."}
            </p>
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
                placeholder="QUOTATION"
                className="w-28 text-xs border-l border-slate-200 pl-2 outline-none text-slate-700"
              />
            )}
          </div>

          {quotation.status !== "Converted" && (
            <button
              onClick={handleConvertToInvoice}
              disabled={converting}
              className="h-10 px-4 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-2 text-sm font-medium disabled:opacity-60"
            >
              <ArrowRightLeft size={15} />
              {converting ? "Converting..." : "Convert to Invoice"}
            </button>
          )}

          <button
            onClick={printQuotation}
            className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-2 text-sm font-medium"
          >
            <Printer size={15} />
            Print
          </button>

          <button
            onClick={downloadPDF}
            className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-2 text-sm font-medium"
          >
            <Download size={15} />
            Download PDF
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <InvoiceTemplate
          invoice={templateData}
          documentType="quotation"
          watermarkOverride={{ enabled: watermarkEnabled, text: watermarkText }}
        />
      </div>
    </div>
  );
}
