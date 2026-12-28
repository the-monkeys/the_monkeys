// Earlier choices did not include a referral category. Request a fresh opt-in.
export const articleDiagnosticsKey = 'monkeys.article-diagnostics.v2';
export const readDetailsKey = 'monkeys.article-read-details.v1';

export const discussionDiagnosticsKey = 'monkeys.discussion-diagnostics.v1';
export const discussionDetailsKey = 'monkeys.discussion-read-details.v1';

export function articleDiagnosticsAllowed(key = articleDiagnosticsKey) {
  try {
    return localStorage.getItem(key) === 'allow';
  } catch {
    return false;
  }
}

// Reduce the referrer in the browser. Never send a hostname, path or query.
export function articleSource(referrer: string, entry?: string) {
  try {
    // Client-side navigation retains the document's original referrer.
    if (entry && new URL(entry).pathname !== location.pathname)
      return 'Monkeys';
    if (!referrer) return 'Direct or unknown';
    const url = new URL(referrer);
    if (!['http:', 'https:'].includes(url.protocol)) return 'Direct or unknown';
    const host = url.hostname.replace(/^www\./, '');
    if (url.origin === location.origin || host === 'monkeys.com.co')
      return 'Monkeys';
    if (
      /^(google\.(com|co\.in|co\.uk)|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(
        host
      )
    )
      return 'Search';
    if (
      /(^|\.)(x\.com|t\.co|twitter\.com|instagram\.com|facebook\.com|linkedin\.com|lnkd\.in|reddit\.com|whatsapp\.com)$/.test(
        host
      )
    )
      return 'Social';
    return 'Other site';
  } catch {
    return 'Direct or unknown';
  }
}
