'use client';

import { GroupGridCard } from '@/components/groups/GroupGridCard';
import { Loader } from '@/components/loader';
import { useUserGroups } from '@/hooks/groups/useGroupQueries';

import { type ProfileScope, visibleOnProfile } from './profileVisibility';

export function ProfileGroups(profile: ProfileScope) {
  const { data, isLoading, isError } = useUserGroups(profile.username, {
    limit: 12,
    profile_only: true,
    public_only: !profile.isSelf,
  });
  const groups = (data?.groups || []).filter(
    (group) => group.status === 'published' && visibleOnProfile(profile, group)
  );

  if (isLoading) {
    return (
      <div className='flex justify-center py-8'>
        <Loader />
      </div>
    );
  }

  if (isError || groups.length === 0) {
    return (
      <p className='rounded-xl border border-dashed border-border-light py-12 text-center font-inter text-sm text-gray-500 dark:border-border-dark/40'>
        {isError ? 'Could not load groups.' : 'No groups yet.'}
      </p>
    );
  }

  return (
    <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
      {groups.map((group) => (
        <GroupGridCard key={group.slug} group={group} />
      ))}
    </div>
  );
}
