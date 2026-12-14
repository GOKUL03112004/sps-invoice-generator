import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sendError } from '../_lib/http.js';
import { getDashboardSummary } from '../_lib/invoicesRepo.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const summary = await getDashboardSummary();
    return res.status(200).json(summary);
  } catch (err) {
    return sendError(res, err);
  }
}
