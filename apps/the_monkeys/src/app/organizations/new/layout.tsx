import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create organization',
  robots: { index: false, follow: true },
};
export default function NewOrganizationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
