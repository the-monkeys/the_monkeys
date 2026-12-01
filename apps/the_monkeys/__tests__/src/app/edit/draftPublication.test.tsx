import { useEffect } from 'react';

import EditPage from '@/app/edit/[blogId]/page';
import { homepageBlogQuery } from '@/services/blog/homepageApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { toast } from '@the-monkeys/ui/hooks/use-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  search: new URLSearchParams(),
  draft: { blog: undefined as any, isLoading: false, isError: false },
  getGroup: vi.fn(),
  publish: vi.fn(),
  schedule: vi.fn(),
  editorMounts: 0,
  wsUrl: 'ws://unused.invalid' as string | undefined,
  getWsToken: vi.fn(),
  waitForDraft: vi.fn(),
  flushEditor: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => state.search,
  usePathname: () => '/edit/draft1',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/dynamic', () => ({
  default: () => {
    return function EditorHarness({
      data,
      onChange,
      onFlushHandleChange,
    }: any) {
      useEffect(() => {
        state.editorMounts++;
      }, []);
      useEffect(() => {
        onFlushHandleChange?.(() => state.flushEditor(data));
        return () => onFlushHandleChange?.(null);
      }, [data, onFlushHandleChange]);
      return (
        <button
          onClick={() =>
            onChange({
              ...data,
              blocks: [
                ...data.blocks,
                { type: 'paragraph', data: { text: 'Changed' } },
              ],
            })
          }
        >
          Edit content
        </button>
      );
    };
  },
}));
vi.mock('@/features/content-readiness/ReadinessPanel', () => ({
  ReadinessPanel: function ReadinessHarness({
    open,
    state,
    report,
    onOpenChange,
  }: any) {
    return open ? (
      <div role='dialog' aria-label='Publishing readiness'>
        <span>{state}</span>
        <output>{report?.visibility}</output>
        <button type='button' onClick={() => onOpenChange(false)}>
          Close readiness
        </button>
      </div>
    ) : null;
  },
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: { account_id: 'author', username: 'ada' } }),
}));
vi.mock('@/hooks/blog/useGetDraftBlogDetail', () => ({
  default: () => state.draft,
  DRAFT_BLOG_DETAIL_QUERY_KEY: 'draft-blog-detail',
}));
vi.mock('@/hooks/blog/useGetPublishedBlogDetailByBlogId', () => ({
  BLOG_DETAIL_QUERY_KEY: 'blog-detail',
}));
vi.mock('@/lib/store/useFileUpload', () => ({
  useIsImageUploading: () => false,
}));
vi.mock('@/constants/api', () => ({
  get WSS_URL_V2() {
    return state.wsUrl;
  },
  LIVE_URL: undefined,
}));
vi.mock('@/services/api/axiosInstance', () => ({
  default: { get: (...args: any[]) => state.getWsToken(...args) },
}));
vi.mock('@/services/groups/groupsApi', () => ({
  getGroup: (...args: any[]) => state.getGroup(...args),
}));
vi.mock('@/services/blog/blogApi', () => ({
  publishBlog: (...args: any[]) => state.publish(...args),
  scheduleBlog: (...args: any[]) => state.schedule(...args),
  getPublishedBlog: async () => ({}),
  waitForDraftPublication: (...args: any[]) => state.waitForDraft(...args),
}));
vi.mock('@/components/blog/getBlogContent', () => ({
  isDocumentTitleBlock: () => true,
}));
vi.mock('@/components/editor/BlogPreview', () => ({ default: () => null }));
vi.mock('@/components/icon', () => ({ default: () => null }));
vi.mock('@the-monkeys/ui/hooks/use-toast', () => ({ toast: vi.fn() }));
// Exercise editor state and real draft writes; the drawer has separate UI tests.
vi.mock('@/components/blog/actions/PublishBlogDrawer', () => ({
  PublishBlogDrawer: (props: any) => (
    <>
      <button
        onClick={() =>
          props.onPublicationChange?.({ group: null, audience: 'public' })
        }
      >
        Remove group
      </button>
      <button
        onClick={() =>
          props.handlePublish(
            props.publication ?? { group: null, audience: 'public' }
          )
        }
      >
        Submit post
      </button>
      <button
        onClick={() =>
          props.handleSchedule(
            '2026-12-01T10:00:00Z',
            'Asia/Calcutta',
            props.publication ?? { group: null, audience: 'public' }
          )
        }
      >
        Submit schedule
      </button>
    </>
  ),
}));

class DraftSocket {
  static OPEN = 1;
  static instances: DraftSocket[] = [];
  static autoAck = true;
  readyState = 1;
  onopen?: () => void;
  onmessage?: (event: any) => void;
  onclose?: (event: any) => void;
  onerror?: () => void;
  messages: any[] = [];
  constructor(public url: string) {
    DraftSocket.instances.push(this);
  }
  send(value: string) {
    this.messages.push(JSON.parse(value));
    if (DraftSocket.autoAck) {
      queueMicrotask(() =>
        this.onmessage?.({ data: JSON.stringify({ type: 'success' }) })
      );
    }
  }
  close() {}
}
const content = {
  time: 1,
  blocks: [
    { id: 'title', type: 'header', data: { text: 'Private draft', level: 1 } },
    { type: 'paragraph', data: { text: 'One' } },
    { type: 'paragraph', data: { text: 'Two' } },
  ],
};
function mount(
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
  blogId = 'draft1'
) {
  return render(
    <QueryClientProvider client={client}>
      <EditPage params={{ blogId }} />
    </QueryClientProvider>
  );
}
async function openSocket() {
  await waitFor(() => expect(DraftSocket.instances.length).toBeGreaterThan(0));
  const socket = DraftSocket.instances.at(-1)!;
  act(() => socket.onopen?.());
  return socket;
}

describe('group draft publication', () => {
  beforeEach(() => {
    state.search = new URLSearchParams();
    state.draft = { blog: undefined, isLoading: false, isError: false };
    state.getGroup.mockReset().mockResolvedValue({
      group: {
        id: 1,
        slug: 'secret',
        name: 'Secret',
        visibility: 'private',
        status: 'published',
        viewer_member_status: 'active',
      },
    });
    state.publish.mockReset().mockResolvedValue({});
    state.schedule.mockReset().mockResolvedValue({});
    DraftSocket.instances = [];
    DraftSocket.autoAck = true;
    state.waitForDraft.mockReset().mockResolvedValue({});
    state.flushEditor.mockReset().mockImplementation(async (data) => data);
    state.editorMounts = 0;
    state.wsUrl = 'ws://unused.invalid';
    state.getWsToken.mockReset().mockResolvedValue({ data: { token: 'test' } });
    vi.mocked(toast).mockClear();
    vi.stubGlobal('WebSocket', DraftSocket);
    window.history.replaceState(null, '', '/edit/draft1');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(['Submit post', 'Submit schedule'])(
    'waits for the latest save and draft access before %s',
    async (action) => {
      DraftSocket.autoAck = false;
      state.draft = {
        blog: { blog: content, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      let ready!: () => void;
      state.waitForDraft.mockReturnValue(
        new Promise<void>((resolve) => {
          ready = resolve;
        })
      );
      mount();
      const socket = await openSocket();
      const previousWrites = socket.messages.length;
      fireEvent.click(screen.getByText(action));
      const submit = action === 'Submit post' ? state.publish : state.schedule;
      expect(submit).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(socket.messages.length).toBe(previousWrites + 1)
      );
      expect(socket.messages).toHaveLength(previousWrites + 1);
      act(() => socket.onmessage?.({ data: JSON.stringify({ type: 'pong' }) }));
      for (let i = 0; i < previousWrites; i++) {
        act(() =>
          socket.onmessage?.({ data: JSON.stringify({ type: 'success' }) })
        );
      }
      expect(submit).not.toHaveBeenCalled();
      expect(state.waitForDraft).not.toHaveBeenCalled();
      await act(async () =>
        socket.onmessage?.({ data: JSON.stringify({ type: 'success' }) })
      );
      expect(state.waitForDraft).toHaveBeenCalledWith('draft1');
      expect(submit).not.toHaveBeenCalled();
      await act(async () => ready());
      expect(submit).toHaveBeenCalledTimes(1);
    }
  );

  it.each(['Submit post', 'Submit schedule'])(
    'does not %s while offline',
    async (action) => {
      state.draft = {
        blog: { blog: content, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      mount();
      await waitFor(() =>
        expect(DraftSocket.instances.length).toBeGreaterThan(0)
      );
      DraftSocket.instances.at(-1)!.readyState = 3;
      fireEvent.click(screen.getByText(action));
      await waitFor(() =>
        expect(toast).toHaveBeenCalledWith(
          expect.objectContaining({ variant: 'destructive' })
        )
      );
      expect(state.publish).not.toHaveBeenCalled();
      expect(state.schedule).not.toHaveBeenCalled();
    }
  );

  it.each(['disconnect', 'save error', 'access failure'])(
    'preserves the draft without publishing after a %s',
    async (failure) => {
      DraftSocket.autoAck = false;
      state.draft = {
        blog: { blog: content, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      if (failure === 'access failure')
        state.waitForDraft.mockRejectedValue(new Error('Access unavailable'));
      mount();
      const socket = await openSocket();
      fireEvent.click(screen.getByText('Submit post'));
      fireEvent.click(screen.getByText('Submit post'));
      await waitFor(() => expect(state.flushEditor).toHaveBeenCalledOnce());
      await act(async () => {});
      if (failure === 'disconnect')
        act(() => socket.onclose?.({ code: 1006, reason: '' }));
      else if (failure === 'save error')
        act(() =>
          socket.onmessage?.({
            data: JSON.stringify({ type: 'error', message: 'Save failed' }),
          })
        );
      else {
        for (const _ of socket.messages)
          act(() =>
            socket.onmessage?.({ data: JSON.stringify({ type: 'success' }) })
          );
      }
      await waitFor(() =>
        expect(toast).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Error Publishing Blog' })
        )
      );
      expect(state.publish).not.toHaveBeenCalled();
      expect(state.schedule).not.toHaveBeenCalled();
      expect(socket.messages.at(-1).blog.blocks).toHaveLength(
        content.blocks.length
      );
    }
  );

  it('captures debounced text and freezes later edits and reconnect writes until publication completes', async () => {
    state.draft = {
      blog: { blog: content, tags: [], audience: 'public' },
      isLoading: false,
      isError: false,
    };
    const latest = {
      ...content,
      blocks: [
        ...content.blocks,
        { type: 'paragraph', data: { text: 'Just typed before publishing' } },
      ],
    };
    state.flushEditor.mockResolvedValue(latest);
    let ready!: () => void;
    state.waitForDraft.mockReturnValue(
      new Promise<void>((resolve) => {
        ready = resolve;
      })
    );
    mount();
    const socket = await openSocket();
    fireEvent.click(screen.getByText('Submit post'));
    await waitFor(() => expect(state.waitForDraft).toHaveBeenCalled());
    expect(socket.messages.at(-1).blog.blocks.at(-1).data.text).toBe(
      'Just typed before publishing'
    );
    const writes = socket.messages.length;
    fireEvent.click(screen.getByText('Edit content'));
    act(() => socket.onopen?.());
    expect(socket.messages).toHaveLength(writes);
    expect(state.publish).not.toHaveBeenCalled();
    await act(async () => ready());
    expect(state.publish).toHaveBeenCalledOnce();
  });

  it('reconnects after a failed publication when its reconnect timer expired during readiness', async () => {
    state.draft = {
      blog: { blog: content, tags: [], audience: 'public' },
      isLoading: false,
      isError: false,
    };
    let failReadiness!: (error: Error) => void;
    state.waitForDraft.mockReturnValue(
      new Promise<void>((_, reject) => {
        failReadiness = reject;
      })
    );
    mount();
    const first = await openSocket();
    fireEvent.click(screen.getByText('Submit post'));
    await waitFor(() => expect(state.waitForDraft).toHaveBeenCalled());
    vi.useFakeTimers();
    try {
      first.readyState = 3;
      act(() => first.onclose?.({ code: 1006, reason: '' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(DraftSocket.instances).toHaveLength(1);
      await act(async () => failReadiness(new Error('Readiness unavailable')));
      expect(DraftSocket.instances).toHaveLength(2);
      const restored = DraftSocket.instances.at(-1)!;
      act(() => restored.onopen?.());
      expect(restored.messages.at(-1).blog.blocks).toHaveLength(
        content.blocks.length
      );
      expect(state.publish).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['ws', 'wss'])(
    'uses a same-host %s cookie connection only when the token endpoint is missing',
    async (protocol) => {
      state.wsUrl = `${protocol}://${window.location.hostname}:9000/api/v2`;
      state.getWsToken.mockRejectedValue({ response: { status: 404 } });
      mount(undefined, 'draft/one?x=1#two');
      const socket = await openSocket();
      expect(socket.url).toBe(
        `${protocol}://${window.location.hostname}:9000/api/v2/blog/draft/draft%2Fone%3Fx%3D1%23two`
      );
      expect(vi.mocked(toast)).not.toHaveBeenCalled();
    }
  );

  it.each([
    { name: 'cross-host 404', status: 404, url: 'ws://unused.invalid/api/v2' },
    { name: 'same-host 401', status: 401 },
    { name: 'same-host 403', status: 403 },
    { name: 'same-host 500', status: 500 },
    { name: 'network failure', status: undefined },
    { name: 'unconfigured URL', status: 404, url: undefined },
    { name: 'relative URL', status: 404, url: '/api/v2' },
    {
      name: 'HTTP URL',
      status: 404,
      url: `http://${window.location.hostname}/api/v2`,
    },
  ])('refuses cookie fallback for $name', async (example) => {
    state.wsUrl =
      'url' in example
        ? example.url
        : `ws://${window.location.hostname}:9000/api/v2`;
    state.getWsToken.mockRejectedValue({
      response: { status: example.status },
    });
    mount();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Connection Error',
          variant: 'destructive',
        })
      )
    );
    expect(DraftSocket.instances).toHaveLength(0);
  });

  it('keeps successful cross-host token connections and encodes ID and token separately', async () => {
    state.wsUrl = 'wss://unused.invalid/api/v2';
    state.getWsToken.mockResolvedValue({ data: { token: 'a+b/c?d=e&f# g' } });
    mount(undefined, 'draft/one?x=1#two');
    const socket = await openSocket();
    expect(socket.url).toBe(
      'wss://unused.invalid/api/v2/blog/draft/draft%2Fone%3Fx%3D1%23two?token=a%2Bb%2Fc%3Fd%3De%26f%23%20g'
    );
  });

  it('retains cookie authentication on timed and visibility reconnects', async () => {
    state.wsUrl = `ws://${window.location.hostname}:9000/api/v2`;
    state.getWsToken.mockRejectedValue({ response: { status: 404 } });
    state.draft = {
      blog: { blog: content, tags: [], audience: 'public' },
      isLoading: false,
      isError: false,
    };
    mount();
    const first = await openSocket();
    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('visible');
    vi.useFakeTimers();
    try {
      act(() => first.onclose?.({ code: 1006, reason: '' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(DraftSocket.instances).toHaveLength(2);
      const second = DraftSocket.instances[1];
      expect(second.url).toBe(first.url);
      act(() => second.onopen?.());
      expect(second.messages.at(-1)).toMatchObject({
        audience: 'public',
        group_slug: '',
      });
      act(() => second.onclose?.({ code: 1006, reason: '' }));
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      expect(DraftSocket.instances).toHaveLength(3);
      expect(DraftSocket.instances[2].url).toBe(first.url);
    } finally {
      vi.useRealTimers();
      visibility.mockRestore();
    }
  });

  it.each(['Submit post', 'Submit schedule'])(
    'retains autosave and %s through a cookie connection',
    async (action) => {
      state.wsUrl = `ws://${window.location.hostname}:9000/api/v2`;
      state.getWsToken.mockRejectedValue({ response: { status: 404 } });
      state.draft = {
        blog: { blog: content, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      mount();
      const socket = await openSocket();
      expect(socket.messages.at(-1)).toMatchObject({
        audience: 'public',
        group_slug: '',
      });
      const writes = socket.messages.length;
      fireEvent.click(screen.getByText('Edit content'));
      await waitFor(() =>
        expect(socket.messages.length).toBeGreaterThan(writes)
      );
      fireEvent.click(screen.getByText(action));
      const submit = action === 'Submit post' ? state.publish : state.schedule;
      await waitFor(() =>
        expect(submit).toHaveBeenCalledWith(
          'draft1',
          expect.objectContaining({ tags: [] })
        )
      );
    }
  );

  it.each(['Submit post', 'Submit schedule'])(
    'retains Hindi text and the existing article ID when using %s',
    async (action) => {
      const document = {
        ...content,
        blocks: content.blocks.map((block, index) =>
          index === 0
            ? { ...block, data: { ...block.data, text: 'भारत में तकनीक' } }
            : block
        ),
      };
      const original = JSON.stringify(document);
      state.draft = {
        blog: { blog: document, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      mount();
      await openSocket();
      fireEvent.click(screen.getByText(action));
      const submit = action === 'Submit post' ? state.publish : state.schedule;
      await waitFor(() =>
        expect(submit).toHaveBeenCalledWith(
          'draft1',
          expect.objectContaining({ slug: 'भारत-में-तकनीक-draft1', tags: [] })
        )
      );
      expect(submit.mock.calls.at(-1)![1].group_slug).toBeUndefined();
      expect(JSON.stringify(document)).toBe(original);
    }
  );

  it('opens and closes readiness without recreating the editor or saving/publishing the draft', async () => {
    state.draft = {
      blog: { blog: content, tags: [], audience: 'public' },
      isLoading: false,
      isError: false,
    };
    mount();
    const socket = await openSocket();
    const writes = socket.messages.length;
    const mounts = state.editorMounts;
    fireEvent.click(
      screen.getByRole('button', { name: 'Publishing readiness' })
    );
    await screen.findByRole('dialog', { name: 'Publishing readiness' });
    fireEvent.click(screen.getByRole('button', { name: 'Close readiness' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(state.editorMounts).toBe(mounts);
    expect(socket.messages).toHaveLength(writes);
    expect(state.publish).not.toHaveBeenCalled();
    expect(state.schedule).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit content' }));
    await waitFor(() => expect(socket.messages.length).toBeGreaterThan(writes));
  });

  it('keeps public-audience group drafts unknown while the enclosing group is unresolved', async () => {
    state.getGroup.mockReturnValue(new Promise(() => {}));
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'public',
      },
      isLoading: false,
      isError: false,
    };
    mount();
    await openSocket();
    fireEvent.click(
      screen.getByRole('button', { name: 'Publishing readiness' })
    );
    await waitFor(() =>
      expect(screen.getByRole('dialog').textContent).toContain('unknown')
    );
    expect(state.publish).not.toHaveBeenCalled();
  });

  it('keeps group intent in the refresh URL and every new-draft write', async () => {
    state.search = new URLSearchParams('isNew=true&group=secret');
    window.history.replaceState(
      null,
      '',
      '/edit/draft1?isNew=true&group=secret'
    );
    mount();
    const socket = await openSocket();
    expect(new URLSearchParams(window.location.search).get('group')).toBe(
      'secret'
    );
    fireEvent.click(screen.getByText('Edit content'));
    await waitFor(() => expect(socket.messages.length).toBeGreaterThan(1));
    for (const payload of socket.messages)
      expect(payload).toMatchObject({
        group_slug: 'secret',
        audience: 'group_only',
      });
  });

  it('hydrates saved scope before autosave and retains it on reconnect', async () => {
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'group_only',
      },
      isLoading: false,
      isError: false,
    };
    mount();
    const socket = await openSocket();
    expect(socket.messages.at(-1)).toMatchObject({
      group_slug: 'secret',
      audience: 'group_only',
    });
    socket.messages = [];
    act(() => socket.onopen?.());
    expect(socket.messages.at(-1)).toMatchObject({
      group_slug: 'secret',
      audience: 'group_only',
    });
    fireEvent.click(screen.getByText('Remove group'));
    await waitFor(() =>
      expect(socket.messages.at(-1)).toMatchObject({
        group_slug: '',
        audience: 'public',
      })
    );
  });

  it('restores an explicit removal even if an old group query remains', async () => {
    state.search = new URLSearchParams('group=secret');
    state.draft = {
      blog: { blog: content, tags: [], group_slug: '', audience: 'public' },
      isLoading: false,
      isError: false,
    };
    mount();
    const socket = await openSocket();
    expect(socket.messages.at(-1)).toMatchObject({
      group_slug: '',
      audience: 'public',
    });
  });

  it('keeps legacy drafts public without attaching a group', async () => {
    state.draft = {
      blog: { blog: content, tags: [] },
      isLoading: false,
      isError: false,
    };
    mount();
    const socket = await openSocket();
    expect(socket.messages.at(-1)).toMatchObject({
      group_slug: '',
      audience: 'public',
    });
  });

  it('cannot publish or schedule while the intended group is unresolved', async () => {
    state.getGroup.mockReturnValue(new Promise(() => {}));
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'group_only',
      },
      isLoading: false,
      isError: false,
    };
    mount();
    await openSocket();
    fireEvent.click(screen.getByText('Submit post'));
    fireEvent.click(screen.getByText('Submit schedule'));
    expect(state.publish).not.toHaveBeenCalled();
    expect(state.schedule).not.toHaveBeenCalled();
  });

  it('resolves the exact saved group and publishes its scope without listing memberships', async () => {
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'group_only',
      },
      isLoading: false,
      isError: false,
    };
    mount();
    await openSocket();
    await waitFor(() => expect(state.getGroup).toHaveBeenCalledWith('secret'));
    fireEvent.click(screen.getByText('Submit post'));
    await waitFor(() =>
      expect(state.publish).toHaveBeenCalledWith(
        'draft1',
        expect.objectContaining({
          group_slug: 'secret',
          audience: 'group_only',
        })
      )
    );
  });

  it.each(['pending', 'left', 'removed', 'banned', ''])(
    'refuses an organizer without active membership (%s)',
    async (status) => {
      state.getGroup.mockResolvedValue({
        group: {
          id: 1,
          slug: 'secret',
          name: 'Secret',
          visibility: 'public',
          status: 'published',
          viewer_role: 'organizer',
          viewer_member_status: status,
        },
      });
      state.draft = {
        blog: {
          blog: content,
          tags: [],
          group_slug: 'secret',
          audience: 'group_only',
        },
        isLoading: false,
        isError: false,
      };
      mount();
      await openSocket();
      await waitFor(() => expect(state.getGroup).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Submit post'));
      fireEvent.click(screen.getByText('Submit schedule'));
      expect(state.publish).not.toHaveBeenCalled();
      expect(state.schedule).not.toHaveBeenCalled();
    }
  );

  it('retains scope after a failed lookup until the author explicitly removes it', async () => {
    state.getGroup.mockRejectedValue(new Error('offline'));
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'group_only',
      },
      isLoading: false,
      isError: false,
    };
    mount();
    const socket = await openSocket();
    await waitFor(() => expect(state.getGroup).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Submit post'));
    expect(state.publish).not.toHaveBeenCalled();
    expect(socket.messages.at(-1)).toMatchObject({
      group_slug: 'secret',
      audience: 'group_only',
    });
    fireEvent.click(screen.getByText('Remove group'));
    await waitFor(() =>
      expect(socket.messages.at(-1)).toMatchObject({
        group_slug: '',
        audience: 'public',
      })
    );
    fireEvent.click(screen.getByText('Submit post'));
    await waitFor(() =>
      expect(state.publish).toHaveBeenCalledWith(
        'draft1',
        expect.objectContaining({ tags: [] })
      )
    );
    expect(state.publish.mock.calls.at(-1)![1].group_slug).toBeUndefined();
  });

  it('does not overwrite a draft when its scope could not be loaded', async () => {
    state.draft = { blog: undefined, isLoading: false, isError: true };
    mount();
    const socket = await openSocket();
    expect(socket.messages).toEqual([]);
  });

  it.each(['Submit post', 'Submit schedule'])(
    'refreshes homepage queries only after successful %s',
    async (action) => {
      const qc = new QueryClient();
      const key = homepageBlogQuery().queryKey;
      qc.setQueryData(key, { blogs: [] });
      qc.setQueryData(['meta-feed-blogs', 12], { blogs: ['ordinary'] });
      state.draft = {
        blog: { blog: content, tags: [], audience: 'public' },
        isLoading: false,
        isError: false,
      };
      mount(qc);
      await openSocket();
      qc.setQueryData(key, { blogs: [] });
      expect(qc.getQueryState(key)?.isInvalidated).toBe(false);
      fireEvent.click(screen.getByText(action));
      await waitFor(() =>
        expect(qc.getQueryState(key)?.isInvalidated).toBe(true)
      );
      expect(qc.getQueryState(['meta-feed-blogs', 12])?.isInvalidated).toBe(
        false
      );
    }
  );

  it('refreshes homepage eligibility after confirmed content/scope saves, but not sends or error messages', async () => {
    DraftSocket.autoAck = false;
    const qc = new QueryClient();
    const key = homepageBlogQuery().queryKey;
    qc.setQueryData(key, { blogs: [] });
    state.draft = {
      blog: {
        blog: content,
        tags: [],
        group_slug: 'secret',
        audience: 'group_only',
      },
      isLoading: false,
      isError: false,
    };
    mount(qc);
    const socket = await openSocket();
    fireEvent.click(screen.getByText('Remove group'));
    await waitFor(() =>
      expect(socket.messages.at(-1)).toMatchObject({
        audience: 'public',
        group_slug: '',
      })
    );
    expect(qc.getQueryState(key)?.isInvalidated).toBe(false);
    act(() => socket.onmessage?.({ data: JSON.stringify({ type: 'pong' }) }));
    expect(qc.getQueryState(key)?.isInvalidated).toBe(false);
    act(() =>
      socket.onmessage?.({ data: JSON.stringify({ type: 'success' }) })
    );
    await waitFor(() =>
      expect(qc.getQueryState(key)?.isInvalidated).toBe(true)
    );
  });
});
