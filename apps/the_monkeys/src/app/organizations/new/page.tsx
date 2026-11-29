'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BackButton } from '@/components/buttons/backButton';
import { GroupForm } from '@/components/groups/GroupForm';
import { Loader } from '@/components/loader';
import { GROUPS_ROUTE, LOGIN_ROUTE } from '@/constants/routeConstants';
import useAuth from '@/hooks/auth/useAuth';
import { useCreateOrganization } from '@/hooks/organizations/useOrganizationQueries';
import { accountIdentity, hasKnownViewer } from '@/lib/authQuerySession';
import { queryKeys } from '@/lib/queryKeys';
import { updateGroup, uploadGroupImage } from '@/services/groups/groupsApi';
import type { GroupBody } from '@/services/groups/groupsTypes';
import type { IUser } from '@/services/models/user';
import { organizationError } from '@/services/organizations/organizationsApi';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@the-monkeys/ui/atoms/button';
import { useToast } from '@the-monkeys/ui/hooks/use-toast';

export default function NewOrganizationPage() {
  const auth = useAuth();
  return (
    <main className='mx-auto min-h-[70vh] w-full max-w-2xl px-4 py-6 pb-16 sm:px-6 lg:py-10'>
      <div className='mb-4'>
        <BackButton href='/organizations' />
      </div>
      <h1 className='font-newsreader text-3xl font-bold md:text-4xl'>
        Create an organization
      </h1>
      <p className='mb-6 mt-2 font-inter text-sm text-text-light/70 dark:text-text-dark/70'>
        Create a draft using your personal account. Choose who can find and join
        your community.
      </p>
      {!hasKnownViewer(auth) || auth.status === 'error' ? (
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
          to create an organization.
        </p>
      ) : (
        <OrganizationCreator
          key={auth.data.account_id || auth.data.username}
          viewer={auth.data.account_id || auth.data.username}
        />
      )}
    </main>
  );
}

function OrganizationCreator({ viewer }: { viewer: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const create = useCreateOrganization();
  const submitting = useRef(false);
  const mounted = useRef(true);
  const canContinue = () =>
    mounted.current &&
    accountIdentity(qc.getQueryData<IUser | null>(queryKeys.auth.session())) ===
      viewer;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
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
      const res = await create.mutateAsync(body);
      if (!canContinue()) return;
      slug = res.organization?.slug;
      if (!slug)
        throw new Error(
          'The organization draft was not returned. Try again with the same details.'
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
            title: 'Organization created, but an image upload failed',
            description: 'You can add images from the edit page.',
          });
        }
      }
      toast({ title: 'Organization draft created' });
      router.push(`${GROUPS_ROUTE}/${encodeURIComponent(slug)}/manage`);
    } catch (err) {
      if (!canContinue()) return;
      if (!slug) {
        submitting.current = false;
        setSaving(false);
        setError(organizationError(err));
      } else {
        setError('Your draft is saved. Open it below to continue.');
      }
    }
  };

  return (
    <>
      {error && (
        <p role='alert' className='mb-4 font-inter text-sm text-brand-orange'>
          {error}
        </p>
      )}
      {createdSlug && (
        <p className='mb-4 font-inter text-sm'>
          <Link
            className='text-brand-orange underline'
            href={`${GROUPS_ROUTE}/${encodeURIComponent(createdSlug)}/manage`}
          >
            Open saved organization draft
          </Link>
        </p>
      )}
      <GroupForm
        organization
        submitLabel='Create draft'
        saving={saving}
        onSubmit={onSubmit}
      />
    </>
  );
}
