import Link from 'next/link';
import { notFound } from 'next/navigation';
import { priceRange, profile } from '@/business/profile';
import { nearbyAreas } from '@/copy/related';
import { repairAreas } from '@/copy/repair-areas';
import { repairServices } from '@/copy/services';
import { faqNode, graph, pageMeta, pageNode, townServiceNode, trailNode } from '@/engine/search-meta';
import { JsonLd, Opening, Questions, Reviewed, Section } from '@/ui/blocks';
import { CallbackBox } from '@/ui/CallbackBox';
import { PhotoForQuote } from '@/ui/reach';

export const dynamicParams = false;

export function generateStaticParams() {
  return repairAreas().map((a) => ({ area: a.slug }));
}

const find = (slug: string) => repairAreas().find((a) => a.slug === slug);

export async function generateMetadata({ params }: PageProps<'/repairs/[area]'>) {
  const a = find((await params).area);
  if (!a) return {};
  return pageMeta({ path: `/repairs/${a.slug}`, title: a.title, description: a.description });
}

export default async function RepairAreaPage({ params }: PageProps<'/repairs/[area]'>) {
  const a = find((await params).area);
  if (!a) notFound();
  const path = `/repairs/${a.slug}`;
  const trail = [
    { name: 'Home', path: '/' },
    { name: 'Birmingham repairs', path: '/repairs' },
    { name: a.name, path },
  ];
  return (
    <>
      <JsonLd data={graph(pageNode({ path, name: `Shutter, door and glass repairs in ${a.name}`, description: a.description }), townServiceNode({ path, name: `Shutter, door and glass repairs in ${a.name}`, serviceType: 'Shopfront and roller shutter repair', description: a.description, town: a.name }), faqNode(path, a.questions), trailNode(path, trail))} />
      <Opening
        trail={trail}
        kicker={`Repairs in ${a.name}, ${a.postcodes}`}
        h1={`Shutter, door and glass repairs in ${a.name}`}
        answer={a.answer}
        facts={[
          { label: 'Emergency', value: profile.response.value.emergency },
          { label: 'Other repairs', value: profile.response.value.standard },
          { label: 'Shutter repair, guide', value: priceRange('shutterRepair') },
          { label: 'Council', value: a.council.split(' (')[0] },
        ]}
      >
        <div className="mt-5 grid gap-4 md:grid-cols-[1.3fr_1fr]">
          <PhotoForQuote repair />
          <CallbackBox job="repair" service="shutter-repair" heading={`Shop in ${a.name}? We’ll call you`} />
        </div>
      </Opening>

      <Section heading={`Which streets do we cover in ${a.name}?`} tone="deep">
        <dl className="grid gap-4 md:grid-cols-2">
          {a.roads.map((r) => (
            <div key={r.name} className="panel p-4">
              <dt className="font-bold text-ink">{r.name}</dt>
              <dd className="mt-1">{r.note}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 max-w-[68ch]">{a.shops}</p>
      </Section>

      <Section heading="Parking and access">
        <p className="max-w-[68ch]">{a.access}</p>
      </Section>

      <Questions questions={a.questions} />

      <Section heading={`What we repair in ${a.name}`}>
        <ul className="flex flex-wrap gap-2">
          {repairServices().map((s) => (
            <li key={s.path}>
              <Link href={s.path} className="btn btn-plain min-h-11 py-2 text-[0.95rem]">
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-[68ch]">
          Need something new rather than a repair? New shopfronts, shutters and doors are{' '}
          <Link href="/nationwide">fitted anywhere in the UK</Link>, {a.name} included.
        </p>
        <p className="mt-3 max-w-[68ch]">
          Nearby:{' '}
          {nearbyAreas(a.slug).map((n, i) => (
            <span key={n.slug}>
              {i > 0 && ' and '}
              <Link href={`/repairs/${n.slug}`}>repairs in {n.name}</Link>
            </span>
          ))}
          .
        </p>
        <div className="mt-6">
          <Reviewed />
        </div>
      </Section>
    </>
  );
}
