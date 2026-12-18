import { CardState } from '../types';
import { persistedCard } from './qr';

// Never read, migrate or clear the old unowned "monkeys_card_draft" key.
const draftKey = (accountId: string) => `monkeys_card_draft:${accountId}`;

export interface SavedCard {
  id: string;
  name: string;
  state: CardState;
  createdAt: string;
  updatedAt: string;
}

export const loadDraft = (accountId?: string): CardState | undefined => {
  if (!accountId || typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(draftKey(accountId));
    return raw ? persistedCard(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
};

export const saveDraft = (accountId: string | undefined, state: CardState) => {
  if (!accountId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      draftKey(accountId),
      JSON.stringify(persistedCard(state))
    );
  } catch {
    /* storage full or unavailable — ignore */
  }
};

export const clearDraft = (accountId?: string) => {
  if (!accountId || typeof window === 'undefined') return;
  try {
    localStorage.removeItem(draftKey(accountId));
  } catch {
    /* ignore */
  }
};
