import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';
import type { MasterTemplateRecord } from './types.js';

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not configured. Connect Neon Postgres in Vercel (Storage / Marketplace -> Neon).'
    );
  }
  return neon(url);
}

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = initSchema().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

async function initSchema(): Promise<void> {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS master_templates (
      id UUID PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      description VARCHAR(400) NOT NULL,
      company_name VARCHAR(200) NOT NULL,
      company_address VARCHAR(400) NOT NULL,
      company_email VARCHAR(160) NOT NULL,
      company_mobile VARCHAR(120) NOT NULL,
      company_gstin VARCHAR(40) NOT NULL,
      state_name VARCHAR(80) NOT NULL,
      bank_name VARCHAR(160) NOT NULL,
      bank_account_no VARCHAR(80) NOT NULL,
      bank_ifsc VARCHAR(40) NOT NULL,
      bank_branch VARCHAR(160) NOT NULL,
      bank_city VARCHAR(160) NOT NULL,
      signature_label VARCHAR(120) NOT NULL,
      original_pdf_file_name VARCHAR(260) NOT NULL,
      original_pdf_storage_key VARCHAR(500) NOT NULL,
      is_locked BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS invoices (
      id UUID PRIMARY KEY,
      master_template_id UUID NOT NULL REFERENCES master_templates(id) ON DELETE RESTRICT,
      invoice_number VARCHAR(60) NOT NULL,
      invoice_date VARCHAR(40) NOT NULL,
      po_number VARCHAR(120) NOT NULL DEFAULT '',
      po_date VARCHAR(40) NOT NULL DEFAULT '',
      dc_number VARCHAR(80) NOT NULL DEFAULT '',
      dc_date VARCHAR(40) NOT NULL DEFAULT '',
      hsn_code VARCHAR(40) NOT NULL DEFAULT '',
      vehicle_number VARCHAR(60) NOT NULL DEFAULT '',
      customer_name VARCHAR(220) NOT NULL,
      customer_address VARCHAR(600) NOT NULL DEFAULT '',
      customer_phone VARCHAR(60) NOT NULL DEFAULT '',
      customer_email VARCHAR(160) NOT NULL DEFAULT '',
      customer_gstin VARCHAR(40) NOT NULL DEFAULT '',
      particulars_heading VARCHAR(200) NOT NULL DEFAULT '',
      subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
      tax_type VARCHAR(20) NOT NULL DEFAULT 'SGST_CGST',
      sgst_rate NUMERIC(6,2) NOT NULL DEFAULT 9,
      sgst_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
      cgst_rate NUMERIC(6,2) NOT NULL DEFAULT 9,
      cgst_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
      igst_rate NUMERIC(6,2) NOT NULL DEFAULT 18,
      igst_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
      round_off NUMERIC(18,2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
      amount_in_words VARCHAR(500) NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id UUID PRIMARY KEY,
      invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      sort_order INT NOT NULL,
      serial_number VARCHAR(24) NOT NULL,
      particulars VARCHAR(2000) NOT NULL DEFAULT '',
      quantity NUMERIC(18,3) NOT NULL DEFAULT 0,
      unit VARCHAR(32) NOT NULL DEFAULT '',
      rate NUMERIC(18,2) NOT NULL DEFAULT 0,
      amount NUMERIC(18,2) NOT NULL DEFAULT 0
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices (invoice_number)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices (customer_name)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_invoice_items_sort ON invoice_items (invoice_id, sort_order)`;

  const existing = await sql`SELECT id FROM master_templates LIMIT 1`;
  if (existing.length === 0) {
    const id = crypto.randomUUID();
    await sql`
      INSERT INTO master_templates (
        id, name, description,
        company_name, company_address, company_email, company_mobile, company_gstin, state_name,
        bank_name, bank_account_no, bank_ifsc, bank_branch, bank_city, signature_label,
        original_pdf_file_name, original_pdf_storage_key, is_locked
      ) VALUES (
        ${id},
        'S P S ENTERPRISES — Master Invoice Template (Invoice 706)',
        'Locked master A4 GST invoice layout derived from S P S ENTERPRISES Invoice 706.pdf.',
        'S P S ENTERPRISES',
        'No.26/10A, 4th street, Manali Express Road, Thiruvottriyur, Chennai-600 019.',
        'spsenterprises.a@gmail.com',
        '9941393505 / 8608400802',
        '33BDHPA0607G1ZB',
        'Tamil Nadu',
        'HDFC BANK LTD.,',
        '50200025383618',
        'HDFC0001299',
        'Thiruvottriyur',
        'Chennai-600 019.',
        'For SPS Enterprises',
        'S P S ENTERPRISES Invoice 706.pdf',
        'master/S P S ENTERPRISES Invoice 706.pdf',
        TRUE
      )
    `;
  }
}

export function mapTemplateRow(row: Record<string, unknown>): MasterTemplateRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    companyName: String(row.company_name),
    companyAddress: String(row.company_address),
    companyEmail: String(row.company_email),
    companyMobile: String(row.company_mobile),
    companyGstin: String(row.company_gstin),
    stateName: String(row.state_name),
    bankName: String(row.bank_name),
    bankAccountNo: String(row.bank_account_no),
    bankIfsc: String(row.bank_ifsc),
    bankBranch: String(row.bank_branch),
    bankCity: String(row.bank_city),
    signatureLabel: String(row.signature_label),
    originalPdfFileName: String(row.original_pdf_file_name),
    originalPdfStorageKey: String(row.original_pdf_storage_key),
    isLocked: Boolean(row.is_locked),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}
