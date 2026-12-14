export type GstTaxType = 'SGST_CGST' | 'IGST';

export interface MasterTemplateRecord {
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
  serialNumber: string;
  particulars: string;
  quantity: number;
  unit: string;
  rate: number;
}

export interface UpsertInvoiceBody {
  invoiceNumber: string;
  invoiceDate: string;
  poNumber?: string;
  poDate?: string;
  dcNumber?: string;
  dcDate?: string;
  hsnCode?: string;
  vehicleNumber?: string;
  customerName: string;
  customerAddress?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  particularsHeading?: string;
  taxType?: GstTaxType;
  sgstRate?: number;
  cgstRate?: number;
  igstRate?: number;
  items: InvoiceItemInput[];
}

export interface InvoiceItemDto {
  id: string;
  sortOrder: number;
  serialNumber: string;
  particulars: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface InvoiceDetailDto {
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
  items: InvoiceItemDto[];
}
