import Link from 'next/link';

import useGetProfileInfoById from '@/hooks/user/useGetProfileInfoByUserId';
import { Skeleton } from '@the-monkeys/ui/atoms/skeleton';
import moment from 'moment';

import Icon from '../icon';
import ProfileImage, { ProfileFrame } from '../profileImage';
import {
  UserInfoCardSkeleton,
  UserRecommendationCardSkeleton,
} from '../skeletons/userSkeleton';
import { AuthorName } from './AuthorName';

export const RecommendedUserCard = ({ id }: { id?: string }) => {
  const { user, isLoading, isError } = useGetProfileInfoById(id);

  if (isLoading) return <UserRecommendationCardSkeleton />;

  if (isError) {
    return null;
  }

  const userData = user?.user;

  return (
    <div className='w-full flex gap-3'>
      <Link href={`/${userData?.username}`} className='hover:opacity-90'>
        <ProfileFrame className='mt-1 size-10 sm:size-12 ring-1 ring-border-light/40 dark:ring-border-dark/40'>
          <ProfileImage username={userData?.username} />
        </ProfileFrame>
      </Link>

      <div className='space-y-[6px]'>
        <Link
          href={`/${userData?.username}`}
          className='group/author inline-flex min-w-0 max-w-full font-medium'
        >
          <AuthorName
            firstName={userData?.first_name}
            lastName={userData?.last_name}
            isVerified={userData?.is_verified}
          />
        </Link>

        <span className='text-sm opacity-90 line-clamp-2'>{userData?.bio}</span>

        <div className='pt-1 flex items-center gap-2 flex-wrap'>
          <p className='text-sm font-medium'>
            {user?.followers ? user.followers : '0'}{' '}
            <span className='font-normal opacity-80'>Followers</span>
          </p>

          {userData?.location && (
            <div className='flex items-center gap-1'>
              <Icon name='RiMapPinUser' size={16} type='Fill' />

              <p className='text-sm opacity-80'>{userData.location}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const UserInfoCardShowcase = ({
  authorID,
  date,
  isDraft = false,
  hideDate = false,
  avatar = false,
}: {
  authorID?: string;
  date?: number | string;
  isDraft?: boolean;
  hideDate?: boolean;
  avatar?: boolean;
}) => {
  const { user, isLoading, isError } = useGetProfileInfoById(authorID);

  const userData = user?.user;

  return (
    <div className='flex items-center gap-1 flex-wrap'>
      {!isLoading ? (
        isError ? (
          <p className='shrink-0 text-[13px] md:text-sm opacity-90 italic'>
            Unknown Author
          </p>
        ) : (
          <Link
            href={`/${userData?.username}`}
            className='group/author inline-flex min-w-0 max-w-full items-center gap-2 text-[13px] md:text-sm'
          >
            {avatar && userData?.username && (
              <div aria-hidden='true'>
                <ProfileFrame className='size-6 shrink-0'>
                  <ProfileImage username={userData.username} alt='' />
                </ProfileFrame>
              </div>
            )}
            <AuthorName
              firstName={userData?.first_name}
              lastName={userData?.last_name}
              isVerified={userData?.is_verified}
            />
          </Link>
        )
      ) : (
        <Skeleton className='h-3 w-28' />
      )}

      {!isDraft && !hideDate && (
        <>
          <span className='text-[13px] sm:text-sm gap-x-1'> &middot;</span>

          <p className='shrink-0 text-[13px] sm:text-sm opacity-90'>{date}</p>
        </>
      )}
    </div>
  );
};

export const UserInfoCardBlogPage = ({ id }: { id?: string }) => {
  const { user, isLoading, isError } = useGetProfileInfoById(id);

  if (isLoading) return <UserInfoCardSkeleton />;

  if (isError) {
    return <p className='text-sm opacity-80'>User not available</p>;
  }

  const userData = user?.user;

  return (
    <div className='flex items-center overflow-x-hidden gap-[6px]'>
      <p className='text-sm opacity-90'>by</p>

      <div className='shrink-0'>
        <ProfileFrame className='size-7 shadow-sm'>
          <ProfileImage username={userData?.username} />
        </ProfileFrame>
      </div>

      <div>
        <Link
          href={`/${userData?.username}`}
          className='group/author inline-flex min-w-0 max-w-full font-medium text-sm md:text-base'
        >
          <AuthorName
            firstName={userData?.first_name}
            lastName={userData?.last_name}
            isVerified={userData?.is_verified}
            size={16}
          />
        </Link>
      </div>
    </div>
  );
};
