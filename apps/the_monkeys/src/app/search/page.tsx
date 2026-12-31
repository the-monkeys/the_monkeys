'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import Icon from '@/components/icon';
import { peopleQuery } from '@/hooks/search/useSearchV2';

import { SearchPosts } from './components/SearchPosts';
import { SearchUsers } from './components/SearchUsers';

const Participation = dynamic(
  () => import('@/components/discussions/Participation')
);
const Collections = dynamic(() => import('./components/SearchCollections'));
const categories = [
  'posts',
  'users',
  'discussions',
  'replies',
  'events',
  'groups',
] as const;
type Category = (typeof categories)[number];

function searchUrl(query: string, type: Category) {
  const params = new URLSearchParams();
  if (query) params.set('query', query);
  params.set('type', type);
  return `/search?${params}`;
}

export default function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get('query')?.trim() || '';
  const requested = params.get('type');
  const active =
    categories.find((c) => c === requested) ??
    (query.startsWith('@') ||
    requested === 'authors' ||
    params.has('authorPage')
      ? 'users'
      : 'posts');
  const term = active === 'users' ? peopleQuery(query) : query;
  const needsTwo = active === 'discussions' || active === 'replies';
  const tooLong =
    new TextEncoder().encode(term).length >
    (active === 'posts' || active === 'users' ? 128 : 256);

  return (
    <div className='mx-auto w-full max-w-4xl space-y-5'>
      <form
        role='search'
        key={query}
        onSubmit={(event) => {
          event.preventDefault();
          const text = String(
            new FormData(event.currentTarget).get('query') ?? ''
          ).trim();
          if (text)
            router.push(
              searchUrl(text, text.startsWith('@') ? 'users' : active)
            );
        }}
        className='mx-auto flex max-w-2xl items-center gap-2 rounded-full border border-border-light bg-white py-1.5 pl-4 pr-1.5 focus-within:border-brand-orange dark:border-border-dark dark:bg-background-dark'
      >
        <Icon name='RiSearch' size={18} className='shrink-0 opacity-60' />
        <input
          type='search'
          aria-label='Search Monkeys'
          placeholder='Search Monkeys'
          name='query'
          defaultValue={query}
          maxLength={256}
          required
          className='min-w-0 flex-1 bg-transparent py-2 text-base outline-none'
        />
        <button
          type='submit'
          aria-label='Search'
          className='flex min-h-10 shrink-0 items-center justify-center rounded-full bg-brand-orange px-4 text-sm font-semibold text-black'
        >
          <span className='hidden min-[360px]:inline'>Search</span>
          <span className='min-[360px]:hidden'>
            <Icon name='RiSearch' size={18} />
          </span>
        </button>
      </form>
      <nav
        aria-label='Search categories'
        className='grid grid-cols-2 gap-x-1 border-b border-border-light min-[350px]:grid-cols-3 sm:grid-cols-6 dark:border-border-dark'
      >
        {categories.map((type) => (
          <Link
            key={type}
            href={searchUrl(query, type)}
            prefetch={false}
            scroll={false}
            aria-current={active === type ? 'page' : undefined}
            className={`flex min-h-11 items-center justify-center border-b-2 text-sm capitalize transition-colors hover:text-brand-orange md:text-base ${active === type ? 'border-brand-orange font-semibold' : 'border-transparent opacity-75'}`}
          >
            {type}
          </Link>
        ))}
      </nav>
      <div key={active + ':' + query} className='min-w-0'>
        {!term || (needsTwo && Array.from(term).length < 2) || tooLong ? (
          <p role='status' className='py-8 text-center text-sm opacity-75'>
            {tooLong
              ? 'Try a shorter search.'
              : active === 'users'
                ? 'Enter a name or @username.'
                : needsTwo
                  ? `Enter at least two characters to search ${active}.`
                  : `Enter a search term to find ${active}.`}
          </p>
        ) : active === 'posts' ? (
          <SearchPosts query={term} />
        ) : active === 'users' ? (
          <SearchUsers query={term} />
        ) : active === 'discussions' || active === 'replies' ? (
          <Participation search={term} tab={active} />
        ) : (
          <Collections query={term} type={active} />
        )}
      </div>
    </div>
  );
}
