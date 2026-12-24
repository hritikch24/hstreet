/**
 * Copy for /what-we-cover (every line of work and where it is done) and
 * /emergency-repairs (the urgent path). Written 24 Dec 2026 from the owner's
 * scope statement: the firm repairs AND installs shutters, security shutters,
 * shopfronts, shopfront glazing, doors of all kinds (commercial, security,
 * steel, aluminium, garage) and related security products. Installation is
 * UK-wide; repairs stay within `repairRadiusMiles` of Birmingham.
 *
 * No arrival times, no "insured/accredited/rated/years". Prices only from
 * business/profile.ts, always as guides.
 */
import { guidePrice, lineIs, profile, radius } from '@/business/profile';
import type { QA } from '@/copy/services';

export interface CoverRow {
  /** What a customer would call it. */
  what: string;
  /** Plain words for what is included. */
  covers: string;
  /** The install page, fitted anywhere in the UK. */
  install?: { href: string; label: string };
  /** The repair page, Birmingham and the repair radius. */
  repair?: { href: string; label: string };
}

export const coverRows = (): CoverRow[] => [
  {
    what: 'Roller and security shutters',
    covers: 'Solid, perforated and insulated lath shutters, manual or electric, over windows, doors and back entrances',
    install: { href: '/roller-shutters', label: 'New shutters' },
    repair: { href: '/shutter-repairs', label: 'Shutter repairs' },
  },
  {
    what: 'Security grilles',
    covers: 'Open-lattice grilles and gates where you want the window display to stay visible',
    install: { href: '/security-grilles', label: 'New grilles' },
    repair: { href: '/shutter-repairs', label: 'Grille and shutter repairs' },
  },
  {
    what: 'Shopfronts',
    covers: 'Aluminium and glass frontages made to measure, with the door, locks and stallriser',
    install: { href: '/aluminium-shopfronts', label: 'New shopfronts' },
    repair: { href: '/lock-and-door-repairs', label: 'Shopfront door and lock repairs' },
  },
  {
    what: 'Shopfront glazing',
    covers: 'Toughened and laminated panes, glazed screens and curtain walling',
    install: { href: '/curtain-walling', label: 'Glazed screens and curtain walling' },
    repair: { href: '/shopfront-glass', label: 'Broken glass replaced' },
  },
  {
    what: 'Automatic doors',
    covers: 'Sliding door sets with sensors, and the faults that stop them opening or closing',
    install: { href: '/automatic-doors', label: 'New automatic doors' },
    repair: { href: '/automatic-door-repairs', label: 'Automatic door repairs' },
  },
  {
    what: 'Steel security and fire-exit doors',
    covers: 'Steel doors for back entrances and stock rooms, fire-exit doors with push bars',
    install: { href: '/security-doors', label: 'New steel doors' },
    repair: { href: '/lock-and-door-repairs', label: 'Door and lock repairs' },
  },
  {
    what: 'Aluminium and glass shop doors',
    covers: 'Panel and glazed aluminium doors, frameless glass doors, closers and floor springs',
    install: { href: '/aluminium-doors', label: 'New aluminium doors' },
    repair: { href: '/lock-and-door-repairs', label: 'Door and closer repairs' },
  },
  {
    what: 'Frameless glass doors',
    covers: 'Toughened glass doors with patch fittings, a floor spring or pivot, and a lock',
    install: { href: '/glass-doors', label: 'New glass doors' },
    repair: { href: '/shopfront-glass', label: 'Glass repairs' },
  },
  {
    what: 'Garage doors',
    covers: 'Roller, sectional, up-and-over and side-hinged garage doors, manual or electric',
    install: { href: '/garage-door-installation', label: 'New garage doors' },
    repair: { href: '/garage-door-repairs', label: 'Garage door repairs' },
  },
  {
    what: 'Canopies and awnings',
    covers: 'Fixed and folding-arm canopies over a shopfront',
    install: { href: '/canopies-and-awnings', label: 'New canopies' },
  },
  {
    what: 'Servicing',
    covers: 'Planned visits to shutters and doors, so small faults are caught early',
    repair: { href: '/shopfront-servicing', label: 'Servicing visits' },
  },
  {
    what: 'After a break-in',
    covers: 'Making the opening safe and boarding it so the shop can be locked',
    repair: { href: '/emergency-board-up', label: 'Emergency board-up' },
  },
];

export const coveragePage = () => ({
  path: '/what-we-cover',
  title: 'What We Fit and Repair, and Where We Cover',
  description: `Shutters, shopfronts, shop glazing, security, steel, aluminium and garage doors: installed anywhere in the UK, repaired within ${radius()} miles of Birmingham.`,
  h1: 'What we fit and repair, and where',
  answer: `${profile.name} installs and repairs shutters, security shutters and grilles, shopfronts, shopfront glazing and doors of all kinds: automatic, glass, aluminium, steel security, fire-exit and garage doors. New installations are fitted anywhere in the UK. Repairs and emergency callouts cover Birmingham and up to ${radius()} miles from it; further out than that we don’t take repairs.`,
  keyFacts: [
    { label: 'New installations', value: 'Anywhere in the UK' },
    { label: 'Repairs and emergencies', value: `Within ${radius()} miles of Birmingham` },
    { label: 'Contact', value: `Call or WhatsApp ${profile.phone.value.display}` },
  ],
  tableHeading: 'Every line of work, and where we do it',
  questions: [
    {
      q: 'Do you install outside Birmingham?',
      a: [
        'Yes. New shopfronts, shutters, grilles, glazing and doors, garage doors included, are fitted anywhere in the UK. We price from your photos and rough sizes first, then measure before anything is made, and travel is shown as its own line on the quote.',
      ],
    },
    {
      q: 'How far do you travel for a repair?',
      a: [
        `Up to ${radius()} miles from Birmingham. That covers repairs, servicing and emergency callouts alike. Type your town or postcode into the repair form and it tells you straight away whether you are inside the area.`,
      ],
    },
    {
      q: 'Is a security shutter different from a roller shutter?',
      a: [
        'Most shop security shutters are roller shutters: steel or aluminium laths that roll into a box above the opening. What makes one more secure is the lath, the guide rails, the bottom rail and the lock. Solid laths give the most protection; perforated laths let the window display show at night; a grille keeps it fully visible.',
      ],
    },
    {
      q: 'Do you do garage doors?',
      a: [
        `Yes: roller, sectional, up-and-over and side-hinged garage doors, manual or electric. New garage doors are fitted anywhere in the UK; garage door repairs are within ${radius()} miles of Birmingham, the same as every other repair.`,
      ],
    },
    {
      q: 'Repair or replace: how do I know which I need?',
      a: [
        'Send a photo of the problem on WhatsApp and say what it is doing. Worn springs, locks, motors, bottom rails and a few damaged laths are repairs. A shutter or door that is bent across its width, rusted through or no longer made in parts is usually cheaper to replace, and we will tell you which before you pay for anything.',
      ],
    },
    {
      q: 'What is the quickest way to get a price?',
      a: [
        `A WhatsApp message to ${profile.whatsapp.value.display} with a photo from across the road and the rough width of the opening. For a repair, a photo of the fault. The quote form reaches the same people if you would rather type it out.`,
      ],
    },
  ] satisfies QA[],
});

export const emergencyPage = () => ({
  path: '/emergency-repairs',
  title: 'Emergency Shutter, Door & Glass Repairs, Birmingham',
  description: `Shop can’t be locked? Stuck shutters, broken glass, doors that won’t lock and break-ins, within ${radius()} miles of Birmingham. Call or WhatsApp now.`,
  h1: 'Emergency shutter, door and glass repairs',
  answer: `If your shop can’t be locked or can’t open, call or WhatsApp ${profile.phone.value.display} rather than filling in a form. We take emergency callouts in Birmingham and up to ${radius()} miles from it: shutters stuck up or down, broken shopfront glass, doors and locks that won’t secure, automatic doors stuck open, and boarding up after a break-in. An emergency callout is ${guidePrice('emergencyCallout')} before parts, and you are told the price before we set off.`,
  keyFacts: [
    { label: 'Emergency line', value: `${lineIs() === 'open' ? 'Open' : 'Answered'} ${profile.emergencyHours.value.toLowerCase()}` },
    { label: 'Callout, guide price', value: `${guidePrice('emergencyCallout').replace(/^about /, '')}, before parts` },
    { label: 'Where', value: `Within ${radius()} miles of Birmingham` },
  ],
  problemsHeading: 'What is the problem?',
  problems: [
    { problem: 'Shutter stuck open, so the shop can’t be locked', href: '/shutter-repairs', label: 'Shutter repairs' },
    { problem: 'Shutter stuck down, so you can’t open to trade', href: '/shutter-repairs', label: 'Shutter repairs' },
    { problem: 'Broken or cracked shopfront glass', href: '/shopfront-glass', label: 'Glass replacement' },
    { problem: 'Shop door or lock that won’t secure', href: '/lock-and-door-repairs', label: 'Door and lock repairs' },
    { problem: 'Automatic door stuck open or shut', href: '/automatic-door-repairs', label: 'Automatic door repairs' },
    { problem: 'Break-in or vehicle damage: the opening needs boarding', href: '/emergency-board-up', label: 'Emergency board-up' },
    { problem: 'Garage door spring snapped or door off its track', href: '/garage-door-repairs', label: 'Garage door repairs' },
  ],
  whileHeading: 'While you wait',
  while: [
    'If anyone is hurt or in danger, call 999. Report a break-in to the police on 101.',
    'Keep people away from glass, a hanging shutter or a door that is off its track.',
    'Switch an electric shutter or door off at the isolator; don’t keep pressing the button.',
    'Take photos before anything is moved: your insurer will ask for them.',
    'Send us the photos on WhatsApp so we know which parts to bring.',
  ],
  questions: [
    {
      q: 'What counts as an emergency?',
      a: [
        'Anything that leaves the shop unsecured overnight or stops you trading: a shutter stuck up or down, a broken pane, a door or lock that won’t secure, an automatic door stuck open, or something loose that could fall on someone.',
      ],
    },
    {
      q: 'How much is an emergency callout?',
      a: [
        `${guidePrice('emergencyCallout').replace(/^a/, 'A')} before parts. That is a guide; you are told the price before we set off, and the repair is priced before it starts.`,
      ],
    },
    {
      q: 'How soon can you get here?',
      a: [
        `We don’t promise an arrival time. We aim to reach an emergency ${profile.response.value.emergency}.`,
      ],
    },
    {
      q: `I am more than ${radius()} miles from Birmingham. Can you still come?`,
      a: [
        `Not for a repair or emergency: those stop at ${radius()} miles, and a local repairer will reach you sooner. If the shutter, door or front needs replacing afterwards, we can quote for a new one anywhere in the UK.`,
      ],
    },
    {
      q: 'Should I use the online form for an emergency?',
      a: [
        'No. Call or WhatsApp: a form waits in a queue, a phone call doesn’t. Use the form for repairs that can wait a day or two.',
      ],
    },
  ] satisfies QA[],
});
