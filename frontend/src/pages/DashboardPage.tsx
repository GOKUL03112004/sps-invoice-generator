import { useEffect, useState } from 'react';
import {
  FilePlus2,
  History,
  Lock,
  FileText,
  Download,
  Pencil,
  IndianRupee,
  CheckCircle2,
} from 'lucide-react';
import {
  fetchDashboard,
  getInvoiceDocxUrl,
  getInvoicePdfUrl,
  triggerFileDownload,
} from '../api/client';
import type { DashboardSummary } from '../types';
import { formatIndianCurrency } from '../utils/invoiceMath';

interface DashboardPageProps {
  onCreateNew: (suggestedInvoiceNo?: string) => void;
  onEditInvoice: (id: string) => void;
  onNavigateHistory: () => void;
  onNavigateTemplate: () => void;
}

export function DashboardPage({
  onCreateNew,
  onEditInvoice,
  onNavigateHistory,
  onNavigateTemplate,
}: DashboardPageProps) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async (id: string, invoiceNo: string, type: 'pdf' | 'docx') => {
    try {
      setDownloadingId(`${id}-${type}`);
      const url = type === 'pdf' ? getInvoicePdfUrl(id) : getInvoiceDocxUrl(id);
      await triggerFileDownload(url, `S P S ENTERPRISES Invoice ${invoiceNo}.${type}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading S P S ENTERPRISES dashboard...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-sm">
          {error ?? 'Could not load dashboard data.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Hero Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full mb-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Master Template Active (Invoice 706 Format)
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {data.masterTemplate.companyName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter only the changing details to generate exact-format PDF and Word invoices.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onCreateNew(data.suggestedNextInvoiceNumber)}
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-sm transition"
          >
            <FilePlus2 className="w-4 h-4" />
            Create Invoice
          </button>
          <button
            onClick={onNavigateHistory}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium px-4 py-2.5 rounded-xl transition"
          >
            <History className="w-4 h-4" />
            Invoice History
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
            <span>Saved Invoices</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.totalInvoices}</div>
          <div className="mt-1 text-xs text-slate-500">Stored permanently in SQL Server</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
            <span>Total Billed</span>
            <IndianRupee className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ₹{formatIndianCurrency(data.totalBilledAmount)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Across all generated invoices</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
            <span>Next Suggested No.</span>
            <FilePlus2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            #{data.suggestedNextInvoiceNumber}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.latestInvoiceNumber
              ? `Last saved: #${data.latestInvoiceNumber}`
              : 'Based on Invoice 706 template'}
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateTemplate}
          className="text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-sm transition"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
            <span>Master Template</span>
            <Lock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-base font-semibold text-slate-900">
            GSTIN: {data.masterTemplate.companyGstin}
          </div>
          <div className="mt-1 text-xs text-blue-600 font-medium">
            View locked company & bank details →
          </div>
        </button>
      </div>

      {/* Recent Invoices */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Invoices</h2>
          <button
            onClick={onNavigateHistory}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View all →
          </button>
        </div>

        {data.recentInvoices.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-500 mb-4">
              No invoices saved yet. Create your first invoice using the locked SPS Enterprises layout.
            </p>
            <button
              onClick={() => onCreateNew(data.suggestedNextInvoiceNumber)}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2 rounded-lg"
            >
              <FilePlus2 className="w-4 h-4" />
              Create Invoice #{data.suggestedNextInvoiceNumber}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {data.recentInvoices.map((inv) => (
              <div
                key={inv.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-semibold text-slate-900">
                      Invoice #{inv.invoiceNumber}
                    </span>
                    <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {inv.invoiceDate}
                    </span>
                  </div>
                  <div className="text-sm text-slate-600 truncate mt-0.5">
                    {inv.customerName}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
                  <div className="text-right mr-2">
                    <div className="text-sm font-bold text-slate-900">
                      ₹{formatIndianCurrency(inv.totalAmount)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {inv.itemCount} item{inv.itemCount === 1 ? '' : 's'}
                    </div>
                  </div>

                  <button
                    onClick={() => onEditInvoice(inv.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'pdf')}
                    disabled={downloadingId === `${inv.id}-pdf`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-red-600" />
                    PDF
                  </button>
                  <button
                    onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'docx')}
                    disabled={downloadingId === `${inv.id}-docx`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    Word
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
