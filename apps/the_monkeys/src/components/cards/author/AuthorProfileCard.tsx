'use client';

import React from 'react';

import Link from 'next/link';

import { UpdateDialog } from '@/app/[username]/components/profile/UpdateDialog';
import Icon from '@/components/icon';
import ProfileImage, { ProfileFrame } from '@/components/profileImage';
import { AuthorName } from '@/components/user/AuthorName';
import { FollowButton } from '@/components/user/buttons/followButton';
import { ConnectionsDialog } from '@/components/user/dialogs/ConnectionsDialog';
import { ShareProfileDialog } from '@/components/user/dialogs/ShareProfileDialog';
import { UpdateUsernameDialog } from '@/components/user/dialogs/UpdateUsernameDialog';
import { ShowcaseProfileDialog } from '@/components/user/dialogs/showcaseProfileDialog';
import {
  GITHUB_URL,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  X_URL,
} from '@/constants/social';
import useAuth from '@/hooks/auth/useAuth';
import { useGetConnectionCount } from '@/hooks/user/useUserConnections';
import { GetPublicUserProfileApiResponse } from '@/services/profile/userApiTypes';
import { Button } from '@the-monkeys/ui/atoms/button';

const SocialLinkButton = ({ children }: { children: React.ReactNode }) => {
  return (
    <Button
      variant='outline'
      size='icon'
      className='!border-1 rounded-full'
      asChild
    >
      {children}
    </Button>
  );
};

export const AuthorProfileCard = ({
  paramsUser,
  user,
}: {
  paramsUser: string;
  user?: GetPublicUserProfileApiResponse;
}) => {
  const { data: session, isSuccess } = useAuth();

  const isAuthenticated = session?.username === paramsUser && isSuccess;

  const { connections, connectionsLoading, connectionsError } =
    useGetConnectionCount(user?.username);

  const joinedDate = user?.created_at?.seconds
    ? new Intl.DateTimeFormat('en-GB', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(user.created_at.seconds * 1000)
    : null;

  return (
    <header className='grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5 sm:gap-y-2'>
      <ProfileFrame className='group relative size-14 shrink-0 ring-1 ring-border-light dark:ring-border-dark sm:row-span-4 sm:size-24 sm:self-start lg:size-28'>
        <ProfileImage username={user?.username} />
        <div className='absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100'>
          <ShowcaseProfileDialog username={user?.username} />
        </div>
      </ProfileFrame>
      <div className='min-w-0'>
        <h2 className='flex items-center font-dm_sans text-xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl'>
          <AuthorName
            firstName={user?.first_name}
            lastName={user?.last_name}
            isVerified={user?.is_verified}
            wrap
            size={19}
          />
        </h2>
        <div className='flex items-center gap-1'>
          <span className='min-w-0 text-sm opacity-70 [overflow-wrap:anywhere]'>
            @{user?.username}
          </span>
          {isAuthenticated && <UpdateUsernameDialog user={user} />}
        </div>
      </div>
      <div className='col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:self-start'>
        {isAuthenticated ? (
          <UpdateDialog data={session} />
        ) : (
          user?.username && (
            <FollowButton
              username={user.username}
              className='h-10 px-4 sm:px-6 [&[data-testid=follow-button]]:border-brand-orange [&[data-testid=follow-button]]:bg-brand-orange [&[data-testid=follow-button]]:text-black'
            />
          )
        )}
        {user?.username && (
          <ShareProfileDialog username={user.username} size={18} />
        )}
      </div>
      {user?.bio && (
        <p className='col-span-full text-sm leading-relaxed [overflow-wrap:anywhere] sm:col-start-2 sm:text-base'>
          {user.bio}
        </p>
      )}
      <div className='col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 text-xs opacity-75 sm:col-start-2 sm:text-sm'>
        {user?.address && (
          <span className='flex min-w-0 items-center gap-1.5'>
            <Icon name='RiMapPinUser' className='shrink-0' />
            <span className='truncate'>{user.address}</span>
          </span>
        )}
        {joinedDate && (
          <span className='flex items-center gap-1.5'>
            <Icon name='RiCalendar' />
            Joined {joinedDate}
          </span>
        )}
      </div>
      <div className='col-span-full flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:col-start-2 sm:text-base'>
        {(['followers', 'following'] as const).map((label) => (
          <div key={label} className='flex items-center gap-1.5'>
            <strong>
              {connectionsLoading || connectionsError
                ? '–'
                : connections?.[label] ?? 0}
            </strong>
            {isAuthenticated ? (
              <ConnectionsDialog label={label} />
            ) : (
              <span className='capitalize opacity-80'>{label}</span>
            )}
          </div>
        ))}
      </div>
      <div className='col-span-full flex flex-wrap items-center gap-2 empty:hidden sm:col-start-2'>
        {user?.twitter && (
          <SocialLinkButton>
            <Link
              target='_blank'
              title='Twitter'
              href={`${X_URL}/${user.twitter}`}
              className='flex items-center gap-1'
            >
              <Icon name='RiTwitterX' type='Fill' size={18} />
            </Link>
          </SocialLinkButton>
        )}

        {user?.github && (
          <SocialLinkButton>
            <Link
              target='_blank'
              title='Github'
              href={`${GITHUB_URL}/${user.github}/`}
              className='flex items-center gap-1'
            >
              <Icon name='RiGithub' type='Fill' size={18} />
            </Link>
          </SocialLinkButton>
        )}

        {user?.linkedin && (
          <SocialLinkButton>
            <Link
              target='_blank'
              title='LinkedIn'
              href={`${LINKEDIN_URL}/${user.linkedin}`}
              className='flex items-center gap-1'
            >
              <Icon name='RiLinkedin' type='Fill' size={18} />
            </Link>
          </SocialLinkButton>
        )}

        {user?.instagram && (
          <SocialLinkButton>
            <Link
              target='_blank'
              title='Instagram'
              href={`${INSTAGRAM_URL}/${user.instagram}/`}
              className='flex items-center gap-1'
            >
              <Icon name='RiInstagram' type='Fill' size={18} />
            </Link>
          </SocialLinkButton>
        )}
      </div>
    </header>
  );
};
