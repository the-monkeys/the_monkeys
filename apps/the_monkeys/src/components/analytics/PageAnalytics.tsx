'use client';

import { useEffect, useLayoutEffect } from 'react';

import { usePathname } from 'next/navigation';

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
