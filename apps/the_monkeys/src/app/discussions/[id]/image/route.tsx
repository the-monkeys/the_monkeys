import { ImageResponse } from 'next/og';

import { API_URL } from '@/constants/api';
import {
  canSnapshotDiscussion,
  fromDiscussion,
} from '@/features/snapshot/adapters/fromDiscussion';
import type { CafeCardData } from '@/features/snapshot/lib/tableTalk';
import { DiscussionCafeCard } from '@/features/snapshot/templates/DiscussionCafeCard';
import { quoteCard } from '@/features/snapshot/templates/QuoteCard';
import { DEFAULT_THEME_ID, getThemeById } from '@/features/snapshot/themes';
import type { SnapshotAuthor } from '@/features/snapshot/types';
import { loadDiscussion } from '@/lib/discussionPageData';
import { SITE_URL } from '@/lib/seo';
import QRCode from 'qrcode';

import regular from '../../../../../public/fonts/dm-sans-400.ttf?inline';
import bold from '../../../../../public/fonts/dm-sans-600.ttf?inline';
import logo from '../../../../../public/logo-brand.svg?inline';
import verifiedBadge from '../../../../../public/snapshot-verified.svg?inline';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

const assetUrls = { logo, verifiedBadge };
const fonts = ([400, 600] as const).map((weight, index) => ({
  name: 'DM Sans',
  data: Uint8Array.from(atob((index ? bold : regular).split(',')[1]), (c) =>
    c.charCodeAt(0)
  ).buffer,
  weight,
  style: 'normal' as const,
}));

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(params.id))
    return new Response('Not found', { status: 404, headers });
  const found = await loadDiscussion(params.id, '');
  if (found.state === 'unavailable')
    return new Response('Temporarily unavailable', { status: 503, headers });
  if (
    found.state !== 'ok' ||
    found.discussion.public_id !== params.id ||
    !canSnapshotDiscussion(found.discussion)
  )
    return new Response('Not found', { status: 404, headers });
  const post = found.discussion;
  const paramsQuery = new URL(request.url).searchParams;
  const variant = paramsQuery.get('variant');
  const snapshot = variant === 'snapshot';
  const handle = post.author_gone ? '' : post.author_username?.trim();
  const authorPromise = (async (): Promise<SnapshotAuthor | undefined> => {
    if (!snapshot || !handle || !API_URL) return undefined;
    try {
      const profile = await fetch(
        `${API_URL.replace(/\/$/, '')}/user/public/${encodeURIComponent(handle)}`,
        { cache: 'no-store', signal: AbortSignal.timeout(5000) }
      );
      if (profile.ok) {
        const user = await profile.json();
        // Verification comes only from the original author's public profile.
        if (user.username === handle)
          return {
            username: handle,
            displayName: `@${handle}`,
            isVerified: user.is_verified === true,
          };
      }
    } catch {
      /* A missing profile keeps the original handle without a badge. */
    }
    return undefined;
  })();
  try {
    const input = fromDiscussion(post, {
      origin: SITE_URL,
      author: await authorPromise,
    });
    if (variant === 'cafe') {
      if (!input.sourceUrl) throw new Error('Missing discussion URL');
      const qr = await QRCode.toString(input.sourceUrl, {
        type: 'svg',
        width: 324,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      const qrUrl = `data:image/svg+xml;base64,${btoa(qr)}`;
      // Check visibility as a guest once. Theme changes need only local artwork.
      if (paramsQuery.get('format') === 'json') {
        const data: CafeCardData = {
          question: post.body.trim().replace(/\s+/g, ' '),
          poll: !!post.poll?.length,
          choices:
            post.poll_multiple || (post.poll?.length ?? 0) > 2
              ? null
              : (post.poll ?? []).map((option) => option.label),
          qr: qrUrl,
        };
        return Response.json(data, { headers });
      }
      return new ImageResponse(
        (
          <DiscussionCafeCard
            input={input}
            logo={assetUrls.logo}
            qr={qrUrl}
            poll={!!post.poll?.length}
          />
        ),
        { width: 1080, height: 660, headers, fonts }
      );
    }
    const size = snapshot
      ? { width: 1080, height: 1080 }
      : { width: 1200, height: 630 };
    const Render = quoteCard.Render;
    return new ImageResponse(
      (
        <Render
          input={input}
          theme={getThemeById(DEFAULT_THEME_ID)}
          accent='#FF5542'
          renderSize={size}
          assetUrls={assetUrls}
        />
      ),
      { ...size, headers, fonts }
    );
  } catch {
    return new Response('Temporarily unavailable', { status: 503, headers });
  }
}
