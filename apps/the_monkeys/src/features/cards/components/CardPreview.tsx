'use client';

import { forwardRef } from 'react';

import { SnapshotStage } from '@/features/snapshot/components/SnapshotPreview';

import { getTemplateById } from '../registry';
import { getThemeById } from '../themes';
import { CardCustomization, CardInput } from '../types';

export interface CardPreviewProps {
  input: CardInput;
  templateId: string;
  themeId: string;
  customization: CardCustomization;
  qrDataUrl?: string;
  maxPreviewWidth?: number;
  stageBackground?: string;
  className?: string;
}

/**
 * Renders the business card at native pixel size, then CSS-scales to fit
 * the available container — same approach as SnapshotPreview.
 */
export const CardPreview = forwardRef<HTMLDivElement, CardPreviewProps>(
  function CardPreview(
    {
      input,
      templateId,
      themeId,
      customization,
      qrDataUrl,
      maxPreviewWidth,
      stageBackground = 'transparent',
      className,
    },
    ref
  ) {
    const template = getTemplateById(templateId);
    const theme = getThemeById(themeId);
    const Render = template.Render;
    return (
      <div
        className={className}
        style={{
          width: '100%',
          backgroundColor:
            stageBackground === 'transparent' ? undefined : stageBackground,
        }}
      >
        <SnapshotStage
          ref={ref}
          width={template.width}
          height={template.height}
          maxPreviewWidth={maxPreviewWidth}
        >
          <Render
            key={customization.fontFamily}
            input={input}
            theme={theme}
            customization={customization}
            qrDataUrl={qrDataUrl}
          />
        </SnapshotStage>
      </div>
    );
  }
);
