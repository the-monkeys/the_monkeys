import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect, redirect } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import {
  InvalidTopicCursorError,
  fetchPublicTopicPage,
} from '@/lib/publicTopicPage';
import {
  activePublicTopicCatalog,
  publicTopicIndex,
  sameTopicSpelling,
} from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { noIndexFollowRobots, pageMetadata } from '@/lib/seo';
import {
  buildTopicCatalogJsonLd,
  buildTopicExplorerState,
  fetchTopicCatalog,
} from '@/lib/topicCatalog';
import { buildTopicMeaningDirectory } from '@/lib/topicMeaningDirectory';
import { topicToSlug } from '@/utils/topicUtils';

import TopicsExplorerClient from './TopicsExplorerClient';

type Props = {
  searchParams?: {
    expanded?: string | string[];
    postsPage?: string | string[];
    cursor?: string | string[];
    q?: string | string[];
  };
};

const loadPublicPosts = requestCache(
  (tags: string[], cursor?: string, search?: string) =>
    fetchPublicTopicPage(
      tags,
      undefined,
      cursor,
      undefined,
      true,
      search
    ).catch((error: unknown) => {
      if (error instanceof InvalidTopicCursorError)
        redirect(directoryPath(undefined, search));
      throw error;
    })
);

function directorySearch(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    Array.from(value).length > 100 ||
    /[\u0000-\u001f\u007f-\u009f]/.test(value)
  )
    redirect('/topics/explore');
  return value.trim() || undefined;
}

function directoryCursor(value: unknown, search?: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,4096}$/.test(value))
    redirect(directoryPath(undefined, search));
  return value;
}

function directoryPath(cursor?: string, search?: string): string {
  const query = new URLSearchParams();
  if (cursor) query.set('cursor', cursor);
  if (search) query.set('q', search);
  return '/topics/explore' + (query.size ? '?' + query : '');
}

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const search = directorySearch(searchParams?.q);
  const metadata = pageMetadata({
    title: 'Explore Topics | Monkeys',
    description:
      'Find topics and browse public writing by your interests on Monkeys.',
    path: directoryPath(directoryCursor(searchParams?.cursor, search), search),
  });
  return search ? { ...metadata, robots: noIndexFollowRobots } : metadata;
}

export default async function ExploreTopicsPage({ searchParams }: Props) {
  if (searchParams?.postsPage !== undefined) {
    permanentRedirect('/topics/explore');
  }
  const search = directorySearch(searchParams?.q);
  const cursor = directoryCursor(searchParams?.cursor, search);
  const categories = await fetchTopicCatalog();
  // Category matching uses only the declared taxonomy. Literal labels and
  // verified semantic meanings are searched across public metadata by the API.
  const categoryTags = search
    ? Array.from(
        new Set(
          Object.entries(categories.category)
            .filter(([name]) =>
              name.toLocaleLowerCase().includes(search.toLocaleLowerCase())
            )
            .flatMap(([, row]) => row.Topics)
        )
      )
    : [];
  const postPage = await loadPublicPosts(categoryTags, cursor, search);
  const publicPosts = normalizePublicPosts({ blogs: postPage.posts });
  const registeredLabels = Object.values(categories.category).flatMap(
    (row) => row.Topics
  );
  const legacyLabels = Array.from(
    publicTopicIndex(registeredLabels, publicPosts).values()
  )
    .filter(
      (topic) =>
        topic.posts.length &&
        !registeredLabels.some((label) => sameTopicSpelling(label, topic.name))
    )
    .map((topic) => topic.name);
  const directoryCatalog = {
    category: {
      ...categories.category,
      ...(legacyLabels.length
        ? {
            General: {
              Topics: [
                ...(categories.category.General?.Topics ?? []),
                ...legacyLabels,
              ],
            },
          }
        : {}),
    },
  };
  const activeCatalog = activePublicTopicCatalog(directoryCatalog, publicPosts);
  const directory = buildTopicExplorerState(
    activeCatalog,
    searchParams?.expanded
  );
  const publicTopicLabels = Object.values(activeCatalog.category).flatMap(
    (value) => value.Topics
  );
  const index = publicTopicIndex(
    publicTopicLabels,
    publicPosts,
    categories.category
  );
  const categoryLinks = Object.fromEntries(
    Object.keys(activeCatalog.category).flatMap((name) => {
      const slug = topicToSlug(name);
      const topic = index.get(slug);
      return topic?.posts.length && sameTopicSpelling(topic.name, name)
        ? [[name, `/topics/${slug}?view=category`]]
        : [];
    })
  );

  return (
    <>
      <JsonLd
        data={buildTopicCatalogJsonLd(
          activeCatalog,
          directoryPath(cursor, search)
        )}
      />
      <p className='text-sm opacity-65'>Search public topics and meanings.</p>
      <TopicsExplorerClient
        {...directory}
        publicTopicLabels={publicTopicLabels}
        categoryLinks={categoryLinks}
        authorCategories={categories}
        directoryCategories={activeCatalog}
        directoryCursor={cursor}
        initialSearch={search ?? ''}
        topicMeanings={buildTopicMeaningDirectory(
          publicTopicLabels,
          publicPosts
        )}
      />
      {(cursor || postPage.nextCursor) && (
        <nav
          aria-label='Topic directory pages'
          className='flex flex-wrap items-center gap-4 text-sm'
        >
          {cursor && (
            <Link
              href={directoryPath(undefined, search)}
              prefetch={false}
              className='inline-flex min-h-11 items-center hover:text-brand-orange'
            >
              First page
            </Link>
          )}
          {postPage.nextCursor && (
            <Link
              href={directoryPath(postPage.nextCursor, search)}
              prefetch={false}
              className='inline-flex min-h-11 items-center hover:text-brand-orange'
            >
              Next page
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
