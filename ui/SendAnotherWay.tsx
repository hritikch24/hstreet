'use client';

/**
 * Shown when the form could not reach the office (server error, timeout or
 * no network). The visitor's own details go out by WhatsApp or email in one
 * tap, so a broken mail key or a full database never costs the enquiry.
 */
import { useEffect } from 'react';
import { profile } from '@/business/profile';
import { track } from '@/ui/track';
import { fallbackLinks, fallbackText, type FallbackFields } from '@/engine/lead-fallback';

export function SendAnotherWay({ fields, photoCount = 0, ink = false }: { fields: FallbackFields; photoCount?: number; ink?: boolean }) {
  const text = fallbackText(fields, photoCount);
  const subject = `${fields.jobType === 'repair' ? 'Repair' : 'Installation'} enquiry from the website${fields.place ? `, ${fields.place}` : ''}`;
  const links = fallbackLinks(text, profile.whatsapp.value.e164, profile.email.value, subject);
  const tel = `tel:${profile.phone.value.e164}`;
  useEffect(() => {
    track('rescue_shown', { job: fields.jobType, service: fields.service });
  }, [fields.jobType, fields.service]);
  return (
    <div
      className={`rounded-[2px] border p-4 ${ink ? 'border-stone/40 text-stone' : 'border-accent bg-white'}`}
      role="alert"
      data-where="rescue"
    >
      <p className={`font-bold ${ink ? 'text-stone' : 'text-ink'}`}>Our form could not send just now, so nothing has reached us yet.</p>
      <p className="mt-1 text-[0.95rem]">Your details are ready to send another way. Pick one and press send:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={links.whatsapp} data-tap="whatsapp" target="_blank" rel="noopener" className="btn btn-wa">
          Send these details on WhatsApp
        </a>
        <a href={links.email} data-tap="email" className="btn btn-plain">
          Email these details
        </a>
        <a href={tel} data-tap="call" className="btn btn-plain">
          Call {profile.phone.value.display}
        </a>
      </div>
      {photoCount > 0 && <p className="mt-2 text-[0.9rem]">Photos cannot go through this way: attach them in the WhatsApp chat.</p>}
    </div>
  );
}
