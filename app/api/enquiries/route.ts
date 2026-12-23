import { profile, radius } from '@/business/profile';
import { reachOf } from '@/engine/coverage';
import { BOT_REF, checkEnquiry, doorLabel, MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_TYPES, serviceLabel, timingLabel } from '@/engine/enquiry-shape';
import { fanOut, rowsToHtml, rowsToText, sendResend, sendTelegram, sendWarning, within, type Channel, type Row } from '@/engine/lead-delivery';
import { leadEnv } from '@/engine/lead-env';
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

const SITE = 'highstreet';

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, message: 'The form could not be read. Please try again.' }, { status: 400 });
  }

  // Bots fill in the hidden field; people never see it.
  if (String(form.get('shop_website') ?? '').trim()) return Response.json({ ok: true, ref: BOT_REF });

  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'));
  const checked = checkEnquiry(raw);
  if (!checked.ok) return Response.json({ ok: false, problems: checked.problems }, { status: 422 });
  const e = checked.value;

  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_PHOTOS) {
    return Response.json({ ok: false, problems: { photos: `Up to ${MAX_PHOTOS} photos, please.` } }, { status: 422 });
  }
  for (const f of files) {
    if (!PHOTO_TYPES.includes(f.type) || f.size > MAX_PHOTO_BYTES) {
      return Response.json({ ok: false, problems: { photos: 'Photos must be JPEG, PNG or WebP and under 1.4 MB each.' } }, { status: 422 });
    }
  }

  // postcodes.io is a nice-to-have: if it is slow, treat the place as unknown rather than holding the lead.
  const reach = await within(reachOf(e.place), 6000, { status: 'unknown' as const });

  // Repairs stop at the radius. Offer a callback or an install quote instead.
  if (e.jobType === 'repair' && reach.status === 'outside' && e.wants !== 'callback') {
    return Response.json(
      {
        ok: false,
        outside: true,
        miles: reach.miles,
        message: `${reach.town ?? e.place} is about ${Math.round(reach.miles ?? 0)} miles from us, and we only do repairs within ${radius()} miles of Birmingham. We can still quote for a new installation there, or give you a call back to talk it through.`,
      },
      { status: 422 },
    );
  }

  const visitId = String(form.get('visit') ?? '').slice(0, 64) || null;
  // Attribution only. A slow or broken database must not hold the lead up.
  const first = visitId
    ? await within(store.visit.findFirst({ where: { visitId }, orderBy: { seenAt: 'asc' } }), 1500, null)
    : null;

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
  const cfg = leadEnv();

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
      timeoutMs: 8000,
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
    return Response.json({ ok: true, ref });
  }

  // Nothing reached the office. Keep a full copy in the server log so it can still be recovered.
  console.error(JSON.stringify({ event: 'lead_fallback_copy', site: SITE, lead }));
  return Response.json(
    { ok: false, message: `Sorry, that didn’t go through. Please call ${profile.phone.value.display} or WhatsApp us instead.` },
    { status: 500 },
  );
}
