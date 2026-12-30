'use client';

import React, { ChangeEvent, useEffect, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@the-monkeys/ui/atoms/button';
import { Separator } from '@the-monkeys/ui/atoms/separator';
import { twMerge } from 'tailwind-merge';

import Icon from '../icon';
import { SearchPosts } from './SearchPosts';
import { SearchUsers } from './SearchUsers';

export const SearchInput = ({ className }: { className?: string }) => {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [focused, setFocused] = useState<boolean>(false);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const handleEnterKeySubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?query=${encodeURIComponent(searchQuery)}`);
      setFocused(false);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (
      !e.relatedTarget ||
      !e.relatedTarget.closest('.search-results-container')
    ) {
      setFocused(false);
    }
  };

  const handleClose = () => {
    setSearchQuery('');
    setFocused(false);
  };

  useEffect(() => {
    // Search-v2 (Phase 4): tighter debounce since the server is faster
    // and the gateway rate limit is 30 req/s. 250ms gives a 5/word
    // typist roughly 1 request per finished word.
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  return (
    <div className={twMerge(className)} data-shortcut-scope='chrome'>
      <form onSubmit={handleEnterKeySubmit}>
        <div className='relative px-4 py-2 flex items-center gap-2.5 bg-background-light dark:bg-background-dark transition-colors rounded-full border border-gray-200 dark:border-gray-400 focus-within:border-gray-900 focus-within:bg-white focus-within:shadow-sm'>
          <Icon
            name='RiSearch'
            size={18}
            className={twMerge(
              'text-gray-400 dark:text-gray-500 transition-colors',
              focused && 'text-gray-900 dark:text-gray-100'
            )}
          />

          <input
            value={searchQuery}
            aria-label='Search Monkeys'
            placeholder='Search Monkeys'
            className='w-full text-[15px] bg-transparent focus:outline-none text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 font-inter'
            onChange={handleInputChange}
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
          />

          {searchQuery.trim() && (
            <button
              type='button'
              aria-label='Clear search'
              className='absolute top-[50%] -translate-y-[50%] right-[10px] opacity-80 hover:opacity-100'
              onClick={() => setSearchQuery('')}
            >
              <Icon name='RiClose' size={16} />
            </button>
          )}

          {debouncedQuery &&
            debouncedQuery === searchQuery.trim() &&
            focused && (
              <div className='absolute top-full left-1/2 -translate-x-1/2 w-[min(440px,90vw)] pt-2 z-20 search-results-container'>
                <div className='max-h-[70vh] overflow-y-auto p-4 flex flex-col gap-4 bg-background-light dark:bg-background-dark rounded-md border-1 border-border-light/40 dark:border-border-dark/40 shadow-lg'>
                  <div>
                    <h6 className='px-1 font-dm_sans opacity-90'>Posts</h6>

                    <Separator className='mt-1 mb-2' />

                    <SearchPosts query={debouncedQuery} onClose={handleClose} />
                  </div>

                  <div>
                    <h6 className='px-1 font-dm_sans opacity-90'>Users</h6>

                    <Separator className='mt-1 mb-2' />

                    <SearchUsers query={debouncedQuery} onClose={handleClose} />
                  </div>

                  {/* See-all footer links to the full results page.
                   */}
                  <Link
                    href={`/search?query=${encodeURIComponent(debouncedQuery)}`}
                    className='self-center p-1 max-w-full truncate text-sm hover:underline opacity-90'
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={handleClose}
                  >
                    See all results for &apos;{debouncedQuery}&apos;
                  </Link>
                </div>
              </div>
            )}
        </div>
      </form>
    </div>
  );
};

export const SearchInputLink = () => {
  return (
    <Button
      variant='ghost'
      size='icon'
      className='group rounded-full hover:opacity-80 cursor-pointer'
      title='Search on Monkeys'
      asChild
    >
      <Link href='/search'>
        <Icon name='RiSearch' />
      </Link>
    </Button>
  );
};
