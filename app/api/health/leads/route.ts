import { leadHealth } from '@/engine/lead-env';

export const dynamic = 'force-dynamic';

/** Which lead channels are configured. Booleans only, never a secret. */
export function GET() {
  const h = leadHealth();
  const anyDurable = h.email.configured || h.telegram.configured || h.db.configured;
  return Response.json({ ok: anyDurable, channels: h }, { headers: { 'cache-control': 'no-store' } });
}
