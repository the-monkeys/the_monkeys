import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';

import { JsonLd } from '@/components/seo/JsonLd';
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

type Props = {
  searchParams?: {
    expanded?: string | string[];
    postsPage?: string | string[];
  };
};

const loadPublicPosts = requestCache(() => fetchPublicPosts());

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: 'Explore Topics | Monkeys',
    description:
      'Find topics and browse public writing by your interests on Monkeys.',
    path: '/topics/explore',
  });
}

export default async function ExploreTopicsPage({ searchParams }: Props) {
  if (searchParams?.postsPage !== undefined) {
    permanentRedirect('/topics/explore');
  }
  const [categories, publicPosts] = await Promise.all([
    fetchTopicCatalog(),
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
      <JsonLd
        data={buildTopicCatalogJsonLd(activeCatalog, '/topics/explore')}
      />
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
    </>
  );
}
