import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getQueryId, sendError } from '../../_lib/http.js';
import {
  deleteInvoiceRecord,
  getInvoiceById,
  updateInvoiceRecord,
} from '../../_lib/invoicesRepo.js';
import type { UpsertInvoiceBody } from '../../_lib/types.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = getQueryId(req.query.id);
  if (!id) {
    return res.status(400).json({ message: 'Invoice id is required.' });
  }

  try {
    if (req.method === 'GET') {
      const invoice = await getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
      return res.status(200).json(invoice);
    }

    if (req.method === 'PUT') {
      const body = req.body as UpsertInvoiceBody;
      if (!body?.invoiceNumber?.trim() || !body?.invoiceDate?.trim() || !body?.customerName?.trim()) {
        return res.status(400).json({ message: 'Invoice number, date, and customer name are required.' });
      }
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return res.status(400).json({ message: 'At least one item row is required.' });
      }

      const updated = await updateInvoiceRecord(id, body);
      if (!updated) return res.status(404).json({ message: 'Invoice not found.' });
      return res.status(200).json(updated);
    }

    if (req.method === 'DELETE') {
      const deleted = await deleteInvoiceRecord(id);
      if (!deleted) return res.status(404).json({ message: 'Invoice not found.' });
      return res.status(204).end();
    }

    return res.status(405).json({ message: 'Method not allowed' });
  } catch (err) {
    return sendError(res, err);
  }
}
