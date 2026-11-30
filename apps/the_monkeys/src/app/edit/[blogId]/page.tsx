'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { PublishBlogDrawer } from '@/components/blog/actions/PublishBlogDrawer';
import { isDocumentTitleBlock } from '@/components/blog/getBlogContent';
import BlogPreview from '@/components/editor/BlogPreview';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { withFirstBlockTitleId } from '@/components/editor/postCanvas/withFirstBlockTitleId';
import { Loader } from '@/components/loader';
import { EditorBlockSkeleton } from '@/components/skeletons/blogSkeleton';
import { WSS_URL_V2 } from '@/constants/api';
import { PostReadiness } from '@/features/content-readiness/PostReadiness';
import useAuth from '@/hooks/auth/useAuth';
import { useDraftPublication } from '@/hooks/blog/useDraftPublication';
import useGetDraftBlogDetail from '@/hooks/blog/useGetDraftBlogDetail';
import { publicationPostSlug } from '@/lib/postUrl';
import { invalidateAfterArticleWrite } from '@/lib/queryFreshness';
import { queryKeys } from '@/lib/queryKeys';
import { useIsImageUploading } from '@/lib/store/useFileUpload';
import axiosInstance from '@/services/api/axiosInstance';
import {
  getPublishedBlog,
  publishBlog,
  scheduleBlog,
} from '@/services/blog/blogApi';
import {
  blogApiError,
  publicationScope,
} from '@/services/blog/blogPublication';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@the-monkeys/ui/hooks/use-toast';
import { OutputData } from '@themonkeys/monkeys-editor';

const Editor = dynamic(() => import('@/components/editor'), {
  ssr: false,
  loading: () => (
    <div className='w-full'>
      <EditorBlockSkeleton />
    </div>
  ),
});

const INITIAL_DATA: OutputData = {
  time: Date.now(),
  blocks: [
    {
      id: 'title',
      type: 'header',
      data: { text: 'Untitled Post', level: 1 },
    },
  ],
};

const EditPage = ({ params }: { params: { blogId: string } }) => {
  const queryClient = useQueryClient();
  const blogId = params.blogId;
  const { data: session } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isNew = searchParams.get('isNew') === 'true';
  const preferredGroupSlug = useRef(searchParams.get('group')?.trim() || '');

  const { blog, isLoading, isError } = useGetDraftBlogDetail(blogId, {
    enabled: !isNew,
  });
  const publication = useDraftPublication({
    draft: blog,
    isNew,
    preferredGroupSlug: preferredGroupSlug.current,
    username: session?.username,
  });
  const publicationScopeRef = useRef(publication.draftScope);
  publicationScopeRef.current = publication.draftScope;
  const isImageUploading = useIsImageUploading();

  // Refs for latest values
  const dataRef = useRef<OutputData | null>(null);
  const accountIdRef = useRef<string | undefined>();
  const blogTopicsRef = useRef<string[]>([]);
  const webSocketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isConnectedRef = useRef(false);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const [blogPublishLoading, setBlogPublishLoading] = useState(false);
  const [blogTopics, setBlogTopics] = useState<string[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [useCookieAuth, setUseCookieAuth] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Connecting...');
  isConnectedRef.current = isConnected;

  const [data, setData] = useState<OutputData | null>(
    isNew ? INITIAL_DATA : null
  );

  useEffect(() => {
    // route change should happen in a dedicated effect to avoid running between renders
    if (!isNew) return;

    // Clean up the URL so that subsequent refreshes perform a regular fetch
    const query = new URLSearchParams(window.location.search);
    query.delete('isNew');
    const suffix = query.toString();
    const newUrl = `${window.location.pathname}${suffix ? `?${suffix}` : ''}${window.location.hash}`;
    window.history.replaceState(
      { ...window.history.state, as: newUrl, url: newUrl },
      '',
      newUrl
    );
  }, [isNew]);

  const accountId = session?.account_id;
  const username = session?.username;

  // Keep refs updated
  useEffect(() => {
    dataRef.current = data;
    accountIdRef.current = accountId;
    blogTopicsRef.current = blogTopics;
  }, [data, accountId, blogTopics]);

  // Get WebSocket token
  useEffect(() => {
    if (!session) return;

    const fetchToken = async () => {
      try {
        const response = await axiosInstance.get('/auth/ws-token');
        setToken(response.data.token);
        setUseCookieAuth(false);
      } catch (error) {
        // Older gateways authenticate the browser's HttpOnly cookie directly.
        // Only an explicitly configured same-host WebSocket may use that path.
        if (
          (error as { response?: { status?: number } })?.response?.status ===
            404 &&
          WSS_URL_V2
        ) {
          try {
            const endpoint = new URL(WSS_URL_V2);
            if (
              (endpoint.protocol === 'ws:' || endpoint.protocol === 'wss:') &&
              endpoint.hostname === window.location.hostname
            ) {
              setToken(null);
              setUseCookieAuth(true);
              return;
            }
          } catch {
            // Missing/relative/invalid configuration retains the existing error UI.
          }
        }
        setUseCookieAuth(false);
        console.error('Failed to get WebSocket token:', error);
        toast({
          variant: 'destructive',
          title: 'Connection Error',
          description:
            'Failed to establish connection. Please refresh the page.',
        });
      }
    };

    fetchToken();

    // Refresh token every 5 minutes
    const tokenRefreshInterval = setInterval(fetchToken, 5 * 60 * 1000);

    return () => {
      clearInterval(tokenRefreshInterval);
    };
  }, [session]);

  // Format data
  const formatData = useCallback(
    (data: OutputData, accountId: string | undefined, blogTopics: string[]) => {
      const blogSlug = publicationPostSlug(data, blogId);

      return {
        owner_account_id: accountId,
        author_list: [accountId],
        content_type: 'monkeys_editor',
        blog: {
          time: data?.time || Date.now(),
          blocks:
            withFirstBlockTitleId(data?.blocks)?.map((block) => ({
              ...block,
              author: [accountId],
              time: Date.now(),
            })) || [],
        },
        tags: blogTopics,
        slug: blogSlug,
        ...publicationScopeRef.current,
      };
    },
    [blogId]
  );

  // WebSocket management
  useEffect(() => {
    if ((!token && !useCookieAuth) || !blogId) return;

    let isMounted = true;
    const MAX_RETRIES = 5;
    let retryCount = 0;

    const connectWebSocket = () => {
      if (!isMounted) return;

      if (webSocketRef.current) {
        webSocketRef.current.close();
      }

      setConnectionStatus('Connecting...');
      const ws = new WebSocket(
        `${WSS_URL_V2}/blog/draft/${encodeURIComponent(blogId)}${token ? `?token=${encodeURIComponent(token)}` : ''}`
      );

      ws.onopen = () => {
        if (!isMounted) return;
        console.log('WebSocket connected \uD83D\uDFE2');
        setIsConnected(true);
        setConnectionStatus('Connected');
        retryCount = 0;

        // Send latest data on reconnect
        if (dataRef.current && publicationScopeRef.current) {
          const formattedData = formatData(
            dataRef.current,
            accountIdRef.current,
            blogTopicsRef.current
          );
          ws.send(JSON.stringify(formattedData));
          setIsSaving(true);
        }
      };

      ws.onmessage = (event) => {
        setIsSaving(false);
        try {
          // The gateway acknowledges persisted content/scope saves with type=success.
          if (JSON.parse(event.data)?.type === 'success') {
            void invalidateAfterArticleWrite(queryClient);
          }
        } catch {
          // Connection, control and unrecognised messages are not write acknowledgements.
        }
      };

      ws.onclose = (event) => {
        if (!isMounted) return;
        console.log('WebSocket closed \uD83D\uDD34', event.code, event.reason);
        setIsConnected(false);
        setIsSaving(false);
        setConnectionStatus('Disconnected');

        if (retryCount < MAX_RETRIES) {
          const delay = Math.min(1000 * 2 ** retryCount, 30000);
          setConnectionStatus(
            `Reconnecting in ${Math.round(delay / 1000)}s...`
          );
          reconnectTimeoutRef.current = setTimeout(() => {
            retryCount++;
            connectWebSocket();
          }, delay);
        } else {
          setConnectionStatus('Connection failed. Please refresh the page.');
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error \u2B55', error);
        ws.close();
      };

      webSocketRef.current = ws;
    };

    connectWebSocket();

    // Handle tab visibility changes
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        !isConnectedRef.current &&
        (token || useCookieAuth)
      ) {
        // Reconnect immediately when tab becomes visible
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
        }
        connectWebSocket();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      if (webSocketRef.current) {
        webSocketRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [token, useCookieAuth, blogId, formatData, queryClient]);

  // Auto-save when data changes
  useEffect(() => {
    if (!data || !isConnected || !publicationScopeRef.current) return;

    const formattedData = formatData(data, accountId, blogTopics);

    try {
      if (webSocketRef.current?.readyState === WebSocket.OPEN) {
        webSocketRef.current.send(JSON.stringify(formattedData));
        setIsSaving(true);
      }
    } catch (error) {
      console.error('Error sending data:', error);
      setIsSaving(false);
    }
  }, [
    data,
    blogTopics,
    isConnected,
    accountId,
    formatData,
    publication.draftScope?.group_slug,
    publication.draftScope?.audience,
  ]);

  // Handle blog publishing
  const handlePublishStep = useCallback(async () => {
    if (!publication.canPublish || !publication.selection) return;
    if (!data || data.blocks.length <= 2) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Post must contain at least 3 content blocks.',
      });
      return;
    }

    if (!isDocumentTitleBlock(data.blocks[0])) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Post should start with title (Heading 1).',
      });
      return;
    }

    const titleBlockCount = data.blocks.filter(
      (block) => block.type === 'title'
    ).length;
    if (titleBlockCount > 1) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Only one title block (Heading 1) is allowed in the post.',
      });
      return;
    }

    setBlogPublishLoading(true);

    try {
      const formatted = formatData(data, accountId, blogTopics);
      const scope = publicationScope(
        publication.selection.group,
        publication.selection.audience
      );
      await publishBlog(blogId, {
        tags: formatted.tags,
        slug: formatted.slug,
        ...scope,
      });

      void invalidateAfterArticleWrite(queryClient);

      let successDescription = 'Your post was published.';
      try {
        const actual = await getPublishedBlog(blogId);
        queryClient.setQueryData(queryKeys.blog.detail(blogId), actual);
        if (actual.group_slug) {
          queryClient.invalidateQueries({
            queryKey: queryKeys.groups.blogs(actual.group_slug),
          });
        }
        if (actual.audience === 'group_only') {
          successDescription = 'Published for group members.';
        }
      } catch {
        // Publishing already succeeded. Read-back only refines local state and copy.
      }

      toast({
        variant: 'success',
        title: 'Post published',
        description: successDescription,
      });

      // Invalidate cache and redirect
      queryClient.invalidateQueries({
        queryKey: queryKeys.blog.drafts.detail(blogId),
      });
      router.push(`/${username}`);
    } catch (error) {
      console.error('Publish error:', error);
      toast({
        variant: 'destructive',
        title: 'Error Publishing Blog',
        description: blogApiError(error),
      });
    } finally {
      setBlogPublishLoading(false);
    }
  }, [
    data,
    accountId,
    blogId,
    blogTopics,
    formatData,
    router,
    username,
    queryClient,
    publication.canPublish,
    publication.selection,
  ]);

  // Initialize editor data
  useEffect(() => {
    if (!isLoading) {
      if (blog && !data) {
        setData(blog.blog || INITIAL_DATA);
        setBlogTopics(blog.tags || []);
      } else if (isNew && !data) {
        // Only a new draft may start with a blank document.
        setData(INITIAL_DATA);
        setBlogTopics([]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blog, isLoading, isError]);

  // Fetch draft blog data on mount
  useEffect(() => {
    queryClient.invalidateQueries({
      queryKey: queryKeys.blog.drafts.detail(blogId),
    });
  }, [blogId, queryClient]);

  // Handle blog scheduling
  const handleScheduleStep = useCallback(
    async (scheduleTime: string, timezone: string) => {
      if (!publication.canPublish || !publication.selection) return;
      if (!data || data.blocks.length <= 2) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: 'Post must contain at least 3 content blocks.',
        });
        return;
      }

      if (!isDocumentTitleBlock(data.blocks[0])) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: 'Post should start with title (Heading 1).',
        });
        return;
      }

      const titleBlockCount = data.blocks.filter(
        (block) => block.type === 'title'
      ).length;
      if (titleBlockCount > 1) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description:
            'Only one title block (Heading 1) is allowed in the post.',
        });
        return;
      }

      setBlogPublishLoading(true);

      try {
        const formatted = formatData(data, accountId, blogTopics);

        // Attempt to save latest changes via WS before scheduling
        if (webSocketRef.current?.readyState === WebSocket.OPEN) {
          webSocketRef.current.send(JSON.stringify(formatted));
        }

        const scope = publicationScope(
          publication.selection.group,
          publication.selection.audience
        );
        const payload = {
          tags: formatted.tags,
          slug: formatted.slug,
          schedule_time: scheduleTime,
          timezone: timezone,
          ...scope,
        };

        await scheduleBlog(blogId, payload);
        void invalidateAfterArticleWrite(queryClient);

        toast({
          variant: 'success',
          title: 'Post scheduled',
          description: 'Your post has been scheduled.',
        });

        // Invalidate cache and redirect
        queryClient.invalidateQueries({
          queryKey: queryKeys.blog.drafts.detail(blogId),
        });
        router.push(`/library?source=scheduled`);
      } catch (error) {
        console.error('Schedule error:', error);
        toast({
          variant: 'destructive',
          title: 'Error Scheduling Blog',
          description: blogApiError(error),
        });
      } finally {
        setBlogPublishLoading(false);
      }
    },
    [
      data,
      accountId,
      blogId,
      blogTopics,
      formatData,
      router,
      queryClient,
      publication.canPublish,
      publication.selection,
    ]
  );

  return (
    <>
      {isLoading ? (
        <div className='w-full'>
          <EditorBlockSkeleton />
        </div>
      ) : (
        <div className='relative min-h-screen'>
          <EditorToolbar
            connected={isConnected}
            saving={isSaving}
            preview={isPreviewMode}
            imageUploading={isImageUploading}
            onViewChange={setIsPreviewMode}
            readinessAction={
              <PostReadiness
                presentation='toolbar'
                document={data}
                topics={blogTopics}
                resourceKey={blogId}
                accountKey={accountId || 'unknown-account'}
                audience={publication.draftScope?.audience}
                groupSlug={publication.groupSlug}
                groupVisibility={publication.selection?.group?.visibility}
                groupResolved={
                  !!publication.selection &&
                  !publication.pending &&
                  !publication.error
                }
                publicationState={
                  blog?.is_draft === false ? 'published' : 'draft'
                }
                authorName={username}
                imagePending={isImageUploading}
              />
            }
            publishAction={
              <PublishBlogDrawer
                blogId={blogId}
                initialMarked={blog?.is_nsfw || blog?.content_rating?.is_nsfw}
                topics={blogTopics}
                setTopics={setBlogTopics}
                data={data}
                setData={setData}
                isPublishing={blogPublishLoading}
                handlePublish={handlePublishStep}
                handleSchedule={handleScheduleStep}
                publication={publication.selection}
                onPublicationChange={publication.change}
                publicationPending={publication.pending}
                publicationError={
                  isError
                    ? 'Could not load this draft. Refresh to try again.'
                    : publication.error
                }
                intendedGroupSlug={publication.groupSlug}
                onRetryGroup={publication.retry}
              />
            }
          />

          <div className='py-3'>
            <Suspense
              fallback={
                <div className='p-6 flex itemx-center'>
                  <Loader size={40} className='text-brand-orange' />
                </div>
              }
            >
              {data && isPreviewMode ? (
                <BlogPreview urlBlogId={blogId} data={data} />
              ) : (
                data && (
                  <Editor data={data} onChange={setData} blogId={blogId} />
                )
              )}
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
};

export default EditPage;
