import { articleDiagnosticsAllowed } from './articleDiagnostics';

export const referralKey = 'monkeys.referrals.v1';
const pages = new Map(
  Object.entries({
    '': 'Home',
    feed: 'Following',
    blog: 'Articles',
    discussions: 'Discussions',
    groups: 'Groups',
    events: 'Events',
    studio: 'Studio',
    snapshot: 'Studio',
    cards: 'Studio',
    orbiter: 'Orbiter',
    topics: 'Topics',
    search: 'Search',
    learn: 'Learning',
    library: 'Library',
    notifications: 'Notifications',
    about: 'Information',
    'contact-us': 'Information',
    support: 'Information',
    terms: 'Information',
    privacy: 'Information',
  })
);
const excluded =
  /^(auth|api|new|edit|create|settings|admin|private|invite|manage|requests|members|preview|cookies|activity|reset-password|login|logout|register|account|verify-email)$/i;

// Match content routes only. No search terms, account names, card IDs or invite links.
export function referralPage(path: string) {
  if (!path.startsWith('/') || path.startsWith('//')) return;
  const parts = path.split(/[?#]/, 1)[0].replace(/\/$/, '').split('/').slice(1);
  const [route = '', slug] = parts;
  if (
    parts.length === 2 &&
    slug === 'new' &&
    (route === 'snapshot' || route === 'cards')
  )
    return { section: 'Studio', item: route };
  if (parts.some((v) => excluded.test(v))) return;
  const section = pages.get(route);
  if (!section)
    return parts.length === 1 && /^[\w.-]+$/.test(route)
      ? { section: 'Profiles', item: '' }
      : undefined;
  if (section === 'Studio') {
    if (route === 'studio' && slug !== 'magazine-cover') return;
    return { section, item: route === 'studio' ? 'magazine-cover' : route };
  }
  if (!slug) return { section, item: '' };
  if (
    parts.length !== 2 ||
    !['blog', 'discussions', 'groups', 'events', 'topics', 'orbiter'].includes(
      route
    )
  )
    return;
  const key = route === 'blog' ? slug.split('-').pop() : slug;
  return { section, item: key && /^[\w][\w-]{0,159}$/.test(key) ? key : '' };
}

const sites: Record<string, string> = {
  'google.com': 'Google',
  'google.co.in': 'Google',
  'google.co.uk': 'Google',
  'bing.com': 'Bing',
  'duckduckgo.com': 'DuckDuckGo',
  'search.yahoo.com': 'Yahoo',
  'chatgpt.com': 'ChatGPT',
  'chat.openai.com': 'ChatGPT',
  'perplexity.ai': 'Perplexity',
  'gemini.google.com': 'Gemini',
  'claude.ai': 'Claude',
  'linkedin.com': 'LinkedIn',
  'lnkd.in': 'LinkedIn',
  'facebook.com': 'Facebook',
  'instagram.com': 'Instagram',
  'x.com': 'X',
  'twitter.com': 'X',
  't.co': 'X',
  'reddit.com': 'Reddit',
  'whatsapp.com': 'WhatsApp',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  't.me': 'Telegram',
  'telegram.org': 'Telegram',
  'threads.net': 'Threads',
  'threads.com': 'Threads',
};

export function referralSource(referrer: string, previous?: string) {
  if (previous) return previous;
  try {
    const url = new URL(referrer);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return 'Direct or unknown';
    if (
      url.origin === location.origin ||
      /^(www\.)?monkeys\.com\.co$/.test(url.hostname)
    ) {
      const from = referralPage(url.pathname);
      return from ? 'Monkeys / ' + from.section : 'Monkeys';
    }
    const host = url.hostname.replace(/^(www|m|l|lm|web)\./, '');
    return Object.hasOwn(sites, host) ? sites[host] : 'Other site';
  } catch {
    return 'Direct or unknown';
  }
}

function enabled() {
  return (
    navigator.doNotTrack !== '1' &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl &&
    articleDiagnosticsAllowed(referralKey)
  );
}

// Scoped to one document. The original external referrer survives Next navigation,
// so carry the prior section only, even when an intervening route was excluded.
export function observeReferrals() {
  let path = '';
  let previous = '';
  let source = '';
  let sent = false;
  return (pathname: string) => {
    const page = referralPage(pathname);
    if (path !== pathname) {
      source = previous;
      previous = page ? 'Monkeys / ' + page.section : 'Monkeys';
      path = pathname;
      sent = false;
    }
    if (sent || !page || !enabled()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function visible() {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible' || sent) return;
      timer = setTimeout(() => {
        if (sent || document.visibilityState !== 'visible' || !enabled())
          return;
        sent = true;
        const visit = Array.from(
          crypto.getRandomValues(new Uint8Array(16)),
          (n) => n.toString(16).padStart(2, '0')
        ).join('');
        const request: RequestInit = {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          referrerPolicy: 'no-referrer',
          body: JSON.stringify({
            ...page,
            visit,
            source: referralSource(document.referrer, source),
            consent: true,
          }),
          keepalive: true,
        };
        // An initial write can complete after the gateway times out. Reuse the
        // same id on the single retry so Elasticsearch counts it only once.
        const send = () => fetch('/api/v2/activity/referrals', request);
        void send()
          .then(
            (response) => response.status === 503,
            () => true
          )
          .then((retry) => {
            if (
              retry &&
              path === pathname &&
              document.visibilityState === 'visible' &&
              enabled()
            )
              return send();
          })
          .catch(() => {});
      }, 1500);
    }
    visible();
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  };
}
