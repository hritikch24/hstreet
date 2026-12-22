import { absolute, addressLine, hasStreetAddress, known, priceRange, profile, radius, vatNote } from '@/business/profile';
import { allGuides } from '@/copy/guides';
import { installCities } from '@/copy/install-cities';
import { repairAreas } from '@/copy/repair-areas';
import { installServices, publishedGaragePages, repairServices } from '@/copy/services';
import { publishedCitySlugs } from '@/engine/route-plan';

export const dynamic = 'force-static';

/**
 * A plain summary for answer engines: this business's own facts and key
 * pages, from the same config as the site. Contact details appear only once
 * they are confirmed.
 */
export function GET() {
  const phone = known(profile.phone);
  const whatsapp = known(profile.whatsapp);
  const email = known(profile.email);
  const companyNumber = known(profile.companyNumber);
  const cities = installCities().filter((c) => publishedCitySlugs().includes(c.slug));
  const lines = [
    `# ${profile.name}`,
    '',
    `> ${profile.oneLiner}`,
    '',
    '## Facts',
    `- Based in Birmingham, England. A service-area business: we work at the customer's premises${known(profile.address) && hasStreetAddress() ? `. Address: ${addressLine()}` : ', and no street address is published'}.`,
    ...(companyNumber ? [`- Company: ${profile.legalName}, registered in England and Wales, company number ${companyNumber} (Companies House). Trades as ${profile.name}.`] : []),
    `- Open ${profile.emergencyHours.value}. We speak ${profile.languages.value.join(', ')}.`,
    '- New installations (aluminium shopfronts, roller shutters, automatic doors, steel security and fire-exit doors, aluminium doors): anywhere in the UK.',
    `- Repairs and emergency callouts (shutters, shopfront glass, locks and doors): Birmingham and up to ${radius()} miles from it, including ${repairAreas().map((a) => a.name).join(', ')}. We do not take repairs further out than that.`,
    ...(phone ? [`- Phone${whatsapp && whatsapp.display === phone.display ? ' and WhatsApp (the same number)' : ''}: ${phone.display}`] : []),
    ...(email ? [`- Email: ${email}`] : []),
    ...(known(profile.prices)
      ? [`- Typical prices: aluminium shopfront ${priceRange('shopfront')}; manual roller shutter ${priceRange('shutterManual')}; shutter repair ${priceRange('shutterRepair')}. ${vatNote()}`]
      : []),
    `- Copy last reviewed ${profile.copyReviewedOn}.`,
    '',
    '## Installed UK-wide',
    ...[...installServices(), ...publishedGaragePages().filter((g) => g.kind === 'install' && !g.local)].map((s) => `- [${s.name}](${absolute(s.path)}): ${s.summary}`),
    `- [How UK-wide installation works](${absolute('/nationwide')})`,
    '',
    `## Repairs, Birmingham and up to ${radius()} miles`,
    ...[...repairServices(), ...publishedGaragePages().filter((g) => g.kind === 'repair' || g.local)].map((s) => `- [${s.name}](${absolute(s.path)}): ${s.summary}`),
    `- [Repairs and emergency callouts](${absolute('/repairs')})`,
    ...repairAreas().map((a) => `- [Repairs in ${a.name}, ${a.postcodes}](${absolute(`/repairs/${a.slug}`)})`),
    '',
    ...(cities.length ? ['## UK-wide installation: city pages', ...cities.map((c) => `- [Shopfronts and shutters fitted in ${c.name}](${absolute(`/nationwide/${c.slug}`)})`), ''] : []),
    '## Guides',
    ...allGuides().map((g) => `- [${g.h1}](${absolute(`/guides/${g.slug}`)})`),
    '',
    '## More',
    `- [Full text of every answer on this site](${absolute('/llms-full.txt')})`,
    '',
    '## Other pages',
    `- [Prices](${absolute('/prices')})`,
    `- [Our work](${absolute('/our-work')})`,
    `- [The firm](${absolute('/the-firm')})`,
    `- [Get a quote](${absolute('/get-a-quote')})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
