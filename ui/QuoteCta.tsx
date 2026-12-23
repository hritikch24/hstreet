'use client';

/**
 * The header's quote button. On repair pages it opens the form as a repair
 * ("Book a repair"), so a visitor with a stuck shutter does not land on the
 * installation choices; everywhere else it is the usual "Get a quote".
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function QuoteCta({ repairPaths, className }: { repairPaths: string[]; className: string }) {
  const path = usePathname() ?? '';
  const repair = path === '/repairs' || path.startsWith('/repairs/') || repairPaths.includes(path);
  return (
    <Link href={repair ? '/get-a-quote?job=repair' : '/get-a-quote'} className={className}>
      {repair ? 'Book a repair' : 'Get a quote'}
    </Link>
  );
}
