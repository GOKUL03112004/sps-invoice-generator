import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sendError } from '../_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const candidates = [
      fileURLToPath(new URL('../_assets/S P S ENTERPRISES Invoice 706.pdf', import.meta.url)),
      path.join(process.cwd(), 'api', '_assets', 'S P S ENTERPRISES Invoice 706.pdf'),
      path.join(process.cwd(), '_assets', 'S P S ENTERPRISES Invoice 706.pdf'),
    ];
    const pdfPath = candidates.find((p) => fs.existsSync(p));
    if (!pdfPath) {
      return res.status(404).json({ message: 'Master PDF file was not found.' });
    }

    const bytes = fs.readFileSync(pdfPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="S P S ENTERPRISES Invoice 706.pdf"'
    );
    return res.status(200).send(bytes);
  } catch (err) {
    return sendError(res, err);
  }
}
