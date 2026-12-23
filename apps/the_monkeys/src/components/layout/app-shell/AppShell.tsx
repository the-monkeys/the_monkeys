'use client';

import { usePathname } from 'next/navigation';

import { MobileBottomTabBar } from '@/components/layout/MobileBottomTabBar';
import { FeedSidebarDesktop } from '@/components/layout/Sidebar';
import { isHomeFeed } from '@/constants/routeConstants';

import Container from '../Container';
import Navbar from '../navbar';
import { RightRail } from './RightRail';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Check if we're on auth pages
  if (pathname?.startsWith('/auth')) {
    return <>{children}</>;
  }

  // Check if we're reading a blog post (full immersive mode)
  // Blog paths look like: /blog/title-slug-and-id
  const isBlogReading =
    pathname?.startsWith('/blog') &&
    pathname !== '/blog' &&
    !pathname?.startsWith('/blog/components') &&
    !pathname?.startsWith('/blog/utils');
  // Only the long-form blog editor runs full-width (immersive writing). Event
  // create/edit/manage keep the standard shell with the left navigation so the
  // experience stays consistent with the rest of the app.
  const isEditorPage = pathname?.startsWith('/edit');

  // Blog reading or editing mode: only show main content
  if (isBlogReading || isEditorPage) {
    return (
      <div className='mx-auto w-full max-w-[1500px]'>
        <Navbar />
        <div className='px-[10px] py-4 sm:px-4 lg:px-8 lg:py-6'>{children}</div>
      </div>
    );
  }

  const home = isHomeFeed(pathname);
  const showsGlobalRightRail =
    pathname === '/feed' || pathname?.endsWith('/feed');
  const contentSpacing = home
    ? `px-3 sm:px-5 ${pathname === '/' ? 'pt-0 pb-4 lg:pb-7' : 'py-4 lg:py-7'}`
    : 'px-4 py-4 lg:py-6';
  return (
    <div
      className={
        home ? 'min-h-screen bg-[#f6f7f9] dark:bg-background-dark' : undefined
      }
    >
      <Navbar />
      <Container className='mx-auto flex w-full flex-col'>
        <div className='flex min-w-0 flex-1 '>
          <div className='sticky top-[60px] h-[calc(100vh-60px)] shrink-0  overflow-visible '>
            <FeedSidebarDesktop />
          </div>
          {/* Content row below navbar */}

          <div className='flex min-w-0 flex-1'>
            {/* Main content (extra bottom padding on mobile to clear tab bar) */}

            <div className={`min-w-0 flex-1 ${contentSpacing}`}>{children}</div>

            {/* Right Rail - self-sticky, only visible xl+ */}
            {showsGlobalRightRail && <RightRail />}
          </div>
        </div>

        {/* Mobile bottom tab bar (hidden on lg+) */}
        <MobileBottomTabBar />
      </Container>
    </div>
  );
}
