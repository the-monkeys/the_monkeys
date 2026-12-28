'use client';

import { useRef } from 'react';

import { actionEvent } from '@/lib/actionDetails';

import { qrDestination } from '../lib/qr';
import { CardCustomization } from '../types';

export function CardQrOptions({
  customization: c,
  onChange,
  qrDataUrl,
  qrError,
}: {
  customization: CardCustomization;
  onChange: (patch: Partial<CardCustomization>) => void;
  qrDataUrl?: string;
  qrError?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const target = qrDestination(c.qrTarget)?.target;
  return (
    <div className='flex min-w-0 flex-col gap-3 text-sm'>
      <label className='flex items-center gap-2'>
        <input
          id='card-show-qr'
          className='h-4 w-4 accent-brand-orange'
          type='checkbox'
          checked={c.showQr}
          onChange={(e) => onChange({ showQr: e.target.checked })}
        />
        Show QR code on card
      </label>
      {c.showQr && (
        <>
          <label>
            When scanned
            <select
              className='mt-1 block h-10 w-full rounded-md border border-input bg-background px-2'
              value={target ?? ''}
              onChange={(e) =>
                onChange({
                  qrTarget: e.target.value as CardCustomization['qrTarget'],
                })
              }
              aria-label='QR destination'
            >
              {!target && (
                <option value='' disabled>
                  Choose a destination
                </option>
              )}
              <option value='contact'>Save contact</option>
              <option value='link'>Open a link</option>
              <option value='whatsapp'>Chat on WhatsApp</option>
            </select>
          </label>
          {target === 'link' ? (
            <label>
              Website, portfolio or booking link
              <input
                type='url'
                className='mt-1 block h-10 w-full min-w-0 rounded-md border border-input bg-background px-2'
                placeholder='https://example.com/book'
                maxLength={512}
                value={c.qrLink ?? ''}
                onChange={(e) => onChange({ qrLink: e.target.value })}
              />
            </label>
          ) : target ? (
            <p className='text-xs text-foreground/70'>
              {target === 'whatsapp'
                ? 'Uses the phone number in Contact Information.'
                : 'Includes your contact details, address and social links when provided.'}
            </p>
          ) : null}
          {qrError && (
            <p role='alert' className='text-xs text-destructive'>
              {qrError}
            </p>
          )}
          {qrDataUrl && (
            <div className='flex flex-wrap gap-4'>
              <button
                type='button'
                className='underline underline-offset-4'
                onClick={() => dialog.current?.showModal()}
              >
                Show large QR
              </button>
              <a
                className='underline underline-offset-4'
                href={qrDataUrl}
                download='business-card-qr.png'
                onClick={() => actionEvent('card_download')}
              >
                Download QR
              </a>
              <dialog
                aria-label='Scan QR code'
                className='m-auto max-w-[92vw] rounded-xl bg-white p-4 text-black backdrop:bg-black/60'
                ref={dialog}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className='max-h-[70dvh] w-[min(75vw,70dvh,420px)]'
                  src={qrDataUrl}
                  alt='Scan QR code'
                />
                <button
                  className='block w-full p-2 font-medium'
                  type='button'
                  onClick={() => dialog.current?.close()}
                >
                  Close
                </button>
              </dialog>
            </div>
          )}
        </>
      )}
    </div>
  );
}
