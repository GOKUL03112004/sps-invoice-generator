import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Pencil,
  Download,
  Trash2,
  FilePlus2,
  FileText,
} from 'lucide-react';
import {
  deleteInvoice,
  fetchInvoices,
  getInvoiceDocxUrl,
  getInvoicePdfUrl,
  triggerFileDownload,
} from '../api/client';
import type { InvoiceSummary } from '../types';
import { formatIndianCurrency } from '../utils/invoiceMath';

interface InvoiceHistoryPageProps {
  onCreateNew: () => void;
  onEditInvoice: (id: string) => void;
}

export function InvoiceHistoryPage({
  onCreateNew,
  onEditInvoice,
}: InvoiceHistoryPageProps) {
  const [search, setSearch] = useState('');
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadInvoices = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchInvoices(query);
      setInvoices(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invoice history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadInvoices(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, loadInvoices]);

  const handleDownload = async (id: string, invoiceNo: string, type: 'pdf' | 'docx') => {
    setBusyId(`${id}-${type}`);
    try {
      const url = type === 'pdf' ? getInvoicePdfUrl(id) : getInvoiceDocxUrl(id);
      await triggerFileDownload(url, `S P S ENTERPRISES Invoice ${invoiceNo}.${type}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(`${id}-delete`);
    try {
      await deleteInvoice(id);
      setConfirmDeleteId(null);
      await loadInvoices(search);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Invoice History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search, open, re-download PDF/Word, edit, or delete saved invoices. Master template remains untouched.
          </p>
        </div>

        <button
          onClick={onCreateNew}
          className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm"
        >
          <FilePlus2 className="w-4 h-4" />
          Create Invoice
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by invoice number or customer name..."
          className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* Results */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading saved invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-700">
              {search.trim()
                ? `No invoices matched "${search.trim()}"`
                : 'No generated invoices saved yet.'}
            </div>
            <button
              onClick={onCreateNew}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 underline"
            >
              Create your first invoice
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Invoice No.</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4 text-right">Total Amount</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-semibold text-slate-900">
                        #{inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{inv.invoiceDate}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{inv.customerName}</div>
                        {inv.customerGstin && (
                          <div className="text-xs text-slate-500">GSTIN: {inv.customerGstin}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        ₹{formatIndianCurrency(inv.totalAmount)}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onEditInvoice(inv.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'pdf')}
                            disabled={busyId === `${inv.id}-pdf`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5 text-red-600" />
                            PDF
                          </button>
                          <button
                            onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'docx')}
                            disabled={busyId === `${inv.id}-docx`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5 text-blue-600" />
                            Word
                          </button>
                          {confirmDeleteId === inv.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleDelete(inv.id)}
                                disabled={busyId === `${inv.id}-delete`}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(inv.id)}
                              className="inline-flex items-center p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600"
                              title="Delete invoice"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {invoices.map((inv) => (
                <div key={inv.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">
                        Invoice #{inv.invoiceNumber}
                      </div>
                      <div className="text-xs text-slate-500">{inv.invoiceDate}</div>
                    </div>
                    <div className="font-bold text-slate-900">
                      ₹{formatIndianCurrency(inv.totalAmount)}
                    </div>
                  </div>
                  <div className="text-sm text-slate-700">{inv.customerName}</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => onEditInvoice(inv.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'pdf')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                    >
                      <Download className="w-3.5 h-3.5 text-red-600" />
                      PDF
                    </button>
                    <button
                      onClick={() => handleDownload(inv.id, inv.invoiceNumber, 'docx')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      Word
                    </button>
                    {confirmDeleteId === inv.id ? (
                      <button
                        onClick={() => handleDelete(inv.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(inv.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
