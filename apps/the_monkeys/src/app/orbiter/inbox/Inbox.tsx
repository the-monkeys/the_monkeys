'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import useAuth from '@/hooks/auth/useAuth';
import api from '@/services/api/axiosInstanceV2';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

type Source = {
  id: string;
  title: string;
  source_url: string;
  revision: number;
  blog_id: string;
  summary_only: boolean;
};
type Page = { items: Source[]; has_more: boolean };
const path = '/orbiter/inbox';
const action =
  'rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold hover:border-brand-orange disabled:opacity-50';

export function Inbox({ editor }: { editor: string }) {
  const auth = useAuth();
  const router = useRouter();
  const authorized = auth.isSuccess && auth.data?.account_id === editor;
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const query = useQuery({
    queryKey: ['orbiter-inbox', editor, page],
    enabled: authorized,
    queryFn: async ({ signal }) =>
      (await api.get<Page>(path, { params: { page }, signal })).data,
    retry: (count, error) =>
      count === 0 &&
      isAxiosError(error) &&
      (!error.response || error.response.status >= 500),
    gcTime: 0,
    refetchInterval: 30000,
  });

  async function link(source: Source, blog_id: string) {
    if (!authorized || saving) return;
    setSaving(true);
    setMessage('');
    try {
      await api.put(path + '/' + source.id, {
        revision: source.revision,
        blog_id,
      });
      router.refresh();
      setMessage(blog_id ? 'Article linked.' : 'Link removed.');
    } catch {
      setMessage(
        'Could not update the link. Check the source revision and your published article ID.'
      );
    } finally {
      await query.refetch();
      setSaving(false);
    }
  }

  if (auth.isPending || (authorized && query.isPending))
    return <p role='status'>Loading inbox…</p>;
  if (!authorized || query.isError || !query.data)
    return (
      <div role='alert'>
        The private inbox is unavailable.{' '}
        {authorized && (
          <button
            type='button'
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className={action}
          >
            Retry
          </button>
        )}
      </div>
    );

  return (
    <>
      <p role='status'>{message}</p>
      {!query.data.items.length && <p>No sources awaiting review.</p>}
      {query.data.items.map((s) => (
        <article
          key={s.id + ':' + s.revision}
          className='mb-3 rounded-2xl border border-border-light bg-white p-5 dark:border-border-dark dark:bg-background-dark'
        >
          <div className='text-xs text-gray-500'>
            Revision {s.revision} ·{' '}
            {s.summary_only
              ? 'Summary only'
              : s.blog_id
                ? 'Linked'
                : 'For review'}
          </div>
          <h2 className='my-2 break-words text-lg font-bold'>{s.title}</h2>
          <a
            target='_blank'
            rel='noopener noreferrer'
            href={s.source_url}
            className='break-all text-sm underline'
          >
            {s.source_url}
          </a>
          {s.blog_id ? (
            <div className='mt-4 flex flex-wrap items-center gap-3'>
              {s.blog_id}
              <button
                type='button'
                disabled={saving}
                className={action}
                onClick={() => link(s, '')}
              >
                Remove link
              </button>
            </div>
          ) : (
            !s.summary_only && (
              <form
                className='mt-4 flex flex-wrap gap-2'
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = String(
                    new FormData(e.currentTarget).get('blog_id')
                  ).trim();
                  if (id) void link(s, id);
                }}
              >
                <input
                  className='min-w-0 rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm'
                  name='blog_id'
                  placeholder='Published article ID'
                  aria-label='Published article ID'
                  required
                />
                <button disabled={saving} className={action}>
                  Link article
                </button>
              </form>
            )
          )}
        </article>
      ))}
      <nav aria-label='Inbox pages' className='flex gap-2'>
        <button
          className={action}
          disabled={saving || page === 0}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>
        <button
          className={action}
          disabled={saving || !query.data.has_more}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </nav>
    </>
  );
}
