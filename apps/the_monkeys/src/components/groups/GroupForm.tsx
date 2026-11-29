'use client';

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { CategoryChips } from '@/components/geo/CategoryChips';
import { PlacePin } from '@/components/geo/PlacePin';
import { useUploadGroupImage } from '@/hooks/groups/useGroupQueries';
import { mergeCategoryTags, partitionTags } from '@/lib/eventCategories';
import { defaultTimezone } from '@/lib/eventTime';
import { pinFromCoords } from '@/lib/geoSearch';
import {
  GroupBody,
  GroupImageKind,
  GroupItem,
  GroupVisibility,
} from '@/services/groups/groupsTypes';
import { Button } from '@the-monkeys/ui/atoms/button';
import { Input } from '@the-monkeys/ui/atoms/input';
import { Label } from '@the-monkeys/ui/atoms/label';
import { TextArea } from '@the-monkeys/ui/atoms/text-area';

type Props = {
  group?: GroupItem;
  organization?: boolean;
  saving?: boolean;
  submitLabel: string;
  onSubmit: (
    body: GroupBody,
    images?: { logo?: File; cover?: File }
  ) => void | Promise<unknown>;
};

const VISIBILITIES: { value: GroupVisibility; label: string; hint: string }[] =
  [
    { value: 'public', label: 'Public', hint: 'Anyone can find and join' },
    {
      value: 'private',
      label: 'Private',
      hint: 'Members join by request/approval',
    },
    { value: 'unlisted', label: 'Unlisted', hint: 'Reachable by link only' },
  ];

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function GroupForm({
  group,
  organization = false,
  saving,
  submitLabel,
  onSubmit,
}: Props) {
  const fieldId = useId();
  const creating = !group;
  const nameLabel = creating
    ? 'Name'
    : organization
      ? 'Organization name'
      : 'Group name';
  const aboutLabel = creating
    ? 'About'
    : organization
      ? 'About the organization'
      : 'What is this group about?';
  const submitting = useRef(false);
  const [visibility, setVisibility] = useState<GroupVisibility>(
    group?.visibility || 'public'
  );
  const [pin, setPin] = useState(() =>
    pinFromCoords(group?.latitude, group?.longitude)
  );
  const [selectedTopics, setSelectedTopics] = useState(
    () => partitionTags(group?.topics).selected
  );

  const initial = useMemo(
    () => ({
      name: group?.name || '',
      description: group?.description || '',
      city: group?.city || '',
      region: group?.region || '',
      country: group?.country || '',
      timezone: group?.timezone || defaultTimezone(),
      topics: partitionTags(group?.topics).extra,
      cover_image: group?.cover_image || '',
      logo_image: group?.logo_image || '',
    }),
    [group]
  );

  // Image URLs are controlled so the uploader can write the stored path back in
  // after an upload, while still allowing manual URL entry.
  const [logoImage, setLogoImage] = useState(initial.logo_image);
  const [coverImage, setCoverImage] = useState(initial.cover_image);
  // Before the group exists there is no slug to upload against, so files picked
  // at creation are held locally (with object-URL previews) and uploaded right
  // after the group is created. In edit mode uploads happen immediately.
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [coverPreview, setCoverPreview] = useState('');

  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    },
    [logoPreview, coverPreview]
  );

  const pickLogo = (file: File) => {
    setLogoImage('');
    setLogoFile(file);
    setLogoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };
  const pickCover = (file: File) => {
    setCoverImage('');
    setCoverFile(file);
    setCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };
  const typeLogoUrl = (v: string) => {
    setLogoImage(v);
    if (v && logoFile) {
      setLogoFile(null);
      setLogoPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
    }
  };
  const typeCoverUrl = (v: string) => {
    setCoverImage(v);
    if (v && coverFile) {
      setCoverFile(null);
      setCoverPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || submitting.current) return;
    submitting.current = true;
    try {
      const form = new FormData(e.currentTarget);
      const body: GroupBody = {
        name: String(form.get('name') || '').trim(),
        description: String(form.get('description') || '').trim(),
        visibility,
        city: String(form.get('city') || '').trim(),
        region: String(form.get('region') || '').trim(),
        country: String(form.get('country') || '').trim(),
        timezone: String(form.get('timezone') || defaultTimezone()),
        cover_image: coverImage.trim(),
        logo_image: logoImage.trim(),
        topics: mergeCategoryTags(
          selectedTopics,
          splitList(String(form.get('topics') || ''))
        ),
      };
      if (pin) {
        body.latitude = pin.latitude;
        body.longitude = pin.longitude;
      }
      if (!body.name) return;
      await onSubmit(body, {
        logo: logoFile ?? undefined,
        cover: coverFile ?? undefined,
      });
    } finally {
      submitting.current = false;
    }
  };

  const discoveryFields = (
    <>
      <Field label='Topics' htmlFor={`${fieldId}-topics`}>
        <CategoryChips
          selected={selectedTopics}
          onToggle={(tag) =>
            setSelectedTopics((prev) =>
              prev.includes(tag)
                ? prev.filter((t) => t !== tag)
                : [...prev, tag]
            )
          }
        />
        <Input
          id={`${fieldId}-topics`}
          name='topics'
          defaultValue={initial.topics}
          placeholder='More topics, comma separated'
          className='mt-2 h-11 text-base sm:text-sm'
        />
      </Field>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <Field label='City' htmlFor={`${fieldId}-city`}>
          <Input
            id={`${fieldId}-city`}
            name='city'
            defaultValue={initial.city}
            className='h-11 text-base sm:text-sm'
          />
        </Field>
        <Field label='Region / State' htmlFor={`${fieldId}-region`}>
          <Input
            id={`${fieldId}-region`}
            name='region'
            defaultValue={initial.region}
            className='h-11 text-base sm:text-sm'
          />
        </Field>
        <Field label='Country' htmlFor={`${fieldId}-country`}>
          <Input
            id={`${fieldId}-country`}
            name='country'
            defaultValue={initial.country}
            className='h-11 text-base sm:text-sm'
          />
        </Field>
      </div>
      <PlacePin
        value={pin}
        onChange={setPin}
        label='City pin (optional)'
        hint='Add a pin to help people nearby find this group.'
      />
    </>
  );

  return (
    <form
      onSubmit={handleSubmit}
      className={creating ? 'space-y-7 pb-20 sm:pb-0' : 'space-y-5'}
    >
      <Field label={nameLabel} htmlFor={`${fieldId}-name`}>
        <Input
          id={`${fieldId}-name`}
          name='name'
          required
          defaultValue={initial.name}
          maxLength={120}
          className={
            creating
              ? 'h-12 border-border-light text-base dark:border-border-dark'
              : undefined
          }
        />
      </Field>

      <Field label={aboutLabel} htmlFor={`${fieldId}-about`}>
        <TextArea
          id={`${fieldId}-about`}
          name='description'
          defaultValue={initial.description}
          rows={creating ? 3 : 5}
          className={
            creating
              ? 'min-h-28 border-border-light text-base leading-relaxed dark:border-border-dark'
              : 'min-h-32'
          }
        />
      </Field>

      <fieldset>
        <legend className='mb-3 font-inter text-sm font-medium'>
          Visibility
        </legend>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
          {VISIBILITIES.map((v) => (
            <button
              key={v.value}
              type='button'
              aria-pressed={visibility === v.value}
              onClick={() => setVisibility(v.value)}
              className={`flex min-h-16 items-center gap-3 rounded-lg border px-4 py-3 text-left font-inter transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2 dark:focus-visible:ring-offset-background-dark ${
                visibility === v.value
                  ? 'border-brand-orange bg-brand-orange/5'
                  : 'border-border-light hover:border-gray-400 dark:border-border-dark dark:hover:border-gray-500'
              }`}
            >
              <span
                aria-hidden='true'
                className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${visibility === v.value ? 'border-brand-orange' : 'border-gray-400'}`}
              >
                {visibility === v.value && (
                  <span className='h-2 w-2 rounded-full bg-brand-orange' />
                )}
              </span>
              <span className='min-w-0'>
                <span className='block text-sm font-semibold'>{v.label}</span>
                <span className='mt-0.5 block text-xs leading-relaxed text-gray-600 dark:text-gray-400'>
                  {v.hint}
                </span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {group && discoveryFields}
      <details className='group rounded-lg border border-border-light dark:border-border-dark'>
        <summary className='flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 font-inter text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange [&::-webkit-details-marker]:hidden'>
          <svg
            aria-hidden='true'
            viewBox='0 0 16 16'
            fill='currentColor'
            className='h-3 w-3 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none'
          >
            <path d='m5 3 7 5-7 5V3Z' />
          </svg>
          {creating
            ? 'Optional details'
            : organization
              ? 'More organization options'
              : 'More group options'}
        </summary>
        <div className='space-y-6 px-4 pb-5 pt-2'>
          {creating && discoveryFields}
          <Field label='Timezone' htmlFor={`${fieldId}-timezone`}>
            <Input
              id={`${fieldId}-timezone`}
              name='timezone'
              defaultValue={initial.timezone}
              className='h-11 text-base sm:text-sm'
            />
          </Field>
          <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
            <ImageField
              label='Logo image'
              kind='logo'
              slug={group?.slug}
              value={logoImage}
              onChange={typeLogoUrl}
              onFileSelected={pickLogo}
              pendingPreview={logoPreview}
            />
            <ImageField
              label='Cover image'
              kind='cover'
              slug={group?.slug}
              value={coverImage}
              onChange={typeCoverUrl}
              onFileSelected={pickCover}
              pendingPreview={coverPreview}
            />
          </div>
        </div>
      </details>

      <div
        className={
          creating
            ? 'fixed inset-x-0 bottom-0 z-30 border-t border-border-light bg-background-light px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-border-dark dark:bg-background-dark sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:dark:bg-transparent'
            : undefined
        }
      >
        <Button
          type='submit'
          variant='brand'
          disabled={saving}
          className='min-h-11 w-full px-6 text-base sm:w-auto'
        >
          {saving ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// ImageField uploads a logo/cover to storage once the group exists (and so has
// a slug) and writes the returned path back into the controlled value. Before
// the group exists it captures the file locally (previewed via pendingPreview)
// and defers the upload to the parent, which runs it right after creation.
function ImageField({
  label,
  kind,
  slug,
  value,
  onChange,
  onFileSelected,
  pendingPreview,
}: {
  label: string;
  kind: GroupImageKind;
  slug?: string;
  value: string;
  onChange: (v: string) => void;
  onFileSelected?: (file: File) => void;
  pendingPreview?: string;
}) {
  const imageId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const upload = useUploadGroupImage(slug || '');

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    setError('');
    if (slug) {
      upload.mutate(
        { kind, file },
        {
          onSuccess: (res) => res.url && onChange(res.url),
          onError: () => setError('Upload failed. Try a smaller image.'),
        }
      );
      return;
    }
    onFileSelected?.(file);
  };

  const previewSrc = pendingPreview || value;

  return (
    <div className='space-y-1.5'>
      <Label htmlFor={imageId} className='font-inter text-sm'>
        {label}
      </Label>

      <div className='flex items-center gap-3'>
        {previewSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewSrc}
            alt={`${label} preview`}
            className={`rounded-lg border border-border-light object-cover dark:border-border-dark ${
              kind === 'logo' ? 'h-14 w-14' : 'h-14 w-24'
            }`}
          />
        ) : (
          <div
            className={`flex items-center justify-center rounded-lg border border-dashed border-border-light text-xs text-gray-400 dark:border-border-dark ${
              kind === 'logo' ? 'h-14 w-14' : 'h-14 w-24'
            }`}
          >
            None
          </div>
        )}

        <div className='flex flex-col gap-1'>
          <input
            ref={inputRef}
            type='file'
            accept='image/*'
            className='hidden'
            onChange={onPick}
          />
          <Button
            type='button'
            variant='secondary'
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
            className='min-h-[36px]'
          >
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </Button>
          {!slug && (
            <span className='text-xs text-gray-400'>
              Uploads when you save the group.
            </span>
          )}
        </div>
      </div>

      <Input
        id={imageId}
        type='text'
        className='min-w-0 text-base sm:text-sm'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='…or paste an image URL'
      />
      {error && <p className='text-xs text-brand-orange'>{error}</p>}
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className='space-y-1.5'>
      <Label htmlFor={htmlFor} className='font-inter text-sm font-medium'>
        {label}
      </Label>
      {children}
    </div>
  );
}
