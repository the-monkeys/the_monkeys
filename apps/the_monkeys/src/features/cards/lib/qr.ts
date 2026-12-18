import type { CardState } from '../types';

const destinations = {
  contact: {
    target: 'contact',
    short: 'Scan to save',
    label: 'Scan to save contact',
  },
  link: { target: 'link', short: 'Open link', label: 'Scan to open link' },
  whatsapp: {
    target: 'whatsapp',
    short: 'WhatsApp',
    label: 'Chat on WhatsApp',
  },
} as const;

// Only older documents with no target implicitly share contact details.
export function qrDestination(target: unknown = 'contact') {
  return target === 'contact' || target === 'link' || target === 'whatsapp'
    ? destinations[target]
    : null;
}

export function qrLinkUrl(raw: unknown) {
  if (typeof raw !== 'string') return;
  const text = raw.trim();
  if (!/^https:\/\/[^/\\\s]/i.test(text) || /[\\\r\n\t]/.test(text)) return;
  try {
    const url = new URL(text);
    if (url.protocol === 'https:' && !url.username && !url.password)
      return url.href;
  } catch {
    // Incomplete links are kept only in the current edit.
  }
}

/** Used for both drafts and server documents. Never change the live input. */
export function persistedCard(state: CardState): CardState {
  const { qrLink, ...customization } = state.customization;
  if (!qrDestination(customization.qrTarget)) customization.qrTarget = null;
  if (customization.showQr === true && customization.qrTarget === 'link') {
    const url = qrLinkUrl(qrLink);
    if (url)
      return { ...state, customization: { ...customization, qrLink: url } };
  }
  return { ...state, customization };
}
