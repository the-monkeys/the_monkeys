'use client';

import {
  PaginationNextButton,
  PaginationPrevButton,
} from '@/components/buttons/paginationButton';
import { EventGridCard } from '@/components/events/EventGridCard';
import { GroupGridCard } from '@/components/groups/GroupGridCard';
import { Loader } from '@/components/loader';
import useAuth from '@/hooks/auth/useAuth';
import { useEventList } from '@/hooks/events/useEventQueries';
import { useGroupList } from '@/hooks/groups/useGroupQueries';
import { usePagination } from '@/hooks/user/usePagination';
import { hasKnownViewer } from '@/lib/authQuerySession';

const limit = 12;

export default function SearchCollections({
  query,
  type,
}: {
  query: string;
  type: 'events' | 'groups';
}) {
  const auth = useAuth();
  const ready = hasKnownViewer(auth);
  const { page, prev, next } = usePagination();
  const filters = { q: query, limit, offset: page * limit };
  const events = useEventList(
    { ...filters, date: 'upcoming' },
    type === 'events'
  );
  const groups = useGroupList(filters, type === 'groups');
  const result = type === 'events' ? events : groups;

  if (auth.isPending || (ready && result.isPending))
    return (
      <div className='flex justify-center py-8'>
        <Loader />
      </div>
    );
  if (!ready || result.isError)
    return (
      <p role='alert' className='text-center'>
        Could not load {type}.{' '}
        <button
          className='underline'
          onClick={() => (ready ? result.refetch() : auth.refetch())}
        >
          Try again
        </button>
      </p>
    );

  const cards =
    type === 'events'
      ? events.data?.events?.map((event) => (
          <EventGridCard key={event.slug} event={event} hostHandleOnly />
        ))
      : groups.data?.groups?.map((group) => (
          <GroupGridCard key={group.slug} group={group} />
        ));
  const hasNext = (result.data?.total ?? 0) > filters.offset + limit;

  return (
    <div className='space-y-4' aria-busy={result.isFetching}>
      {type === 'events' && (
        <h2 className='text-lg font-semibold'>Upcoming events</h2>
      )}
      {cards?.length ? (
        <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>{cards}</div>
      ) : (
        <p role='status' className='py-8 text-center text-sm opacity-75'>
          No matching {type}.
        </p>
      )}
      <div className='flex justify-center gap-2 empty:hidden'>
        {page > 0 && (
          <PaginationPrevButton onClick={prev} disable={result.isFetching} />
        )}
        {hasNext && (
          <PaginationNextButton onClick={next} disable={result.isFetching} />
        )}
      </div>
    </div>
  );
}
