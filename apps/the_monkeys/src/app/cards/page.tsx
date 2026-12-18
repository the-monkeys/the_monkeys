import { JsonLd } from '@/components/seo/JsonLd';
import { CARDS_SEO } from '@/lib/seo';
import { studioHubGraph } from '@/lib/seoSchema';

import CardsPageClient from './CardsPageClient';

export default function CardsPage() {
  return (
    <>
      <JsonLd
        data={studioHubGraph({
          ...CARDS_SEO,
          name: CARDS_SEO.title,
          featureList: [
            'Digital business card templates',
            'QR code for contacts, booking links, portfolios or WhatsApp',
            'Download PNG, JPEG, or vCard',
            'Photo, logo, and social links',
          ],
        })}
      />
      <CardsPageClient />
    </>
  );
}
