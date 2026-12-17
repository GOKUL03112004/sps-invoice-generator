import type { GstTaxType, InvoiceFormState, InvoiceItemInput } from '../types';

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundAwayFromZero0(value: number): number {
  return value >= 0 ? Math.round(value) : -Math.round(-value);
}

export function formatIndianCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatQuantity(qty: number | '', unit: string): string {
  if (qty === '' || Number.isNaN(Number(qty))) return '';
  const num = Number(qty);
  if (num <= 0) return '';
  const qtyText = Number.isInteger(num) ? String(num) : String(Number(num.toFixed(3)));
  return unit.trim() ? `${qtyText} ${unit.trim()}` : qtyText;
}

export function formatSignedRoundOff(roundOff: number): string {
  const r = round2(roundOff);
  if (r > 0) return `+${r.toFixed(2)}`;
  if (r < 0) return r.toFixed(2);
  return '0.00';
}

export function formatRatePercent(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)));
}

function convertTwoDigits(num: number): string {
  if (num < 20) return ONES[num];
  const ten = TENS[Math.floor(num / 10)];
  const one = ONES[num % 10];
  return one ? `${ten} ${one}` : ten;
}

function convertWholeNumber(num: number): string {
  if (num === 0) return '';
  const parts: string[] = [];

  const crore = Math.floor(num / 10_000_000);
  num %= 10_000_000;
  if (crore > 0) parts.push(`${convertWholeNumber(crore)} Crore`);

  const lakh = Math.floor(num / 100_000);
  num %= 100_000;
  if (lakh > 0) parts.push(`${convertTwoDigits(lakh)} Lakh`);

  const thousand = Math.floor(num / 1_000);
  num %= 1_000;
  if (thousand > 0) parts.push(`${convertTwoDigits(thousand)} Thousand`);

  const hundred = Math.floor(num / 100);
  num %= 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);

  if (num > 0) {
    if (parts.length > 0) parts.push('And');
    parts.push(convertTwoDigits(num));
  }

  return parts.join(' ');
}

export function amountToWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Zero Only';
  const rounded = round2(amount);
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);
  const words = rupees > 0 ? convertWholeNumber(rupees) : 'Zero';
  if (paise > 0) {
    return `${words} And Paise ${convertTwoDigits(paise)} Only`;
  }
  return `${words} Only`;
}

export interface CalculatedTotals {
  itemAmounts: number[];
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
}

export function calculateInvoiceTotals(
  items: InvoiceItemInput[],
  taxType: GstTaxType,
  sgstRate: number,
  cgstRate: number,
  igstRate: number
): CalculatedTotals {
  const safeSgst = Math.min(100, Math.max(0, round2(Number(sgstRate) || 0)));
  const safeCgst = Math.min(100, Math.max(0, round2(Number(cgstRate) || 0)));
  const safeIgst = Math.min(100, Math.max(0, round2(Number(igstRate) || 0)));

  const itemAmounts = items.map((item) => {
    const rate = Math.max(0, Number(item.rate) || 0);
    const qtyNum = Number(item.quantity);
    const hasQty = item.quantity !== '' && Number.isFinite(qtyNum) && qtyNum > 0;
    const effectiveQty = hasQty ? qtyNum : 1;
    return round2(effectiveQty * rate);
  });

  const subtotal = round2(itemAmounts.reduce((acc, a) => acc + a, 0));
  const isIgst = taxType === 'IGST';
  const sgstAmount = isIgst ? 0 : round2((subtotal * safeSgst) / 100);
  const cgstAmount = isIgst ? 0 : round2((subtotal * safeCgst) / 100);
  const igstAmount = isIgst ? round2((subtotal * safeIgst) / 100) : 0;
  const rawTotal = subtotal + sgstAmount + cgstAmount + igstAmount;
  const totalAmount = roundAwayFromZero0(rawTotal);
  const roundOff = round2(totalAmount - rawTotal);
  const amountInWords = amountToWords(totalAmount);

  return {
    itemAmounts,
    subtotal,
    taxType,
    sgstRate: safeSgst,
    sgstAmount,
    cgstRate: safeCgst,
    cgstAmount,
    igstRate: safeIgst,
    igstAmount,
    roundOff,
    totalAmount,
    amountInWords,
  };
}

export function todayDotsDate(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function createEmptyInvoiceForm(suggestedInvoiceNo = '707'): InvoiceFormState {
  return {
    invoiceNumber: suggestedInvoiceNo,
    invoiceDate: todayDotsDate(),
    poNumber: '',
    poDate: '',
    dcNumber: '',
    dcDate: '',
    hsnCode: '',
    vehicleNumber: '',
    customerName: '',
    customerAddress: '',
    customerPhone: '',
    customerEmail: '',
    customerGstin: '',
    particularsHeading: '',
    taxType: 'SGST_CGST',
    sgstRate: 9,
    cgstRate: 9,
    igstRate: 18,
    items: [
      {
        localId: crypto.randomUUID(),
        serialNumber: '1.',
        particulars: '',
        quantity: 1,
        unit: '',
        rate: 0,
      },
    ],
  };
}
