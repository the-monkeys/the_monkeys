import { NextRequest } from 'next/server';

import { publicPost } from './publicPost';

export const dynamic = 'force-dynamic';

const syndicationToken = (id: string): string =>
  ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');

const lookup = (url: URL) =>
  fetch(url.toString(), {
    headers: { 'User-Agent': 'MonkeysSnapshot/1.0 (+https://monkeys.com.co)' },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });

const unavailable = (status: number) =>
  Response.json(
    {
      error:
        'Could not load this public X post. Check the link or try again later.',
    },
    { status: status === 404 ? 404 : 502 }
  );

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const id = params.id;
  if (!id || !/^\d{5,20}$/.test(id)) {
    return Response.json({ error: 'Invalid tweet id' }, { status: 400 });
  }

  const url = new URL('https://cdn.syndication.twimg.com/tweet-result');
  url.searchParams.set('id', id);
  url.searchParams.set('lang', 'en');
  url.searchParams.set('token', syndicationToken(id));
  url.searchParams.set('tpz', '1');
  const headers = { 'Cache-Control': 'private, max-age=300' };

  try {
    const res = await lookup(url);
    if (res.status === 403) {
      const embed = new URL('https://publish.x.com/oembed');
      embed.searchParams.set('url', 'https://x.com/i/status/' + id);
      embed.searchParams.set('omit_script', '1');
      embed.searchParams.set('hide_thread', '1');
      const response = await lookup(embed);
      if (!response.ok) return unavailable(response.status);
      const post = publicPost(await response.json(), id);
      return post ? Response.json(post, { headers }) : unavailable(502);
    }
    if (!res.ok) return unavailable(res.status);
    const raw = await res.json();
    if (!raw.user || raw.id_str !== id) return unavailable(404);
    const data = {
      ...raw,
      text: raw.text ?? raw.full_text ?? '',
      favorite_count: raw.favorite_count ?? raw.favorites_count,
      retweet_count: raw.retweet_count ?? raw.retweets_count,
      reply_count: raw.reply_count ?? raw.replies_count,
      views_count: raw.views_count ?? raw.view_count,
    };
    return Response.json(data, { headers });
  } catch {
    return unavailable(502);
  }
}
