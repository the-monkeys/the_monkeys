import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';

import Container from '@/components/layout/Container';
import { queryKeys } from '@/lib/queryKeys';
import { noIndexFollowRobots } from '@/lib/seo';
import { publicProfile } from '@/services/profile/publicProfile';
import { getQueryClient } from '@/utils/get-query-client';
import { HydrationBoundary, dehydrate } from '@tanstack/react-query';

import { legacyPublicArticlePath } from './legacyPublicArticle';
import { loadPublicProfile } from './profileData';
import { buildProfileJsonLd, buildProfileMetadata } from './profileSeo';

interface ProfileLayoutProps {
  children: React.ReactNode;
  params: { username: string };
}

function cleanUsername(raw: string): string {
  try {
    return decodeURIComponent(raw).replace(/^@+/, '');
  } catch {
    return raw.replace(/^@+/, '');
  }
}

export async function generateMetadata({
  params,
}: ProfileLayoutProps): Promise<Metadata> {
  const username = cleanUsername(params.username);
  const profile = await loadPublicProfile(username);
  if (profile === null) {
    const legacyPath = await legacyPublicArticlePath(username);
    if (legacyPath) permanentRedirect(legacyPath);
    return {
      title: { absolute: `@${username} | Monkeys` },
      description: `View @${username} on Monkeys.`,
      robots: noIndexFollowRobots,
    };
  }
  if (profile === undefined) {
    return {
      title: { absolute: 'Profile temporarily unavailable | Monkeys' },
      description: 'This Monkeys profile is temporarily unavailable.',
      robots: noIndexFollowRobots,
    };
  }
  return buildProfileMetadata(profile);
}

export default async function ProfilePageLayout({
  children,
  params,
}: ProfileLayoutProps) {
  let decoded = params.username;
  try {
    decoded = decodeURIComponent(params.username);
  } catch {
    decoded = params.username;
  }

  if (decoded.startsWith('@')) {
    redirect(`/${cleanUsername(params.username)}`);
  }

  const username = cleanUsername(params.username);
  const profile = await loadPublicProfile(username);
  if (profile === null) {
    const legacyPath = await legacyPublicArticlePath(username);
    if (legacyPath) permanentRedirect(legacyPath);
    notFound();
  }
  const jsonLd = profile ? buildProfileJsonLd(profile) : null;
  const queryClient = getQueryClient();
  if (profile) {
    // Enforce the allowlist at the server-to-browser boundary even if the loader changes.
    const { followers, following, ...details } = publicProfile(profile);
    queryClient.setQueryData(queryKeys.profile.byUsername(username), details);
    if (typeof followers === 'number' && typeof following === 'number') {
      queryClient.setQueryData(
        queryKeys.profile.connectionCount(profile.username),
        { followers, following }
      );
    }
  }

  return (
    <Container className='w-full min-w-0 max-w-5xl pb-16 pt-1 sm:pt-3'>
      <article>
        <h1 className='text-2xl hidden font-bold'>{`Profile of @${username}`}</h1>
        <HydrationBoundary state={dehydrate(queryClient)}>
          {children}
        </HydrationBoundary>
      </article>

      {jsonLd && (
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
    </Container>
  );
}
