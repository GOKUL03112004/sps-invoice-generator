import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getQueryId, sanitizeFileName, sendError } from '../../_lib/http.js';
import { getInvoiceById, getMasterTemplate } from '../../_lib/invoicesRepo.js';
import { generateInvoicePdfBuffer } from '../../_lib/pdfGenerator.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const id = getQueryId(req.query.id);
  if (!id) {
    return res.status(400).json({ message: 'Invoice id is required.' });
  }

  try {
    const invoice = await getInvoiceById(id);
    if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });

    const template = await getMasterTemplate();
    const pdfBytes = await generateInvoicePdfBuffer(invoice, template);
    const filename = `S P S ENTERPRISES Invoice ${sanitizeFileName(invoice.invoiceNumber)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(pdfBytes);
  } catch (err) {
    return sendError(res, err);
  }
}
