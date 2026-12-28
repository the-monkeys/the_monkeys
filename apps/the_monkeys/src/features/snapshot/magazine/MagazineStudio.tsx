'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { actionEvent } from '@/lib/actionDetails';

import Link from 'next/link';

import { copyBlobToClipboard } from '@/components/CopyImageButton';
import { trackCover } from '@/components/analytics/PageAnalytics';
import { StudioQuestions } from '@/components/seo/StudioQuestions';
import useAuth from '@/hooks/auth/useAuth';
import { MAGAZINE_SEO } from '@/lib/seo';
import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiDownloadLine,
  RiShareLine,
  RiUploadLine,
} from '@remixicon/react';

import { SnapshotStage } from '../components/SnapshotPreview';
import { useDataUrlImage } from '../hooks/useDataUrlImage';
import { loadImage, useExport } from '../hooks/useExport';
import { MAGAZINE_TEMPLATES } from '../registry';
import { SNAPSHOT_THEMES } from '../themes';
import { ArticlePhoto } from './ArticlePhoto';
import { Cover, CoverData, Design, formats, placements, sample } from './Cover';

type Edits = Partial<CoverData> & { wideAlign?: CoverData['align'] };

const primary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-brand-orange px-6 py-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50';
const field =
  'mt-1 block w-full min-w-0 rounded-lg border border-current/20 bg-transparent px-3 py-2 text-base font-normal sm:text-sm dark:[&>option]:bg-black';
const section =
  'border-t border-current/15 py-4 [&>summary]:cursor-pointer [&>summary]:font-medium';
const preview = (design: Design) => '/magazine/' + design.id + '.webp';

export function MagazineStudio() {
  const [editing, setEditing] = useState<Design | null>(null);
  useEffect(() => {
    if (editing) window.scrollTo(0, 0);
  }, [editing]);
  return editing ? (
    <Editor start={editing} back={() => setEditing(null)} />
  ) : (
    <>
      <header className='mb-8 flex flex-wrap items-end justify-between gap-5 md:my-10'>
        <div className='max-w-3xl'>
          <h1 className='text-balance font-newsreader text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]'>
            Ever wondered what you’d look like on a{' '}
            <em className='font-newsreader text-brand-orange'>
              magazine cover?
            </em>
          </h1>
          <p className='mt-3 text-sm opacity-75 sm:text-base'>
            Choose a template, add your photo and edit the headlines. Download
            your magazine cover for free without signing in.
          </p>
        </div>
        <button
          className={primary}
          onClick={() => setEditing(MAGAZINE_TEMPLATES[0])}
        >
          Create yours <RiArrowRightLine size={18} />
        </button>
      </header>
      <div className='grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-5'>
        {MAGAZINE_TEMPLATES.map((design) => (
          <button
            key={design.id}
            aria-label={'Choose ' + design.label}
            onClick={() => setEditing(design)}
            className='group min-w-0 self-start text-left'
          >
            <div aria-hidden data-nosnippet=''>
              <SnapshotStage
                width={1080}
                height={1350}
                className='overflow-hidden rounded-sm shadow-lg transition-transform motion-safe:group-hover:-translate-y-1'
              >
                <Cover
                  width={1080}
                  height={1350}
                  design={design}
                  data={sample(design)}
                  photo={preview(design)}
                />
              </SnapshotStage>
            </div>
            <span className='mt-4 flex items-center justify-between text-sm font-medium'>
              {design.label}
              <RiArrowRightLine size={18} />
            </span>
            <span className='mt-1 block text-sm opacity-75'>
              {design.occasion}
            </span>
          </button>
        ))}
      </div>
      <StudioQuestions faqs={MAGAZINE_SEO.faqs} />
    </>
  );
}

function Editor({ start, back }: { start: Design; back: () => void }) {
  const { data: user, refetch, isFetching } = useAuth();
  const [hiddenBy, setHiddenBy] = useState<string>();
  const hideCredit = !!user?.account_id && hiddenBy === user.account_id;
  const [picker, setPicker] = useState(false);
  const [article, setArticle] = useState<{ url: string; owner: string }>();
  const onPhotoError = useCallback(() => {
    setArticle(undefined);
    setMessage('Could not open the article photo. Choose another image.');
  }, []);
  const photo = useDataUrlImage(
    article?.owner === user?.account_id ? article?.url : undefined,
    onPhotoError
  );
  const unavailable = article && (!photo || article.owner !== user?.account_id);
  const [design, setDesign] = useState(start);
  const [edits, setEdits] = useState<Edits>({});
  const [image, setImage] = useState<{ url: string; transparent: boolean }>();
  const [format, setFormat] = useState<keyof typeof formats>('Instagram feed');
  const [fileType, setFileType] = useState<'png' | 'jpeg'>('png');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [width, height] = formats[format];
  const wide = width > height;
  const node = useRef<HTMLDivElement>(null);
  const completed = useRef(false);
  const { exportImage, isExporting, error } = useExport(node, {
    width,
    height,
  });
  const data = { ...sample(design), ...edits };
  if (wide && edits.wideAlign) data.align = edits.wideAlign;
  const busy =
    isExporting || loading || unavailable || (hideCredit && isFetching);
  function update(patch: Edits) {
    setEdits((old) => ({ ...old, ...patch }));
    setMessage('');
  }

  async function upload(file: File) {
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw Error();
      const img = await loadImage(url);
      const ratio = Math.min(
        1,
        2400 / Math.max(img.naturalWidth, img.naturalHeight)
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error();
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setArticle(undefined);
      // A cutout must leave space near the top for the masthead to show through.
      const strip = ctx.getImageData(
        0,
        Math.floor(canvas.height * 0.08),
        canvas.width,
        1
      ).data;
      const transparent = strip.some((v, i) => i % 4 === 3 && v < 128);
      setImage({ url: canvas.toDataURL('image/webp', 0.96), transparent });
      update({ zoom: 100, x: 50, y: 35, overlap: false });
    } catch {
      setMessage(
        'Could not open this photo. Choose a JPEG, PNG, WebP or AVIF image.'
      );
    } finally {
      URL.revokeObjectURL(url);
      setLoading(false);
    }
  }

  async function output(action: 'download' | 'share' | 'copy') {
    setMessage('');
    if (hideCredit) {
      const session = await refetch();
      if (!session.isSuccess || session.data?.account_id !== hiddenBy) {
        setHiddenBy(undefined);
        setMessage('Sign in again to hide the Monkeys Studio credit.');
        return;
      }
    }
    const blob = await exportImage({
      format: action === 'copy' ? 'png' : fileType,
      pixelRatio: 1,
      filename: 'monkeys-' + design.id,
      download: action === 'download',
    });
    if (!blob) return;
    if (!completed.current && (image || article || Object.keys(edits).length)) {
      trackCover('cover_completed');
      completed.current = true;
    }
    if (action === 'download') {
      trackCover('cover_download');
      actionEvent('cover_download');
      setMessage('Download started.');
      return;
    }
    if (action === 'copy') {
      try {
        await copyBlobToClipboard(blob);
        actionEvent('cover_copy');
        setMessage('Cover copied. Paste it in your article editor.');
      } catch {
        setMessage(
          'Clipboard unavailable. Download the cover and add it as an image.'
        );
      }
      return;
    }
    const files = [
      new File(
        [blob],
        'magazine-cover.' + (fileType === 'jpeg' ? 'jpg' : 'png'),
        { type: blob.type }
      ),
    ];
    try {
      if (!navigator.canShare?.({ files })) {
        setMessage(
          'File sharing is unavailable here. Download your cover to share it.'
        );
        return;
      }
      await navigator.share({ files });
      trackCover('cover_share');
      actionEvent('cover_share');
      setMessage('Cover shared.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError')
        setMessage('Could not share. Download the cover to share it instead.');
    }
  }

  const textField = (
    key:
      | 'name'
      | 'headline'
      | 'secondary'
      | 'role'
      | 'edition'
      | 'masthead'
      | 'date',
    label: string,
    maxLength: number
  ) => (
    <label className='block min-w-0'>
      {label}
      <input
        className={field}
        value={data[key]}
        maxLength={maxLength}
        onChange={(e) => update({ [key]: e.target.value })}
      />
    </label>
  );
  const slider = (
    key:
      | 'zoom'
      | 'x'
      | 'y'
      | 'position'
      | 'size'
      | 'tint'
      | 'editionX'
      | 'editionY'
      | 'dateX'
      | 'dateY',
    label: string,
    min = 0,
    max = 100
  ) => (
    <label className='flex items-center gap-3'>
      <span className='w-28'>{label}</span>
      <input
        type='range'
        className='min-w-0 flex-1 accent-brand-orange'
        value={data[key]}
        min={min}
        max={max}
        onChange={(e) => update({ [key]: e.target.valueAsNumber })}
      />
    </label>
  );

  return (
    <>
      <div className='mb-5 flex flex-wrap items-center justify-between gap-2'>
        <h1 className='font-newsreader text-3xl'>Magazine cover</h1>
        <button
          className='flex items-center gap-1 text-sm'
          onClick={() => {
            if (
              (!image && !article && !Object.keys(edits).length) ||
              window.confirm('Discard your edits and return to the designs?')
            )
              back();
          }}
        >
          <RiArrowLeftLine size={16} /> All designs
        </button>
      </div>
      <div className='grid items-start gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(315px,1fr)] lg:gap-10'>
        <div className='top-[var(--app-header-h,6.75rem)] z-20 min-w-0 bg-background-light pb-3 dark:bg-background-dark md:sticky md:top-20 [@media(min-height:720px)]:sticky'>
          <div className='flex justify-center rounded-lg bg-stone-100 py-3 dark:bg-white/5 md:py-6'>
            <div
              style={{
                width:
                  'min(92%, calc(var(--preview-h) * ' + width / height + '))',
              }}
              className='min-w-0 shadow-xl [--preview-h:27svh] md:[--preview-h:62svh]'
            >
              <SnapshotStage width={width} height={height} ref={node}>
                <Cover
                  key={data.font}
                  design={design}
                  data={data}
                  showCredit={!hideCredit}
                  photo={photo || image?.url || preview(design)}
                  width={width}
                  height={height}
                />
              </SnapshotStage>
            </div>
          </div>
          <div className='mt-3 flex flex-wrap items-center justify-center gap-2 text-sm'>
            <select
              aria-label='File type'
              value={fileType}
              onChange={(e) =>
                setFileType(e.target.value === 'png' ? 'png' : 'jpeg')
              }
              className='rounded-full bg-transparent px-2 py-2 dark:[&>option]:bg-black'
            >
              <option value='png'>PNG</option>
              <option value='jpeg'>JPEG</option>
            </select>
            <button
              className={primary}
              disabled={busy}
              onClick={() => output('download')}
            >
              <RiDownloadLine size={17} /> Download
            </button>
            <button
              disabled={busy}
              onClick={() => output('share')}
              className='flex items-center gap-1 p-2'
            >
              <RiShareLine size={17} /> Share
            </button>
          </div>
          <p role='status' className='text-center text-xs'>
            {error ? 'Export failed. Check your photo and try again.' : message}
          </p>
        </div>
        <div className='min-w-0 space-y-4 text-sm [&_*]:scroll-mb-24 max-md:[&_*]:scroll-mt-[calc(27svh+13rem)]'>
          <div
            className='grid grid-cols-2 gap-2'
            role='group'
            aria-label='Cover design'
          >
            {MAGAZINE_TEMPLATES.map((item) => (
              <button
                className='flex min-w-0 items-center gap-2 rounded-lg border border-current/15 p-1.5 text-left text-xs font-medium aria-pressed:border-brand-orange aria-pressed:bg-brand-orange/5 aria-pressed:ring-1 aria-pressed:ring-brand-orange sm:text-sm'
                key={item.id}
                aria-pressed={design.id === item.id}
                onClick={() => setDesign(item)}
              >
                <span
                  aria-hidden
                  className='h-9 w-7 shrink-0 rounded bg-cover bg-center'
                  style={{ backgroundImage: 'url(' + preview(item) + ')' }}
                />
                {item.label}
              </button>
            ))}
          </div>
          <label className='block'>
            Format
            <select
              aria-label='Format'
              value={format}
              className={field}
              onChange={(e) =>
                setFormat(e.target.value as keyof typeof formats)
              }
            >
              {Object.entries(formats).map(([key, dims]) => (
                <option value={key} key={key}>
                  {key} · {dims.join(' × ')}
                </option>
              ))}
            </select>
          </label>
          {wide && (
            <div>
              Text placement
              <div
                role='group'
                aria-label='Text placement'
                className='mt-1 flex gap-2'
              >
                {placements.map((placement) => (
                  <button
                    key={placement}
                    aria-pressed={data.placement === placement}
                    onClick={() => update({ placement, wideAlign: placement })}
                    className='flex-1 rounded-lg border border-current/20 py-2 aria-pressed:border-brand-orange aria-pressed:bg-brand-orange/10'
                  >
                    {placement[0].toUpperCase() + placement.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className='flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-current/30 p-3 font-medium focus-within:ring-2'>
            <RiUploadLine size={18} />{' '}
            {loading ? 'Opening photo…' : 'Upload photo'}
            <input
              aria-label='Upload photo'
              type='file'
              accept='image/png,image/webp,image/jpeg,image/avif'
              className='sr-only'
              disabled={loading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
                e.target.value = '';
              }}
            />
          </label>
          {user?.account_id && (
            <label className='flex cursor-pointer items-center gap-2'>
              <input
                type='checkbox'
                className='h-4 w-4 accent-brand-orange'
                checked={!hideCredit}
                disabled={busy}
                onChange={(e) => {
                  setMessage('');
                  setHiddenBy(e.target.checked ? undefined : user.account_id);
                }}
              />
              Show Monkeys Studio credit
            </label>
          )}
          {user?.username && (
            <div>
              <button
                aria-expanded={picker}
                className='underline'
                onClick={() => setPicker(!picker)}
              >
                Use article image
              </button>
              {picker && (
                <ArticlePhoto
                  key={user.account_id}
                  username={user.username}
                  owner={user.account_id}
                  select={(url) => {
                    setImage(undefined);
                    setArticle({ owner: user.account_id, url });
                    setPicker(false);
                    update({ x: 50, y: 35, zoom: 100, overlap: false });
                  }}
                />
              )}
            </div>
          )}
          {article && (
            <p role='status'>
              {unavailable
                ? 'Waiting for article photo. '
                : 'Article photo selected. '}
              <button
                className='underline'
                onClick={() => setArticle(undefined)}
              >
                Remove
              </button>
            </p>
          )}
          {textField('name', 'Name', 60)}
          {textField('headline', 'Main headline', 120)}
          {textField('secondary', 'Secondary headlines', 160)}
          <div>
            <details className={section}>
              <summary>Magazine details</summary>
              <div className='mt-4 grid grid-cols-2 gap-3'>
                {textField('masthead', 'Magazine name', 30)}
                {textField('role', 'Designation', 60)}
                {textField('date', 'Issue date', 30)}
                {textField('edition', 'Edition', 38)}
              </div>
              <div className='mt-4 space-y-3'>
                {slider('editionX', 'Edition left/right')}
                {slider('editionY', 'Edition up/down')}
                {slider('dateX', 'Date left/right')}
                {slider('dateY', 'Date up/down')}
                <button
                  className='text-xs underline'
                  onClick={() =>
                    update({ editionX: 0, editionY: 0, dateX: 100, dateY: 0 })
                  }
                >
                  Reset positions
                </button>
              </div>
            </details>
            <details className={section}>
              <summary>Photo & background</summary>
              <div className='mt-4 space-y-4'>
                {slider('zoom', 'Zoom', 100, 300)}
                {slider('x', 'Horizontal crop')}
                {slider('y', 'Vertical crop')}
                <label className='block'>
                  Background
                  <select
                    value={data.theme}
                    className={field}
                    onChange={(e) =>
                      update({ theme: e.target.value, tint: data.tint || 25 })
                    }
                  >
                    {SNAPSHOT_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                {slider('tint', 'Overlay')}
                {image && (
                  <>
                    {image.transparent && (
                      <label className='flex items-center gap-2'>
                        <input
                          type='checkbox'
                          checked={data.overlap}
                          onChange={(e) =>
                            update({ overlap: e.target.checked })
                          }
                        />{' '}
                        Layer transparent cutout over magazine name
                      </label>
                    )}
                    <button
                      className='underline'
                      onClick={() => {
                        setImage(undefined);
                        update({ overlap: false, x: 50, y: 35, zoom: 100 });
                      }}
                    >
                      Remove photo
                    </button>
                  </>
                )}
              </div>
            </details>
            <details className={section}>
              <summary>Typography & layout</summary>
              <div className='mt-4 space-y-4'>
                <div className='flex items-end gap-4'>
                  <label className='flex-1'>
                    Typeface
                    <select
                      className={field}
                      value={data.font}
                      onChange={(e) => update({ font: e.target.value })}
                    >
                      {[
                        'Arial',
                        'Georgia',
                        'Times New Roman',
                        'Verdana',
                        'Courier New',
                      ].map((font) => (
                        <option key={font}>{font}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Title colour
                    <input
                      type='color'
                      className='mt-1 block h-10 w-full'
                      value={data.color}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                  </label>
                </div>
                {slider('size', 'Type size', 55, 145)}
                <label className='block'>
                  Text alignment
                  <select
                    className={field}
                    value={data.align}
                    onChange={(e) =>
                      update({ [wide ? 'wideAlign' : 'align']: e.target.value })
                    }
                  >
                    <option value='left'>Left</option>
                    <option value='center'>Centre</option>
                    <option value='right'>Right</option>
                  </select>
                </label>
                {slider('position', 'Text position')}
              </div>
            </details>
          </div>
          <p className='text-sm'>
            Your photo stays on this device.{' '}
            <button
              className='underline'
              disabled={busy}
              onClick={() => output('copy')}
            >
              Copy cover
            </button>{' '}
            to paste into{' '}
            {user ? (
              <Link className='underline' target='_blank' href='/create'>
                a new article
              </Link>
            ) : (
              <>
                an article.{' '}
                <Link
                  className='underline'
                  target='_blank'
                  href='/auth/register?callbackURL=%2Fstudio%2Fmagazine-cover'
                >
                  Register to publish
                </Link>
              </>
            )}
            .
          </p>
        </div>
      </div>
    </>
  );
}
