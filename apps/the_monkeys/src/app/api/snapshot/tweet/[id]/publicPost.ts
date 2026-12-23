import type { TweetSyndication } from '@/features/snapshot/types/tweetSyndication';
import { type DefaultTreeAdapterTypes, parseFragment } from 'parse5';

type Node = DefaultTreeAdapterTypes.ChildNode;

// Read the public quotation only. Never render vendor markup or load its resources.
function text(node: Node): string {
  if ('value' in node) return node.value;
  if (!('tagName' in node)) return '';
  if (node.tagName === 'br') return '\n';
  return ['p', 'a', 'span'].includes(node.tagName)
    ? node.childNodes.map(text).join('')
    : '';
}

export function publicPost(data: unknown, id: string): TweetSyndication | null {
  if (!data || typeof data !== 'object') return null;
  const { url, author_url, author_name, html } = data as Record<
    string,
    unknown
  >;
  if (
    typeof url !== 'string' ||
    typeof author_url !== 'string' ||
    typeof author_name !== 'string' ||
    !author_name.trim() ||
    typeof html !== 'string' ||
    html.length > 100_000
  )
    return null;

  const handle = /^https:\/\/(?:x|twitter)\.com\/(\w{1,15})\/?$/i.exec(
    author_url
  )?.[1];
  const status =
    /^https:\/\/(?:x|twitter)\.com\/(\w+)\/status\/(\d+)\/?$/i.exec(url);
  if (
    !handle ||
    status?.[2] !== id ||
    status[1].toLowerCase() !== handle.toLowerCase()
  )
    return null;

  const quote = parseFragment(html).childNodes.find(
    (n) => n.nodeName === 'blockquote'
  );
  if (!quote || !('childNodes' in quote)) return null;
  const paragraph = quote.childNodes.find((n) => n.nodeName === 'p');
  const date = quote.childNodes.find(
    (n) =>
      n.nodeName === 'a' &&
      'attrs' in n &&
      n.attrs.some((a) => a.name === 'href' && a.value.split('?')[0] === url)
  );
  const body = paragraph && text(paragraph).trim();
  if (!body) return null;

  return {
    source: 'oembed',
    id_str: id,
    text: body,
    created_at: date ? text(date).trim() : '',
    user: {
      name: author_name,
      screen_name: handle,
      profile_image_url_https: '',
    },
  };
}
