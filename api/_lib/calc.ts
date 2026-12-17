import type { GstTaxType, InvoiceItemInput } from './types.js';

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

export function formatQuantity(qty: number, unit: string): string {
  if (!Number.isFinite(qty) || qty <= 0) return '';
  const qtyText = Number.isInteger(qty) ? String(qty) : String(Number(qty.toFixed(3)));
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

export function normalizeTaxType(taxType?: string | null): GstTaxType {
  return taxType && taxType.trim().toUpperCase() === 'IGST' ? 'IGST' : 'SGST_CGST';
}

export function calculateInvoice(
  rawItems: InvoiceItemInput[],
  taxTypeInput: string | undefined,
  sgstRateInput: number | undefined,
  cgstRateInput: number | undefined,
  igstRateInput: number | undefined
) {
  const taxType = normalizeTaxType(taxTypeInput);
  const sgstRate = Math.min(100, Math.max(0, round2(Number(sgstRateInput ?? 9))));
  const cgstRate = Math.min(100, Math.max(0, round2(Number(cgstRateInput ?? 9))));
  const igstRate = Math.min(100, Math.max(0, round2(Number(igstRateInput ?? 18))));

  let subtotal = 0;
  const items = rawItems.map((raw, idx) => {
    const qty = Math.max(0, Math.round((Number(raw.quantity) || 0) * 1000) / 1000);
    const rate = Math.max(0, round2(Number(raw.rate) || 0));
    const effectiveQty = qty > 0 ? qty : 1;
    const amount = round2(effectiveQty * rate);
    subtotal += amount;

    return {
      sortOrder: idx + 1,
      serialNumber: (raw.serialNumber ?? '').trim() || `${idx + 1}.`,
      particulars: (raw.particulars ?? '').replace(/\s+$/, ''),
      quantity: qty,
      unit: (raw.unit ?? '').trim(),
      rate,
      amount,
    };
  });

  subtotal = round2(subtotal);
  const sgstAmount = taxType === 'IGST' ? 0 : round2((subtotal * sgstRate) / 100);
  const cgstAmount = taxType === 'IGST' ? 0 : round2((subtotal * cgstRate) / 100);
  const igstAmount = taxType === 'IGST' ? round2((subtotal * igstRate) / 100) : 0;

  const rawTotal = subtotal + sgstAmount + cgstAmount + igstAmount;
  const totalAmount = roundAwayFromZero0(rawTotal);
  const roundOff = round2(totalAmount - rawTotal);
  const amountInWords = amountToWords(totalAmount);

  return {
    items,
    subtotal,
    taxType,
    sgstRate,
    sgstAmount,
    cgstRate,
    cgstAmount,
    igstRate,
    igstAmount,
    roundOff,
    totalAmount,
    amountInWords,
  };
}
