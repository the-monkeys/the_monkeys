import type { Metadata } from 'next';

import Container from '@/components/layout/Container';
import {
  PageHeader,
  PageHeading,
  PageSubheading,
} from '@/components/layout/pageHeading';
import { noIndexFollowRobots, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Search | Monkeys',
    description:
      'Find public posts, people, discussions, replies, events and groups on Monkeys.',
    path: '/search',
  }),
  robots: noIndexFollowRobots,
};

const SearchPageLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <Container className='min-w-0 pb-12 px-3 sm:px-4 space-y-5'>
      <PageHeader>
        <PageHeading heading='Search' />
        <PageSubheading
          subheading='Find posts, people and conversations across Monkeys.'
          className='text-center'
        />
      </PageHeader>

      {children}
    </Container>
  );
};

export default SearchPageLayout;
