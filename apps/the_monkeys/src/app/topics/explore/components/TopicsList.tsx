import { useState } from 'react';

import Link from 'next/link';

import { GetPublicUserProfileApiResponse } from '@/services/profile/userApiTypes';
import { createTopicUrl } from '@/utils/topicUtils';
import { Button } from '@the-monkeys/ui/atoms/button';

import { TopicButton } from './TopicButton';

export const TopicsList = ({
  topics = [],
  followedTopics = [],
  followableTopics,
  user,
  category,
  directoryCursor,
  directorySearch,
  topicCount,
  initiallyExpanded = false,
}: {
  topics?: string[];
  followedTopics?: string[];
  followableTopics?: string[];
  user?: GetPublicUserProfileApiResponse;
  category?: string;
  directoryCursor?: string;
  directorySearch?: string;
  topicCount?: number;
  initiallyExpanded?: boolean;
}) => {
  const [showAll, setShowAll] = useState<boolean>(initiallyExpanded);
  const [loading, setLoading] = useState<boolean>(false);
  const totalTopics = Math.max(topics.length, topicCount || 0);
  const visibleTopics = showAll ? topics : topics.slice(0, 6);

  const handleSuccess = () => {
    setLoading(false);
  };

  return (
    <div className='space-y-2'>
      <ul className='space-y-0.5'>
        {visibleTopics.map((topic) => (
          <li
            key={topic}
            className='group flex min-w-0 items-center justify-between gap-2'
          >
            <div className='min-w-0 flex-1'>
              <Link
                href={createTopicUrl(topic)}
                className='flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-md py-2 text-base leading-snug hover:text-brand-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/50'
              >
                <span className='min-w-0 break-words'>{topic}</span>
                <span
                  aria-hidden='true'
                  className='shrink-0 text-sm opacity-50 group-hover:opacity-100'
                >
                  ↗
                </span>
              </Link>
            </div>

            {user &&
              (!followableTopics || followableTopics.includes(topic)) && (
                <TopicButton
                  topic={topic}
                  isFollowed={followedTopics.includes(topic)}
                  loading={loading}
                  onSuccess={handleSuccess}
                  user={user}
                />
              )}
          </li>
        ))}
      </ul>

      {totalTopics > 6 && (
        <Button
          size='sm'
          variant='ghost'
          asChild={Boolean(category)}
          onClick={category ? undefined : () => setShowAll((prev) => !prev)}
          className='min-h-11 justify-start px-0 text-brand-orange hover:bg-transparent hover:underline'
        >
          {category ? (
            <a
              href={
                '/topics/explore' +
                (() => {
                  const query = new URLSearchParams();
                  if (!showAll) query.set('expanded', category);
                  if (directoryCursor) query.set('cursor', directoryCursor);
                  if (directorySearch) query.set('q', directorySearch);
                  return query.size ? '?' + query : '';
                })() +
                '#topic-category-' +
                encodeURIComponent(category)
              }
              aria-expanded={showAll}
              onClick={(event) => {
                // Preserve new-tab navigation and the server fallback while
                // the browser has only the compact initial category.
                if (
                  event.defaultPrevented ||
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey ||
                  (!showAll && topics.length < totalTopics)
                )
                  return;
                event.preventDefault();
                setShowAll((prev) => !prev);
              }}
            >
              {showAll ? 'Show Less' : `Show All (${totalTopics})`}
            </a>
          ) : showAll ? (
            'Show Less'
          ) : (
            `Show All (${totalTopics})`
          )}
        </Button>
      )}
    </div>
  );
};
