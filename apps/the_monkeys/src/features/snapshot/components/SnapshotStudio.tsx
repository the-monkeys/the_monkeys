'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  CopyImageButton,
  copyBlobToClipboard,
} from '@/components/CopyImageButton';
import { StudioMobileExportIcons } from '@/components/StudioMobileExportIcons';
import {
  StudioPreviewSticky,
  studioPreviewFitClass,
} from '@/components/StudioPreviewSticky';
import { cn } from '@/lib/utils';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@the-monkeys/ui/atoms/accordion';

import { useDataUrlImage } from '../hooks/useDataUrlImage';
import { useExport } from '../hooks/useExport';
import { useSnapshotState } from '../hooks/useSnapshotState';
import { fitPreviewScale } from '../lib/fitPreviewScale';
import { inlineImagesForExport } from '../lib/inlineImagesForExport';
import { parseTweetId } from '../lib/parseTweetUrl';
import { punchOverlayVideoHole } from '../lib/punchOverlayVideoHole';
import { getTweetDownloadVideoVariant } from '../lib/tweetMedia';
import { getTemplateById } from '../registry';
import { SnapshotExportOptions, SnapshotInput } from '../types';
import {
  DEFAULT_TWEET_SCREENSHOT_OPTIONS,
  TWEET_ASPECT_DIMENSIONS,
  TweetScreenshotOptions,
} from '../types/tweetScreenshotOptions';
import { TweetScreenshotPreviewHandle } from '../types/tweetScreenshotPreview';
import { TweetSyndication } from '../types/tweetSyndication';
import { AccentColorPicker } from './AccentColorPicker';
import { BackgroundPicker } from './BackgroundPicker';
import { DownloadButton } from './DownloadButton';
import { OptionsPanel } from './OptionsPanel';
import { SnapshotPreview } from './SnapshotPreview';
import { TemplatePicker } from './TemplatePicker';
import { ThemePicker } from './ThemePicker';
import { TweetScreenshotOptionsPanel } from './TweetScreenshotOptionsPanel';
import { TweetScreenshotPreview } from './TweetScreenshotPreview';
import { TweetUrlPanel } from './TweetUrlPanel';

type PreviewMode = 'template' | 'x';

const downloadTweetVideo = (videoUrl: string, filename: string) => {
  const params = new URLSearchParams({
    url: videoUrl,
    filename,
  });
  const a = document.createElement('a');
  a.href = `/api/snapshot/tweet/video?${params.toString()}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export interface SnapshotStudioProps {
  input: SnapshotInput;
  /**
   * Pool of candidate background images (e.g. every image embedded in the
   * source blog). Falsy or empty means "no background picker".
   */
  availableImages?: string[];
  /** Optional initial template, defaults to editorial-portrait. */
  initialTemplateId?: string;
  initialThemeId?: string;
  initialAccent?: string;
  previewMode?: PreviewMode;
  onPreviewModeChange?: (mode: PreviewMode) => void;
  /** Wait for authoritative attribution before enabling image exports. */
  isSourceLoading?: boolean;
}

/**
 * Top-level orchestrator. Composer-ready: when the Cast composer is built it
 * will mount this same component inside its media panel with no rewrites.
 */
export const SnapshotStudio = ({
  input,
  availableImages = [],
  initialTemplateId,
  initialThemeId,
  initialAccent,
  previewMode: propsPreviewMode,
  onPreviewModeChange,
  isSourceLoading = false,
}: SnapshotStudioProps) => {
  const [internalPreviewMode, setInternalPreviewMode] =
    useState<PreviewMode>('template');
  const previewMode = propsPreviewMode ?? internalPreviewMode;
  // const setPreviewMode = onPreviewModeChange ?? setInternalPreviewMode;
  const [tweetUrl, setTweetUrl] = useState('');
  const [tweetOptions, setTweetOptions] = useState<TweetScreenshotOptions>(
    DEFAULT_TWEET_SCREENSHOT_OPTIONS
  );
  const [tweetLoadError, setTweetLoadError] = useState<string | null>(null);
  const [tweetForDownload, setTweetForDownload] =
    useState<TweetSyndication | null>(null);
  const [isDownloadingVideo, setIsDownloadingVideo] = useState(false);
  const [exportMode, setExportMode] = useState<'image' | 'video-overlay'>(
    'image'
  );

  const tweetCanvasSize = TWEET_ASPECT_DIMENSIONS[tweetOptions.aspect];

  const tweetId = useMemo(() => parseTweetId(tweetUrl), [tweetUrl]);
  const tweetReady = !!tweetId && tweetForDownload?.id_str === tweetId;

  const { state, updateInput, setTemplate, setTheme, setAccent } =
    useSnapshotState({
      initialInput: input,
      initialTemplateId,
      initialThemeId,
      initialAccent,
    });

  const bgDataUrl = useDataUrlImage(state.input.backgroundImageUrl);
  const renderedInput = useMemo<SnapshotInput>(
    () => ({
      ...state.input,
      backgroundImageUrl: bgDataUrl,
    }),
    [state.input, bgDataUrl]
  );

  const template = getTemplateById(state.templateId);
  const snapshotRef = useRef<HTMLDivElement | null>(null);
  const tweetPreviewRef = useRef<TweetScreenshotPreviewHandle | null>(null);

  const xStageRef = useRef<HTMLDivElement | null>(null);
  const [xScale, setXScale] = useState(1);

  useEffect(() => {
    if (previewMode !== 'x' || !xStageRef.current) return;
    const el = xStageRef.current;
    let tries = 0;
    const update = () => {
      const available = el.clientWidth;
      if (!available) {
        if (tries++ < 12) window.requestAnimationFrame(update);
        return;
      }
      const next = fitPreviewScale(
        tweetCanvasSize.width,
        tweetCanvasSize.height,
        available
      ).scale;
      setXScale(next);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewMode, tweetCanvasSize.width, tweetCanvasSize.height]);

  const { exportImage, isExporting, error } = useExport(snapshotRef, {
    width: template.width,
    height: template.height,
    slice: template.slice,
  });

  const {
    exportImage: exportTweetScreenshot,
    isExporting: isExportingTweet,
    error: tweetExportError,
  } = useExport(
    { current: null },
    {
      width: tweetCanvasSize.width,
      height: tweetCanvasSize.height,
      getNode: () => tweetPreviewRef.current?.getExportRoot() ?? null,
    }
  );

  const filename = `${state.input.title || 'snapshot'}-${template.id}`;
  const tweetFilename = tweetId
    ? `x-post-${tweetId}`
    : `${state.input.title || 'snapshot'}-x-post`;
  const tweetVideoVariant = useMemo(
    () => getTweetDownloadVideoVariant(tweetForDownload),
    [tweetForDownload]
  );

  const activeExporting =
    previewMode === 'x' ? isExportingTweet || isDownloadingVideo : isExporting;
  const activeError =
    previewMode === 'x' ? tweetExportError ?? tweetLoadError : error;

  const handleExport = async (opts?: SnapshotExportOptions) => {
    if (isSourceLoading) return null;
    if (previewMode === 'x') {
      if (!tweetReady) return null;

      if (tweetVideoVariant) {
        if (!tweetOptions.enableBrandedVideo) {
          setIsDownloadingVideo(true);
          try {
            downloadTweetVideo(tweetVideoVariant.url, `${tweetFilename}.mp4`);
            return null;
          } finally {
            window.setTimeout(() => setIsDownloadingVideo(false), 500);
          }
        }

        setIsDownloadingVideo(true);
        setTweetLoadError(null);
        try {
          const exportRoot = tweetPreviewRef.current?.getExportRoot();
          if (!exportRoot) throw new Error('Preview not ready');

          setExportMode('video-overlay');
          await new Promise((r) => setTimeout(r, 120));

          const root = tweetPreviewRef.current?.getExportRoot();
          if (root) await inlineImagesForExport(root);
          await document.fonts?.ready;

          const blob = await exportTweetScreenshot({
            filename: tweetFilename,
            download: false,
            transparent: true,
            // Match canvas resolution — 2x PNGs blow up gateway FFmpeg memory.
            pixelRatio: 1,
          });
          if (!blob) throw new Error('Overlay capture failed');

          const frame = tweetPreviewRef.current?.getMediaFrame();
          if (!frame) throw new Error('Could not measure video frame');

          const overlayBlob = await punchOverlayVideoHole(
            blob,
            frame,
            tweetCanvasSize.width
          );

          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve) => {
            reader.onloadend = () => resolve(reader.result as string);
          });
          reader.readAsDataURL(overlayBlob);
          const overlayBase64 = await base64Promise;

          const response = await fetch('/api/snapshot/tweet/video/render', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tweetId,
              videoUrl: tweetVideoVariant.url,
              overlay: overlayBase64,
              backgroundColor: tweetOptions.backgroundColor,
              frameX: frame.x,
              frameY: frame.y,
              frameW: frame.width,
              frameH: frame.height,
              canvasW: tweetCanvasSize.width,
              canvasH: tweetCanvasSize.height,
            }),
          });

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || 'Server render failed');
          }

          const resultBlob = await response.blob();
          const url = URL.createObjectURL(resultBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${tweetFilename}-branded.mp4`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);

          return null;
        } catch (err) {
          setTweetLoadError(
            err instanceof Error ? err.message : 'Branded video export failed'
          );
          return null;
        } finally {
          setExportMode('image');
          setIsDownloadingVideo(false);
        }
      }

      const root = tweetPreviewRef.current?.getExportRoot();
      if (root) await inlineImagesForExport(root);
      await document.fonts?.ready;
      return exportTweetScreenshot({ filename: tweetFilename, download: true });
    }
    return exportImage({ filename, ...opts });
  };

  const [copied, setCopied] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const handleCopy = async () => {
    if (isSourceLoading) return;
    if (previewMode === 'x' && !tweetReady) return;
    setIsCopying(true);
    try {
      let blob: Blob | null = null;
      if (previewMode === 'x') {
        const root = tweetPreviewRef.current?.getExportRoot();
        if (!root) return;
        await inlineImagesForExport(root);
        await document.fonts?.ready;
        blob = await exportTweetScreenshot({
          filename: tweetFilename,
          download: false,
        });
      } else {
        blob = await exportImage({ filename, download: false });
      }

      if (blob) {
        await copyBlobToClipboard(blob);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy to clipboard', err);
    } finally {
      setIsCopying(false);
    }
  };

  const patchTweetOptions = useCallback(
    (patch: Partial<TweetScreenshotOptions>) => {
      setTweetOptions((o) => ({ ...o, ...patch }));
    },
    []
  );

  return (
    <div className='flex w-full min-w-0 flex-col gap-6 md:grid md:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] md:items-start'>
      {previewMode === 'x' ? (
        <div className='min-w-0 md:col-start-2 md:row-start-1'>
          <TweetUrlPanel
            value={tweetUrl}
            onChange={setTweetUrl}
            tweetId={tweetId}
            error={tweetLoadError}
          />
          {tweetReady && tweetForDownload.source === 'oembed' && (
            <p role='status' className='mt-2 text-xs text-foreground/70'>
              Text preview from X. Photos, videos and engagement counts are
              unavailable.
            </p>
          )}
        </div>
      ) : null}
      <section
        className={cn(
          'contents md:sticky md:top-20 md:flex md:min-w-0 md:flex-col md:gap-3 md:self-start',
          previewMode === 'x' && 'md:col-start-1 md:row-start-1 md:row-span-2'
        )}
      >
        {isSourceLoading ? (
          <p role='status' className='text-sm text-foreground/60'>
            Loading author details…
          </p>
        ) : null}
        <StudioPreviewSticky
          actions={
            previewMode === 'x' ? (
              <StudioMobileExportIcons
                onCopy={handleCopy}
                onDownload={() => handleExport()}
                downloadLabel={
                  tweetVideoVariant ? 'Download video' : 'Download'
                }
                copied={copied}
                copying={isCopying}
                exporting={activeExporting}
                disabled={!tweetReady || isSourceLoading}
              />
            ) : (
              <StudioMobileExportIcons
                onCopy={handleCopy}
                onPng={() =>
                  handleExport({ format: 'png', pixelRatio: 2, filename })
                }
                onJpeg={() =>
                  handleExport({ format: 'jpeg', pixelRatio: 2, filename })
                }
                copied={copied}
                copying={isCopying}
                exporting={activeExporting}
                disabled={isSourceLoading}
              />
            )
          }
        >
          <div
            className={cn(
              'mx-auto box-border rounded-2xl border bg-background-light p-2 dark:bg-background-dark sm:p-4',
              studioPreviewFitClass
            )}
            style={{ width: '100%' }}
          >
            {previewMode === 'template' ? (
              <SnapshotPreview
                ref={snapshotRef}
                className='w-full'
                input={renderedInput}
                templateId={state.templateId}
                themeId={state.themeId}
                accent={state.accent}
              />
            ) : (
              <div ref={xStageRef} className='w-full'>
                <div
                  style={{
                    width: tweetCanvasSize.width * xScale,
                    height: tweetCanvasSize.height * xScale,
                    overflow: 'hidden',
                    position: 'relative',
                    marginLeft: 'auto',
                    marginRight: 'auto',
                  }}
                >
                  <div
                    style={{
                      width: tweetCanvasSize.width,
                      height: tweetCanvasSize.height,
                      transform: `scale(${xScale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <TweetScreenshotPreview
                      ref={tweetPreviewRef}
                      tweetUrl={tweetUrl}
                      options={tweetOptions}
                      onError={setTweetLoadError}
                      onTweetReady={setTweetForDownload}
                      exportMode={exportMode}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          {previewMode === 'x' ? (
            <div className='mx-auto mt-4 hidden max-w-[560px] flex-col gap-1.5 text-center text-xs text-foreground/50 md:flex'>
              <p>
                But if you like this tool, you can always{' '}
                <a
                  href='https://github.com/sponsors/the-monkeys'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-brand-orange hover:underline font-medium'
                >
                  fund us on github.com.co
                </a>
              </p>
              <p>
                Issues?{' '}
                <a
                  href='mailto:support@monkeys.com.co'
                  className='text-brand-orange hover:underline font-medium'
                >
                  Contact us
                </a>
              </p>
              <p className='text-[10px] text-foreground/40 mt-1'>
                Works instantly on mobile or desktop and every browser
              </p>
            </div>
          ) : null}
        </StudioPreviewSticky>

        {activeError ? (
          <p role='alert' className='text-sm text-alert-red'>
            {activeError instanceof Error
              ? activeError.message
              : String(activeError)}
          </p>
        ) : null}
      </section>

      <aside
        className={cn(
          'flex min-w-0 flex-col gap-5',
          previewMode === 'x' && 'md:col-start-2 md:row-start-2'
        )}
      >
        {previewMode === 'template' ? (
          <Accordion
            key='snapshot-template-options'
            type='multiple'
            defaultValue={[
              'template',
              'theme',
              'accent',
              'background',
              'content',
            ]}
            className='w-full flex flex-col gap-2'
          >
            <AccordionItem value='template' className='border-none'>
              <AccordionTrigger className='text-sm font-semibold uppercase tracking-wide text-foreground/60 py-2 hover:no-underline'>
                Template
              </AccordionTrigger>
              <AccordionContent className='pt-2'>
                <TemplatePicker
                  value={state.templateId}
                  onChange={setTemplate}
                />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='theme' className='border-none'>
              <AccordionTrigger className='text-sm font-semibold uppercase tracking-wide text-foreground/60 py-2 hover:no-underline'>
                Theme
              </AccordionTrigger>
              <AccordionContent className='pt-2'>
                <ThemePicker value={state.themeId} onChange={setTheme} />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='accent' className='border-none'>
              <AccordionTrigger className='text-sm font-semibold uppercase tracking-wide text-foreground/60 py-2 hover:no-underline'>
                Accent
              </AccordionTrigger>
              <AccordionContent className='pt-2'>
                <AccentColorPicker value={state.accent} onChange={setAccent} />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='background' className='border-none'>
              <AccordionTrigger className='text-sm font-semibold uppercase tracking-wide text-foreground/60 py-2 hover:no-underline'>
                Background
              </AccordionTrigger>
              <AccordionContent className='pt-2'>
                <BackgroundPicker
                  value={state.input.backgroundImageUrl}
                  images={availableImages}
                  overlay={state.input.backgroundOverlay ?? 0.55}
                  onChangeImage={(url) =>
                    updateInput({ backgroundImageUrl: url })
                  }
                  onChangeOverlay={(overlay) =>
                    updateInput({ backgroundOverlay: overlay })
                  }
                />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value='content' className='border-none'>
              <AccordionTrigger className='text-sm font-semibold uppercase tracking-wide text-foreground/60 py-2 hover:no-underline'>
                Content
              </AccordionTrigger>
              <AccordionContent className='pt-2'>
                <OptionsPanel input={state.input} onChange={updateInput} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ) : (
          <Accordion
            key='snapshot-x-options'
            type='multiple'
            defaultValue={[
              'screenshot-style',
              'watermark-styling',
              'x-post-style',
            ]}
            className='w-full flex flex-col gap-2'
          >
            <TweetScreenshotOptionsPanel
              options={tweetOptions}
              onChange={patchTweetOptions}
            />
          </Accordion>
        )}

        <div className='mt-2 hidden flex-col gap-2 border-t bg-background-light px-1 py-3 dark:bg-background-dark md:sticky md:bottom-0 md:z-20 md:flex'>
          {previewMode === 'x' ? (
            <div className='flex items-center gap-2 w-full'>
              {/* Sponsor button */}
              <a
                href='https://github.com/sponsors/the-monkeys'
                target='_blank'
                rel='noopener noreferrer'
                className='flex items-center justify-center h-10 w-12 rounded-lg border border-border-light/60 dark:border-border-dark/60 bg-background-light dark:bg-background-dark text-foreground hover:bg-foreground-light/5 dark:hover:bg-foreground-dark/5 transition-colors focus:outline-none'
                title='Sponsor us on GitHub'
              >
                <svg
                  viewBox='0 0 24 24'
                  width={18}
                  height={18}
                  fill='none'
                  stroke='currentColor'
                  strokeWidth={2}
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <path d='M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22' />
                </svg>
              </a>

              {/* Copy to clipboard button */}
              <CopyImageButton
                onClick={handleCopy}
                disabled={isCopying || activeExporting || !tweetReady}
                copied={copied}
                copying={isCopying}
              />

              {/* Download button */}
              <button
                type='button'
                onClick={() => handleExport()}
                disabled={activeExporting || isCopying || !tweetReady}
                className='flex-1 flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-border-light/60 dark:border-border-dark/60 bg-background-light dark:bg-background-dark text-foreground hover:bg-foreground-light/5 dark:hover:bg-foreground-dark/5 transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm'
              >
                {activeExporting ? (
                  <>
                    <svg
                      className='animate-spin h-4 w-4 text-foreground/50'
                      fill='none'
                      viewBox='0 0 24 24'
                    >
                      <circle
                        className='opacity-25'
                        cx='12'
                        cy='12'
                        r='10'
                        stroke='currentColor'
                        strokeWidth='4'
                      />
                      <path
                        className='opacity-75'
                        fill='currentColor'
                        d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                      />
                    </svg>
                    {isDownloadingVideo ? 'Downloading…' : 'Rendering…'}
                  </>
                ) : (
                  <>
                    <svg
                      viewBox='0 0 24 24'
                      width={16}
                      height={16}
                      fill='none'
                      stroke='currentColor'
                      strokeWidth={2}
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    >
                      <path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' />
                      <polyline points='7 10 12 15 17 10' />
                      <line x1='12' y1='15' x2='12' y2='3' />
                    </svg>
                    {tweetVideoVariant ? 'Download video' : 'Download'}
                  </>
                )}
              </button>

              {/* Post button */}
              {/* <button
                type='button'
                disabled={!tweetId}
                onClick={() => {
                  alert(
                    'To schedule or post this screenshot, please use the Monkeys Composer in the Cast module.'
                  );
                }}
                className='flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-[#1D9BF0] text-white hover:bg-[#1A8CD8] transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm'
              >
                <svg
                  viewBox='0 0 24 24'
                  width={16}
                  height={16}
                  fill='none'
                  stroke='currentColor'
                  strokeWidth={2}
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <line x1='22' y1='2' x2='11' y2='13' />
                  <polygon points='22 2 15 22 11 13 2 9 22 2' />
                </svg>
                Post
              </button> */}
            </div>
          ) : (
            <div className='flex items-center gap-2 w-full'>
              <CopyImageButton
                onClick={handleCopy}
                disabled={isCopying || activeExporting || isSourceLoading}
                copied={copied}
                copying={isCopying}
              />
              <DownloadButton
                isExporting={activeExporting}
                onExport={handleExport}
                filename={filename}
                disabled={isSourceLoading}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
