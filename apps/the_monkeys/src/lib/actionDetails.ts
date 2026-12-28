import type { InternalAxiosRequestConfig } from 'axios';

import { articleDiagnosticsAllowed, articleSource } from './articleDiagnostics';
import { referralPage } from './referrals';

export const actionDetailsKey = 'monkeys.action-details.v1';
let entry: string | undefined;

function source() {
  if (
    typeof window === 'undefined' ||
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl ||
    !articleDiagnosticsAllowed(actionDetailsKey)
  )
    return;
  return 'v1:' + articleSource(document.referrer, entry);
}

export function actionHeader(method = '', url = '', base = '') {
  if (
    !/^\/api\/v[12]$/.test(base) ||
    !/^(post|put|patch|delete)$/i.test(method)
  )
    return;
  if (
    !/^\/?(blog|user|discussions|events|groups|group-invites|storage)\//.test(
      url + '/'
    ) ||
    url.includes('\\')
  )
    return;
  return source();
}

// Re-evaluate on token refresh too, in case consent changed since the first attempt.
export function setActionHeader(config: InternalAxiosRequestConfig) {
  const name = 'X-Monkeys-Activity-Details';
  const value = actionHeader(config.method, config.url, config.baseURL);
  if (value) config.headers.set(name, value);
  else config.headers.delete(name);
}

type Action =
  | 'studio'
  | 'snapshot'
  | 'cards'
  | 'magazine-cover'
  | 'event'
  | 'group'
  | 'snapshot_download'
  | 'snapshot_copy'
  | 'card_download'
  | 'card_copy'
  | 'cover_download'
  | 'cover_share'
  | 'cover_copy';

export function actionEvent(action: Action) {
  const value = source();
  if (!value) return;
  void fetch('/api/v2/activity/actions/' + action, {
    method: 'POST',
    headers: { 'X-Monkeys-Activity-Details': value },
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    keepalive: true,
  }).catch(() => {});
}

export function actionPage(pathname: string): Action | undefined {
  if (!entry && typeof window !== 'undefined')
    entry = location.origin + location.pathname;
  if (/^\/studio\/?$/.test(pathname)) return 'studio';
  const page = referralPage(pathname);
  if (!page?.item) return;
  if (page.section === 'Events') return 'event';
  if (page.section === 'Groups') return 'group';
  if (
    page.section === 'Studio' &&
    (page.item === 'snapshot' ||
      page.item === 'cards' ||
      page.item === 'magazine-cover')
  )
    return page.item;
}
