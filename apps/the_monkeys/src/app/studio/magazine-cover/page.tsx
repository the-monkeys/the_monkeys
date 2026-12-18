import { StudioTabs } from '@/components/StudioTabs';
import { JsonLd } from '@/components/seo/JsonLd';
import { MagazineStudio } from '@/features/snapshot/magazine/MagazineStudio';
import { MAGAZINE_SEO, pageMetadata } from '@/lib/seo';
import { studioHubGraph } from '@/lib/seoSchema';

export const metadata = pageMetadata(MAGAZINE_SEO);

export default function MagazinePage() {
  return (
    <div className='mx-auto max-w-6xl pb-24'>
      <JsonLd
        data={studioHubGraph({
          ...MAGAZINE_SEO,
          name: MAGAZINE_SEO.title,
          featureList: [
            'Founder, artist, travel, graduation and wedding cover templates',
            'Editable headlines, edition and issue date',
            'Local photo editing',
            'PNG and JPEG downloads',
          ],
        })}
      />
      <StudioTabs active='magazine' />
      <MagazineStudio />
    </div>
  );
}
