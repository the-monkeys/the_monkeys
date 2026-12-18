'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

import { createDefaultState, defaultCardFont } from '../defaults';
import {
  CardContact,
  CardCustomization,
  CardInput,
  CardState,
  SocialLink,
} from '../types';

export interface UseCardEditorOpts {
  initial?: Partial<CardState>;
}

export const useCardEditor = ({ initial }: UseCardEditorOpts = {}) => {
  const [state, setState] = useState<CardState>(() =>
    createDefaultState(initial)
  );

  const updateContact = useCallback((patch: Partial<CardContact>) => {
    setState((s) => ({
      ...s,
      input: {
        ...s.input,
        contact: { ...s.input.contact, ...patch },
      },
    }));
  }, []);

  const updateInput = useCallback((patch: Partial<CardInput>) => {
    setState((s) => ({
      ...s,
      input: { ...s.input, ...patch },
    }));
  }, []);

  const setSocialLinks = useCallback((links: SocialLink[]) => {
    setState((s) => ({
      ...s,
      input: { ...s.input, socialLinks: links },
    }));
  }, []);

  const useTemplateFont = useRef(!initial?.customization);
  const setTemplate = useCallback((templateId: string) => {
    const defaultFont = useTemplateFont.current && defaultCardFont(templateId);
    setState((s) =>
      s.templateId === templateId
        ? s
        : {
            ...s,
            templateId,
            customization: {
              ...s.customization,
              layoutVersion: 2,
              fontFamily: defaultFont || s.customization.fontFamily,
            },
          }
    );
  }, []);

  const setTheme = useCallback((themeId: string) => {
    setState((s) => ({ ...s, themeId }));
  }, []);

  const updateCustomization = useCallback(
    (patch: Partial<CardCustomization>) => {
      if (patch.fontFamily) useTemplateFont.current = false;
      setState((s) => ({
        ...s,
        customization: { ...s.customization, ...patch },
      }));
    },
    []
  );

  return useMemo(
    () => ({
      state,
      updateContact,
      updateInput,
      setSocialLinks,
      setTemplate,
      setTheme,
      updateCustomization,
    }),
    [
      state,
      updateContact,
      updateInput,
      setSocialLinks,
      setTemplate,
      setTheme,
      updateCustomization,
    ]
  );
};
