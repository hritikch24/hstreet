'use client';

/**
 * POST /api/enquiries with a hard client-side timeout. Resolves, never
 * throws: a timeout, a dropped connection or a non-JSON error page all come
 * back as `{ body: null, reason }`, so the form can show the WhatsApp/email
 * rescue instead of hanging on "Sending…".
 */
export interface EnquiryReply {
  ok: boolean;
  ref?: string;
  problems?: Record<string, string>;
  outside?: boolean;
  message?: string;
  miles?: number;
}

export async function postEnquiry(data: FormData, ms = 35000): Promise<{ body: EnquiryReply | null; reason?: 'timeout' | 'network' | 'server' }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch('/api/enquiries', { method: 'POST', body: data, signal: ctrl.signal });
    try {
      return { body: (await res.json()) as EnquiryReply, reason: res.ok ? undefined : 'server' };
    } catch {
      return { body: null, reason: 'server' };
    }
  } catch {
    return { body: null, reason: ctrl.signal.aborted ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
