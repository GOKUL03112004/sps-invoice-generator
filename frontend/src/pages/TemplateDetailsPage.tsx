import { useEffect, useState } from 'react';
import { Lock, Download, Building2, Landmark, FileCheck2 } from 'lucide-react';
import {
  fetchMasterTemplate,
  getOriginalMasterPdfUrl,
  triggerFileDownload,
} from '../api/client';
import { OriginalPdfViewer } from '../components/OriginalPdfViewer';
import { SpsInvoicePreview } from '../components/SpsInvoicePreview';
import type { MasterTemplate } from '../types';
import { createEmptyInvoiceForm } from '../utils/invoiceMath';

export function TemplateDetailsPage() {
  const [template, setTemplate] = useState<MasterTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'original' | 'blank'>('original');

  useEffect(() => {
    let active = true;
    fetchMasterTemplate()
      .then((res) => {
        if (active) setTemplate(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load template');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading saved master template...
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-5 text-sm">
          {error ?? 'Master template not found.'}
        </div>
      </div>
    );
  }

  const blankTemplatePreview = createEmptyInvoiceForm('');
  blankTemplatePreview.invoiceDate = '';
  blankTemplatePreview.items = [
    {
      localId: 'template-row-1',
      serialNumber: '',
      particulars: '',
      quantity: '',
      unit: '',
      rate: '',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full mb-2">
            <Lock className="w-3.5 h-3.5" />
            Locked Master Template — Protected from Invoice Edits
          </div>
          <h1 className="text-xl font-bold text-slate-900">{template.name}</h1>
          <p className="text-sm text-slate-600 mt-1">{template.description}</p>
        </div>

        <button
          onClick={() =>
            triggerFileDownload(getOriginalMasterPdfUrl(), template.originalPdfFileName)
          }
          className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Original PDF
        </button>
      </div>

      {/* Fixed Company & Bank Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            <Building2 className="w-5 h-5 text-slate-600" />
            Fixed Company Information
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-y-3 gap-x-4 text-sm">
            <dt className="text-slate-500 font-medium">Company Name</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">
              {template.companyName}
            </dd>

            <dt className="text-slate-500 font-medium">Address</dt>
            <dd className="sm:col-span-2 text-slate-800">{template.companyAddress}</dd>

            <dt className="text-slate-500 font-medium">Email</dt>
            <dd className="sm:col-span-2 text-blue-700">{template.companyEmail}</dd>

            <dt className="text-slate-500 font-medium">Mobile</dt>
            <dd className="sm:col-span-2 text-slate-800">{template.companyMobile}</dd>

            <dt className="text-slate-500 font-medium">GSTIN</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">
              {template.companyGstin}
            </dd>

            <dt className="text-slate-500 font-medium">State Name</dt>
            <dd className="sm:col-span-2 text-slate-800">{template.stateName}</dd>

            <dt className="text-slate-500 font-medium">Signature Label</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">
              {template.signatureLabel}
            </dd>
          </dl>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            <Landmark className="w-5 h-5 text-slate-600" />
            Fixed Bank & Template Storage Details
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-y-3 gap-x-4 text-sm">
            <dt className="text-slate-500 font-medium">Bank Name</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">{template.bankName}</dd>

            <dt className="text-slate-500 font-medium">Account No.</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">
              {template.bankAccountNo}
            </dd>

            <dt className="text-slate-500 font-medium">IFSC Code</dt>
            <dd className="sm:col-span-2 font-semibold text-slate-900">{template.bankIfsc}</dd>

            <dt className="text-slate-500 font-medium">Branch</dt>
            <dd className="sm:col-span-2 text-slate-800">
              {template.bankBranch}, {template.bankCity}
            </dd>

            <dt className="text-slate-500 font-medium">Stored Master File</dt>
            <dd className="sm:col-span-2 text-slate-800 flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{template.originalPdfFileName}</span>
            </dd>
          </dl>
        </div>
      </div>

      {/* Visual Template Viewer */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">Master Layout Reference</h2>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('original')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === 'original'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Original Uploaded PDF (706)
            </button>
            <button
              onClick={() => setViewMode('blank')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === 'blank'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Blank Master Structure
            </button>
          </div>
        </div>

        {viewMode === 'original' ? (
          <OriginalPdfViewer pdfUrl={getOriginalMasterPdfUrl()} />
        ) : (
          <div className="bg-slate-100 rounded-xl p-4">
            <SpsInvoicePreview form={blankTemplatePreview} template={template} zoom="fit" />
          </div>
        )}
      </div>
    </div>
  );
}
