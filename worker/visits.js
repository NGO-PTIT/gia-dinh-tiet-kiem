import { createHash } from 'node:crypto';

export const visitTable = `CREATE TABLE IF NOT EXISTS daily_visits (
  day DATE NOT NULL,
  visitor_key TEXT NOT NULL,
  country TEXT NOT NULL,
  device TEXT NOT NULL,
  source TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, visitor_key)
)`;

const visitorId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function visitDay(now = Date.now()) {
  return new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function recordVisit(request, sql) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return 403;
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')
      || Number(request.headers.get('Content-Length')) > 512 || !request.body) return 400;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(512);
  let length = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    if (length + chunk.value.byteLength > buffer.length) {
      await reader.cancel();
      return 400;
    }
    buffer.set(chunk.value, length);
    length += chunk.value.byteLength;
  }
  const form = new URLSearchParams(new TextDecoder().decode(buffer.subarray(0, length)));
  const id = form.get('id') || '';
  if (!visitorId.test(id)) return 400;

  const agent = request.headers.get('User-Agent') || '';
  if (/bot\b|crawler|spider|facebookexternalhit/i.test(agent)) return 204;
  const day = visitDay();
  const key = createHash('sha256').update(day + ':' + id.toLowerCase()).digest('hex');
  const country = /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : 'XX';
  const device = /ipad|tablet|android(?!.*mobile)/i.test(agent) ? 'tablet'
    : /mobile|iphone|android/i.test(agent) ? 'mobile' : agent ? 'desktop' : 'unknown';
  const source = form.get('source') || '';
  const allowedSources = ['facebook', 'tiktok', 'google', 'zalo', 'other', 'direct'];

  await sql.query(`INSERT INTO daily_visits (day, visitor_key, country, device, source)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (day, visitor_key) DO UPDATE SET views = daily_visits.views + 1`,
  [day, key, country, device, allowedSources.includes(source) ? source : 'direct']);
  return 204;
}

export function visitReport(sql, day) {
  return sql.query(`SELECT country, device, source, COUNT(*)::int AS visitors, SUM(views)::int AS views
    FROM daily_visits WHERE day = $1
    GROUP BY country, device, source ORDER BY visitors DESC, country, device, source`, [day]);
}
