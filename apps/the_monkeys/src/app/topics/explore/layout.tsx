import type { Metadata } from 'next';

import Container from '@/components/layout/Container';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: 'Explore Topics, Posts and Communities | Monkeys',
    description:
      'Browse topics and discover public posts, authors, events, and communities built around your interests on Monkeys.',
    path: '/topics/explore',
  });
}

const ExploreTopicsPageLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <Container className='max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8 space-y-6'>
      <header className='flex flex-wrap items-end justify-between gap-4'>
        <h1 className='font-newsreader text-4xl font-medium tracking-tight sm:text-5xl'>
          Explore topics
        </h1>
      </header>

      {children}
    </Container>
  );
};

export default ExploreTopicsPageLayout;
