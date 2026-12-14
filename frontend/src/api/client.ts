import type {
  DashboardSummary,
  InvoiceDetail,
  InvoiceSummary,
  MasterTemplate,
  UpsertInvoicePayload,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchDashboard(): Promise<DashboardSummary> {
  const res = await fetch(`${API_BASE}/invoices/dashboard`);
  return handleResponse<DashboardSummary>(res);
}

export async function fetchMasterTemplate(): Promise<MasterTemplate> {
  const res = await fetch(`${API_BASE}/template`);
  return handleResponse<MasterTemplate>(res);
}

export async function fetchInvoices(search = ''): Promise<InvoiceSummary[]> {
  const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  const res = await fetch(`${API_BASE}/invoices${qs}`);
  return handleResponse<InvoiceSummary[]>(res);
}

export async function fetchInvoiceById(id: string): Promise<InvoiceDetail> {
  const res = await fetch(`${API_BASE}/invoices/${id}`);
  return handleResponse<InvoiceDetail>(res);
}

export async function createInvoice(payload: UpsertInvoicePayload): Promise<InvoiceDetail> {
  const res = await fetch(`${API_BASE}/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<InvoiceDetail>(res);
}

export async function updateInvoice(id: string, payload: UpsertInvoicePayload): Promise<InvoiceDetail> {
  const res = await fetch(`${API_BASE}/invoices/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<InvoiceDetail>(res);
}

export async function deleteInvoice(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/invoices/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    throw new Error(`Failed to delete invoice (${res.status})`);
  }
}

export function getInvoicePdfUrl(id: string): string {
  return `${API_BASE}/invoices/${id}/pdf`;
}

export function getInvoiceDocxUrl(id: string): string {
  return `${API_BASE}/invoices/${id}/docx`;
}

export function getOriginalMasterPdfUrl(): string {
  return `${API_BASE}/template/original-pdf`;
}

export async function triggerFileDownload(url: string, fallbackFileName: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition');
  let filename = fallbackFileName;
  if (disposition) {
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1]);
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
