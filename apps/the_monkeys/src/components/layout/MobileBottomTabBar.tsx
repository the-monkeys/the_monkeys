'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import Icon, { IconName } from '@/components/icon';
import {
  BOOKMARK_ROUTE,
  CREATE_ROUTE,
  DISCUSSIONS_ROUTE,
  EVENTS_ROUTE,
  HOME_ROUTE,
} from '@/constants/routeConstants';
import useAuth from '@/hooks/auth/useAuth';
import { cn } from '@/lib/utils';
import { IUser } from '@/services/models/user';

export type MobileTab = {
  href: string;
  label: string;
  icon: IconName;
  accessibleLabel?: string;
  match: (pathname: string) => boolean;
  requiresAuth?: boolean;
};

export const getMobileBottomTabs = (session?: IUser | null): MobileTab[] => [
  {
    href: HOME_ROUTE,
    label: 'Home',
    icon: 'RiNewspaper',
    match: (p) => p === '/' || p === '/feed',
  },
  {
    href: EVENTS_ROUTE,
    label: 'Events',
    icon: 'RiCalendar',
    match: (p) => p === EVENTS_ROUTE || p.startsWith(`${EVENTS_ROUTE}/`),
  },
  {
    href: DISCUSSIONS_ROUTE,
    label: 'Discuss',
    accessibleLabel: 'Discussions',
    icon: 'RiChat1',
    match: (p) =>
      p === DISCUSSIONS_ROUTE || p.startsWith(`${DISCUSSIONS_ROUTE}/`),
  },
  {
    href: CREATE_ROUTE,
    label: 'Create',
    icon: 'RiAdd',
    match: (p) => p.startsWith('/edit'),
    requiresAuth: true,
  },
  {
    href: BOOKMARK_ROUTE,
    label: 'Saved',
    icon: 'RiBookmark',
    match: (p) => p.startsWith('/library'),
    requiresAuth: true,
  },
  {
    href: session?.username ? `/${session.username}` : '/auth/login',
    label: 'Profile',
    icon: 'RiUser',
    match: (p) => {
      if (!session?.username) return false;
      const cleanPath = p.replace(/\/$/, '');
      return (
        cleanPath === `/${session.username}` ||
        cleanPath === `/@${session.username}` ||
        p.startsWith(`/${session.username}/`) ||
        p.startsWith(`/@${session.username}/`)
      );
    },
    requiresAuth: true,
  },
];

/**
 * Fixed bottom tab bar for mobile/tablet. Hidden on lg+ where the left
 * Sidebar takes over. Routes that require auth fall back to login.
 */
export function MobileBottomTabBar() {
  const pathname = usePathname() ?? '';
  const { data: session } = useAuth();

  // Hide on auth, blog reading, and editor routes (immersive surfaces)
  if (
    pathname.startsWith('/auth') ||
    (pathname.startsWith('/blog/') && pathname !== '/blog') ||
    pathname.startsWith('/edit') ||
    pathname === '/events/new' ||
    pathname === '/groups/new' ||
    pathname === '/organizations/new' ||
    /^\/events\/[^/]+\/(edit|manage)$/.test(pathname)
  ) {
    return null;
  }

  const tabs = getMobileBottomTabs(session);

  return (
    <nav
      className='lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-light dark:border-border-dark/60 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur supports-[backdrop-filter]:bg-background-light/80'
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label='Primary'
    >
      <ul className='grid grid-cols-6'>
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          const href = tab.requiresAuth && !session ? '/auth/login' : tab.href;

          return (
            <li key={tab.label} className='min-w-0 flex'>
              <Link
                href={href}
                className={cn(
                  'min-w-0 min-h-14 flex-1 flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-inter font-semibold uppercase tracking-[0.06em] sm:tracking-[0.12em] transition-colors',
                  active
                    ? 'text-brand-orange'
                    : 'text-gray-500 dark:text-gray-400 hover:text-text-light dark:hover:text-text-dark'
                )}
                aria-label={tab.accessibleLabel}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={tab.icon} size={22} />
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default MobileBottomTabBar;
