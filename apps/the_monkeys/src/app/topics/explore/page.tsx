import Link from 'next/link';

import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildTopicCatalogJsonLd,
  buildTopicExplorerState,
  fetchTopicCatalog,
} from '@/lib/topicCatalog';

import TopicsExplorerClient from './TopicsExplorerClient';

export default async function ExploreTopicsPage({
  searchParams,
}: {
  searchParams?: { expanded?: string | string[] };
}) {
  const categories = await fetchTopicCatalog();
  const directory = buildTopicExplorerState(categories, searchParams?.expanded);

  return (
    <>
      <JsonLd data={buildTopicCatalogJsonLd(categories)} />
      <TopicsExplorerClient {...directory} />
      <nav
        className='flex flex-wrap gap-x-6 gap-y-3 py-4'
        aria-label='Learning and creator tools'
      >
        <Link
          href='/learn'
          className='inline-flex min-h-11 items-center text-brand-orange hover:underline'
        >
          Developer learning resources
        </Link>
        <Link
          href='/snapshot'
          className='inline-flex min-h-11 items-center text-brand-orange hover:underline'
        >
          Explore Studio
        </Link>
      </nav>
    </>
  );
}
