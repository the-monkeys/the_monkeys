'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import Icon from '@/components/icon';
import { Loader } from '@/components/loader';
import { CATEGORY_INITIAL_LETTERS } from '@/constants/topics';
import useAuth from '@/hooks/auth/useAuth';
import useUser from '@/hooks/user/useUser';
import useGetAllCategories from '@/hooks/user/usetGetAllCategories';
import type { TopicMeaningLink } from '@/lib/topicMeaningDirectory';
import { GetAllCategoriesAPIResponse } from '@/services/category/categoryTypes';
import { Button } from '@the-monkeys/ui/atoms/button';
import { Input } from '@the-monkeys/ui/atoms/input';

import { AddTopicForm } from './components/AddTopicDialog';
import { TopicsList } from './components/TopicsList';

function TopicsExplorer({
  initialCategories,
  topicCounts = {},
  expandedCategory,
  publicTopicLabels,
  categoryLinks = {},
  authorCategories,
  directoryCategories,
  directoryCursor,
  initialSearch,
  onSearch,
  topicMeanings = {},
}: {
  initialCategories: GetAllCategoriesAPIResponse;
  topicCounts?: Record<string, number>;
  expandedCategory?: string;
  publicTopicLabels?: string[];
  categoryLinks?: Record<string, string>;
  authorCategories?: GetAllCategoriesAPIResponse;
  directoryCategories?: GetAllCategoriesAPIResponse;
  directoryCursor?: string;
  initialSearch?: string;
  onSearch?: (search: string) => void;
  topicMeanings?: Record<string, TopicMeaningLink[]>;
}) {
  const { data: session, isSuccess } = useAuth();
  const { user } = useUser(session?.username);
  const { categories, isLoading } = useGetAllCategories();
  const [selectedLetter, setSelectedLetter] = useState('');
  const [search, setSearch] = useState(initialSearch ?? '');
  const searchValue = useRef(search);
  searchValue.current = search;
  const requestedSearch = useRef<string>();
  const issuedSearches = useRef(new Set<string>());
  useEffect(() => {
    if (initialSearch === undefined) return;
    const ownResponse = issuedSearches.current.delete(initialSearch);
    if (requestedSearch.current === initialSearch)
      requestedSearch.current = undefined;
    // A response for an earlier keystroke must not replace newer input.
    if (ownResponse && searchValue.current.trim() !== initialSearch) return;
    setSearch(initialSearch);
    setSelectedLetter('#');
  }, [initialSearch]);
  useEffect(() => {
    if (!onSearch || initialSearch === undefined) return;
    const value = search.trim();
    if (
      Array.from(search).length > 100 ||
      /[\u0000-\u001f\u007f-\u009f]/.test(search) ||
      (value === initialSearch && requestedSearch.current === undefined) ||
      value === requestedSearch.current
    )
      return;
    const timer = setTimeout(() => {
      requestedSearch.current = value;
      issuedSearches.current.add(value);
      onSearch(value);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, initialSearch, onSearch]);
  const searchRef = useRef<HTMLInputElement>(null);
  const query = search.trim().toLocaleLowerCase();
  const meaningsByTopic = new Map(Object.entries(topicMeanings));
  const meaningMatches = (meaning: TopicMeaningLink) =>
    [meaning.topic, meaning.label, meaning.category].some((text) =>
      text.toLocaleLowerCase().includes(query)
    );
  const freshCategories =
    categories?.category ||
    (query ? authorCategories?.category : undefined) ||
    initialCategories.category;
  // Keep page-local legacy tags and complete search labels when the author
  // taxonomy hydrates; it need not contain every historical authored tag.
  const sourceCategories = directoryCategories
    ? Object.fromEntries(
        Array.from(
          new Set([
            ...Object.keys(freshCategories),
            ...Object.keys(directoryCategories.category),
          ])
        ).map((name) => [
          name,
          {
            Topics: Array.from(
              new Set([
                ...(freshCategories[name]?.Topics ?? []),
                ...(directoryCategories.category[name]?.Topics ?? []),
              ])
            ),
          },
        ])
      )
    : freshCategories;
  // A fresh client taxonomy must not restore empty/private-only topic links.
  const allowed = publicTopicLabels ? new Set(publicTopicLabels) : null;
  const publicCategories = allowed
    ? Object.fromEntries(
        Object.entries(sourceCategories).flatMap(([name, value]) => {
          const Topics = value.Topics.filter((label) => allowed.has(label));
          return Topics.length ? [[name, { Topics }]] : [];
        })
      )
    : sourceCategories;
  const matchingCategoryLabels = new Set(
    query
      ? Object.entries(authorCategories?.category ?? sourceCategories)
          .filter(([name]) => name.toLocaleLowerCase().includes(query))
          .flatMap(([, value]) => value.Topics)
      : []
  );
  const categoryData = Object.fromEntries(
    Object.entries(publicCategories).flatMap(([name, value]) => {
      const Topics =
        !query || name.toLocaleLowerCase().includes(query)
          ? value.Topics
          : value.Topics.filter(
              (label) =>
                label.toLocaleLowerCase().includes(query) ||
                matchingCategoryLabels.has(label) ||
                (meaningsByTopic.get(label) ?? []).some(meaningMatches)
            );
      return Topics.length ? [[name, { Topics }]] : [];
    })
  );
  const categoryNames = Object.keys(categoryData).filter(
    (name) => categoryData[name].Topics.length > 0
  );
  const availableLetters = CATEGORY_INITIAL_LETTERS.filter((letter) =>
    letter === '#'
      ? categoryNames.length > 0
      : categoryNames.some((name) =>
          name.trim().toUpperCase().startsWith(letter)
        )
  );
  // A taxonomy refresh can remove the selected category's last public topic.
  const activeLetter = availableLetters.includes(selectedLetter)
    ? selectedLetter
    : '#';
  const counts = Object.fromEntries(
    categoryNames.map((name) => [
      name,
      query
        ? categoryData[name].Topics.length
        : Math.max(categoryData[name].Topics.length, topicCounts[name] || 0),
    ])
  );
  const filteredCategories =
    activeLetter === '#'
      ? categoryNames
      : categoryNames.filter((name) =>
          name.trim().toUpperCase().startsWith(activeLetter)
        );

  const matchingMeanings = query
    ? Array.from(
        new Map(
          filteredCategories
            .flatMap((category) =>
              categoryData[category].Topics.flatMap((label) =>
                (meaningsByTopic.get(label) ?? []).filter(meaningMatches)
              )
            )
            .map((meaning) => [meaning.href, meaning])
        ).values()
      )
    : [];

  return (
    <div className='space-y-5'>
      <form
        role='search'
        className='relative max-w-2xl'
        onSubmit={(event) => event.preventDefault()}
      >
        <span
          className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 opacity-60'
          aria-hidden='true'
        >
          <Icon name='RiSearch' size={20} />
        </span>
        <Input
          ref={searchRef}
          type='search'
          aria-label='Find a topic'
          aria-controls='topic-results'
          placeholder='Find a topic'
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setSelectedLetter('#');
          }}
          className='[&::-webkit-search-cancel-button]:appearance-none h-12 rounded-xl pl-12 pr-12 text-base border border-border-light/60 dark:border-border-dark/60 focus-visible:ring-2 focus-visible:ring-brand-orange/40'
        />
        {search && (
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Clear topic search'
            onClick={() => {
              setSearch('');
              setSelectedLetter('#');
              searchRef.current?.focus();
            }}
            className='absolute right-1 top-1 h-10 w-10 rounded-lg'
          >
            <Icon name='RiClose' size={18} />
          </Button>
        )}
      </form>

      {(availableLetters.length > 0 || isSuccess) && (
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <nav
            aria-label='Filter categories'
            className='flex flex-wrap items-center gap-1'
          >
            {availableLetters.map((letter) => (
              <Button
                key={letter}
                variant='ghost'
                size='icon'
                onClick={() => setSelectedLetter(letter)}
                aria-pressed={activeLetter === letter}
                aria-controls='topic-results'
                className={
                  'h-11 w-11 rounded-lg text-base ' +
                  (activeLetter === letter
                    ? 'bg-foreground-light text-text-light hover:bg-foreground-light dark:bg-foreground-dark dark:text-text-dark dark:hover:bg-foreground-dark'
                    : '')
                }
                title={
                  letter === '#'
                    ? 'All Categories'
                    : `Categories from ${letter}`
                }
              >
                {letter === '#' ? 'All' : letter}
              </Button>
            ))}
          </nav>
          <div className='flex items-center gap-4'>
            <p
              className='break-words text-sm opacity-65 [overflow-wrap:anywhere]'
              role='status'
            >
              {filteredCategories.length}{' '}
              {filteredCategories.length === 1 ? 'category' : 'categories'}
            </p>
            {isSuccess && (
              <AddTopicForm
                categories={categories || authorCategories || initialCategories}
                categoriesLoading={isLoading}
              />
            )}
          </div>
        </div>
      )}

      <div id='topic-results'>
        {matchingMeanings.length > 0 && (
          <section className='mb-8' aria-labelledby='topic-meanings-heading'>
            <h2
              id='topic-meanings-heading'
              className='font-newsreader text-2xl'
            >
              Choose a meaning
            </h2>
            <ul className='mt-3 grid gap-3 sm:grid-cols-2'>
              {matchingMeanings.map((meaning) => (
                <li key={meaning.href} className='min-w-0'>
                  <Link
                    href={meaning.href}
                    prefetch={false}
                    className='flex min-h-16 flex-col gap-1 rounded-lg border border-border p-4 hover:text-brand-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50'
                  >
                    <span className='break-words font-medium [overflow-wrap:anywhere]'>
                      {meaning.label}
                    </span>
                    <span className='break-words text-sm opacity-65 [overflow-wrap:anywhere]'>
                      {meaning.category}
                      {' \u00b7 '}
                      {meaning.postCount}{' '}
                      {meaning.postCount === 1 ? 'article' : 'articles'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {isLoading && !categoryNames.length && !query ? (
          <div className='flex items-center gap-3 py-8'>
            <Loader />
            <p className='text-sm opacity-70'>Almost there, loading topics</p>
          </div>
        ) : filteredCategories.length ? (
          <div className='grid gap-x-10 gap-y-10 sm:grid-cols-2 xl:grid-cols-3'>
            {filteredCategories.map((category) => (
              <section
                key={category}
                id={'topic-category-' + encodeURIComponent(category)}
                className='min-w-0'
              >
                <div className='mb-3 flex items-baseline justify-between gap-3'>
                  <h2 className='min-w-0 break-words font-newsreader text-2xl font-medium leading-tight'>
                    {categoryLinks[category] ? (
                      <Link
                        href={categoryLinks[category]}
                        prefetch={false}
                        className='hover:text-brand-orange hover:underline underline-offset-4'
                      >
                        {category}
                      </Link>
                    ) : (
                      category
                    )}
                  </h2>
                  <span className='shrink-0 text-xs opacity-60'>
                    {counts[category]}{' '}
                    {counts[category] === 1 ? 'topic' : 'topics'}
                  </span>
                </div>
                <TopicsList
                  key={query}
                  topics={categoryData[category].Topics}
                  category={category}
                  directoryCursor={directoryCursor}
                  directorySearch={initialSearch}
                  topicCount={counts[category]}
                  initiallyExpanded={
                    Boolean(query) || expandedCategory === category
                  }
                  followableTopics={
                    authorCategories
                      ? Object.values(authorCategories.category).flatMap(
                          (row) => row.Topics
                        )
                      : undefined
                  }
                  followedTopics={user?.topics}
                  user={user}
                />
              </section>
            ))}
          </div>
        ) : (
          <div className='py-8 sm:py-12'>
            <p className='font-newsreader text-2xl'>
              {query
                ? 'No topics found.'
                : 'No topics available at this moment.'}
            </p>
            {query && (
              <p className='mt-2 text-sm opacity-65'>
                Try another topic or category.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type ExplorerProps = Omit<Parameters<typeof TopicsExplorer>[0], 'onSearch'>;

function GlobalTopicsExplorer(props: ExplorerProps) {
  const { replace } = useRouter();
  const updateSearch = useCallback(
    (search: string) => {
      const query = new URLSearchParams();
      if (search) query.set('q', search);
      replace('/topics/explore' + (query.size ? '?' + query : ''), {
        scroll: false,
      });
    },
    [replace]
  );
  return <TopicsExplorer {...props} onSearch={updateSearch} />;
}

export default function TopicsExplorerClient(props: ExplorerProps) {
  return props.initialSearch === undefined ? (
    <TopicsExplorer {...props} />
  ) : (
    <GlobalTopicsExplorer {...props} />
  );
}
