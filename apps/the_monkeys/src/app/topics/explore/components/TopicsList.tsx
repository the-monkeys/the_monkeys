import { useState } from 'react';

import Link from 'next/link';

import { GetPublicUserProfileApiResponse } from '@/services/profile/userApiTypes';
import { createTopicUrl } from '@/utils/topicUtils';
import { Button } from '@the-monkeys/ui/atoms/button';

import { TopicButton } from './TopicButton';

export const TopicsList = ({
  topics = [],
  followedTopics = [],
  user,
  category,
  topicCount,
  initiallyExpanded = false,
}: {
  topics?: string[];
  followedTopics?: string[];
  user?: GetPublicUserProfileApiResponse;
  category?: string;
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
    <div className='space-y-4'>
      <ul className='pl-2 space-y-1'>
        {visibleTopics.map((topic) => (
          <li key={topic} className='group flex items-center justify-between'>
            <div className='flex-1'>
              <Link
                href={createTopicUrl(topic)}
                className='text-sm opacity-80 group-hover:opacity-100 truncate'
              >
                {topic}
              </Link>
            </div>

            {user && (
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
          className='w-full'
        >
          {category ? (
            <a
              href={
                '/topics/explore' +
                (showAll
                  ? ''
                  : '?' +
                    new URLSearchParams({ expanded: category }).toString()) +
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
