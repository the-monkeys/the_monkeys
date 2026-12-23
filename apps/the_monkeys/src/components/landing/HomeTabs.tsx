import type { ReactNode } from 'react';

import Link from 'next/link';

export function Orbit({ size = 22 }: { size?: number }) {
  return (
    <svg
      aria-hidden='true'
      width={size}
      height={size}
      viewBox='0 0 32 32'
      fill='none'
      className='shrink-0'
    >
      <circle cx='16' cy='16' r='9' fill='#ff5544' />
      <ellipse
        cx='16'
        cy='16'
        rx='16'
        ry='5'
        transform='rotate(-36 16 16)'
        stroke='currentColor'
        strokeWidth='1.7'
      />
      <circle cx='26' cy='6' r='2.5' fill='currentColor' />
    </svg>
  );
}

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
    <div className='mb-4 flex flex-wrap items-center justify-between gap-x-3 border-b border-gray-200 dark:border-border-dark'>
      <nav
        aria-label='Home feeds'
        className='flex max-w-full items-center gap-3 font-dm_sans text-base font-bold tracking-tight min-[375px]:gap-5 min-[375px]:text-lg sm:gap-7 sm:text-2xl'
      >
        {Object.entries(tabs).map(([label, href]) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={current === label ? 'page' : undefined}
            className={`-mb-px flex items-center gap-1 border-b-[3px] pb-3 pt-1 transition-colors hover:text-brand-orange ${current === label ? 'border-brand-orange text-text-light dark:text-text-dark' : 'border-transparent text-gray-500 dark:text-gray-400'}`}
          >
            {label === 'Orbiter' && <Orbit />}
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
