'use client';

import Link from 'next/link';

import { StudioTabs } from '@/components/StudioTabs';
import { StudioQuestions } from '@/components/seo/StudioQuestions';
import { CardGallery } from '@/features/cards/components/CardGallery';
import { CardTemplatePreview } from '@/features/cards/components/CardTemplatePicker';
import { CardsAuthGuard } from '@/features/cards/components/CardsAuthGuard';
import { CARD_TEMPLATES } from '@/features/cards/registry';
import { loginHref } from '@/lib/authRedirect';
import { CARDS_SEO } from '@/lib/seo';

function PublicTemplates() {
  return (
    <>
      <header className='mb-8 flex flex-wrap items-end justify-between gap-5 md:my-10'>
        <div className='max-w-2xl'>
          <h1 className='text-balance font-newsreader text-4xl leading-tight tracking-tight sm:text-5xl'>
            Free digital business card maker
          </h1>
          <p className='mt-3 text-sm leading-relaxed opacity-80 sm:text-base'>
            Browse free templates and choose what your QR code opens. Sign in to
            add a photo and logo, save your card and download a PNG, JPEG or
            vCard.
          </p>
        </div>
        <Link
          href={loginHref('/cards/new')}
          prefetch={false}
          className='rounded-full bg-brand-orange px-5 py-3 text-sm font-semibold text-white hover:brightness-95'
        >
          Sign in to create a card
        </Link>
      </header>
      <section aria-labelledby='templates'>
        <h2 id='templates' className='mb-4 font-newsreader text-2xl'>
          Business card templates
        </h2>
        <div className='grid gap-x-5 gap-y-7 sm:grid-cols-2 xl:grid-cols-3'>
          {CARD_TEMPLATES.map((tpl) => (
            <figure className='min-w-0' key={tpl.id}>
              <CardTemplatePreview id={tpl.id} />
              <figcaption className='mt-3 text-sm'>
                <h3 className='font-semibold'>{tpl.label}</h3>
                <p className='mt-1 opacity-75'>{tpl.description}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className='mt-6 text-xs opacity-70'>
          Sample cards made with Monkeys Studio · monkeys.com.co
        </p>
      </section>
      <StudioQuestions faqs={CARDS_SEO.faqs} />
    </>
  );
}

export default function CardsPageClient() {
  return (
    <div className='mx-auto w-full max-w-6xl px-4 py-6'>
      <StudioTabs active='card' />
      <CardsAuthGuard guest={<PublicTemplates />}>
        <CardGallery />
      </CardsAuthGuard>
    </div>
  );
}
