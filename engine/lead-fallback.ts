/**
 * When the enquiry API cannot get a lead to the office (every channel down,
 * a 5xx, a timeout or no network), the visitor should not lose what they
 * typed. This builds the same details as a WhatsApp or email message they
 * can send in one tap. Pure and client-safe: no env, no database.
 */
import { serviceLabel, timingLabel } from '@/engine/enquiry-shape';

export interface FallbackFields {
  jobType?: string;
  wants?: string;
  service?: string;
  place?: string;
  name?: string;
  phone?: string;
  email?: string;
  contactBy?: string;
  timing?: string;
  message?: string;
}

const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 1200) : '');

/** Reads the string fields of a submitted form into the fallback shape. */
export function fieldsFrom(data: FormData): FallbackFields {
  const get = (k: string) => clean(data.get(k));
  return {
    // A plain HTML post (no script) carries the radio's own name instead.
    jobType: get('jobType') || get('jobTypeChoice'),
    wants: get('wants'),
    service: get('service'),
    place: get('place'),
    name: get('name'),
    phone: get('phone'),
    email: get('email'),
    contactBy: get('contactBy'),
    timing: get('timing'),
    message: get('message'),
  };
}

export function fallbackText(f: FallbackFields, photoCount = 0): string {
  const job = f.jobType === 'repair' ? 'a repair' : 'a new installation';
  const lines: [string, string | undefined][] = [
    ['Job', f.jobType === 'repair' ? 'Repair' : 'New installation'],
    ['Wants', f.wants === 'callback' ? 'A callback' : 'A quote'],
    ['Service', f.service ? serviceLabel(f.service) : undefined],
    ['Where', f.place],
    ['Name', f.name],
    ['Phone', f.phone],
    ['Email', f.email],
    ['Contact by', f.contactBy],
    ['When', f.timing ? timingLabel(f.timing) : undefined],
    ['Message', f.message],
  ];
  const body = lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
  const photos = photoCount > 0 ? `\n\nI have ${photoCount} photo(s) to send in this chat.` : '';
  return `Hello, your website form did not send, so here are my details for ${job}.\n\n${body}${photos}`;
}

export function fallbackLinks(text: string, whatsappE164: string, email: string, subject: string) {
  return {
    whatsapp: `https://wa.me/${whatsappE164.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`,
    email: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
  };
}
