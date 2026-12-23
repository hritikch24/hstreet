import Link from 'next/link';
import { profile, radius } from '@/business/profile';
import { emergencyPage } from '@/copy/coverage';
import { listedServices, type ServicePage } from '@/copy/services';
import { faqNode, graph, pageMeta, pageNode, serviceNode, trailNode } from '@/engine/search-meta';
import { JsonLd, Opening, Questions, RepairReach, Reviewed, Section } from '@/ui/blocks';
import { CallbackBox } from '@/ui/CallbackBox';
import { EMERGENCY_MESSAGE } from '@/ui/JobChooser';
import { CallLink, ChatGlyph, PhoneGlyph, WhatsAppLink } from '@/ui/reach';

const c = emergencyPage();
export const metadata = pageMeta({ path: c.path, title: c.title, description: c.description });

/** The Service this page describes, in the same shape as the service pages so the JSON-LD matches. */
const asService: ServicePage = {
  path: c.path,
  kind: 'repair',
  name: 'Emergency repairs',
  serviceType: 'Emergency shopfront, shutter, glass and door repair',
  title: c.title,
  description: c.description,
  h1: c.h1,
  answer: c.answer,
  keyFacts: c.keyFacts,
  questions: c.questions,
  summary: 'Shutters stuck up or down, broken glass, doors that won’t lock, break-ins.',
  quoteService: 'emergency',
};

export default function EmergencyPage() {
  const trail = [
    { name: 'Home', path: '/' },
    { name: 'Birmingham repairs', path: '/repairs' },
    { name: 'Emergency repairs', path: c.path },
  ];
  const live = new Set(listedServices().map((s) => s.path));
  return (
    <>
      <JsonLd
        data={graph(
          pageNode({ path: c.path, name: c.h1, description: c.description, about: `${c.path}#hss-service` }),
          serviceNode(asService),
          faqNode(c.path, c.questions),
          trailNode(c.path, trail),
        )}
      />
      <Opening trail={trail} kicker={`Emergencies, Birmingham and ${radius()} miles`} h1={c.h1} answer={c.answer} facts={c.keyFacts}>
        <div className="mt-6 flex flex-wrap gap-3" data-where="emergency-hero">
          <CallLink className="btn btn-accent text-[1.1rem]">
            <PhoneGlyph /> Call {profile.phone.value.display}
          </CallLink>
          <WhatsAppLink text={EMERGENCY_MESSAGE} className="btn btn-wa text-[1.1rem]">
            <ChatGlyph /> WhatsApp a photo now
          </WhatsAppLink>
        </div>
      </Opening>

      <Section heading={c.problemsHeading}>
        <ul className="grid gap-3 md:grid-cols-2">
          {c.problems
            .filter((p) => live.has(p.href))
            .map((p) => (
              <li key={p.problem} className="panel p-4">
                <span className="block font-bold text-ink">{p.problem}</span>
                <Link href={p.href} className="more mt-1 text-[0.98rem]">
                  {p.label}
                </Link>
              </li>
            ))}
        </ul>
      </Section>

      <Section heading={c.whileHeading} tone="deep">
        <ol className="grid max-w-[68ch] list-decimal gap-2 pl-6 text-[1.05rem]">
          {c.while.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ol>
        <p className="mt-6">
          <Link href="/guides/shop-broken-into-first-steps" className="more">
            After a break-in: the first steps, in order
          </Link>
        </p>
      </Section>

      <div className="shell grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <Questions bare questions={c.questions} />
        <aside className="grid content-start gap-4">
          <CallbackBox job="repair" service="emergency" heading="Can’t talk now? We’ll ring you" />
        </aside>
      </div>

      <RepairReach />
      <div className="shell pb-10">
        <Reviewed />
      </div>
    </>
  );
}
