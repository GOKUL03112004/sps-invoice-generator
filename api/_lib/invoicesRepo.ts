import crypto from 'node:crypto';
import { calculateInvoice } from './calc.js';
import { ensureSchema, getSql, mapTemplateRow } from './db.js';
import type {
  InvoiceDetailDto,
  InvoiceItemDto,
  MasterTemplateRecord,
  UpsertInvoiceBody,
} from './types.js';

export async function getMasterTemplate(): Promise<MasterTemplateRecord> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`SELECT * FROM master_templates LIMIT 1`;
  if (rows.length === 0) {
    throw new Error('Master template is not initialized.');
  }
  return mapTemplateRow(rows[0] as Record<string, unknown>);
}

function mapInvoiceItem(row: Record<string, unknown>): InvoiceItemDto {
  return {
    id: String(row.id),
    sortOrder: Number(row.sort_order),
    serialNumber: String(row.serial_number),
    particulars: String(row.particulars),
    quantity: Number(row.quantity),
    unit: String(row.unit),
    rate: Number(row.rate),
    amount: Number(row.amount),
  };
}

function mapInvoiceDetail(
  row: Record<string, unknown>,
  items: InvoiceItemDto[]
): InvoiceDetailDto {
  return {
    id: String(row.id),
    masterTemplateId: String(row.master_template_id),
    invoiceNumber: String(row.invoice_number),
    invoiceDate: String(row.invoice_date),
    poNumber: String(row.po_number),
    poDate: String(row.po_date),
    dcNumber: String(row.dc_number),
    dcDate: String(row.dc_date),
    hsnCode: String(row.hsn_code),
    vehicleNumber: String(row.vehicle_number),
    customerName: String(row.customer_name),
    customerAddress: String(row.customer_address),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email),
    customerGstin: String(row.customer_gstin),
    particularsHeading: String(row.particulars_heading),
    subtotal: Number(row.subtotal),
    taxType: String(row.tax_type).toUpperCase() === 'IGST' ? 'IGST' : 'SGST_CGST',
    sgstRate: Number(row.sgst_rate),
    sgstAmount: Number(row.sgst_amount),
    cgstRate: Number(row.cgst_rate),
    cgstAmount: Number(row.cgst_amount),
    igstRate: Number(row.igst_rate),
    igstAmount: Number(row.igst_amount),
    roundOff: Number(row.round_off),
    totalAmount: Number(row.total_amount),
    amountInWords: String(row.amount_in_words),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
    items,
  };
}

export async function getDashboardSummary() {
  await ensureSchema();
  const sql = getSql();
  const template = await getMasterTemplate();

  const statsRows = await sql`
    SELECT
      COUNT(*)::int AS total_invoices,
      COALESCE(SUM(total_amount), 0)::float8 AS total_billed
    FROM invoices
  `;
  const totalInvoices = Number(statsRows[0]?.total_invoices ?? 0);
  const totalBilledAmount = Number(statsRows[0]?.total_billed ?? 0);

  const recentRows = await sql`
    SELECT
      i.*,
      (SELECT COUNT(*)::int FROM invoice_items it WHERE it.invoice_id = i.id) AS item_count
    FROM invoices i
    ORDER BY i.updated_at DESC, i.created_at DESC
    LIMIT 6
  `;

  const recentInvoices = recentRows.map((r) => ({
    id: String(r.id),
    invoiceNumber: String(r.invoice_number),
    invoiceDate: String(r.invoice_date),
    customerName: String(r.customer_name),
    customerGstin: String(r.customer_gstin),
    taxType: String(r.tax_type).toUpperCase() === 'IGST' ? ('IGST' as const) : ('SGST_CGST' as const),
    subtotal: Number(r.subtotal),
    sgstAmount: Number(r.sgst_amount),
    cgstAmount: Number(r.cgst_amount),
    igstAmount: Number(r.igst_amount),
    totalAmount: Number(r.total_amount),
    itemCount: Number(r.item_count ?? 0),
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  }));

  const latestInvoiceNumber = recentInvoices[0]?.invoiceNumber ?? null;
  let suggestedNextInvoiceNumber = '707';
  if (latestInvoiceNumber && /^\d+$/.test(latestInvoiceNumber.trim())) {
    suggestedNextInvoiceNumber = String(Number.parseInt(latestInvoiceNumber.trim(), 10) + 1);
  }

  return {
    totalInvoices,
    totalBilledAmount,
    latestInvoiceNumber,
    suggestedNextInvoiceNumber,
    masterTemplate: template,
    recentInvoices,
  };
}

export async function listInvoices(search?: string) {
  await ensureSchema();
  const sql = getSql();
  const term = search?.trim() ?? '';

  const rows = term
    ? await sql`
        SELECT
          i.*,
          (SELECT COUNT(*)::int FROM invoice_items it WHERE it.invoice_id = i.id) AS item_count
        FROM invoices i
        WHERE i.invoice_number ILIKE ${'%' + term + '%'}
           OR i.customer_name ILIKE ${'%' + term + '%'}
        ORDER BY i.updated_at DESC, i.created_at DESC
      `
    : await sql`
        SELECT
          i.*,
          (SELECT COUNT(*)::int FROM invoice_items it WHERE it.invoice_id = i.id) AS item_count
        FROM invoices i
        ORDER BY i.updated_at DESC, i.created_at DESC
      `;

  return rows.map((r) => ({
    id: String(r.id),
    invoiceNumber: String(r.invoice_number),
    invoiceDate: String(r.invoice_date),
    customerName: String(r.customer_name),
    customerGstin: String(r.customer_gstin),
    taxType: String(r.tax_type).toUpperCase() === 'IGST' ? ('IGST' as const) : ('SGST_CGST' as const),
    subtotal: Number(r.subtotal),
    sgstAmount: Number(r.sgst_amount),
    cgstAmount: Number(r.cgst_amount),
    igstAmount: Number(r.igst_amount),
    totalAmount: Number(r.total_amount),
    itemCount: Number(r.item_count ?? 0),
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  }));
}

export async function getInvoiceById(id: string): Promise<InvoiceDetailDto | null> {
  await ensureSchema();
  const sql = getSql();

  const rows = await sql`SELECT * FROM invoices WHERE id = ${id} LIMIT 1`;
  if (rows.length === 0) return null;

  const itemRows = await sql`
    SELECT * FROM invoice_items
    WHERE invoice_id = ${id}
    ORDER BY sort_order ASC
  `;
  const items = itemRows.map((r) => mapInvoiceItem(r as Record<string, unknown>));
  return mapInvoiceDetail(rows[0] as Record<string, unknown>, items);
}

export async function createInvoiceRecord(body: UpsertInvoiceBody): Promise<InvoiceDetailDto> {
  await ensureSchema();
  const sql = getSql();
  const template = await getMasterTemplate();

  const calc = calculateInvoice(
    body.items,
    body.taxType,
    body.sgstRate,
    body.cgstRate,
    body.igstRate
  );

  const invoiceId = crypto.randomUUID();
  const now = new Date().toISOString();

  await sql`
    INSERT INTO invoices (
      id, master_template_id,
      invoice_number, invoice_date, po_number, po_date, dc_number, dc_date, hsn_code, vehicle_number,
      customer_name, customer_address, customer_phone, customer_email, customer_gstin,
      particulars_heading,
      subtotal, tax_type, sgst_rate, sgst_amount, cgst_rate, cgst_amount, igst_rate, igst_amount,
      round_off, total_amount, amount_in_words, created_at, updated_at
    ) VALUES (
      ${invoiceId}, ${template.id},
      ${body.invoiceNumber.trim()}, ${body.invoiceDate.trim()},
      ${(body.poNumber ?? '').trim()}, ${(body.poDate ?? '').trim()},
      ${(body.dcNumber ?? '').trim()}, ${(body.dcDate ?? '').trim()},
      ${(body.hsnCode ?? '').trim()}, ${(body.vehicleNumber ?? '').trim()},
      ${body.customerName.trim()}, ${(body.customerAddress ?? '').trim()},
      ${(body.customerPhone ?? '').trim()}, ${(body.customerEmail ?? '').trim()},
      ${(body.customerGstin ?? '').trim()}, ${(body.particularsHeading ?? '').trim()},
      ${calc.subtotal}, ${calc.taxType},
      ${calc.sgstRate}, ${calc.sgstAmount},
      ${calc.cgstRate}, ${calc.cgstAmount},
      ${calc.igstRate}, ${calc.igstAmount},
      ${calc.roundOff}, ${calc.totalAmount}, ${calc.amountInWords},
      ${now}, ${now}
    )
  `;

  for (const item of calc.items) {
    await sql`
      INSERT INTO invoice_items (
        id, invoice_id, sort_order, serial_number, particulars, quantity, unit, rate, amount
      ) VALUES (
        ${crypto.randomUUID()}, ${invoiceId}, ${item.sortOrder}, ${item.serialNumber},
        ${item.particulars}, ${item.quantity}, ${item.unit}, ${item.rate}, ${item.amount}
      )
    `;
  }

  const created = await getInvoiceById(invoiceId);
  if (!created) throw new Error('Failed to retrieve created invoice.');
  return created;
}

export async function updateInvoiceRecord(
  id: string,
  body: UpsertInvoiceBody
): Promise<InvoiceDetailDto | null> {
  await ensureSchema();
  const sql = getSql();

  const existing = await sql`SELECT id FROM invoices WHERE id = ${id} LIMIT 1`;
  if (existing.length === 0) return null;

  const calc = calculateInvoice(
    body.items,
    body.taxType,
    body.sgstRate,
    body.cgstRate,
    body.igstRate
  );
  const now = new Date().toISOString();

  await sql`
    UPDATE invoices SET
      invoice_number = ${body.invoiceNumber.trim()},
      invoice_date = ${body.invoiceDate.trim()},
      po_number = ${(body.poNumber ?? '').trim()},
      po_date = ${(body.poDate ?? '').trim()},
      dc_number = ${(body.dcNumber ?? '').trim()},
      dc_date = ${(body.dcDate ?? '').trim()},
      hsn_code = ${(body.hsnCode ?? '').trim()},
      vehicle_number = ${(body.vehicleNumber ?? '').trim()},
      customer_name = ${body.customerName.trim()},
      customer_address = ${(body.customerAddress ?? '').trim()},
      customer_phone = ${(body.customerPhone ?? '').trim()},
      customer_email = ${(body.customerEmail ?? '').trim()},
      customer_gstin = ${(body.customerGstin ?? '').trim()},
      particulars_heading = ${(body.particularsHeading ?? '').trim()},
      subtotal = ${calc.subtotal},
      tax_type = ${calc.taxType},
      sgst_rate = ${calc.sgstRate},
      sgst_amount = ${calc.sgstAmount},
      cgst_rate = ${calc.cgstRate},
      cgst_amount = ${calc.cgstAmount},
      igst_rate = ${calc.igstRate},
      igst_amount = ${calc.igstAmount},
      round_off = ${calc.roundOff},
      total_amount = ${calc.totalAmount},
      amount_in_words = ${calc.amountInWords},
      updated_at = ${now}
    WHERE id = ${id}
  `;

  await sql`DELETE FROM invoice_items WHERE invoice_id = ${id}`;
  for (const item of calc.items) {
    await sql`
      INSERT INTO invoice_items (
        id, invoice_id, sort_order, serial_number, particulars, quantity, unit, rate, amount
      ) VALUES (
        ${crypto.randomUUID()}, ${id}, ${item.sortOrder}, ${item.serialNumber},
        ${item.particulars}, ${item.quantity}, ${item.unit}, ${item.rate}, ${item.amount}
      )
    `;
  }

  return getInvoiceById(id);
}

export async function deleteInvoiceRecord(id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const deleted = await sql`DELETE FROM invoices WHERE id = ${id} RETURNING id`;
  return deleted.length > 0;
}
