import { useState } from 'react';

import Image from 'next/image';

import { isPublicContentSafe } from '@/lib/publicContentSafety';
import type { SearchBlogHit } from '@/services/search/searchTypes';

export function SearchPostImage({
  hit,
  compact = false,
}: {
  hit: SearchBlogHit;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const src = hit.first_image;
  if (
    !src?.startsWith(`/api/v2/storage/posts/${hit.blog_id}/`) ||
    src === failed ||
    !isPublicContentSafe(hit)
  )
    return null;

  return (
    <span
      className={`pointer-events-none relative shrink-0 overflow-hidden ${compact ? 'size-10 rounded-md' : 'w-[30%] max-w-48'}`}
    >
      <Image
        alt=''
        src={src}
        unoptimized
        fill
        loading='lazy'
        onError={() => setFailed(src)}
        className='object-cover'
      />
    </span>
  );
}
