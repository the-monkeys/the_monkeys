'use client';

import Link from 'next/link';

export type StudioTab = 'template' | 'x' | 'card' | 'magazine';

const TABS: { id: StudioTab; label: string; href: string }[] = [
  {
    id: 'template',
    label: 'Image template',
    href: '/snapshot/new?view=template',
  },
  { id: 'x', label: 'X screenshot', href: '/snapshot/new?view=x' },
  { id: 'card', label: 'Business card', href: '/cards' },
  { id: 'magazine', label: 'Magazine cover', href: '/studio/magazine-cover' },
];

export interface StudioTabsProps {
  active: StudioTab;
  /**
   * When provided, the Image template / X screenshot tabs switch in place
   * (no navigation). Other tools always navigate to their own routes.
   */
  onSelect?: (tab: 'template' | 'x') => void;
  className?: string;
}

export const StudioTabs = ({
  active,
  onSelect,
  className,
}: StudioTabsProps) => (
  <div
    className={`mb-6 grid grid-cols-2 gap-1 border-b border-border-light dark:border-border-dark/40 sm:flex ${
      className ?? ''
    }`}
    role='tablist'
    aria-label='Studio mode'
  >
    {TABS.map(({ id, label, href }) => {
      const cls = `px-2 py-2 text-center font-inter text-sm sm:px-3 ${
        active === id
          ? 'border-b-2 border-brand-orange font-medium'
          : 'text-gray-500 hover:text-foreground'
      }`;

      if (onSelect && (id === 'template' || id === 'x')) {
        return (
          <button
            key={id}
            type='button'
            role='tab'
            aria-selected={active === id}
            onClick={() => onSelect(id)}
            className={cls}
          >
            {label}
          </button>
        );
      }

      return (
        <Link
          key={id}
          href={href}
          role='tab'
          aria-selected={active === id}
          className={cls}
        >
          {label}
        </Link>
      );
    })}
  </div>
);
