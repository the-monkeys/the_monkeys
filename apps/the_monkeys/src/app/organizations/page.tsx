import { pageMetadata } from '@/lib/seo';

import OrganizationsPageClient from './OrganizationsPageClient';

export const metadata = pageMetadata({
  title: 'Organizations | Monkeys',
  description: 'Discover organizations and their communities on Monkeys.',
  path: '/organizations',
});

export default function OrganizationsPage() {
  return <OrganizationsPageClient />;
}
