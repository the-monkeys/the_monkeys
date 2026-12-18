'use client';

import { useEffect, useState } from 'react';

import QRCode from 'qrcode';

import { generateVCard } from '../lib/vcard';
import { CardCustomization, CardInput } from '../types';

function payload({ contact, socialLinks }: CardInput, c: CardCustomization) {
  if (!c.showQr) return {};
  if (c.qrTarget === 'link') {
    try {
      const url = new URL(c.qrLink?.trim() ?? '');
      if (url.protocol === 'https:' && !url.username && !url.password)
        return { value: url.href };
    } catch {
      /* Show the same guidance for incomplete and invalid links. */
    }
    return { error: 'Enter an HTTPS link without a username or password.' };
  }
  if (c.qrTarget === 'whatsapp') {
    const phone = contact.phone?.replace(/[\s().-]/g, '');
    if (!phone || !/^\+[1-9]\d{6,14}$/.test(phone))
      return {
        error: 'Add a phone number with its country code, starting with +.',
      };
    return { value: 'https://wa.me/' + phone.slice(1) };
  }
  if (!contact.firstName && !contact.lastName && !contact.email) return {};
  return { value: generateVCard(contact, socialLinks) };
}

export function useCardQr(input: CardInput, c: CardCustomization) {
  const { value, error } = payload(input, c);
  const [result, setResult] = useState<{ value: string; image?: string }>();
  useEffect(() => {
    if (!value) {
      setResult(undefined);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      QRCode.toDataURL(value, {
        errorCorrectionLevel: 'M',
        margin: 4,
        width: 768,
      })
        .then((image) => {
          if (!cancelled) setResult({ value, image });
        })
        .catch(() => {
          if (!cancelled) setResult({ value });
        });
    }, 125);
    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [value]);
  // Never export the previous code while a newly edited destination is encoding.
  const current = result?.value === value ? result : undefined;
  return {
    qrDataUrl: current?.image,
    qrPending: !!value && !current,
    qrError:
      error ||
      (current && !current.image
        ? 'Could not create a QR code. Shorten the details or turn QR off.'
        : undefined),
  };
}
