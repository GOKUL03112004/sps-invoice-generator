import type { VercelResponse } from '@vercel/node';

export function sendError(res: VercelResponse, err: unknown, status = 500) {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  return res.status(status).json({ message });
}

export function sanitizeFileName(input: string): string {
  const cleaned = input.replace(/[\\/:*?"<>|]/g, '_').trim();
  return cleaned || 'Draft';
}

export function getQueryId(idParam: string | string[] | undefined): string | null {
  if (Array.isArray(idParam)) return idParam[0] ?? null;
  return idParam ?? null;
}
