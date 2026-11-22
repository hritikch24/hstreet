import { back, hidden, hqAllowed } from '@/engine/hq-session';
import { store } from '@/engine/store';

const STATUSES = new Set(['new', 'contacted', 'quoted', 'won', 'lost']);

export async function POST(request: Request, ctx: RouteContext<'/api/hq/enquiries/[id]'>) {
  if (!(await hqAllowed())) return hidden();
  const { id } = await ctx.params;
  const form = await request.formData();
  const status = String(form.get('status') ?? '');
  const before = await store.enquiry.findUnique({ where: { id }, select: { status: true, wonAt: true } });
  // Job value in pounds from the form -> pence. Blank clears it; junk or absurd values are ignored.
  const rawValue = String(form.get('valueGbp') ?? '').replace(/[£,\s]/g, '');
  const pounds = rawValue === '' ? null : Number(rawValue);
  const valueOk = pounds === null || (Number.isFinite(pounds) && pounds >= 0 && pounds <= 5_000_000);
  await store.enquiry.update({
    where: { id },
    data: {
      ...(STATUSES.has(status) ? { status } : {}),
      ...(status === 'won' && before && !before.wonAt ? { wonAt: new Date() } : {}),
      ...(form.has('valueGbp') && valueOk ? { wonValuePence: pounds === null ? null : Math.round(pounds * 100) } : {}),
      notes: String(form.get('notes') ?? '').slice(0, 4000) || null,
    },
  });
  return back(request, `/hq/enquiries/${id}`);
}
