'use client';

import { useEffect, useState } from 'react';

import LegalPage from '@/components/LegalPage';
import { AnalyticsConsentControls } from '@/components/analytics/AnalyticsConsentControls';
import type { AnalyticsProps } from '@/components/analytics/PageAnalytics';
import {
  articleDiagnosticsAllowed,
  articleDiagnosticsKey,
} from '@/lib/articleDiagnostics';
import Content from '@/markdown/cookies.mdx';
import { MDXProvider } from '@mdx-js/react';

export const CookiesContent = (analyticsProps: AnalyticsProps) => {
  const [allowed, setAllowed] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setAllowed(articleDiagnosticsAllowed());
  }, []);
  function update(value: boolean) {
    try {
      localStorage.setItem(articleDiagnosticsKey, value ? 'allow' : 'deny');
      setAllowed(value);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <MDXProvider>
      <LegalPage
        title='Cookies Policy'
        date='01-12-2024'
        content={
          <>
            <AnalyticsConsentControls {...analyticsProps} />
            <p className='mt-4 text-sm'>
              When you read while signed in, administrators can see your account’s
              article opens, reading time and engagement totals, including for
              individual articles. Signed-out reads are counted separately.
            </p>
            <label className='my-6 flex items-start gap-3'>
              <input
                type='checkbox'
                className='mt-1'
                checked={allowed}
                onChange={(e) => update(e.target.checked)}
              />
              <span>
                Allow optional article diagnostics on this browser
                <span className='mt-1 block text-sm'>
                  Share device type, browser and operating system family and
                  major version, and how you arrived (such as search or social).
                  Monkeys receives a category without the referring URL.
                  A shortened network address can help estimate your region.
                  You can turn this off at any time.
                </span>
              </span>
            </label>
            {failed && (
              <p role='alert'>Your browser could not save this choice.</p>
            )}
            <Content />
          </>
        }
      />
    </MDXProvider>
  );
};
