/** The tap kinds /api/beacon/tap stores in phone_taps. Anything else is ignored. */
export const TAP_KINDS = ['call', 'whatsapp', 'email'] as const;
export type TapKind = (typeof TAP_KINDS)[number];

export function tapKind(raw: unknown): TapKind | null {
  return (TAP_KINDS as readonly unknown[]).includes(raw) ? (raw as TapKind) : null;
}
