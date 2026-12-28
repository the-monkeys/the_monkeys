'use client';

import { useContext, useEffect, useState } from 'react';

import Link from 'next/link';

import Icon from '@/components/icon';
import { ContentLabelToggle } from '@/components/moderation/ContentLabelToggle';
import { contentOptionsTriggerClass } from '@/components/moderation/menuStyles';
import { canSnapshotDiscussion } from '@/features/snapshot/adapters/fromDiscussion';
import {
  copyDiscussionSnap,
  fetchDiscussionImage,
} from '@/features/snapshot/lib/discussionClipboard';
import useAuth from '@/hooks/auth/useAuth';
import { discussionPath } from '@/lib/discussionSeo';
import type { Discussion } from '@/services/discussions/discussionsTypes';
import { isSensitive } from '@/services/moderation/moderationTypes';
import { RiQrCodeLine } from '@remixicon/react';
import { QueryClientContext } from '@tanstack/react-query';
import { Button } from '@the-monkeys/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@the-monkeys/ui/atoms/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@the-monkeys/ui/atoms/dropdown-menu';
import { toast } from '@the-monkeys/ui/hooks/use-toast';
import { createPortal } from 'react-dom';

import { DiscussionReportDialog } from './DiscussionReportDialog';

function DiscussionCardMenuContent({
  post,
  canLabel = false,
}: {
  post: Discussion;
  canLabel?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<{ blob: Blob; cafe: boolean }>();
  const fallback = preview?.blob;
  const cafe = preview?.cafe;
  const [previewUrl, setPreviewUrl] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [labelOpen, setLabelOpen] = useState(false);
  const available =
    !isSensitive(post) &&
    !post.content_unavailable &&
    canSnapshotDiscussion(post);
  const path = discussionPath(post.public_id);
  const studioPath = `/snapshot/discussion/${encodeURIComponent(post.public_id)}`;

  useEffect(() => {
    if (!fallback) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(fallback);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [fallback]);

  async function makeImage(card = false) {
    if (busy || !available) return;
    setBusy(true);
    setMessage('');
    try {
      if (card) {
        const blob = await fetchDiscussionImage(`${path}/image?variant=cafe`);
        setPreview({ blob, cafe: true });
        return;
      }
      const result = await copyDiscussionSnap(`${path}/image?variant=snapshot`);
      if (result.copied) {
        setMessage('Discussion image copied.');
        toast({
          title: 'Snap copied',
          description: 'Paste the image into your chat or social post.',
        });
      } else if (result.blob) {
        setPreview({ blob: result.blob, cafe: false });
      }
    } catch {
      setMessage('The discussion image could not be loaded.');
      toast({
        variant: 'error',
        title: card ? 'Unable to create café card' : 'Unable to copy snap',
        description: 'Please try again or open Studio.',
      });
    } finally {
      setBusy(false);
    }
  }

  const file =
    fallback && !cafe
      ? new File([fallback], `discussion-${post.public_id}.png`, {
          type: 'image/png',
        })
      : undefined;
  const canShare =
    typeof navigator !== 'undefined' &&
    file &&
    navigator.canShare?.({ files: [file] });

  return (
    <div className='relative z-10 shrink-0'>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type='button'
            aria-label='Discussion options'
            disabled={busy}
            className={contentOptionsTriggerClass}
          >
            <Icon
              name={busy ? 'RiLoader5' : 'RiMore'}
              size={20}
              className={busy ? 'animate-spin' : ''}
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align='end'
          sideOffset={8}
          collisionPadding={12}
          className='mr-1 w-72 max-w-[calc(100vw_-_1.5rem)] rounded-2xl p-2'
        >
          <DropdownMenuItem
            disabled={!available || busy}
            onSelect={() => {
              void makeImage();
            }}
            className='flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-dm_sans text-sm sm:text-base'
          >
            <Icon name='RiClipboard' size={18} className='shrink-0' />
            <span className='flex-1 text-left'>Copy snap</span>
          </DropdownMenuItem>
          {available && (
            <DropdownMenuItem
              onSelect={() => void makeImage(true)}
              className='flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-dm_sans text-sm sm:text-base'
            >
              <RiQrCodeLine size={18} className='shrink-0' />
              <span className='flex-1 text-left'>Create café card</span>
            </DropdownMenuItem>
          )}
          {available ? (
            <DropdownMenuItem asChild>
              <Link
                href={studioPath}
                className='flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-dm_sans text-sm sm:text-base'
              >
                <Icon name='RiPencil' size={18} className='shrink-0' />
                <span className='flex-1'>Open Studio</span>
                <Icon
                  name='RiArrowRightS'
                  size={16}
                  className='shrink-0 opacity-50'
                />
              </Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => setReportOpen(true)}
            className='flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-dm_sans text-sm sm:text-base'
          >
            <Icon name='RiErrorWarning' size={18} className='shrink-0' />
            <span className='flex-1 text-left'>Report</span>
            <Icon
              name='RiArrowRightS'
              size={16}
              className='shrink-0 opacity-50'
            />
          </DropdownMenuItem>
          {canLabel ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setLabelOpen(true)}
                className='flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-dm_sans text-sm sm:text-base'
              >
                <Icon name='RiErrorWarning' size={18} className='shrink-0' />
                <span>Content rating</span>
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {message ? (
        <p className='sr-only' role='status'>
          {message}
        </p>
      ) : null}
      <Dialog
        open={Boolean(fallback)}
        onOpenChange={(open) => {
          if (!open) setPreview(undefined);
        }}
      >
        <DialogContent
          className={`max-h-[90vh] w-[calc(100vw_-_2rem)] overflow-y-auto rounded-2xl ${cafe ? 'max-w-xl' : 'max-w-md'}`}
        >
          <DialogHeader>
            <DialogTitle>{cafe ? 'Café card' : 'Discussion snap'}</DialogTitle>
            <DialogDescription>
              {cafe
                ? 'Scan to open this discussion on Monkeys. Print at 100% on A4 for ten 90 × 55 mm cards.'
                : 'Image copying is unavailable in this browser. Download the image to share it, or open Studio to customize it.'}
            </DialogDescription>
          </DialogHeader>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={
                cafe
                  ? 'Café card with a QR code for this discussion'
                  : 'Discussion snap preview'
              }
              className='h-auto w-full rounded-xl'
            />
          ) : null}
          <div className='flex flex-col gap-2 sm:flex-row sm:flex-wrap'>
            <Button asChild disabled={!previewUrl}>
              <a
                href={previewUrl || undefined}
                download={`${cafe ? 'cafe-card' : 'discussion'}-${post.public_id}.png`}
              >
                {cafe ? 'Download PNG' : 'Download image'}
              </a>
            </Button>
            {canShare && file ? (
              <Button
                variant='outline'
                onClick={() =>
                  navigator
                    .share({ files: [file], title: 'Monkeys discussion' })
                    .catch(() => {})
                }
              >
                Share image
              </Button>
            ) : null}
            {cafe ? (
              <Button
                variant='outline'
                disabled={!previewUrl}
                onClick={() => window.print()}
              >
                Print 10 on A4
              </Button>
            ) : (
              <Button asChild variant='outline'>
                <Link href={studioPath}>Open Studio</Link>
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {cafe &&
        previewUrl &&
        createPortal(
          <div id='cafe-sheet' className='hidden' aria-hidden='true'>
            <style>{`
            @media print {
              @page { size: A4 portrait; margin: 10mm }
              body > :not(#cafe-sheet) { display: none !important }
              body { margin: 0 !important; padding: 0 !important; background: white }
              #cafe-sheet { display: grid; grid-template-columns: repeat(2,90mm); justify-content: center }
              #cafe-sheet img { width: 90mm; height: 55mm; outline: .15mm solid #999 }
            }
          `}</style>
            {Array.from({ length: 10 }, (_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={previewUrl} alt='' />
            ))}
          </div>,
          document.body
        )}
      <Dialog open={labelOpen} onOpenChange={setLabelOpen}>
        <DialogContent className='w-[calc(100vw_-_2rem)] max-w-lg rounded-2xl'>
          <DialogHeader>
            <DialogTitle>Content rating</DialogTitle>
            <DialogDescription>
              Set the rating for content you own.
            </DialogDescription>
          </DialogHeader>
          {labelOpen && canLabel ? (
            <ContentLabelToggle
              target={{ kind: 'discussion', id: post.public_id }}
              initialMarked={isSensitive(post)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <DiscussionReportDialog
        target={{ kind: 'discussion', id: post.public_id }}
        open={reportOpen}
        onOpenChange={setReportOpen}
      />
    </div>
  );
}

export function DiscussionCardMenu({ post }: { post: Discussion }) {
  const client = useContext(QueryClientContext);
  return client ? (
    <ViewerDiscussionCardMenu post={post} />
  ) : (
    <DiscussionCardMenuContent key={menuContentKey(post)} post={post} />
  );
}

function ViewerDiscussionCardMenu({ post }: { post: Discussion }) {
  const { data: session } = useAuth();
  const viewer = session?.account_id || session?.username || 'anonymous';
  const author =
    !!session?.username &&
    session.username === post.author_username &&
    !post.author_gone;
  return (
    <DiscussionCardMenuContent
      key={`${viewer}:${menuContentKey(post)}`}
      post={post}
      canLabel={author}
    />
  );
}

function menuContentKey(post: Discussion) {
  return `${post.public_id}:${isSensitive(post)}:${!!post.content_unavailable}:${post.content_rating?.revision ?? 0}`;
}
