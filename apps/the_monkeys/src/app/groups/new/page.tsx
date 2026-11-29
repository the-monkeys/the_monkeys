'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BackButton } from '@/components/buttons/backButton';
import { GroupForm } from '@/components/groups/GroupForm';
import { Loader } from '@/components/loader';
import { GROUPS_ROUTE, LOGIN_ROUTE } from '@/constants/routeConstants';
import useAuth from '@/hooks/auth/useAuth';
import { useCreateGroup } from '@/hooks/groups/useGroupQueries';
import { useCreateOrganization } from '@/hooks/organizations/useOrganizationQueries';
import { accountIdentity, hasKnownViewer } from '@/lib/authQuerySession';
import { queryKeys } from '@/lib/queryKeys';
import {
  groupError,
  updateGroup,
  uploadGroupImage,
} from '@/services/groups/groupsApi';
import type { GroupBody } from '@/services/groups/groupsTypes';
import type { IUser } from '@/services/models/user';
import { organizationError } from '@/services/organizations/organizationsApi';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@the-monkeys/ui/atoms/button';
import { useToast } from '@the-monkeys/ui/hooks/use-toast';

export default function NewGroupPage({
  searchParams,
}: {
  searchParams?: { organization?: string };
}) {
  const auth = useAuth();
  const router = useRouter();
  const initialOrganization = searchParams?.organization === 'true';
  const known = hasKnownViewer(auth) && auth.status !== 'error';
  useEffect(() => {
    if (known && !auth.data) {
      router.replace(LOGIN_ROUTE);
    }
  }, [known, auth.data, router]);
  return (
    <main className='mx-auto min-h-[70vh] w-full max-w-3xl px-0 py-3 pb-0 sm:px-6 sm:pb-16 lg:py-8'>
      <div className='mb-4'>
        <BackButton href={GROUPS_ROUTE} />
      </div>
      <h1 className='mb-6 font-newsreader text-3xl font-semibold tracking-tight sm:mb-7 sm:text-4xl'>
        Create a group
      </h1>

      {!known ? (
        auth.status === 'error' ? (
          <div role='alert' className='space-y-3'>
            <p>We could not check your sign-in.</p>
            <Button variant='secondary' onClick={() => void auth.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div role='status' aria-label='Checking sign-in'>
            <Loader />
          </div>
        )
      ) : !auth.data ? (
        <p>
          <Link href={LOGIN_ROUTE} className='text-brand-orange underline'>
            Sign in
          </Link>{' '}
          to create a group.
        </p>
      ) : (
        <GroupCreator
          key={`${auth.data.account_id || auth.data.username}:${initialOrganization}`}
          viewer={auth.data.account_id || auth.data.username}
          initialOrganization={initialOrganization}
        />
      )}
    </main>
  );
}

function GroupCreator({
  viewer,
  initialOrganization,
}: {
  viewer: string;
  initialOrganization: boolean;
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const createGroup = useCreateGroup();
  const createOrganization = useCreateOrganization();
  const [organization, setOrganization] = useState(initialOrganization);
  const submitting = useRef(false);
  const mounted = useRef(true);
  const canContinue = () =>
    mounted.current &&
    accountIdentity(qc.getQueryData<IUser | null>(queryKeys.auth.session())) ===
      viewer;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const [createdSlug, setCreatedSlug] = useState('');
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const onSubmit = async (
    body: GroupBody,
    images?: { logo?: File; cover?: File }
  ) => {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError('');
    let slug = '';
    try {
      const result = organization
        ? (await createOrganization.mutateAsync(body)).organization
        : (await createGroup.mutateAsync(body)).group;
      if (!canContinue()) return;
      slug = result?.slug || '';
      if (!slug)
        throw new Error(
          'The draft was not returned. Try again with the same details.'
        );
      setCreatedSlug(slug);
      if (images?.logo || images?.cover) {
        try {
          const patch: GroupBody = { ...body };
          if (images.logo) {
            const up = await uploadGroupImage(slug, 'logo', images.logo);
            if (!canContinue()) return;
            if (!up.url) throw new Error('Logo upload did not return an image');
            patch.logo_image = up.url;
          }
          if (images.cover) {
            const up = await uploadGroupImage(slug, 'cover', images.cover);
            if (!canContinue()) return;
            if (!up.url)
              throw new Error('Cover upload did not return an image');
            patch.cover_image = up.url;
          }
          await updateGroup(slug, patch);
          if (!canContinue()) return;
        } catch {
          if (!canContinue()) return;
          toast({
            title: organization
              ? 'Organization created, but an image upload failed'
              : 'Group created, but an image upload failed',
            description: 'You can add images from the edit page.',
          });
        }
      }
      toast({
        title: organization ? 'Organization draft created' : 'Draft created',
      });
      router.push(`${GROUPS_ROUTE}/${encodeURIComponent(slug)}/manage`);
    } catch (err) {
      if (!canContinue()) return;
      if (!slug) {
        submitting.current = false;
        setSaving(false);
        setError(organization ? organizationError(err) : groupError(err));
      } else {
        setError('Your draft is saved. Open it below to continue.');
      }
    }
  };

  return (
    <>
      {error && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role='alert'
          className='mb-4 rounded-sm font-inter text-sm text-brand-orange focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange'
        >
          {error}
        </p>
      )}
      {createdSlug && (
        <p className='mb-4 font-inter text-sm'>
          <Link
            className='text-brand-orange underline'
            href={`${GROUPS_ROUTE}/${encodeURIComponent(createdSlug)}/manage`}
          >
            Open saved {organization ? 'organization' : 'group'} draft
          </Link>
        </p>
      )}
      <label className='mb-6 inline-flex min-h-11 cursor-pointer items-center gap-3 font-inter text-sm sm:mb-7'>
        <input
          type='checkbox'
          checked={organization}
          disabled={saving}
          onChange={(event) => setOrganization(event.target.checked)}
          className='h-[18px] w-[18px] accent-brand-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2'
        />
        Organization
      </label>
      <GroupForm
        organization={organization}
        submitLabel='Create draft'
        saving={saving}
        onSubmit={onSubmit}
      />
    </>
  );
}
