import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
import {
  publicPostDirectory,
  publicPostPageNumber,
} from '@/lib/publicPostDirectory';
import {
  activePublicTopicCatalog,
  publicTopicIndex,
  sameTopicSpelling,
} from '@/lib/publicTopics';
import { requestCache } from '@/lib/requestCache';
import { pageMetadata } from '@/lib/seo';
import { fetchPublicPosts } from '@/lib/seoCatalog';
import {
  buildTopicCatalogJsonLd,
  buildTopicExplorerState,
  fetchTopicCatalog,
} from '@/lib/topicCatalog';
import { buildTopicMeaningDirectory } from '@/lib/topicMeaningDirectory';
import { topicToSlug } from '@/utils/topicUtils';

import TopicsExplorerClient from './TopicsExplorerClient';
import { PublicPostDirectory } from './components/PublicPostDirectory';

type Props = {
  searchParams?: {
    expanded?: string | string[];
    postsPage?: string | string[];
  };
};

const loadPublicPosts = requestCache(() => fetchPublicPosts());

const loadPublicDirectory = requestCache(async (page: number) => {
  const directory = publicPostDirectory(await loadPublicPosts(), page);
  if (!directory) notFound();
  return directory;
});

function directoryPageNumber(value: unknown) {
  const page = publicPostPageNumber(value);
  if (page === null) notFound();
  return page;
}

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const directory = await loadPublicDirectory(
    directoryPageNumber(searchParams?.postsPage)
  );
  return pageMetadata({
    title:
      directory.page === 1
        ? 'Explore Topics, Posts and Communities | Monkeys'
        : `Explore Topics and Public Posts, Page ${directory.page} | Monkeys`,
    description:
      'Browse topics and discover public posts, authors, events, and communities built around your interests on Monkeys.',
    path: directory.path,
  });
}

export default async function ExploreTopicsPage({ searchParams }: Props) {
  const page = directoryPageNumber(searchParams?.postsPage);
  const [categories, posts, publicPosts] = await Promise.all([
    fetchTopicCatalog(),
    loadPublicDirectory(page),
    loadPublicPosts(),
  ]);
  const activeCatalog = activePublicTopicCatalog(categories, publicPosts);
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
      <JsonLd data={buildTopicCatalogJsonLd(activeCatalog, posts.path)} />
      <TopicsExplorerClient
        {...directory}
        publicTopicLabels={publicTopicLabels}
        categoryLinks={categoryLinks}
        authorCategories={categories}
        topicMeanings={buildTopicMeaningDirectory(
          publicTopicLabels,
          publicPosts
        )}
      />
      {posts.total > 0 && (
        <details
          id='all-articles'
          open={searchParams?.postsPage !== undefined}
          className='group border-t border-border'
        >
          <summary className='flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50 [&::-webkit-details-marker]:hidden'>
            <span>All articles</span>
            <span className='flex items-center gap-4 text-xs opacity-65'>
              {posts.total} {posts.total === 1 ? 'post' : 'posts'}
              <span aria-hidden='true' className='text-lg group-open:rotate-45'>
                +
              </span>
            </span>
          </summary>
          <PublicPostDirectory directory={posts} />
        </details>
      )}
      <nav
        className='flex flex-wrap gap-x-6 gap-y-2 pt-4 text-sm opacity-75'
        aria-label='Learning and creator tools'
      >
        <Link
          href='/learn'
          className='inline-flex min-h-11 items-center text-text-light dark:text-text-dark hover:underline underline-offset-4'
        >
          Developer learning resources
        </Link>
        <Link
          href='/snapshot'
          className='inline-flex min-h-11 items-center text-text-light dark:text-text-dark hover:underline underline-offset-4'
        >
          Explore Studio
        </Link>
      </nav>
    </>
  );
}
