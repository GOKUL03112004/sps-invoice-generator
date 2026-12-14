export interface MasterTemplate {
  id: string;
  name: string;
  description: string;
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  companyMobile: string;
  companyGstin: string;
  stateName: string;
  bankName: string;
  bankAccountNo: string;
  bankIfsc: string;
  bankBranch: string;
  bankCity: string;
  signatureLabel: string;
  originalPdfFileName: string;
  originalPdfStorageKey: string;
  isLocked: boolean;
  createdAt: string;
}

export interface InvoiceItemInput {
  localId: string;
  serialNumber: string;
  particulars: string;
  quantity: number | '';
  unit: string;
  rate: number | '';
}

export type GstTaxType = 'SGST_CGST' | 'IGST';

export interface InvoiceFormState {
  invoiceNumber: string;
  invoiceDate: string;
  poNumber: string;
  poDate: string;
  dcNumber: string;
  dcDate: string;
  hsnCode: string;
  vehicleNumber: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  customerEmail: string;
  customerGstin: string;
  particularsHeading: string;
  taxType: GstTaxType;
  sgstRate: number;
  cgstRate: number;
  igstRate: number;
  items: InvoiceItemInput[];
}

export interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerGstin: string;
  taxType: GstTaxType;
  subtotal: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItemDetail {
  id: string;
  sortOrder: number;
  serialNumber: string;
  particulars: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface InvoiceDetail {
  id: string;
  masterTemplateId: string;
  invoiceNumber: string;
  invoiceDate: string;
  poNumber: string;
  poDate: string;
  dcNumber: string;
  dcDate: string;
  hsnCode: string;
  vehicleNumber: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  customerEmail: string;
  customerGstin: string;
  particularsHeading: string;
  subtotal: number;
  taxType: GstTaxType;
  sgstRate: number;
  sgstAmount: number;
  cgstRate: number;
  cgstAmount: number;
  igstRate: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;
  amountInWords: string;
  createdAt: string;
  updatedAt: string;
  items: InvoiceItemDetail[];
}

export interface DashboardSummary {
  totalInvoices: number;
  totalBilledAmount: number;
  latestInvoiceNumber: string | null;
  suggestedNextInvoiceNumber: string;
  masterTemplate: MasterTemplate;
  recentInvoices: InvoiceSummary[];
}

export interface UpsertInvoicePayload {
  invoiceNumber: string;
  invoiceDate: string;
  poNumber: string;
  poDate: string;
  dcNumber: string;
  dcDate: string;
  hsnCode: string;
  vehicleNumber: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  customerEmail: string;
  customerGstin: string;
  particularsHeading: string;
  taxType: GstTaxType;
  sgstRate: number;
  cgstRate: number;
  igstRate: number;
  items: {
    serialNumber: string;
    particulars: string;
    quantity: number;
    unit: string;
    rate: number;
  }[];
}
