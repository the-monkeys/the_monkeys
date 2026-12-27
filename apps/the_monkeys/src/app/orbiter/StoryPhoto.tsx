import Image from 'next/image';

import type { Headline } from '@/lib/orbiterHeadlines';

import { photograph } from './photography';

export function StoryPhoto({
  story,
  priority,
  small,
  className,
}: {
  story: Headline;
  priority?: boolean;
  small?: boolean;
  className: string;
}) {
  const { src, alt, credit, attribution } = photograph(story);
  const thumb = src.replace('.webp', '-sm.webp');
  return (
    <picture
      className={
        'block overflow-hidden bg-gray-200 dark:bg-neutral-800 ' + className
      }
    >
      {attribution && !small && (
        <source
          media='(max-width: 480px) and (max-resolution: 1.2dppx)'
          srcSet={thumb}
        />
      )}
      <Image
        src={small && attribution ? thumb : src}
        alt={alt}
        title={attribution ? 'Illustrative photo · ' + credit : credit}
        width={small ? 480 : 1280}
        height={small ? 288 : 768}
        priority={priority}
        referrerPolicy='no-referrer'
        unoptimized
        className='h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02]'
      />
    </picture>
  );
}
