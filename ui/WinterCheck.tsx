'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

// Christmas and New Year section on the home page (PRD: marketing/campaigns/2026-12-17-yearend).
// Up until the end of 5 Jan 2027, UK time. The browser checks the clock again, so a page built
// earlier still drops it afterwards. Delete this file and its line in app/(public)/page.tsx after
// that. No new business facts: the radius comes from business/profile.ts via the page.
const GONE_AT = Date.parse('2027-01-06T00:00:00Z');
const noSubscribe = () => () => {};
const showing = () => Date.now() < GONE_AT;
const showingOnServer = () => true;

export function WinterCheck({ miles }: { miles: number }) {
  const on = useSyncExternalStore(noSubscribe, showing, showingOnServer);
  if (!on) return null;
  return (
    <section className="shell pt-20" aria-labelledby="winter-check">
      <div className="grid gap-8 border-y border-ink py-10 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-16">
        <div>
          <p className="kicker text-accent">Christmas and New Year</p>
          <h2 id="winter-check" className="mt-3 text-[2rem] sm:text-[2.6rem]">Before you lock up for the break</h2>
          <p className="mt-4 max-w-[52ch] text-slate">
            Run the shutter all the way down and back up once, and try every lock, before you close. If anything
            catches, book it in: we repair across Birmingham and up to {miles} miles out.
          </p>
          <p className="mt-3 max-w-[52ch] text-slate">
            Thinking about a new front for 2027? Send us photos over the holidays and we&rsquo;ll price it, then plan the
            fitting for January, wherever you are in the UK.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:flex-col lg:items-start">
          <Link href="/get-a-quote?job=repair" className="btn bg-ink text-stone hover:bg-ink-soft">
            Book a repair
          </Link>
          <Link href="/get-a-quote" className="btn btn-plain">
            Price a new front
          </Link>
        </div>
      </div>
    </section>
  );
}
