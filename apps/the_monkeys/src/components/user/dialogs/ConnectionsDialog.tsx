import Link from 'next/link';

import { ConnectionsListSkeleton } from '@/components/skeletons/userSkeleton';
import {
  useGetFollowers,
  useGetFollowing,
} from '@/hooks/user/useUserConnections';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@the-monkeys/ui/atoms/dialog';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@the-monkeys/ui/atoms/tabs';

import { FollowButtonIcon } from '../buttons/followButton';

const ConnectionCard = ({
  first_name,
  last_name,
  username,
}: {
  first_name: string;
  last_name: string;
  username: string;
}) => {
  return (
    <div className='p-1 w-full flex justify-between items-center gap-2'>
      <div className='flex-1 space-y-1 overflow-hidden'>
        <p className='text-sm opacity-90 truncate'>{`@${username}`}</p>

        <Link href={`/${username}`} className='hover:underline truncate'>
          {first_name} {last_name}
        </Link>
      </div>

      <FollowButtonIcon username={username} className='shrink-0' />
    </div>
  );
};

export const ConnectionsDialog = ({
  label,
}: {
  label: 'followers' | 'following';
}) => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className='opacity-80 hover:opacity-100 hover:underline capitalize'>
          {label}
        </button>
      </DialogTrigger>

      <DialogContent className='flex flex-col'>
        <DialogTitle>My Connections</DialogTitle>

        <DialogDescription className='hidden'></DialogDescription>

        <Tabs defaultValue={label} className='space-y-4'>
          <TabsList className='flex gap-0 bg-background-light dark:bg-background-dark z-30'>
            <TabsTrigger value='followers' className='w-full'>
              <p className='font-dm_sans opacity-80 group-hover:opacity-100 group-data-[state=active]:opacity-100'>
                Followers
              </p>

              <div className='mt-[6px] h-[1px] w-0 bg-brand-orange group-data-[state=active]:w-4/5 transition-all' />
            </TabsTrigger>

            <TabsTrigger value='following' className='w-full'>
              <p className='font-dm_sans opacity-80 group-hover:opacity-100 group-data-[state=active]:opacity-100'>
                Following
              </p>

              <div className='mt-[6px] h-[1px] w-0 bg-brand-orange group-data-[state=active]:w-4/5 transition-all' />
            </TabsTrigger>
          </TabsList>

          <div className='max-h-[50vh] sm:max-h-[400px] overflow-auto'>
            <TabsContent value='followers'>
              <FollowerList />
            </TabsContent>
            <TabsContent value='following'>
              <FollowingList />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

// Radix mounts only the open dialog's selected panel.
function FollowerList() {
  const { followers, followerLoading, followerError } = useGetFollowers();
  if (followerLoading) return <ConnectionsListSkeleton />;
  if (followerError) return <p role='alert'>Could not load followers.</p>;
  return (
    <ConnectionList
      users={followers?.users}
      empty="You don't have any followers yet."
    />
  );
}

function FollowingList() {
  const { following, followingLoading, followingError } = useGetFollowing();
  if (followingLoading) return <ConnectionsListSkeleton />;
  if (followingError) return <p role='alert'>Could not load following.</p>;
  return (
    <ConnectionList
      users={following?.users}
      empty="You're not following anyone yet."
    />
  );
}

function ConnectionList({
  users,
  empty,
}: {
  users?:
    | { username: string; first_name: string; last_name?: string | null }[]
    | null;
  empty: string;
}) {
  if (!users?.length)
    return (
      <p className='py-4 text-xs sm:text-sm text-center opacity-80'>{empty}</p>
    );
  return (
    <div className='flex flex-col gap-2'>
      {users.map((user) => (
        <ConnectionCard
          key={user.username}
          username={user.username}
          first_name={user.first_name}
          last_name={user.last_name || ''}
        />
      ))}
    </div>
  );
}
