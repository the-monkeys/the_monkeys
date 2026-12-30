'use client';

import { type ReactNode, useState } from 'react';

import { authenticatedArticleImageUrl } from '@/lib/articleMedia';

export function GridCardCover({
  src,
  children,
}: {
  src?: string;
  children: ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || src === failedSrc) return <>{children}</>;

  return (
    <img
      src={authenticatedArticleImageUrl(src)}
      alt=''
      loading='lazy'
      decoding='async'
      onError={() => setFailedSrc(src)}
      className='absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105'
    />
  );
}
