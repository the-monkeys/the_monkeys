import { redirect } from 'next/navigation';

import { CREATE_ORGANIZATION_ROUTE } from '@/constants/routeConstants';

export default function NewOrganizationPage() {
  redirect(CREATE_ORGANIZATION_ROUTE);
}
