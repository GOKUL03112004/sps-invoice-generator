import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sendError } from '../_lib/http.js';
import { createInvoiceRecord, listInvoices } from '../_lib/invoicesRepo.js';
import type { UpsertInvoiceBody } from '../_lib/types.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method === 'GET') {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const items = await listInvoices(search);
      return res.status(200).json(items);
    }

    if (req.method === 'POST') {
      const body = req.body as UpsertInvoiceBody;
      if (!body?.invoiceNumber?.trim() || !body?.invoiceDate?.trim() || !body?.customerName?.trim()) {
        return res.status(400).json({ message: 'Invoice number, date, and customer name are required.' });
      }
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return res.status(400).json({ message: 'At least one item row is required.' });
      }

      const created = await createInvoiceRecord(body);
      return res.status(201).json(created);
    }

    return res.status(405).json({ message: 'Method not allowed' });
  } catch (err) {
    return sendError(res, err);
  }
}
