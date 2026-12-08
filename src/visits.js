export function trackVisit() {
  try {
    const day = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const key = 'catalog-visitor';
    const previous = localStorage.getItem(key)?.split(':');
    const id = previous?.[0] === day ? previous[1] : crypto.randomUUID();
    if (previous?.[0] !== day) localStorage.setItem(key, day + ':' + id);

    const referrer = document.referrer ? new URL(document.referrer).hostname : '';
    const campaign = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    const channels = { facebook: ['facebook.com', 'fb.com'], tiktok: ['tiktok.com'], google: ['google.com', 'google.com.vn'], zalo: ['zalo.me', 'zalo.vn'] };
    const source = Object.entries(channels).find(([channel, domains]) =>
      campaign === channel || (channel === 'facebook' && campaign === 'fb')
      || domains.some(domain => referrer === domain || referrer.endsWith('.' + domain))
    )?.[0] ?? (referrer && referrer !== location.hostname ? 'other' : 'direct');

    fetch('/api/visits', {
      method: 'POST', body: new URLSearchParams({ id, source }), keepalive: true, referrerPolicy: 'no-referrer',
    }).catch(() => {});
  } catch {
    // A blocked storage policy must never prevent browsing the catalog.
  }
}
