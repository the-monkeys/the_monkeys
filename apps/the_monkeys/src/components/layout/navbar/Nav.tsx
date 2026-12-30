'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { CreateButton } from '@/components/buttons/createButton';
import LoginButton from '@/components/buttons/loginButton';
import Icon from '@/components/icon';
import Logo from '@/components/logo';
import { SearchInput, SearchInputLink } from '@/components/search/SearchInput';
import ThemeSwitch from '@/components/themeSwitch';
import { HOME_ROUTE, isHomeFeed } from '@/constants/routeConstants';
import useAuth from '@/hooks/auth/useAuth';
import { cn } from '@/lib/utils';

import Container from '../Container';
import { MobileNavDrawer } from './MobileNavDrawer';
import { TopicBar } from './TopicBar';
import WSNotificationDropdown from './WSNotificationDropdown';
import ProfileDropdown from './profileDropdown';

const STYLES = {
  iconButton:
    'p-2 hover:bg-foreground-light/40 dark:hover:bg-foreground-dark/40 rounded-md transition-colors',
  divider: 'h-8 w-[1px] bg-gray-100 dark:bg-gray-800 mx-1 hidden sm:block',
} as const;

const Nav = () => {
  const pathname = usePathname();
  const home = isHomeFeed(pathname);
  const { data: session, isLoading: isAuthLoading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () => {
      document.documentElement.style.setProperty(
        '--app-header-h',
        `${Math.ceil(el.getBoundingClientRect().height)}px`
      );
    };
    apply();

    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', apply);
      return () => {
        window.removeEventListener('resize', apply);
        document.documentElement.style.removeProperty('--app-header-h');
      };
    }

    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--app-header-h');
    };
  }, [pathname, session]);

  return (
    <>
      <header
        ref={headerRef}
        className='sticky top-0 left-0  bg-white dark:bg-background-dark backdrop-blur-md z-40'
      >
        <Container
          className={cn(
            'w-full pt-2.5 flex flex-col gap-1',
            home && 'px-2 max-[320px]:px-1 pt-3 md:px-5 md:pt-4 md:gap-3'
          )}
        >
          <div className='flex items-center justify-between gap-1 max-[320px]:flex-wrap min-[375px]:gap-4 w-full'>
            {/* Left: Hamburger & Logo */}
            <div className='flex items-center shrink-0 gap-0 min-[375px]:gap-3'>
              <button
                onClick={() => setMobileMenuOpen(true)}
                className={cn(STYLES.iconButton, 'lg:hidden')}
                aria-label='Open menu'
              >
                <Icon name='RiMenu' size={24} />
              </button>

              <Link
                href={HOME_ROUTE}
                className='group flex items-center gap-2.5 shrink-0'
              >
                <div className='w-9 h-9 flex justify-center items-center rounded-lg group-hover:scale-105 transition-transform'>
                  <Logo />
                </div>
                <p className='hidden md:block pt-1 font-dm_sans font-medium tracking-tight text-3xl text-text-light dark:text-text-dark group-hover:text-brand-orange transition-colors'>
                  Monkeys
                </p>
              </Link>
            </div>

            {/* Middle: Desktop Topics */}
            <div className='hidden lg:flex flex-1 min-w-0 justify-center px-4'>
              {home ? (
                <SearchInput className='hidden w-full max-w-[535px] lg:block' />
              ) : (
                <TopicBar
                  className='w-full max-w-[720px]'
                  pathname={pathname}
                />
              )}
            </div>

            {/* Right: Search & Actions */}
            <div className='flex items-center justify-end gap-0 max-[320px]:ml-auto min-[375px]:gap-4 shrink-0'>
              {!home && pathname !== '/search' && (
                <div className='hidden max-w-[240px] lg:block'>
                  <SearchInput className='hidden lg:block' />
                </div>
              )}

              <div className='flex items-center gap-0 min-[400px]:gap-3'>
                {pathname !== '/search' && (
                  <div className='block lg:hidden'>
                    <SearchInputLink />
                  </div>
                )}

                <ThemeSwitch />
                {session && (
                  <WSNotificationDropdown
                    key={session.account_id || session.username}
                    username={session.username}
                    viewer={session.account_id || session.username}
                  />
                )}

                <div className={STYLES.divider} />

                {isAuthLoading ? (
                  <div
                    role='status'
                    aria-label='Loading account'
                    className='h-9 w-20 animate-pulse rounded-full bg-gray-100 dark:bg-gray-800 sm:w-40'
                  >
                    <span className='sr-only'>Loading account</span>
                  </div>
                ) : session ? (
                  <div className='flex items-center gap-0 min-[375px]:gap-3'>
                    {!isAuthLoading && <CreateButton />}
                    <ProfileDropdown session={session} />
                  </div>
                ) : (
                  <LoginButton />
                )}
              </div>
            </div>
          </div>
          <div className='border-b border-gray-100 dark:border-border-dark' />

          {/* Mobile Topics Row */}
          {!home && (
            <TopicBar className='lg:hidden w-full pt-1' pathname={pathname} />
          )}
        </Container>
      </header>

      {/* Mobile Navigation Drawer */}
      <MobileNavDrawer
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        session={session}
      />
    </>
  );
};

export default Nav;
