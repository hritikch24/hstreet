import Link from 'next/link';
import { radius } from '@/business/profile';
import { coveragePage, coverRows } from '@/copy/coverage';
import { listedServices } from '@/copy/services';
import { catalogNode, faqNode, firmNode, graph, pageMeta, pageNode, trailNode } from '@/engine/search-meta';
import { JsonLd, Opening, Questions, Reviewed, TwoAreas } from '@/ui/blocks';
import { JobChooser } from '@/ui/JobChooser';

const c = coveragePage();
export const metadata = pageMeta({ path: c.path, title: c.title, description: c.description });

/** One page that answers "what do you do, and do you cover me?" for people and for answer engines. */
export default function CoveragePage() {
  const trail = [
    { name: 'Home', path: '/' },
    { name: 'What we cover', path: c.path },
  ];
  const live = new Set(listedServices().map((s) => s.path));
  const rows = coverRows().map((r) => ({
    ...r,
    install: r.install && live.has(r.install.href) ? r.install : undefined,
    repair: r.repair && live.has(r.repair.href) ? r.repair : undefined,
  }));
  return (
    <>
      <JsonLd
        data={graph(
          pageNode({ path: c.path, name: c.h1, description: c.description, type: 'CollectionPage' }),
          firmNode(),
          catalogNode(c.path, 'Shopfront, shutter, glazing and door services', listedServices()),
          faqNode(c.path, c.questions),
          trailNode(c.path, trail),
        )}
      />
      <Opening trail={trail} kicker={`UK-wide installs · repairs within ${radius()} miles`} h1={c.h1} answer={c.answer} facts={c.keyFacts} />

      <section className="shell py-10" aria-labelledby="cover-table">
        <h2 id="cover-table" className="text-[1.8rem] sm:text-[2.3rem]">
          {c.tableHeading}
        </h2>
        <div className="signrule" aria-hidden="true" />
        <div className="mt-6 overflow-x-auto">
          <table className="compare min-w-[40rem]">
            <thead>
              <tr>
                <th scope="col">Line of work</th>
                <th scope="col">Installed anywhere in the UK</th>
                <th scope="col">Repaired within {radius()} miles of Birmingham</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.what}>
                  <th scope="row">
                    {r.what}
                    <span className="mt-1 block text-[0.92rem] font-normal text-slate">{r.covers}</span>
                  </th>
                  <td>{r.install ? <Link href={r.install.href}>{r.install.label}</Link> : <span className="text-slate">Not a new-install line</span>}</td>
                  <td>{r.repair ? <Link href={r.repair.href}>{r.repair.label}</Link> : <span className="text-slate">Ask us</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="shell py-10">
        <TwoAreas />
      </section>

      <JobChooser heading="Repair, new installation or emergency?" />

      <div className="py-6">
        <Questions questions={c.questions} heading="Questions about what we cover" />
      </div>
      <div className="shell pb-10">
        <Reviewed />
      </div>
    </>
  );
}
