import { clip, geo } from '@/engine/request-bits';

/**
 * Conversion events from ui/track.ts. Written as one JSON line to the server
 * log, so form failures and taps are countable from the hosting logs with no
 * database and no env vars. Search the logs for "hss_event".
 */
const NAMES = new Set(['form_submit', 'form_success', 'form_failure', 'tap_call', 'tap_whatsapp', 'tap_email', 'rescue_shown']);

export async function POST(request: Request) {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const name = typeof b.name === 'string' && NAMES.has(b.name) ? b.name : null;
    if (!name) return new Response(null, { status: 204 });
    const { country, city } = geo(request.headers);
    console.log(
      JSON.stringify({
        event: 'hss_event',
        name,
        form: clip(b.form, 20),
        job: clip(b.job, 20),
        service: clip(b.service, 40),
        reason: clip(b.reason, 40),
        where: clip(b.where, 40),
        path: clip(b.path, 200),
        visit: clip(b.visit, 64),
        country,
        city,
        at: new Date().toISOString(),
      }),
    );
  } catch {
    // Malformed beacons are dropped.
  }
  return new Response(null, { status: 204 });
}
