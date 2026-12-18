import { StudioTabs } from '@/components/StudioTabs';
import { JsonLd } from '@/components/seo/JsonLd';
import { MagazineStudio } from '@/features/snapshot/magazine/MagazineStudio';
import { pageMetadata } from '@/lib/seo';
import { studioHubGraph } from '@/lib/seoSchema';

const page = {
  path: '/studio/magazine-cover',
  title: 'Free Magazine Cover Maker | Monkeys Studio',
  description:
    'Put yourself on a magazine cover. Create a personalised magazine cover with your photo, name and headlines. Download a PNG or JPEG for free, no sign-up required.',
};

export const metadata = pageMetadata(page);

export default function MagazinePage() {
  return (
    <div className='mx-auto max-w-6xl pb-24'>
      <JsonLd
        data={studioHubGraph({
          ...page,
          name: page.title,
          featureList: [
            'Personalised magazine covers',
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
