'use client';

import { useEffect, useLayoutEffect } from 'react';

import { usePathname } from 'next/navigation';

import { actionEvent, actionPage } from '@/lib/actionDetails';
import { CoverEvent, createPageAnalytics } from '@/lib/analytics';
import { observeReferrals } from '@/lib/referrals';

export type AnalyticsProps = {
  measurementId?: string;
  propertyReviewed?: boolean;
};
// The deployment configuration is fixed for a document; preserve the loader and dedupe across remounts.
let analytics: ReturnType<typeof createPageAnalytics> | undefined;
const observePage = observeReferrals();

export function trackCover(event: CoverEvent) {
  analytics?.coverEvent(event);
}

export function recordCoverRegistration() {
  analytics?.coverRegistered();
}

export function PageAnalytics({
  measurementId,
  propertyReviewed = false,
}: AnalyticsProps) {
  const pathname = usePathname();
  useEffect(() => (pathname ? observePage(pathname) : undefined), [pathname]);
  useEffect(() => {
    const action = pathname && actionPage(pathname);
    if (!action) return;
    const send = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', send);
      actionEvent(action);
    };
    const timer = setTimeout(send, 0);
    document.addEventListener('visibilitychange', send);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', send);
    };
  }, [pathname]);
  useLayoutEffect(() => {
    analytics ??= createPageAnalytics({
      measurementId,
      propertyReviewed,
      mode: process.env.NODE_ENV,
      hostname: window.location.hostname,
    });
    analytics.setPathname(pathname);
  }, [measurementId, pathname, propertyReviewed]);
  // Keep the controller connected across the registration redirect.
  useLayoutEffect(() => analytics?.connect(), []);
  return null;
}
