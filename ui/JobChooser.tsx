/**
 * Repair, new installation or emergency: three doors into the site, each
 * with the contact route that suits it. Repairs and installs go to the form
 * already set to that job; an emergency goes straight to the phone, because
 * a form waits in a queue.
 *
 * Every link carries data-where, so the beacon can tell which card a call or
 * WhatsApp tap came from.
 */
import Link from 'next/link';
import { profile, radius } from '@/business/profile';
import { CallLink, ChatGlyph, PhoneGlyph, QUOTE_MESSAGE, REPAIR_MESSAGE, WhatsAppLink } from '@/ui/reach';

export const EMERGENCY_MESSAGE = 'EMERGENCY: my shop can’t be secured. Where it is and what has happened:';

export function JobChooser({ heading = 'Is it a repair, a new job or an emergency?' }: { heading?: string }) {
  return (
    <section aria-labelledby="job-chooser" className="shell py-12">
      <h2 id="job-chooser" className="text-[1.8rem] sm:text-[2.3rem]">
        {heading}
      </h2>
      <div className="signrule" aria-hidden="true" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="panel flex flex-col p-5" data-where="chooser-repair">
          <p className="kicker text-accent">Repair</p>
          <p className="sign mt-2 text-[1.4rem]">Something broken or worn?</p>
          <p className="mt-2 flex-1 text-[0.98rem] text-slate">
            Shutters, glass, locks, shop doors, automatic doors and garage doors, in Birmingham and up to {radius()} miles
            from it. Send a photo of the fault and we price it before anyone comes out.
          </p>
          <div className="mt-4 grid gap-2">
            <Link href="/get-a-quote?job=repair" className="btn btn-accent w-full">
              Book a repair
            </Link>
            <WhatsAppLink text={REPAIR_MESSAGE} className="btn btn-wa w-full">
              <ChatGlyph /> WhatsApp a photo
            </WhatsAppLink>
          </div>
        </div>

        <div className="panel flex flex-col p-5" data-where="chooser-install">
          <p className="kicker text-accent">New installation</p>
          <p className="sign mt-2 text-[1.4rem]">Something new, anywhere in the UK?</p>
          <p className="mt-2 flex-1 text-[0.98rem] text-slate">
            Shopfronts, glazing, roller and security shutters, grilles, and shop, security and garage doors. A photo from
            across the road and the rough width is enough for a first price.
          </p>
          <div className="mt-4 grid gap-2">
            <Link href="/get-a-quote?job=install" className="btn btn-accent w-full">
              Get a quote
            </Link>
            <WhatsAppLink text={QUOTE_MESSAGE} className="btn btn-wa w-full">
              <ChatGlyph /> WhatsApp a photo
            </WhatsAppLink>
          </div>
        </div>

        <div className="flex flex-col rounded-[2px] bg-accent p-5 text-white" data-where="chooser-emergency">
          <p className="kicker text-white/85">Emergency</p>
          <p className="sign mt-2 text-[1.4rem] !text-white">Shop can’t be locked right now?</p>
          <p className="mt-2 flex-1 text-[0.98rem] text-white/90">
            Don’t fill in a form: call or WhatsApp. Emergency callouts are within {radius()} miles of Birmingham.{' '}
            <Link href="/emergency-repairs" className="font-semibold text-white">
              What counts as an emergency
            </Link>
          </p>
          <div className="mt-4 grid gap-2">
            <CallLink className="btn w-full bg-white text-ink hover:bg-stone">
              <PhoneGlyph /> Call {profile.phone.value.display}
            </CallLink>
            <WhatsAppLink text={EMERGENCY_MESSAGE} className="btn w-full border border-white/70 text-white hover:bg-white/10">
              <ChatGlyph /> WhatsApp now
            </WhatsAppLink>
          </div>
        </div>
      </div>
    </section>
  );
}
