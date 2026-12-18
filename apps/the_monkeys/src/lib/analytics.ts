/** Only fixed labels leave this module; actual pathnames are used for in-memory deduplication. */
const CANONICAL_ORIGIN = 'https://monkeys.com.co';
const SAFE_FALLBACK = {
  page_location: `${CANONICAL_ORIGIN}/`,
  page_path: '/',
  page_title: 'Monkeys',
  page_referrer: '',
};
const CONSENT_KEY = 'monkeys.analytics-consent.v1';
const CONSENT_EVENT = 'monkeys:analytics-consent';
const DENIED = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
};

type AnalyticsPage = {
  page_location: string;
  page_path: string;
  page_title: string;
};
type AnalyticsWindow = Window & { dataLayer?: IArguments[] };
export type AnalyticsOptions = {
  measurementId?: string;
  mode?: string;
  hostname: string;
  propertyReviewed: boolean;
};

export function getGaMeasurementId(
  value: string | undefined,
  mode: string | undefined,
  hostname: string
): string | null {
  return mode === 'production' &&
    ['monkeys.com.co', 'www.monkeys.com.co'].includes(hostname) &&
    /^G-[A-Z0-9]{10}$/.test(value ?? '')
    ? value!
    : null;
}

export function getBingVerification(
  value: string | undefined
): Record<string, string> | undefined {
  return /^[a-fA-F0-9]{32}$/.test(value ?? '')
    ? { 'msvalidate.01': value! }
    : undefined;
}

const coverPath = '/studio/magazine-cover';
const repeatKey = 'monkeys.cover-created.v1';
export type CoverEvent = 'cover_completed' | 'cover_download' | 'cover_share';
const PUBLIC_SECTIONS: Record<string, string> = {
  [coverPath]: 'Magazine cover',
  '/': 'Home',
  '/blog': 'Articles',
  '/events': 'Events',
  '/groups': 'Groups',
  '/discussions': 'Discussions',
  '/topics': 'Topics',
  '/learn': 'Learning',
  '/snapshot': 'Studio',
  '/cards': 'Studio',
  '/about': 'About',
  '/cookies': 'Cookie Policy',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms',
  '/contact-us': 'Contact',
  '/support': 'Support',
};
const DETAIL_SECTIONS = new Set([
  'blog',
  'events',
  'groups',
  'discussions',
  'topics',
]);
const PRIVATE_SEGMENT =
  /^(auth|login|logout|register|settings|library|edit|editor|manage|admin|private|new|create|preview|requests|members|invite|account|profile|api|components|utils)$/i;

function pathnameOnly(value: string): string {
  return value.split(/[?#]/, 1)[0];
}

export function getAnalyticsPage(value: string): AnalyticsPage | null {
  const path = pathnameOnly(value);
  let segments: string[];
  try {
    segments = decodeURIComponent(path).split('/').slice(1);
  } catch {
    return null;
  }
  if (
    !path.startsWith('/') ||
    path.includes('\\') ||
    segments.some((part) => PRIVATE_SEGMENT.test(part))
  )
    return null;
  let section = path;
  if (!Object.prototype.hasOwnProperty.call(PUBLIC_SECTIONS, section)) {
    if (
      segments.length !== 2 ||
      !segments[1] ||
      !DETAIL_SECTIONS.has(segments[0])
    )
      return null;
    section = `/${segments[0]}`;
  }
  return {
    page_location: `${CANONICAL_ORIGIN}${section}`,
    page_path: section,
    page_title: PUBLIC_SECTIONS[section],
  };
}

export function sanitizeAnalyticsReferrer(value: string): string {
  try {
    const url = new URL(value);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.hostname === 'monkeys.com.co' ||
      url.hostname.endsWith('.monkeys.com.co') ||
      /(^|[.-])(accounts?|auth|login|oauth)([.-]|$)/i.test(url.hostname) ||
      /\/(auth|accounts?|login|oauth|settings|reset-password)(\/|$)/i.test(
        url.pathname
      )
    )
      return '';
    return url.origin;
  } catch {
    return '';
  }
}

/** A failed storage operation denies analytics for the remainder of this document. */
export function createAnalyticsConsentStore() {
  let storageFailed = false;
  return {
    key: CONSENT_KEY,
    get() {
      if (storageFailed) return false;
      try {
        return window.localStorage.getItem(CONSENT_KEY) === 'granted';
      } catch {
        storageFailed = true;
        return false;
      }
    },
    set(granted: boolean) {
      let saved = false;
      try {
        if (!storageFailed) {
          const value = granted ? 'granted' : 'denied';
          window.localStorage.setItem(CONSENT_KEY, value);
          saved = window.localStorage.getItem(CONSENT_KEY) === value;
        }
      } catch {
        storageFailed = true;
      }
      if (!saved) storageFailed = true;
      // Synchronous notification also stops a running tag when persisting a revoke fails.
      window.dispatchEvent(new Event(CONSENT_EVENT));
      return saved;
    },
    subscribe(listener: () => void) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === CONSENT_KEY) listener();
      };
      window.addEventListener('storage', onStorage);
      window.addEventListener(CONSENT_EVENT, listener);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener(CONSENT_EVENT, listener);
      };
    },
  };
}
let consentStore: ReturnType<typeof createAnalyticsConsentStore> | undefined;
export function getAnalyticsConsentStore() {
  return (consentStore ??= createAnalyticsConsentStore());
}

function clearGaCookies() {
  try {
    const names = document.cookie
      .split(';')
      .map((cookie) => cookie.trim().split('=')[0])
      .filter((name) => /^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name));
    const host = window.location.hostname;
    const domains = ['', host, `.${host}`, 'monkeys.com.co', '.monkeys.com.co'];
    const paths = new Set(['/']);
    const parts = window.location.pathname.split('/');
    for (let index = 1; index <= parts.length; index++) {
      const path = parts.slice(0, index).join('/') || '/';
      paths.add(path);
      paths.add(`${path}/`);
    }
    for (const name of names)
      for (const domain of domains)
        for (const path of Array.from(paths)) {
          document.cookie = `${name}=; Max-Age=0; path=${path}${domain ? `; domain=${domain}` : ''}; SameSite=Lax`;
        }
  } catch {
    /* Collection remains disabled even if a browser blocks cookie access. */
  }
}

/** Owns one tag for the document. Only fixed, consented events are sent. */
export function createPageAnalytics(
  options: AnalyticsOptions,
  consent = getAnalyticsConsentStore()
) {
  const id = getGaMeasurementId(
    options.measurementId,
    options.mode,
    options.hostname
  );
  const enabled = Boolean(id && options.propertyReviewed);
  const browser = window as AnalyticsWindow;
  const flags = browser as unknown as Record<string, unknown>;
  let currentPath = '';
  let lastObservedPath: string | null = null;
  const pendingPages: AnalyticsPage[] = [];
  let active = false;
  let injected = false;
  let loaded = false;
  let failed = false;
  let configured = false;
  let bootstrapped = false;
  let analyticsStorageGranted = false;
  let registrationPending = false;
  let createdThisVisit = false;
  const referrer = sanitizeAnalyticsReferrer(document.referrer);
  const disable = () => {
    if (id) flags[`ga-disable-${id}`] = true;
  };
  // Use the documented arguments-object queue shape understood by gtag.js.
  const command: (...args: unknown[]) => void = function () {
    (browser.dataLayer ??= []).push(arguments);
  };
  const safeSettings = (page: AnalyticsPage) => ({
    ...page,
    page_referrer: referrer,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ads_data_redaction: true,
    url_passthrough: false,
    linker: { accept_incoming: false, domains: [], decorate_forms: false },
    campaign_source: '',
    campaign_medium: '',
    campaign_name: '',
    campaign_id: '',
    campaign_term: '',
    campaign_content: '',
  });
  function stop() {
    disable();
    if (bootstrapped) command('set', SAFE_FALLBACK);
    if (analyticsStorageGranted) {
      command('consent', 'update', DENIED);
      analyticsStorageGranted = false;
    }
  }
  function refresh() {
    const granted = consent.get();
    const page = getAnalyticsPage(currentPath);
    if (!active || !enabled || !granted || !page || failed) {
      stop();
      if (!granted) {
        registrationPending = false;
        if (enabled) {
          try {
            localStorage.removeItem(repeatKey);
          } catch {
            /* storage blocked */
          }
        }
        lastObservedPath = null;
        pendingPages.length = 0;
        if (enabled) clearGaCookies();
      }
      if (!page || failed) {
        lastObservedPath = null;
        pendingPages.length = 0;
      }
      return;
    }
    // Set GLOBAL context before any js/config command or network request.
    if (!bootstrapped) {
      command('consent', 'default', DENIED);
      bootstrapped = true;
    }
    command('set', safeSettings(page));
    if (lastObservedPath !== currentPath) {
      pendingPages.push(page);
      lastObservedPath = currentPath;
    }
    if (!injected) {
      injected = true;
      disable();
      command('js', new Date());
      const script = document.createElement('script');
      script.id = 'monkeys-ga4';
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      script.onload = () => {
        loaded = true;
        refresh();
      };
      script.onerror = () => {
        failed = true;
        stop();
      };
      document.head.appendChild(script);
    }
    if (!loaded) return;
    flags[`ga-disable-${id}`] = false;
    if (!analyticsStorageGranted) {
      command('consent', 'update', { ...DENIED, analytics_storage: 'granted' });
      analyticsStorageGranted = true;
    }
    if (!configured) {
      command('config', id, safeSettings(page));
      configured = true;
    }
    // Pending entries contain fixed labels only; revoke/private-route handling discards them.
    for (const pending of pendingPages.splice(0)) {
      command('event', 'page_view', {
        ...pending,
        page_referrer: referrer,
        send_to: id,
      });
    }
    if (registrationPending && currentPath === coverPath) {
      registrationPending = false;
      command('event', 'cover_registration', { send_to: id });
    }
  }
  disable();
  return {
    coverRegistered() {
      // Called after successful OTP verification. No tracking on the auth page.
      registrationPending = enabled && consent.get();
    },
    coverEvent(event: CoverEvent) {
      if (
        !active ||
        currentPath !== coverPath ||
        !enabled ||
        !analyticsStorageGranted ||
        !consent.get()
      )
        return;
      if (event === 'cover_completed' && !createdThisVisit) {
        createdThisVisit = true;
        try {
          if (localStorage.getItem(repeatKey) === '1')
            command('event', 'cover_repeat', { send_to: id });
          localStorage.setItem(repeatKey, '1');
        } catch {
          /* never require storage for exports */
        }
      }
      command('event', event, { send_to: id });
    },
    setPathname(value: string | null) {
      currentPath = pathnameOnly(value ?? '');
      if (currentPath !== coverPath) createdThisVisit = false;
      refresh();
    },
    connect() {
      active = true;
      const unsubscribe = consent.subscribe(refresh);
      window.addEventListener('pagehide', stop);
      window.addEventListener('pageshow', refresh);
      refresh();
      return () => {
        active = false;
        stop();
        unsubscribe();
        window.removeEventListener('pagehide', stop);
        window.removeEventListener('pageshow', refresh);
      };
    },
  };
}
