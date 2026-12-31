'use client';

import { EventGridCard } from '@/components/events/EventGridCard';
import { Loader } from '@/components/loader';
import { useUserEvents } from '@/hooks/events/useEventQueries';
import { isEventEnded, uniqueSeriesEvents } from '@/lib/eventTime';

import { type ProfileScope, visibleOnProfile } from './profileVisibility';

export function ProfileEvents(profile: ProfileScope) {
  const { data, isLoading, isError } = useUserEvents(profile.username, {
    date: 'upcoming',
    limit: 12,
  });
  const events = uniqueSeriesEvents(
    (data?.events || []).filter(
      (event) => visibleOnProfile(profile, event) && !isEventEnded(event)
    )
  );

  if (isLoading) {
    return (
      <div className='flex justify-center py-8'>
        <Loader />
      </div>
    );
  }

  if (isError || events.length === 0) {
    return (
      <p className='rounded-xl border border-dashed border-border-light py-12 text-center font-inter text-sm text-gray-500 dark:border-border-dark/40'>
        {isError ? 'Could not load upcoming events.' : 'No upcoming events.'}
      </p>
    );
  }

  return (
    <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
      {events.map((event) => (
        <EventGridCard key={event.slug} event={event} />
      ))}
    </div>
  );
}
