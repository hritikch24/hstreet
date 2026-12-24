import { leadHealth } from '@/engine/lead-env';

export const dynamic = 'force-dynamic';

/**
 * Which lead channels are configured. Booleans only, never a secret.
 * `ok` means the office gets told about a lead (email or Telegram). The database
 * is a best-effort copy for /hq: on its own it alerts nobody, so it does not count.
 */
export function GET() {
  const h = leadHealth();
  const alerts = h.email.configured || h.telegram.configured;
  return Response.json({ ok: alerts, alerts, channels: h, dbRequired: false }, { headers: { 'cache-control': 'no-store' } });
}
