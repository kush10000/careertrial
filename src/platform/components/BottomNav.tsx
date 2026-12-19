'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './Icon';
import { useT, type StringKey } from '../i18n';

const items: { href: string; label: StringKey; icon: IconName }[] = [
  { href: '/home', label: 'nav.home', icon: 'home' },
  { href: '/careers', label: 'nav.careers', icon: 'briefcase' },
  { href: '/report', label: 'nav.report', icon: 'chart' },
  { href: '/profile', label: 'nav.profile', icon: 'user' },
];

export function BottomNav() {
  const path = usePathname();
  const t = useT();
  return (
    <nav aria-label={t('nav.main')} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-raised pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-2xl justify-around">
        {items.map((it) => {
          const active = path === it.href || path.startsWith(it.href + '/');
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? 'text-primary' : 'text-muted'}`}
              >
                <Icon name={it.icon} size={22} />
                {t(it.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
