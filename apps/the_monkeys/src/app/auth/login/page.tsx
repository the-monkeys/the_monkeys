'use client';

import { useEffect } from 'react';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import Icon from '@/components/icon';
import { API_URL } from '@/constants/api';
import useAuth from '@/hooks/auth/useAuth';
import {
  peekAuthCallback,
  rememberAuthCallback,
  safeCallbackPath,
} from '@/lib/authRedirect';
import { Button } from '@the-monkeys/ui/atoms/button';

import {
  FormHeader,
  FormHeading,
  FormSubheading,
} from '../components/formHeading';
import LoginForm from '../components/forms/LoginForm';

export default function LoginPage() {
  const { isSuccess, isLoading, isFetching, isFetched } = useAuth();
  const params = useSearchParams();
  const callbackURL = safeCallbackPath(params.get('callbackURL'));
  const router = useRouter();

  useEffect(() => {
    rememberAuthCallback(callbackURL);
  }, [callbackURL]);

  useEffect(() => {
    if (!isSuccess) return;
    const target = callbackURL || peekAuthCallback();
    // A cached guest discussion cannot show the signed-in viewer's ballot.
    if (target.startsWith('/discussions/')) {
      window.location.replace(target);
    } else {
      router.replace(target);
    }
  }, [callbackURL, isSuccess, router]);

  if (isSuccess) return null;

  return (
    <>
      <FormHeader>
        <FormHeading heading='Welcome Back' />
        <FormSubheading subheading='Enter your credentials, or sign in instantly with Google.' />
      </FormHeader>

      <div className='flex flex-col gap-2'>
        <LoginForm isLoading={isLoading || isFetching || !isFetched} />

        <Button className='w-full flex items-center gap-2' asChild>
          <Link href={API_URL + '/auth/google/login'} className='font-dm_sans'>
            <Icon name='RiGoogle' type='Fill' />
            <p className='font-dm_sans'>Login with Google</p>
          </Link>
        </Button>

        <div className='mt-8 text-center'>
          <span>New to Monkeys? </span>

          <Link
            href={
              callbackURL
                ? `/auth/register?callbackURL=${encodeURIComponent(callbackURL)}`
                : '/auth/register'
            }
            className='font-medium hover:underline text-brand-orange'
          >
            Join Monkeys
          </Link>
        </div>
      </div>
    </>
  );
}
