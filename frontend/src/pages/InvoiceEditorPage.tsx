import { useEffect, useMemo, useState } from 'react';
import {
  Save,
  FileDown,
  FileText,
  Plus,
  Trash2,
  Eye,
  Edit3,
  CheckCircle2,
  RotateCcw,
  ZoomIn,
} from 'lucide-react';
import {
  createInvoice,
  fetchInvoiceById,
  fetchMasterTemplate,
  getInvoiceDocxUrl,
  getInvoicePdfUrl,
  triggerFileDownload,
  updateInvoice,
} from '../api/client';
import { SpsInvoicePreview } from '../components/SpsInvoicePreview';
import type { InvoiceFormState, MasterTemplate, UpsertInvoicePayload } from '../types';
import {
  calculateInvoiceTotals,
  createEmptyInvoiceForm,
  formatIndianCurrency,
  formatRatePercent,
  formatSignedRoundOff,
} from '../utils/invoiceMath';

interface InvoiceEditorPageProps {
  invoiceId: string | null;
  suggestedInvoiceNo: string;
  onSaved: (savedId: string) => void;
  onStartNew: () => void;
}

export function InvoiceEditorPage({
  invoiceId,
  suggestedInvoiceNo,
  onSaved,
  onStartNew,
}: InvoiceEditorPageProps) {
  const [template, setTemplate] = useState<MasterTemplate | null>(null);
  const [form, setForm] = useState<InvoiceFormState>(() =>
    createEmptyInvoiceForm(suggestedInvoiceNo)
  );
  const [currentId, setCurrentId] = useState<string | null>(invoiceId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<'pdf' | 'docx' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('form');
  const [previewZoom, setPreviewZoom] = useState<'fit' | number>('fit');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const load = async () => {
      try {
        const tmpl = await fetchMasterTemplate();
        if (!active) return;
        setTemplate(tmpl);

        if (invoiceId) {
          const inv = await fetchInvoiceById(invoiceId);
          if (!active) return;
          setCurrentId(inv.id);
          setForm({
            invoiceNumber: inv.invoiceNumber,
            invoiceDate: inv.invoiceDate,
            poNumber: inv.poNumber,
            poDate: inv.poDate,
            dcNumber: inv.dcNumber,
            dcDate: inv.dcDate,
            hsnCode: inv.hsnCode,
            vehicleNumber: inv.vehicleNumber,
            customerName: inv.customerName,
            customerAddress: inv.customerAddress,
            customerPhone: inv.customerPhone,
            customerEmail: inv.customerEmail,
            customerGstin: inv.customerGstin,
            particularsHeading: inv.particularsHeading,
            taxType: inv.taxType === 'IGST' ? 'IGST' : 'SGST_CGST',
            sgstRate: inv.sgstRate,
            cgstRate: inv.cgstRate,
            igstRate: inv.igstRate ?? 18,
            items:
              inv.items.length > 0
                ? inv.items.map((it) => ({
                    localId: it.id,
                    serialNumber: it.serialNumber,
                    particulars: it.particulars,
                    quantity: it.quantity > 0 ? it.quantity : '',
                    unit: it.unit,
                    rate: it.rate,
                  }))
                : createEmptyInvoiceForm().items,
          });
        } else {
          setCurrentId(null);
          setForm(createEmptyInvoiceForm(suggestedInvoiceNo));
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to load editor data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [invoiceId, suggestedInvoiceNo]);

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        form.items,
        form.taxType,
        form.sgstRate,
        form.cgstRate,
        form.igstRate
      ),
    [form.items, form.taxType, form.sgstRate, form.cgstRate, form.igstRate]
  );

  const updateField = <K extends keyof InvoiceFormState>(key: K, value: InvoiceFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (
    localId: string,
    patch: Partial<InvoiceFormState['items'][number]>
  ) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      ),
    }));
  };

  const addItemRow = () => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          localId: crypto.randomUUID(),
          serialNumber: `${prev.items.length + 1}.`,
          particulars: '',
          quantity: 1,
          unit: '',
          rate: 0,
        },
      ],
    }));
  };

  const removeItemRow = (localId: string) => {
    setForm((prev) => {
      if (prev.items.length <= 1) return prev;
      const filtered = prev.items.filter((i) => i.localId !== localId);
      const renumbered = filtered.map((item, idx) => ({
        ...item,
        serialNumber: /^\d+\.?$/.test(item.serialNumber.trim())
          ? `${idx + 1}.`
          : item.serialNumber,
      }));
      return { ...prev, items: renumbered };
    });
  };

  const buildPayload = (): UpsertInvoicePayload | null => {
    if (!form.invoiceNumber.trim()) {
      setErrorMessage('Invoice number is required.');
      return null;
    }
    if (!form.invoiceDate.trim()) {
      setErrorMessage('Invoice date is required.');
      return null;
    }
    if (!form.customerName.trim()) {
      setErrorMessage('Customer / company name is required.');
      return null;
    }
    if (form.items.length === 0) {
      setErrorMessage('Add at least one item row.');
      return null;
    }

    return {
      invoiceNumber: form.invoiceNumber.trim(),
      invoiceDate: form.invoiceDate.trim(),
      poNumber: form.poNumber.trim(),
      poDate: form.poDate.trim(),
      dcNumber: form.dcNumber.trim(),
      dcDate: form.dcDate.trim(),
      hsnCode: form.hsnCode.trim(),
      vehicleNumber: form.vehicleNumber.trim(),
      customerName: form.customerName.trim(),
      customerAddress: form.customerAddress.trim(),
      customerPhone: form.customerPhone.trim(),
      customerEmail: form.customerEmail.trim(),
      customerGstin: form.customerGstin.trim(),
      particularsHeading: form.particularsHeading.trim(),
      taxType: form.taxType,
      sgstRate: Number(form.sgstRate) || 0,
      cgstRate: Number(form.cgstRate) || 0,
      igstRate: Number(form.igstRate) || 0,
      items: form.items.map((item, idx) => ({
        serialNumber: item.serialNumber.trim() || `${idx + 1}.`,
        particulars: item.particulars,
        quantity: Number(item.quantity) || 0,
        unit: item.unit.trim(),
        rate: Number(item.rate) || 0,
      })),
    };
  };

  const saveCurrentInvoice = async (): Promise<string | null> => {
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = buildPayload();
    if (!payload) return null;

    setSaving(true);
    try {
      const saved = currentId
        ? await updateInvoice(currentId, payload)
        : await createInvoice(payload);

      setCurrentId(saved.id);
      onSaved(saved.id);
      setStatusMessage(`Invoice #${saved.invoiceNumber} saved to history.`);
      return saved.id;
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save invoice.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndDownload = async (format: 'pdf' | 'docx') => {
    const savedId = await saveCurrentInvoice();
    if (!savedId) return;

    setDownloading(format);
    try {
      const url = format === 'pdf' ? getInvoicePdfUrl(savedId) : getInvoiceDocxUrl(savedId);
      await triggerFileDownload(
        url,
        `S P S ENTERPRISES Invoice ${form.invoiceNumber.trim()}.${format}`
      );
      setStatusMessage(
        `Invoice #${form.invoiceNumber.trim()} saved and ${format.toUpperCase()} downloaded.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(null);
    }
  };

  const handleDatePickerChange = (
    targetKey: 'invoiceDate' | 'poDate' | 'dcDate',
    isoDate: string
  ) => {
    if (!isoDate) return;
    const [yyyy, mm, dd] = isoDate.split('-');
    if (yyyy && mm && dd) {
      updateField(targetKey, `${dd}.${mm}.${yyyy}`);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading invoice editor...
      </div>
    );
  }

  if (!template) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-5 text-sm">
          {errorMessage ?? 'Master template could not be loaded.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1520px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      {/* Top Action Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 py-3.5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900">
              {currentId ? `Edit Invoice #${form.invoiceNumber}` : 'Create New Invoice'}
            </h1>
            {currentId && (
              <span className="text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                Saved in History
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Fixed company header, bank details, and layout are locked to Master Template (Invoice 706).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCurrentId(null);
              setForm(createEmptyInvoiceForm(suggestedInvoiceNo));
              setStatusMessage(null);
              setErrorMessage(null);
              onStartNew();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            New Blank
          </button>

          <button
            type="button"
            onClick={saveCurrentInvoice}
            disabled={saving || downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : currentId ? 'Save Changes' : 'Save Invoice'}
          </button>

          <button
            type="button"
            onClick={() => handleSaveAndDownload('pdf')}
            disabled={saving || downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
          </button>

          <button
            type="button"
            onClick={() => handleSaveAndDownload('docx')}
            disabled={saving || downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
          >
            <FileText className="w-4 h-4" />
            {downloading === 'docx' ? 'Generating Word...' : 'Download Word (.docx)'}
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex xl:hidden bg-white border border-slate-200 rounded-xl p-1">
        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={`flex-1 inline-flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition ${
            mobileTab === 'form' ? 'bg-slate-900 text-white' : 'text-slate-600'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          Invoice Form
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 inline-flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg transition ${
            mobileTab === 'preview' ? 'bg-slate-900 text-white' : 'text-slate-600'
          }`}
        >
          <Eye className="w-4 h-4" />
          Live A4 Preview
        </button>
      </div>

      {/* Split Workspace: Form + Live A4 Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Editable Form */}
        <div
          className={`xl:col-span-5 space-y-5 ${
            mobileTab === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* 1. Invoice Information */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-2">
              1. Invoice Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Number *
                </label>
                <input
                  type="text"
                  value={form.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  placeholder="e.g. 707"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Date *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.invoiceDate}
                    onChange={(e) => updateField('invoiceDate', e.target.value)}
                    placeholder="DD.MM.YYYY"
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <input
                    type="date"
                    aria-label="Pick Invoice Date"
                    onChange={(e) => handleDatePickerChange('invoiceDate', e.target.value)}
                    className="w-10 rounded-lg border border-slate-300 px-1.5 text-xs text-slate-600 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  P.O. Number
                </label>
                <input
                  type="text"
                  value={form.poNumber}
                  onChange={(e) => updateField('poNumber', e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  P.O. Date
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.poDate}
                    onChange={(e) => updateField('poDate', e.target.value)}
                    placeholder="DD.MM.YYYY"
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <input
                    type="date"
                    aria-label="Pick P.O. Date"
                    onChange={(e) => handleDatePickerChange('poDate', e.target.value)}
                    className="w-10 rounded-lg border border-slate-300 px-1.5 text-xs text-slate-600 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  DC Number
                </label>
                <input
                  type="text"
                  value={form.dcNumber}
                  onChange={(e) => updateField('dcNumber', e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  DC Date
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.dcDate}
                    onChange={(e) => updateField('dcDate', e.target.value)}
                    placeholder="DD.MM.YYYY"
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <input
                    type="date"
                    aria-label="Pick DC Date"
                    onChange={(e) => handleDatePickerChange('dcDate', e.target.value)}
                    className="w-10 rounded-lg border border-slate-300 px-1.5 text-xs text-slate-600 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HSN Code
                </label>
                <input
                  type="text"
                  value={form.hsnCode}
                  onChange={(e) => updateField('hsnCode', e.target.value)}
                  placeholder="e.g. 73089090"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vehicle Number
                </label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={(e) => updateField('vehicleNumber', e.target.value)}
                  placeholder="e.g. TN18 D 3198"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>
          </section>

          {/* 2. Customer Information */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3.5">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-2">
              2. Customer Information
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer / Company Name *
              </label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => updateField('customerName', e.target.value)}
                placeholder="e.g. OM Karpaga Vinayaga Enterprises"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Address
              </label>
              <textarea
                rows={2}
                value={form.customerAddress}
                onChange={(e) => updateField('customerAddress', e.target.value)}
                placeholder="Street, Area, City - Pincode"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={form.customerPhone}
                  onChange={(e) => updateField('customerPhone', e.target.value)}
                  placeholder="e.g. 9444216154"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) => updateField('customerEmail', e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer GSTIN
              </label>
              <input
                type="text"
                value={form.customerGstin}
                onChange={(e) => updateField('customerGstin', e.target.value.toUpperCase())}
                placeholder="e.g. 33AJXPR0873Q1Z5"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </section>

          {/* 3. Item Details */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                3. Item Details
              </h2>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item Row
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Particulars Sub-Heading (optional)
              </label>
              <input
                type="text"
                value={form.particularsHeading}
                onChange={(e) => updateField('particularsHeading', e.target.value)}
                placeholder="e.g. Supply of Fixing (leave blank if not needed)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="space-y-3">
              {form.items.map((item, idx) => {
                const lineAmount = totals.itemAmounts[idx] ?? 0;
                return (
                  <div
                    key={item.localId}
                    className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Item #{idx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-900">
                          Amount: ₹{formatIndianCurrency(lineAmount)}
                        </span>
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItemRow(item.localId)}
                            className="text-red-600 hover:text-red-700 p-1 rounded hover:bg-red-50"
                            title="Remove item row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2.5">
                      <div className="col-span-3 sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          S.No.
                        </label>
                        <input
                          type="text"
                          value={item.serialNumber}
                          onChange={(e) =>
                            updateItem(item.localId, { serialNumber: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>

                      <div className="col-span-9 sm:col-span-10">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Particulars / Description
                        </label>
                        <textarea
                          rows={2}
                          value={item.particulars}
                          onChange={(e) =>
                            updateItem(item.localId, { particulars: e.target.value })
                          }
                          placeholder="Enter item description (supports multiple lines)"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>

                      <div className="col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Quantity
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.localId, {
                              quantity: e.target.value === '' ? '' : Number(e.target.value),
                            })
                          }
                          placeholder="Optional"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>

                      <div className="col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Unit
                        </label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => updateItem(item.localId, { unit: e.target.value })}
                          placeholder="Kg / Nos"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>

                      <div className="col-span-5">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Rate (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.rate}
                          onChange={(e) =>
                            updateItem(item.localId, {
                              rate: e.target.value === '' ? '' : Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. GST & Automatic Calculations */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-2">
              4. GST & Automatic Totals
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                GST Type
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => updateField('taxType', 'SGST_CGST')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    form.taxType === 'SGST_CGST'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  SGST + CGST
                </button>
                <button
                  type="button"
                  onClick={() => updateField('taxType', 'IGST')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    form.taxType === 'IGST'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  IGST Only (18%)
                </button>
              </div>
            </div>

            {form.taxType === 'IGST' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  IGST (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.igstRate}
                  onChange={(e) => updateField('igstRate', Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    SGST (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.sgstRate}
                    onChange={(e) => updateField('sgstRate', Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    CGST (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.cgstRate}
                    onChange={(e) => updateField('cgstRate', Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium text-slate-900">
                  ₹{formatIndianCurrency(totals.subtotal)}
                </span>
              </div>
              {totals.taxType === 'IGST' ? (
                <div className="flex justify-between text-slate-600">
                  <span>IGST ({formatRatePercent(totals.igstRate)}%)</span>
                  <span className="font-medium text-slate-900">
                    ₹{formatIndianCurrency(totals.igstAmount)}
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST ({formatRatePercent(totals.sgstRate)}%)</span>
                    <span className="font-medium text-slate-900">
                      ₹{formatIndianCurrency(totals.sgstAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST ({formatRatePercent(totals.cgstRate)}%)</span>
                    <span className="font-medium text-slate-900">
                      ₹{formatIndianCurrency(totals.cgstAmount)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Round off</span>
                <span className="font-medium text-slate-900">
                  {formatSignedRoundOff(totals.roundOff)}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2 mt-2 flex justify-between text-base font-bold text-slate-900">
                <span>Total Amount</span>
                <span>₹{formatIndianCurrency(totals.totalAmount)}</span>
              </div>
              <div className="text-xs text-slate-600 pt-1">
                <span className="font-semibold">RUPEES:</span> {totals.amountInWords}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Live A4 Invoice Preview */}
        <div
          className={`xl:col-span-7 xl:sticky xl:top-20 ${
            mobileTab === 'form' ? 'hidden xl:block' : 'block'
          }`}
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-200">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Eye className="w-4 h-4 text-slate-600" />
                Live A4 Invoice Preview
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <ZoomIn className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {(['fit', 0.75, 0.9, 1] as const).map((z) => (
                  <button
                    key={String(z)}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`px-2.5 py-1 rounded-md font-medium transition ${
                      previewZoom === z
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {z === 'fit' ? 'Fit' : `${Math.round(z * 100)}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-100 rounded-xl p-2 sm:p-4 max-h-[82vh] overflow-auto">
              <SpsInvoicePreview form={form} template={template} zoom={previewZoom} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
