/**
 * Fault-tolerant lead delivery: one lead, several independent channels.
 *
 * Every channel (office email, Telegram, database copy) runs at the same time
 * with its own timeout and its own try/catch, so a broken database, a dead
 * email key or a Telegram outage can never stop the other channels. The
 * caller decides what to tell the visitor from the outcomes: the lead counts
 * as delivered when at least one durable channel succeeded.
 *
 * No imports, no SDKs: plain fetch, so it runs on any Node or edge runtime and
 * is easy to test with an injected fetch.
 */

export type Status = 'sent' | 'skipped' | 'failed';
export interface Outcome {
  status: Status;
  reason?: string;
  ms: number;
}
export interface Channel {
  name: string;
  /** Counts toward "the lead reached the office". */
  durable: boolean;
  /** False when its env is missing: the channel is skipped, nothing else changes. */
  configured: boolean;
  timeoutMs: number;
  run: (signal: AbortSignal) => Promise<Status | { status: Status; reason?: string }>;
}
export type Outcomes = Record<string, Outcome>;

const short = (e: unknown) => {
  const text = e instanceof Error ? `${e.name === 'Error' ? '' : `${e.name}: `}${e.message}` : String(e);
  return text.replace(/bot\d+:[\w-]+/g, 'bot<redacted>').slice(0, 200);
};

/** Runs one channel with a hard timeout. Never throws. */
export async function runChannel(ch: Channel): Promise<Outcome> {
  if (!ch.configured) return { status: 'skipped', reason: 'not configured', ms: 0 };
  const started = Date.now();
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new Error(`timed out after ${ch.timeoutMs} ms`));
    }, ch.timeoutMs);
  });
  try {
    const r = await Promise.race([Promise.resolve().then(() => ch.run(ctrl.signal)), timeout]);
    const o = typeof r === 'string' ? { status: r } : r;
    return { status: o.status, ...(o.reason ? { reason: o.reason } : {}), ms: Date.now() - started };
  } catch (e) {
    return { status: 'failed', reason: short(e), ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

/** Structured one-line log for anything that did not get sent. */
export function logOutcomes(site: string, leadId: string, outcomes: Outcomes) {
  for (const [channel, o] of Object.entries(outcomes)) {
    if (o.status === 'failed') {
      console.error(JSON.stringify({ event: 'lead_channel_failed', site, leadId, channel, reason: o.reason ?? 'unknown', ms: o.ms }));
    }
  }
}

/** Runs every channel in parallel (Promise.allSettled) and reports per-channel outcomes. */
export async function fanOut(site: string, leadId: string, channels: Channel[]): Promise<{ outcomes: Outcomes; delivered: boolean }> {
  const settled = await Promise.allSettled(channels.map(runChannel));
  const outcomes: Outcomes = {};
  settled.forEach((s, i) => {
    outcomes[channels[i].name] = s.status === 'fulfilled' ? s.value : { status: 'failed', reason: short(s.reason), ms: 0 };
  });
  logOutcomes(site, leadId, outcomes);
  const delivered = channels.some((c) => c.durable && outcomes[c.name]?.status === 'sent');
  if (!delivered) console.error(JSON.stringify({ event: 'lead_not_delivered', site, leadId, outcomes }));
  return { outcomes, delivered };
}

/** One line naming what failed, e.g. "DB save failed (timed out); email failed (Resend HTTP 403)". */
export function warningLine(outcomes: Outcomes, labels: Record<string, string> = {}): string {
  return Object.entries(outcomes)
    .filter(([, o]) => o.status === 'failed')
    .map(([name, o]) => `${labels[name] ?? name} failed${o.reason ? ` (${o.reason})` : ''}`)
    .join('; ');
}

/**
 * When a channel failed but another one delivered, sends ONE short follow-up
 * line through the first channel (in the given order) that worked, so the
 * office knows, for example, that the database has no copy of this lead.
 */
export async function sendWarning(
  leadId: string,
  outcomes: Outcomes,
  labels: Record<string, string>,
  senders: [name: string, send: (text: string, signal: AbortSignal) => ReturnType<Channel['run']>][],
  timeoutMs = 6000,
): Promise<string | null> {
  const line = warningLine(outcomes, labels);
  if (!line) return null;
  const via = senders.find(([name]) => outcomes[name]?.status === 'sent');
  if (!via) return null;
  const o = await runChannel({ name: `${via[0]}-warning`, durable: false, configured: true, timeoutMs, run: (s) => via[1](`WARNING for lead ${leadId}: ${line}`, s) });
  return o.status === 'sent' ? via[0] : null;
}

/** Resolves to `fallback` if the promise rejects or takes longer than `ms`. */
export function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p.catch(() => fallback),
    new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// ---------- Resend ----------

export interface Mail {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: { filename: string; content: string }[];
}

const transient = (status: number) => status === 429 || status >= 500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sends through Resend's HTTP API with one retry for network errors, 429 and 5xx. */
export async function sendResend(mail: Mail, apiKey: string, signal: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<{ status: Status; reason?: string }> {
  const body = JSON.stringify({
    from: mail.from,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    ...(mail.html ? { html: mail.html } : {}),
    ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    ...(mail.attachments?.length ? { attachments: mail.attachments } : {}),
  });
  let last = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body,
        signal,
      });
      if (res.ok) return { status: 'sent' };
      // Resend's error body names the problem (e.g. "domain is not verified") and never echoes the key.
      let detail = '';
      try {
        const j = (await res.json()) as { message?: string; name?: string };
        detail = (j.message ?? j.name ?? '').slice(0, 160);
      } catch {
        // Body was not JSON.
      }
      last = `Resend HTTP ${res.status}${detail ? `: ${detail}` : ''}`;
      if (!transient(res.status)) break;
    } catch (e) {
      if (signal.aborted) throw e;
      last = `Resend network error: ${short(e)}`;
    }
    if (attempt === 1) await wait(400);
  }
  return { status: 'failed', reason: last };
}

// ---------- Telegram ----------

export const TELEGRAM_LIMIT = 4096;

/** Splits text into Telegram-sized parts, on line breaks where possible. */
export function splitForTelegram(text: string, max = TELEGRAM_LIMIT - 96): string[] {
  const parts: string[] = [];
  let current = '';
  for (const line of text.split('\n')) {
    const pieces = line.length > max ? line.match(new RegExp(`[\\s\\S]{1,${max}}`, 'g')) ?? [''] : [line];
    for (const piece of pieces) {
      const next = current ? `${current}\n${piece}` : piece;
      if (next.length > max) {
        if (current) parts.push(current);
        current = piece;
      } else current = next;
    }
  }
  if (current || !parts.length) parts.push(current);
  return parts.length > 1 ? parts.map((p, i) => `(${i + 1}/${parts.length})\n${p}`) : parts;
}

/** Sends plain text (no parse mode, so nothing in a lead can break formatting). One retry per part for transient errors. */
export async function sendTelegram(text: string, cfg: { token: string; chatId: string }, signal: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<{ status: Status; reason?: string }> {
  for (const part of splitForTelegram(text)) {
    let ok = false;
    let last = '';
    for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
      try {
        const res = await fetchImpl(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ chat_id: cfg.chatId, text: part, disable_web_page_preview: true }),
          signal,
        });
        if (res.ok) ok = true;
        else {
          let detail = '';
          try {
            detail = String(((await res.json()) as { description?: string }).description ?? '').slice(0, 160);
          } catch {
            // Body was not JSON.
          }
          last = `Telegram HTTP ${res.status}${detail ? `: ${detail}` : ''}`;
          if (!transient(res.status)) break;
        }
      } catch (e) {
        if (signal.aborted) throw e;
        last = `Telegram network error: ${short(e)}`;
      }
      if (!ok && attempt === 1) await wait(400);
    }
    if (!ok) return { status: 'failed', reason: last };
  }
  return { status: 'sent' };
}

// ---------- formatting ----------

export type Row = [string, string | null | undefined];

export const rowsToText = (rows: Row[]) =>
  rows
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const rowsToHtml = (rows: Row[]) =>
  `<table style="font-family:system-ui,sans-serif;font-size:15px;border-collapse:collapse">${rows
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#555;vertical-align:top">${esc(k)}</td><td style="padding:4px 0;white-space:pre-wrap"><strong>${esc(String(v))}</strong></td></tr>`,
    )
    .join('')}</table>`;

/** Comma or semicolon separated list from an env value. */
export const recipients = (value: string | undefined) =>
  (value ?? '')
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
