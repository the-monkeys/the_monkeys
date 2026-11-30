import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import Icon from '@/components/icon';
import Container from '@/components/layout/Container';
import {
  PageHeader,
  PageHeading,
  PageSubheading,
} from '@/components/layout/pageHeading';
import { JsonLd } from '@/components/seo/JsonLd';
import { noIndexFollowRobots } from '@/lib/seo';
import { Button } from '@the-monkeys/ui/atoms/button';

import { BlogsByTopic } from './components/BlogsByTopic';
import TopicFollowButton from './components/TopicFollowButton';
import { fetchTopicPage } from './topicData';
import {
  buildTopicJsonLd,
  buildTopicMetadata,
  relatedTopicLinks,
} from './topicSeo';

type Props = {
  params: { topic: string };
  searchParams?: { view?: string | string[]; sense?: string | string[] };
};

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  if (searchParams?.sense !== undefined && Array.isArray(searchParams.view))
    notFound();
  const categoryView = searchParams?.view === 'category';
  const path =
    '/topics/' +
    params.topic +
    (categoryView
      ? '?view=category'
      : typeof searchParams?.sense === 'string'
        ? '?sense=' + encodeURIComponent(searchParams.sense)
        : '');
  const topicData = await fetchTopicPage(
    params.topic,
    categoryView,
    searchParams?.sense
  );
  const { topic } = topicData;
  if (!topic) {
    return {
      title: { absolute: 'Topic not found | Monkeys' },
      robots: noIndexFollowRobots,
    };
  }
  return buildTopicMetadata(
    topicData.sense?.label ?? topic,
    params.topic,
    topicData.blogs,
    path
  );
}

export default async function TopicBlogsPage({ params, searchParams }: Props) {
  if (searchParams?.sense !== undefined && Array.isArray(searchParams.view))
    notFound();
  const categoryView = searchParams?.view === 'category';
  const path =
    '/topics/' +
    params.topic +
    (categoryView
      ? '?view=category'
      : typeof searchParams?.sense === 'string'
        ? '?sense=' + encodeURIComponent(searchParams.sense)
        : '');
  const topicData = await fetchTopicPage(
    params.topic,
    categoryView,
    searchParams?.sense
  );
  const { topic, catalog } = topicData;
  if (!topic) notFound();

  const displayTopic = topicData.sense?.label ?? topic;
  const blogCount = topicData.blogs.length;
  const related = relatedTopicLinks(topic, topicData.blogs, catalog);

  return (
    <>
      <JsonLd
        data={buildTopicJsonLd(
          displayTopic,
          params.topic,
          topicData.blogs,
          path
        )}
      />

      <Container className='pb-12 px-4 min-h-[800px]'>
        <nav className='my-6' aria-label='Breadcrumb'>
          <ol className='flex items-center space-x-1 text-sm'>
            <li>
              <Link href='/' className='opacity-80 hover:opacity-100'>
                Home
              </Link>
            </li>
            <li className='flex items-center'>
              <Icon name='RiArrowRight' className='mx-2' size={16} />
              <Link
                href='/topics/explore'
                className='opacity-80 hover:opacity-100'
              >
                Topics
              </Link>
            </li>
            <li className='flex items-center'>
              <Icon name='RiArrowRight' className='mx-2' size={16} />
              <span className='font-medium'>{displayTopic}</span>
            </li>
          </ol>
        </nav>

        <PageHeader>
          <PageSubheading subheading='Explore more about' />
          <PageHeading heading={displayTopic} className='text-center' />
          {blogCount > 0 && (
            <p className='text-center opacity-80 mt-2'>
              {blogCount} post{blogCount !== 1 ? 's' : ''} found
            </p>
          )}
        </PageHeader>

        <div className='pb-12 md:pb-16 flex justify-center gap-2 flex-wrap'>
          {topicData.followTopic && (
            <TopicFollowButton topic={topicData.followTopic} />
          )}
          <Button
            variant='secondary'
            size='sm'
            className='rounded-full'
            asChild
          >
            <Link href='/topics/explore'>
              <Icon name='RiCompass' className='mr-1' />
              Explore Topics
            </Link>
          </Button>
        </div>

        {topicData.senses && (
          <nav className='mx-auto mb-8 max-w-4xl' aria-label='Topic meanings'>
            <div className='flex flex-wrap gap-2'>
              {topicData.sense && (
                <Button
                  variant='outline'
                  className='h-auto min-h-11 max-w-full whitespace-normal break-words text-left [overflow-wrap:anywhere]'
                  asChild
                >
                  <Link href={'/topics/' + params.topic}>
                    All {topic} posts
                  </Link>
                </Button>
              )}
              {topicData.senses.map((sense) => (
                <Button
                  key={sense.slug}
                  variant='outline'
                  className='h-auto min-h-11 max-w-full whitespace-normal break-words text-left [overflow-wrap:anywhere]'
                  asChild
                >
                  <Link
                    href={'/topics/' + params.topic + '?sense=' + sense.slug}
                    aria-current={
                      topicData.sense?.slug === sense.slug ? 'page' : undefined
                    }
                  >
                    {sense.label}
                  </Link>
                </Button>
              ))}
            </div>
          </nav>
        )}

        <div className='mx-auto max-w-4xl'>
          {blogCount > 0 ? (
            <>
              <BlogsByTopic blogs={topicData.blogs} />
              {related.length > 0 && (
                <nav
                  className='mt-8 border-t border-border pt-6'
                  aria-label='Related topics'
                >
                  <h2 className='mb-3 font-newsreader text-xl'>
                    Keep exploring
                  </h2>
                  <div className='flex flex-wrap gap-2'>
                    {related.map((link) => (
                      <Button
                        key={link.href}
                        variant='outline'
                        className='h-auto min-h-11 max-w-full whitespace-normal break-words text-left [overflow-wrap:anywhere]'
                        asChild
                      >
                        <Link href={link.href}>{link.name}</Link>
                      </Button>
                    ))}
                  </div>
                </nav>
              )}
            </>
          ) : (
            <section
              className='rounded-xl border border-border p-6 sm:p-8'
              aria-labelledby='empty-topic-heading'
            >
              <h2 id='empty-topic-heading' className='font-newsreader text-2xl'>
                No public posts about {topic} yet
              </h2>
              <p className='mt-2 max-w-2xl text-foreground/70'>
                Follow this topic to keep it in your interests. You can explore
                learning resources or find an upcoming community event while new
                posts arrive.
              </p>
              <div className='mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
                <Button
                  variant='outline'
                  className='h-auto min-h-11 whitespace-normal py-2 text-center'
                  asChild
                >
                  <Link href='/learn'>Explore learning resources</Link>
                </Button>
                <Button
                  variant='outline'
                  className='h-auto min-h-11 whitespace-normal py-2 text-center'
                  asChild
                >
                  <Link href='/events'>Discover events</Link>
                </Button>
              </div>
            </section>
          )}
        </div>
      </Container>
    </>
  );
}
