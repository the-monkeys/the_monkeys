import Image from 'next/image';

import { authenticatedArticleImageUrl } from '@/lib/articleMedia';
import { Blog } from '@/services/blog/blogTypes';
import {
  type RatedContent,
  isSensitive,
} from '@/services/moderation/moderationTypes';
import { purifyHTMLString } from '@/utils/purifyHTML';
import { OutputData } from '@themonkeys/monkeys-editor';
import { twMerge } from 'tailwind-merge';

import placeholderImage from '../../../public/image-placeholder.png';

export const getCardContent = ({ blog }: { blog: Blog }) => {
  const blocks = blog?.blog?.blocks || [];
  const titleContent = blocks[0]?.data?.text;

  let descriptionContent = null;
  let imageContent = null;

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];

    if (
      !descriptionContent &&
      (block.type === 'list' ||
        block.type === 'quote' ||
        block.type === 'paragraph' ||
        block.type === 'header')
    ) {
      descriptionContent =
        block?.data?.text || block?.data?.items?.join(', ') || '';
    }

    if (!imageContent && block.type === 'image') {
      imageContent = block?.data?.file?.url || null;
    }

    if (descriptionContent && imageContent) break;
  }

  if (!descriptionContent) {
    descriptionContent = titleContent;
  }

  return {
    titleContent: purifyHTMLString(titleContent),
    descriptionContent: purifyHTMLString(descriptionContent),
    imageContent,
  };
};

export function isDocumentTitleBlock(block?: {
  type?: string;
  data?: { level?: number };
}): boolean {
  if (!block?.type) return false;
  if (block.type === 'title') return true;
  return block.type === 'header' && block.data?.level === 1;
}

export function withoutPostTitle(data?: OutputData): OutputData | undefined {
  if (!data?.blocks?.length) return data;
  const firstType = data.blocks[0]?.type;
  if (firstType !== 'header' && firstType !== 'title') return data;
  return {
    ...data,
    blocks: data.blocks.slice(1),
  };
}

export const BlogTitle = ({
  title,
  className,
}: {
  title: string;
  className?: string;
}) => {
  return (
    <h2
      className={twMerge(
        className,
        'w-fit font-newsreader capitalize tracking-tight'
      )}
      dangerouslySetInnerHTML={{
        __html: purifyHTMLString(title),
      }}
    />
  );
};

export const BlogHeading = ({
  title,
  className,
}: {
  title: string;
  className?: string;
}) => {
  return (
    <h1
      className={twMerge(
        className,
        'w-fit font-newsreader capitalize tracking-tight'
      )}
      dangerouslySetInnerHTML={{
        __html: purifyHTMLString(title),
      }}
    />
  );
};

export const BlogDescription = ({
  description,
  className,
}: {
  description: string;
  className?: string;
}) => {
  return (
    <p
      className={twMerge(className, 'leading-[1.4]')}
      dangerouslySetInnerHTML={{
        __html: purifyHTMLString(description),
      }}
    />
  );
};

export const BlogImage = ({
  title,
  image,
  onError,
  className,
  priority = true,
  quality = 100,
  sizes,
  content,
}: {
  title: string;
  image: string;
  onError?: () => void;
  className?: string;
  priority?: boolean;
  quality?: number;
  sizes?: string;
  content?: RatedContent;
}) => {
  const sensitive = isSensitive(content);
  return (
    <Image
      src={sensitive ? authenticatedArticleImageUrl(image) : image}
      onError={onError}
      unoptimized={sensitive}
      alt={title}
      height='500'
      width='800'
      className={twMerge('h-full w-full object-contain', className)}
      quality={quality}
      priority={priority}
      sizes={sizes}
    />
  );
};

export const BlogPlaceholderImage = ({
  title,
  className,
  priority = true,
  quality = 100,
  sizes,
}: {
  title: string;
  className?: string;
  priority?: boolean;
  quality?: number;
  sizes?: string;
}) => {
  return (
    <Image
      src={placeholderImage.src}
      alt={title}
      height='500'
      width='800'
      className={twMerge('h-full w-full object-cover object-center', className)}
      quality={quality}
      priority={priority}
      sizes={sizes}
    />
  );
};
