'use client';

import { useState } from 'react';

import dynamic from 'next/dynamic';

import { TextTabs } from '@/components/TextTabs';
import { IUser } from '@/services/models/user';

import { Blogs } from './Blogs';
import { ProfileEvents } from './ProfileEvents';
import { ProfileGroups } from './ProfileGroups';

const Participation = dynamic(
  () => import('@/components/discussions/Participation')
);
type Tab = 'posts' | 'discussions' | 'replies' | 'events' | 'groups';

export function ProfileActivity({
  username,
  viewer,
}: {
  username: string;
  viewer?: IUser;
}) {
  const [tab, setTab] = useState<Tab>('posts');
  const profile = { username, isSelf: viewer?.username === username };

  return (
    <section className='min-w-0 space-y-4 dark:[&_[role=tab][aria-selected=false]]:text-gray-400 [&_[role=tab][aria-selected=true]]:font-semibold [&_[role=tab][aria-selected=true]]:text-inherit [&_[role=tab]]:px-1.5 sm:[&_[role=tab]]:px-4 sm:[&_[role=tab]]:text-base'>
      <TextTabs
        aria-label='Profile activity'
        value={tab}
        onChange={setTab}
        items={[
          { id: 'posts', label: 'Posts' },
          { id: 'discussions', label: 'Discussions' },
          { id: 'replies', label: 'Replies' },
          { id: 'events', label: 'Events' },
          { id: 'groups', label: 'Groups' },
        ]}
      />
      {tab === 'posts' ? (
        <Blogs username={username} user={viewer} />
      ) : tab === 'discussions' || tab === 'replies' ? (
        <Participation key={tab} username={username} tab={tab} />
      ) : tab === 'events' ? (
        <ProfileEvents {...profile} />
      ) : (
        <ProfileGroups {...profile} />
      )}
    </section>
  );
}
