import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sendError } from '../_lib/http.js';
import { getMasterTemplate } from '../_lib/invoicesRepo.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const template = await getMasterTemplate();
    return res.status(200).json(template);
  } catch (err) {
    return sendError(res, err);
  }
}
