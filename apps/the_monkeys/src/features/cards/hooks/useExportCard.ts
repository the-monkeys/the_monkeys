'use client';

import { RefObject } from 'react';

import { useExport } from '@/features/snapshot/hooks/useExport';

import { CardExportOptions } from '../types';

export interface UseExportCardOpts {
  width: number;
  height: number;
}

export function useExportCard(
  nodeRef: RefObject<HTMLDivElement | null>,
  dimensions: UseExportCardOpts
) {
  const { exportImage, ...status } = useExport(nodeRef, dimensions);
  return {
    ...status,
    exportImage: (opts: CardExportOptions = {}) =>
      exportImage({ pixelRatio: 3, filename: 'business-card', ...opts }),
  };
}
