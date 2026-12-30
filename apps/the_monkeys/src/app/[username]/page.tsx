'use client';

import { AuthorProfileCard } from '@/components/cards/author/AuthorProfileCard';
import { DefaultProfile } from '@/components/profileImage';
import { FeedBlogCardListSkeleton } from '@/components/skeletons/blogSkeleton';
import { AuthorProfileCardSkeleton } from '@/components/skeletons/profileSkeleton';
import useAuth from '@/hooks/auth/useAuth';
import useUser from '@/hooks/user/useUser';

import { ProfileActivity } from './components/ProfileActivity';

const ProfilePage = ({ params }: { params: { username: string } }) => {
  const { data } = useAuth();
  const username = params.username.replace(/^@+/, '');

  const { user, isLoading, isError } = useUser(username);

  if (isError) {
    return (
      <div className='px-4 py-12 flex flex-col gap-1 items-center justify-center'>
        <div className='mb-3 size-[80px] ring-1 ring-border-light dark:ring-border-dark rounded-full overflow-hidden'>
          <DefaultProfile />
        </div>

        <p className='font-dm_sans font-bold text-6xl text-alert-red'>404</p>

        <h2 className='py-1 font-dm_sans font-medium text-lg text-center'>
          The Author you are looking for isn&apos;t available.
        </h2>

        <p className='text-base opacity-90 text-center'>
          They might have moved, changed names, or never existed.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <>
        <AuthorProfileCardSkeleton />
        <FeedBlogCardListSkeleton />
      </>
    );
  }

  return (
    <div className='min-w-0 space-y-4 sm:space-y-6'>
      <AuthorProfileCard paramsUser={username} user={user} />
      <ProfileActivity key={username} username={username} viewer={data} />
    </div>
  );
};

export default ProfilePage;
