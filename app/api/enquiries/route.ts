import { profile, radius } from '@/business/profile';
import { reachOf } from '@/engine/coverage';
import { BOT_REF, checkEnquiry, doorLabel, MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES, serviceLabel, timingLabel } from '@/engine/enquiry-shape';
import { fanOut, rowsToHtml, rowsToText, sendResend, sendTelegram, sendWarning, within, type Channel, type Row } from '@/engine/lead-delivery';
import { leadEnv } from '@/engine/lead-env';
import { fieldsFrom } from '@/engine/lead-fallback';
import { htmlResponse, noScriptPage, rescueLinks, wantsHtml } from '@/engine/no-script-reply';
import { store } from '@/engine/store';
import { sourceOf } from '@/engine/visit-source';

function newRef(): string {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => (b % 36).toString(36)).join('').toUpperCase();
  return `HS-${stamp}-${tail}`;
}

// Email (with one retry), Telegram and the database run in parallel; allow for the slowest.
export const maxDuration = 30;

/** Database time limits. The database is never needed for the visitor's answer, only for /hq and attribution. */
const DB_SAVE_MS = 3000;
const DB_ATTRIBUTION_MS = 1000;

const SITE = 'highstreet';

const failMessage = () => `Sorry, that didn’t go through. Please call ${profile.phone.value.display} or WhatsApp us instead.`;

/**
 * Nothing reached the office. The visitor always leaves with a way to send
 * the same details (WhatsApp, email, call), and a full copy goes to the
 * server log so the office can still recover it. Needs no env and no DB.
 */
function notDelivered(form: FormData, html: boolean, photoCount: number, reason: string) {
  const fields = fieldsFrom(form);
  console.error(JSON.stringify({ event: 'lead_fallback_copy', site: SITE, reason, lead: { ...fields, photoCount, receivedAt: new Date().toISOString() } }));
  if (html) return htmlResponse(noScriptPage({ kind: 'failed' }, fields), 500);
  return Response.json({ ok: false, rescue: rescueLinks(fields, photoCount), message: failMessage() }, { status: 500 });
}

export async function POST(request: Request) {
  const html = wantsHtml(request);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    if (html) return htmlResponse(noScriptPage({ kind: 'failed' }, {}), 400);
    return Response.json({ ok: false, message: 'The form could not be read. Please try again.' }, { status: 400 });
  }
  try {
    return await handle(request, form, html);
  } catch (err) {
    // Any crash (a bad deploy, a missing env, a library throwing) still ends in a rescue, never a bare 500.
    const photos = form.getAll('photos').filter((f) => f instanceof File && f.size > 0).length;
    return notDelivered(form, html, photos, `handler crashed: ${String(err instanceof Error ? err.message : err).slice(0, 160)}`);
  }
}

async function handle(request: Request, form: FormData, html: boolean): Promise<Response> {
  // Bots fill in the hidden field; people never see it.
  if (String(form.get('shop_website') ?? '').trim()) {
    return html ? htmlResponse(noScriptPage({ kind: 'sent', ref: BOT_REF }, {})) : Response.json({ ok: true, ref: BOT_REF });
  }

  const raw: Record<string, unknown> = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'));
  // A plain HTML post (no script) carries the radio's own name and no `wants`.
  if (!raw.jobType && typeof raw.jobTypeChoice === 'string') raw.jobType = raw.jobTypeChoice;
  const checked = checkEnquiry(raw);
  const problems = (p: Record<string, string>) =>
    html
      ? htmlResponse(noScriptPage({ kind: 'problems', problems: p }, fieldsFrom(form)), 422)
      : Response.json({ ok: false, problems: p }, { status: 422 });
  if (!checked.ok) return problems(checked.problems as Record<string, string>);
  const e = checked.value;

  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_PHOTOS) return problems({ photos: `Up to ${MAX_PHOTOS} photos, please.` });
  for (const f of files) {
    if (!PHOTO_TYPES.includes(f.type) || f.size > MAX_PHOTO_BYTES) {
      return problems({ photos: 'Photos must be JPEG, PNG or WebP and under 1.4 MB each.' });
    }
  }

  const cfg = leadEnv();
  const visitId = String(form.get('visit') ?? '').slice(0, 64) || null;
  // Attribution only, looked up while the postcode is checked. Skipped without DATABASE_URL;
  // a slow or dead database gives up after 1 s and the lead goes on.
  const firstVisit = visitId && cfg.db
    ? within(store.visit.findFirst({ where: { visitId }, orderBy: { seenAt: 'asc' } }), DB_ATTRIBUTION_MS, null)
    : Promise.resolve(null);

  // postcodes.io is a nice-to-have: if it is slow, treat the place as unknown rather than holding the lead.
  const reach = await within(reachOf(e.place), 6000, { status: 'unknown' as const });

  // Repairs stop at the radius. Offer a callback or an install quote instead.
  if (e.jobType === 'repair' && reach.status === 'outside' && e.wants !== 'callback') {
    const message = `${reach.town ?? e.place} is about ${Math.round(reach.miles ?? 0)} miles from us, and we only do repairs within ${radius()} miles of Birmingham. We can still quote for a new installation there, or give you a call back to talk it through.`;
    if (html) return htmlResponse(noScriptPage({ kind: 'outside', message }, fieldsFrom(form)), 422);
    return Response.json({ ok: false, outside: true, miles: reach.miles, message }, { status: 422 });
  }

  const first = await firstVisit;

  const photos = await Promise.all(
    files.map(async (f) => ({ name: f.name || 'photo.jpg', mime: f.type, size: f.size, bytes: Buffer.from(await f.arrayBuffer()) })),
  );

  // The one canonical lead. Every notification is built from this, never from a database row.
  const ref = newRef();
  const lead = {
    ref,
    receivedAt: new Date().toISOString(),
    ...e,
    postcode: reach.postcode ?? null,
    town: reach.town ?? null,
    region: reach.region ?? null,
    miles: reach.miles ?? null,
    reachStatus: reach.status,
    source: first ? sourceOf(first) : null,
    landingPath: first?.path ?? null,
    pageUrl: request.headers.get('referer')?.slice(0, 300) ?? null,
    visitId,
    photoCount: photos.length,
  };

  const rows: Row[] = [
    ['Reference', lead.ref],
    ['Received', lead.receivedAt],
    ['Type', lead.jobType === 'repair' ? 'Repair' : 'New installation'],
    ['Wants', lead.wants === 'callback' ? 'A callback' : 'A quote'],
    ['Service', serviceLabel(lead.service)],
    ['Where', `${lead.place}${lead.town ? ` (${lead.town}${lead.region ? `, ${lead.region}` : ''})` : ''}`],
    ['Postcode', lead.postcode],
    ['Distance', lead.miles !== null ? `${lead.miles} miles from base` : 'Could not be located, check'],
    ['Name', lead.name],
    ['Phone', lead.phone],
    ['Email', lead.email],
    ['Contact by', lead.contactBy],
    ['Door type', doorLabel(lead.doorType) ?? null],
    ['When', timingLabel(lead.timing) ?? null],
    ['Message', lead.message],
    ['Photos', photos.length ? `${photos.length} (attached to the email)` : null],
    ['Came from', lead.source ? `${lead.source}${lead.landingPath ? `, landed on ${lead.landingPath}` : ''}` : null],
    ['Page', lead.pageUrl],
  ];
  const subject = `${lead.jobType === 'repair' ? 'Repair' : 'Install'} enquiry ${ref}: ${serviceLabel(lead.service)}, ${lead.town ?? lead.place}`;
  const text = rowsToText(rows);

  const mail = (subj: string, body: string, html: string | undefined, withPhotos: boolean, signal: AbortSignal) =>
    sendResend(
      {
        from: `${profile.name} <${cfg.email!.from}>`,
        to: cfg.email!.to,
        subject: subj,
        text: body,
        html,
        replyTo: lead.email,
        attachments: withPhotos ? photos.map((p) => ({ filename: p.name, content: p.bytes.toString('base64') })) : undefined,
      },
      cfg.email!.apiKey,
      signal,
    );
  const telegram = (body: string, signal: AbortSignal) => sendTelegram(body, cfg.telegram!, signal);

  const channels: Channel[] = [
    { name: 'email', durable: true, configured: Boolean(cfg.email), timeoutMs: 12000, run: (s) => mail(subject, text, rowsToHtml(rows), true, s) },
    { name: 'telegram', durable: true, configured: Boolean(cfg.telegram), timeoutMs: 10000, run: (s) => telegram(`New High Street ${subject}\n\n${text}`, s) },
    {
      name: 'db',
      durable: true,
      configured: cfg.db,
      // Best effort: the /hq copy. Capped so a dead or over-quota database never holds the visitor's answer.
      timeoutMs: DB_SAVE_MS,
      run: async () => {
        await store.enquiry.create({
          data: {
            ref,
            jobType: lead.jobType,
            service: lead.service,
            place: lead.place,
            postcode: lead.postcode,
            town: lead.town,
            region: lead.region,
            milesFromBase: lead.miles,
            inRepairArea: reach.status === 'unknown' ? null : reach.status === 'inside',
            wants: lead.wants,
            name: lead.name,
            phone: lead.phone,
            email: lead.email ?? null,
            contactBy: lead.contactBy,
            message: lead.message ?? null,
            doorType: lead.doorType ?? null,
            timing: lead.timing ?? null,
            source: lead.source,
            landingPath: lead.landingPath,
            visitId,
            photos: { create: photos.map((p) => ({ mime: p.mime, sizeBytes: p.size, bytes: p.bytes })) },
          },
        });
        return 'sent';
      },
    },
  ];

  const { outcomes, delivered } = await fanOut(SITE, ref, channels);
  if (delivered) {
    await sendWarning(ref, outcomes, { db: 'DB save (/hq has no copy)', email: 'Email', telegram: 'Telegram' }, [
      ['telegram', telegram],
      ['email', (body, s) => mail(`[WARNING] ${ref}`, body, undefined, false, s)],
    ]);
    console.log(JSON.stringify({ event: 'lead_delivered', site: SITE, ref, jobType: lead.jobType, service: lead.service, channels: Object.fromEntries(Object.entries(outcomes).map(([k, o]) => [k, o.status])) }));
    return html ? htmlResponse(noScriptPage({ kind: 'sent', ref }, {})) : Response.json({ ok: true, ref });
  }

  // Nothing reached the office. Keep a full copy in the server log so it can still be recovered.
  console.error(JSON.stringify({ event: 'lead_fallback_copy', site: SITE, lead }));
  if (html) return htmlResponse(noScriptPage({ kind: 'failed' }, fieldsFrom(form)), 500);
  return Response.json({ ok: false, rescue: rescueLinks(fieldsFrom(form), photos.length), message: failMessage() }, { status: 500 });
}
