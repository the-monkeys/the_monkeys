import ExploreTopicsPage from '@/app/topics/explore/page';
import { fetchPublicTopicPage } from '@/lib/publicTopicPage';
import { fetchTopicCatalog } from '@/lib/topicCatalog';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/topicCatalog', async (original) => ({
  ...(await original<typeof import('@/lib/topicCatalog')>()),
  fetchTopicCatalog: vi.fn(async () => ({
    category: {
      General: { Topics: ['model', 'Empty topic'] },
      Technology: { Topics: ['Go'] },
    },
  })),
}));
vi.mock('@/lib/publicTopicPage', async (original) => ({
  ...(await original<typeof import('@/lib/publicTopicPage')>()),
  fetchPublicTopicPage: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ isSuccess: false }),
}));
vi.mock('@/hooks/user/useUser', () => ({ default: () => ({}) }));
vi.mock('@/hooks/user/usetGetAllCategories', () => ({
  default: () => ({ isLoading: false }),
}));
vi.mock('@/app/topics/explore/components/AddTopicDialog', () => ({
  AddTopicForm: () => null,
}));
const article = (
  id: string,
  slug?: string,
  label?: string,
  category = 'Technology'
) => ({
  blog_id: id,
  title: id,
  tags: ['model'],
  ...(slug
    ? {
        topic_senses: [
          {
            id: slug,
            slug,
            label,
            category,
            topic_id: 12,
            topic_label: 'model',
          },
        ],
      }
    : {}),
});
const examples = () => [
  article('neural-networks', 'ai-models', 'AI models'),
  article('runway', 'fashion-models', 'Fashion models', 'Fashion'),
  article('uncertain'),
];
async function open(rows: unknown[] = examples()) {
  vi.mocked(fetchPublicTopicPage).mockResolvedValue({ posts: rows } as never);
  return render(await ExploreTopicsPage({ searchParams: {} }));
}
afterEach(() => {
  cleanup();
  vi.mocked(fetchPublicTopicPage).mockReset();
});
describe('meaning discovery from the existing topic explorer', () => {
  it('searching model offers populated AI and fashion destinations and keeps the original topic and data', async () => {
    const rows = examples(),
      before = JSON.stringify(rows),
      view = await open(rows);
    expect(
      view.queryByRole('heading', { name: 'Choose a meaning' })
    ).toBeNull();
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'model' },
    });
    expect(
      view.getByRole('link', { name: /^AI models/ }).getAttribute('href')
    ).toBe('/topics/model?sense=ai-models');
    expect(
      view.getByRole('link', { name: /^Fashion models/ }).getAttribute('href')
    ).toBe('/topics/model?sense=fashion-models');
    expect(view.getByRole('link', { name: 'model' }).getAttribute('href')).toBe(
      '/topics/model'
    );
    expect(view.queryByRole('link', { name: 'Empty topic' })).toBeNull();
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('qualified searches find meanings without renaming the author tag and clearing restores the default view', async () => {
    const view = await open();
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'fashion models' },
    });
    expect(view.getByRole('link', { name: /^Fashion models/ })).toBeTruthy();
    expect(view.queryByRole('link', { name: /^AI models/ })).toBeNull();
    expect(view.getByRole('link', { name: 'model' })).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: 'Clear topic search' }));
    expect(
      view.queryByRole('heading', { name: 'Choose a meaning' })
    ).toBeNull();
    expect(
      (
        view.getByRole('searchbox', {
          name: 'Find a topic',
        }) as HTMLInputElement
      ).value
    ).toBe('');
  });
  it('never shows private, draft or absent meanings', async () => {
    const view = await open([
      article('neural', 'ai-models', 'AI models'),
      {
        ...article('private', 'fashion-models', 'Fashion models', 'Fashion'),
        audience: 'group_only',
      },
      { ...article('draft', 'draft-models', 'Draft models'), is_draft: true },
    ]);
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'model' },
    });
    expect(view.getByRole('link', { name: /^AI models/ })).toBeTruthy();
    expect(view.queryByRole('link', { name: /^Fashion models/ })).toBeNull();
    expect(view.queryByRole('link', { name: /^Draft models/ })).toBeNull();
  });
  it('retains literal search with absent or malformed optional metadata', async () => {
    const view = await open([
      article('literal'),
      { ...article('malformed'), topic_senses: [{ slug: 'forged' }] },
    ]);
    fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
      target: { value: 'model' },
    });
    expect(view.getByRole('link', { name: 'model' })).toBeTruthy();
    expect(
      view.queryByRole('heading', { name: 'Choose a meaning' })
    ).toBeNull();
  });
});

it('keeps a matching literal topic beyond six results visible when searching an already mounted category', async () => {
  const early = [
    'Model notes one',
    'Model notes two',
    'Model notes three',
    'Model notes four',
    'Model notes five',
    'Model notes six',
  ];
  vi.mocked(fetchTopicCatalog).mockResolvedValueOnce({
    category: { General: { Topics: [...early, 'model'] } },
  });
  const view = await open([
    ...early.map((tag) => ({ ...article(tag), tags: [tag] })),
    ...examples(),
  ]);
  fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
    target: { value: 'model' },
  });
  expect(view.getByRole('link', { name: 'model' }).getAttribute('href')).toBe(
    '/topics/model'
  );
});
it('does not resurrect a previous alphabet selection when the search changes', async () => {
  vi.mocked(fetchTopicCatalog).mockResolvedValueOnce({
    category: {
      General: { Topics: ['model'] },
      Technology: { Topics: ['Data model'] },
    },
  });
  const view = await open([
    ...examples(),
    { ...article('data'), tags: ['Data model'] },
  ]);
  fireEvent.click(view.getByRole('button', { name: 'T' }));
  fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
    target: { value: 'fashion' },
  });
  expect(view.getByRole('link', { name: /^Fashion models/ })).toBeTruthy();
  fireEvent.change(view.getByRole('searchbox', { name: 'Find a topic' }), {
    target: { value: 'model' },
  });
  expect(
    view.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')
  ).toBe('true');
  expect(view.getByRole('link', { name: /^AI models/ })).toBeTruthy();
  expect(view.getByRole('link', { name: /^Fashion models/ })).toBeTruthy();
});
