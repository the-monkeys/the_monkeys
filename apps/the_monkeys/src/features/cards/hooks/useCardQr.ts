'use client';

import { useEffect, useState } from 'react';

import QRCode from 'qrcode';

import { qrDestination, qrLinkUrl } from '../lib/qr';
import { generateVCard } from '../lib/vcard';
import { CardCustomization, CardInput } from '../types';

function payload({ contact, socialLinks }: CardInput, c: CardCustomization) {
  if (c.showQr !== true) return {};
  const destination = qrDestination(c.qrTarget);
  if (!destination) return { error: 'Choose a supported QR destination.' };
  if (destination.target === 'link') {
    const value = qrLinkUrl(c.qrLink);
    if (value) return { value };
    return { error: 'Enter an HTTPS link without a username or password.' };
  }
  if (destination.target === 'whatsapp') {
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
  const legacy = !c.layoutVersion;
  const [result, setResult] = useState<{
    value: string;
    legacy: boolean;
    image?: string;
  }>();
  useEffect(() => {
    if (!value) {
      setResult(undefined);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      QRCode.toDataURL(value, {
        errorCorrectionLevel: 'M',
        ...(legacy
          ? {
              margin: 0,
              width: 512,
              color: { dark: '#0A0A0AFF', light: '#FFFFFFFF' },
            }
          : { margin: 4, width: 768 }),
      })
        .then((image) => {
          if (!cancelled) setResult({ value, legacy, image });
        })
        .catch(() => {
          if (!cancelled) setResult({ value, legacy });
        });
    }, 125);
    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [value, legacy]);
  // Never export the previous code while a newly edited destination is encoding.
  const current =
    result?.value === value && result?.legacy === legacy ? result : undefined;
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
