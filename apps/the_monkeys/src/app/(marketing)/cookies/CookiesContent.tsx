'use client';

import LegalPage from '@/components/LegalPage';
import { AnalyticsConsentControls } from '@/components/analytics/AnalyticsConsentControls';
import type { AnalyticsProps } from '@/components/analytics/PageAnalytics';
import Content from '@/markdown/cookies.mdx';
import { MDXProvider } from '@mdx-js/react';

export const CookiesContent = (analyticsProps: AnalyticsProps) => {
  return (
    <MDXProvider>
      <LegalPage
        title='Cookies Policy'
        date='01-12-2024'
        content={
          <>
            <AnalyticsConsentControls {...analyticsProps} />
            <Content />
          </>
        }
      />
    </MDXProvider>
  );
};
