// Vercel serverless entry. Set the Vercel project "Root Directory" to apps/mobile.
import { handleApi } from '../server/router.mjs';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const forwarded = url.searchParams.get('__path');
  const pathname = forwarded ? `/api/${forwarded.replace(/^\/+/, '')}` : url.pathname;
  return handleApi(req, res, pathname);
}
