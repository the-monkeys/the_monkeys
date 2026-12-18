'use client';

import { memo } from 'react';

import { createDefaultState } from '../defaults';
import { CARD_TEMPLATES } from '../registry';
import { CardInput } from '../types';
import { CardPreview } from './CardPreview';

const example: CardInput = {
  contact: {
    firstName: 'Maya',
    lastName: 'Rao',
    jobTitle: 'Creative Director',
    company: 'Meridian Studio',
    email: 'maya@example.com',
    phone: '+1 202 555 0185',
    website: 'example.com',
  },
  avatarUrl: '/magazine/cover-story.webp',
  socialLinks: [],
};

export function CardTemplatePreview({ id }: { id: string }) {
  return (
    <div
      aria-hidden
      data-nosnippet=''
      className='pointer-events-none overflow-hidden rounded border border-black/10'
    >
      <CardPreview
        input={example}
        themeId='light'
        templateId={id}
        customization={createDefaultState({ templateId: id }).customization}
      />
    </div>
  );
}

export interface CardTemplatePickerProps {
  value: string;
  onChange: (templateId: string) => void;
}

export const CardTemplatePicker = memo(function CardTemplatePicker({
  value,
  onChange,
}: CardTemplatePickerProps) {
  return (
    <div
      role='group'
      aria-label='Card template'
      className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3'
    >
      {CARD_TEMPLATES.map((tpl) => (
        <button
          key={tpl.id}
          type='button'
          aria-label={tpl.label}
          aria-pressed={value === tpl.id}
          onClick={() => onChange(tpl.id)}
          title={tpl.description}
          className='min-w-0 rounded-lg border border-foreground/15 p-1.5 text-left hover:border-brand-orange aria-pressed:border-brand-orange aria-pressed:ring-1 aria-pressed:ring-brand-orange'
        >
          <CardTemplatePreview id={tpl.id} />
          <span className='mt-1.5 block px-0.5 text-xs font-medium'>
            {tpl.label}
          </span>
        </button>
      ))}
    </div>
  );
});
