import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PublicPostDirectory } from '@/app/topics/explore/components/PublicPostDirectory';
import Container from '@/components/layout/Container';
import {
  publicPostDirectory,
  publicPostPageNumber,
} from '@/lib/publicPostDirectory';
import { requestCache } from '@/lib/requestCache';
import { pageMetadata } from '@/lib/seo';
import { fetchPublicPosts } from '@/lib/seoCatalog';

type Props = {
  searchParams?: {
    postsPage?: string | string[];
  };
};

const loadPublicPosts = requestCache(() => fetchPublicPosts());

const loadDirectory = requestCache(async (page: number) => {
  const directory = publicPostDirectory(
    await loadPublicPosts(),
    page,
    '/posts'
  );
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
  const directory = await loadDirectory(
    directoryPageNumber(searchParams?.postsPage)
  );
  return pageMetadata({
    title:
      directory.page === 1
        ? 'Public Posts | Monkeys'
        : `Public Posts, Page ${directory.page} | Monkeys`,
    description: `Browse all ${directory.total} public posts on Monkeys.`,
    path: directory.path,
  });
}

export default async function PublicPostsPage({ searchParams }: Props) {
  const directory = await loadDirectory(
    directoryPageNumber(searchParams?.postsPage)
  );

  return (
    <Container className='min-h-screen pb-12 pt-8'>
      <PublicPostDirectory directory={directory} pagePath='/posts' />
    </Container>
  );
}
