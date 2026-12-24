import type { ReactNode } from 'react';

import Link from 'next/link';

const tabs = {
  Discover: '/',
  Following: '/feed',
  Orbiter: '/orbiter',
} as const;

export function HomeTabs({
  current,
  children,
}: {
  current: keyof typeof tabs;
  children?: ReactNode;
}) {
  return (
    <div className='mb-4 flex flex-wrap items-center justify-between gap-x-2 border-b border-gray-200 dark:border-border-dark'>
      <nav
        aria-label='Home feeds'
        className='flex max-w-full items-center gap-2.5 font-dm_sans text-[15px] font-semibold tracking-[-0.04em] min-[375px]:gap-4 min-[375px]:text-lg sm:gap-[27px] sm:text-[25px] sm:leading-9'
      >
        {Object.entries(tabs).map(([label, href]) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={current === label ? 'page' : undefined}
            className={`-mb-px border-b-[3px] pb-3 transition-colors hover:text-brand-orange ${current === label ? 'border-brand-orange font-bold text-text-light dark:text-text-dark' : 'border-transparent text-gray-600 dark:text-gray-400'}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
