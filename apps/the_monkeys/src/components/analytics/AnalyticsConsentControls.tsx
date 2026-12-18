'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { getAnalyticsConsentStore, getGaMeasurementId } from '@/lib/analytics';
import { Button } from '@the-monkeys/ui/atoms/button';

import type { AnalyticsProps } from './PageAnalytics';

export function AnalyticsConsentControls({
  measurementId,
  propertyReviewed = false,
}: AnalyticsProps) {
  const consent = getAnalyticsConsentStore();
  const scope = useSyncExternalStore(
    consent.subscribe,
    consent.getScope,
    () => 'off' as const
  );
  const [mounted, setMounted] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (
    !mounted ||
    !propertyReviewed ||
    !getGaMeasurementId(
      measurementId,
      process.env.NODE_ENV,
      window.location.hostname
    )
  )
    return null;

  function choose(allow: boolean) {
    setSaveFailed(!consent.set(allow));
  }
  return (
    <section
      aria-labelledby='analytics-choice-heading'
      className='not-prose my-8 space-y-3 rounded-lg border border-foreground-light p-4 text-left dark:border-foreground-dark'
    >
      <h2 id='analytics-choice-heading' className='text-lg font-semibold'>
        Optional Google Analytics
      </h2>
      <p>
        Help us understand visits to public sections of Monkeys and use of the
        magazine cover maker, including creations, downloads, shares and
        sign-ups. If you enable cover analytics, we remember in this browser
        whether you have created a cover so we can measure repeat use. Cover
        photos and text are excluded. Google may also record basic device and
        session information.
      </p>
      <p>
        This choice applies to Google Analytics in this browser. It does not
        change other site tools.
      </p>
      <p role='status'>
        {scope === 'pages'
          ? 'Google Analytics is on for public page views only. Cover analytics is off.'
          : `Google Analytics is ${scope === 'full' ? 'on' : 'off'} for this browser.`}
      </p>
      <div className='flex flex-wrap gap-3'>
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={scope === 'full'}
          onClick={() => choose(true)}
        >
          {scope === 'pages' ? 'Enable cover analytics' : 'Enable analytics'}
        </Button>
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={scope === 'off'}
          onClick={() => choose(false)}
        >
          Disable analytics
        </Button>
      </div>
      {saveFailed && (
        <p role='alert'>
          Your choice could not be saved. Google Analytics is off for this
          visit.
        </p>
      )}
    </section>
  );
}
