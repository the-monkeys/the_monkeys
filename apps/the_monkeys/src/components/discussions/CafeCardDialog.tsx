import { useEffect, useState } from 'react';

import { BlogShareDialog } from '@/components/blog/actions/BlogShareDialog';
import { baseUrl } from '@/constants/baseUrl';
import { copyDiscussionPng } from '@/features/snapshot/lib/discussionClipboard';
import { renderCafeCard } from '@/features/snapshot/lib/renderCafeCard';
import {
  CafeCardData,
  cafeThemes,
  chooseTheme,
} from '@/features/snapshot/lib/tableTalk';
import { discussionPath } from '@/lib/discussionSeo';
import {
  RiDownloadLine,
  RiFileCopyLine,
  RiMoreLine,
  RiShareForwardLine,
} from '@remixicon/react';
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
  DropdownMenuTrigger,
} from '@the-monkeys/ui/atoms/dropdown-menu';
import { createPortal } from 'react-dom';

export default function CafeCardDialog({
  id,
  data,
  onClose,
}: {
  id: string;
  data: CafeCardData;
  onClose: () => void;
}) {
  const automatic = chooseTheme(
    data.question + ' ' + (data.choices || []).join(' or ')
  );
  const [selection, setSelection] = useState('');
  const theme = cafeThemes.find((t) => t.id === selection) ?? automatic;
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const link = baseUrl + discussionPath(id);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    renderCafeCard(data, theme)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({
          file: new File([blob], `cafe-card-${id}.png`, { type: 'image/png' }),
          url,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, id, theme]);

  const share = image && { files: [image.file], text: link };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className='max-h-[94dvh] w-[calc(100vw_-_1.5rem)] max-w-2xl overflow-y-auto rounded-2xl p-3 sm:p-6'>
        <DialogHeader className='min-w-0 text-left'>
          <DialogTitle className='pr-7'>Café card</DialogTitle>
          <DialogDescription className='sr-only'>
            Choose an illustration to share this discussion with its QR code.
          </DialogDescription>
        </DialogHeader>
        <label className='flex min-w-0 items-center justify-between gap-2 text-sm font-medium'>
          Theme
          <select
            className='h-10 min-w-0 rounded-lg border border-current/20 bg-transparent px-2 dark:[color-scheme:dark]'
            value={selection}
            onChange={(event) => {
              const value = event.target.value;
              if ((value || automatic.id) !== theme.id) {
                setImage(undefined);
                setNotice('');
                setFailed(false);
              }
              setSelection(value);
            }}
          >
            <option value=''>Auto · {automatic.name}</option>
            {cafeThemes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className='h-auto w-full min-w-0 rounded-xl border border-black/10'
              src={image.url}
              alt={`Café card with a QR code for this discussion. ${data.question}`}
            />
            <div className='grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]'>
              <Button
                variant='outline'
                className='h-11 gap-2'
                onClick={async () => {
                  const result = await copyDiscussionPng(
                    Promise.resolve(image.file)
                  );
                  setNotice(
                    result.copied
                      ? 'Image copied.'
                      : 'Clipboard unavailable. Download the PNG to share it.'
                  );
                }}
              >
                <RiFileCopyLine size={17} /> Copy image
              </Button>
              <Button asChild variant='outline' className='h-11 gap-2'>
                <a href={image.url} download={image.file.name}>
                  <RiDownloadLine size={17} /> Download PNG
                </a>
              </Button>
              {share &&
              typeof navigator.share === 'function' &&
              navigator.canShare?.(share) ? (
                <Button
                  variant='brand'
                  className='h-11 gap-2'
                  onClick={() =>
                    navigator.share(share).catch((error) => {
                      if (error.name !== 'AbortError')
                        setNotice(
                          'Sharing unavailable. Copy or download the image.'
                        );
                    })
                  }
                >
                  <RiShareForwardLine size={18} /> Share
                </Button>
              ) : (
                <BlogShareDialog
                  blogURL={link}
                  triggerTitle='Share link'
                  triggerLabel='Share link'
                  dialogTitle='Share discussion link'
                  copiedTitle='Discussion link copied'
                  copiedDescription='Paste it into a message.'
                  triggerClassName='h-11 gap-2 rounded-md bg-brand-orange px-3 text-sm font-medium text-white opacity-100'
                />
              )}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant='outline'
                    className='h-11 px-3'
                    aria-label='More card actions'
                  >
                    <RiMoreLine size={20} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end'>
                  <DropdownMenuItem onSelect={() => window.print()}>
                    Print 10 on A4
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {notice && (
              <p role='status' className='text-sm'>
                {notice}
              </p>
            )}
            {createPortal(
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
                  <img key={i} src={image.url} alt='' />
                ))}
              </div>,
              document.body
            )}
          </>
        ) : (
          <p
            role='status'
            className='grid aspect-[18/11] min-w-0 place-items-center text-sm'
          >
            {failed
              ? 'Could not draw this card. Try another theme.'
              : 'Preparing your card…'}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
