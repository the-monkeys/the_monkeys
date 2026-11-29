'use client';

import { useState } from 'react';

import Link from 'next/link';

import { GroupCard, GroupEmpty } from '@/components/groups/GroupCard';
import { Loader } from '@/components/loader';
import {
  CREATE_ORGANIZATION_ROUTE,
  GROUPS_ROUTE,
  LOGIN_ROUTE,
} from '@/constants/routeConstants';
import useAuth from '@/hooks/auth/useAuth';
import {
  useMyOrganizations,
  useOrganizationList,
} from '@/hooks/organizations/useOrganizationQueries';
import { hasKnownViewer } from '@/lib/authQuerySession';
import { organizationError } from '@/services/organizations/organizationsApi';
import { Button } from '@the-monkeys/ui/atoms/button';
import { Input } from '@the-monkeys/ui/atoms/input';

const PAGE_SIZE = 20;

export default function OrganizationsPageClient() {
  const auth = useAuth();
  const [tab, setTab] = useState<'public' | 'mine'>('public');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const known = hasKnownViewer(auth) && auth.status !== 'error';
  const filters = { limit: PAGE_SIZE, offset, ...(q ? { q } : {}) };
  const publicList = useOrganizationList(filters, tab === 'public' && known);
  const mine = useMyOrganizations(
    filters,
    tab === 'mine' && known && !!auth.data
  );
  const active = tab === 'mine' ? mine : publicList;

  return (
    <main className='mx-auto min-h-[70vh] w-full max-w-3xl px-4 py-6 pb-16 sm:px-6 lg:py-10'>
      <header className='mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end'>
        <div className='min-w-0'>
          <Link
            href={GROUPS_ROUTE}
            className='font-inter text-sm text-brand-orange hover:underline'
          >
            Groups
          </Link>
          <h1 className='mt-2 font-newsreader text-4xl font-bold md:text-5xl'>
            Organizations
          </h1>
          <p className='mt-2 font-inter text-sm text-gray-500 dark:text-gray-400'>
            Find an organization or create a community for your team.
          </p>
        </div>
        {known && (
          <Button asChild variant='brand' className='shrink-0'>
            <Link href={auth.data ? CREATE_ORGANIZATION_ROUTE : LOGIN_ROUTE}>
              {auth.data ? 'Create organization' : 'Sign in to create'}
            </Link>
          </Button>
        )}
      </header>
      <div className='mb-4 flex flex-wrap gap-1 border-b border-border-light dark:border-border-dark/40'>
        {(
          [
            ['public', 'Discover'],
            ['mine', 'My organizations'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type='button'
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setOffset(0);
            }}
            className={`px-3 py-2 font-inter text-sm ${tab === id ? 'border-b-2 border-brand-orange font-medium' : 'text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!known ? (
        auth.status === 'error' ? (
          <div role='alert' className='space-y-3 py-8'>
            <p>We could not check your sign-in. Please try again.</p>
            <Button variant='secondary' onClick={() => void auth.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div
            role='status'
            aria-label='Loading organizations'
            className='py-12'
          >
            <Loader />
          </div>
        )
      ) : tab === 'mine' && !auth.data ? (
        <p className='py-8 font-inter text-sm'>
          <Link href={LOGIN_ROUTE} className='text-brand-orange underline'>
            Sign in
          </Link>{' '}
          to see your organizations.
        </p>
      ) : (
        <>
          <form
            className='mb-6 flex gap-2'
            onSubmit={(e) => {
              e.preventDefault();
              setQ(search.trim());
              setOffset(0);
            }}
          >
            <Input
              type='search'
              aria-label='Search organizations'
              placeholder='Search organizations'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className='min-w-0 flex-1'
            />
            <Button type='submit' variant='secondary'>
              Search
            </Button>
          </form>
          {active.isError ? (
            <div role='alert' className='space-y-3 py-8'>
              <p>{organizationError(active.error)}</p>
              <Button variant='secondary' onClick={() => void active.refetch()}>
                Try again
              </Button>
            </div>
          ) : active.isPending ? (
            <div
              role='status'
              aria-label='Loading organizations'
              className='py-12'
            >
              <Loader />
            </div>
          ) : (
            <>
              {active.data?.organizations?.length ? (
                active.data.organizations.map((group) => (
                  <div key={group.id ?? group.slug} className='min-w-0'>
                    {tab === 'mine' && group.status === 'draft' && (
                      <p className='pt-3 font-inter text-xs text-gray-500'>
                        Draft
                      </p>
                    )}
                    <GroupCard group={group} />
                  </div>
                ))
              ) : (
                <GroupEmpty
                  title={
                    q
                      ? 'No matching organizations'
                      : tab === 'mine'
                        ? 'No organizations yet'
                        : 'No public organizations yet'
                  }
                  hint={
                    tab === 'mine'
                      ? 'Organizations you create or join will appear here.'
                      : 'Published public organizations will appear here.'
                  }
                />
              )}
              {(offset > 0 || (active.data?.total ?? 0) > PAGE_SIZE) && (
                <nav
                  aria-label='Organization pages'
                  className='mt-6 flex items-center justify-between gap-3'
                >
                  <Button
                    variant='secondary'
                    disabled={offset === 0}
                    onClick={() => setOffset((n) => Math.max(0, n - PAGE_SIZE))}
                  >
                    Previous
                  </Button>
                  <span className='font-inter text-sm'>
                    Page {Math.floor(offset / PAGE_SIZE) + 1}
                  </span>
                  <Button
                    variant='secondary'
                    disabled={offset + PAGE_SIZE >= (active.data?.total ?? 0)}
                    onClick={() => setOffset((n) => n + PAGE_SIZE)}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
