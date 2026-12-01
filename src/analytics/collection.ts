// Both GA4 destinations are present in the already-published Islah container.
// Do not add a separate Google tag loader or publish a container from this code.
const configuredIds = ['G-8LYMMW6FCY', 'G-8EVE8S3N0G'];
export function setGoogleAnalyticsCollection(target: object, enabled: boolean, scriptUrls: string[] = []) {
  const ids = new Set(configuredIds);
  for (const source of scriptUrls) {
    try {
      const url = new URL(source);
      const id = url.searchParams.get('id');
      if (url.origin === 'https://www.googletagmanager.com' && url.pathname === '/gtag/js' && id && /^G-[A-Z0-9]+$/.test(id)) ids.add(id);
    } catch { /* Ignore unrelated or relative script URLs. */ }
  }
  for (const id of ids) Reflect.set(target, 'ga-disable-' + id, !enabled);
}
