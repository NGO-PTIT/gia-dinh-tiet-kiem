import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorker } from './handler.js';
import { visitDay } from './visits.js';
import catalog from './catalog.json' with { type: 'json' };

test('đợt sản phẩm mới giữ nguyên mã đợt cũ và có link Shopee riêng', () => {
  assert.equal(catalog.batches['shopee-bestsellers-2026-12'].length, 13);
  const batches = Object.values(catalog.batches);
  assert.equal(batches.at(-1).length, 10);
  const all = [catalog.products, ...batches].flat();
  assert.equal(new Set(all.map(item => item.link)).size, all.length);
  assert.ok(all.every(item => /^https:\/\/shopee\.vn\/product\/\d+\/\d+$/.test(item.link)
    && catalog.categories.includes(item.category) && item.price > 0 && item.price < 199000));
});

test('thống kê đổi ngày lúc 0 giờ Việt Nam', () => {
  assert.equal(visitDay(Date.parse('2026-12-08T16:59:59Z')), '2026-12-08');
  assert.equal(visitDay(Date.parse('2026-12-08T17:00:00Z')), '2026-12-09');
});

const product = {
  id: '1', name: 'Khăn lau', image: '', description: 'Dùng để lau bếp.',
  note: 'Nội bộ', price: 5000, category: 'Nhà Cửa & Đời Sống',
  collections: '["gia-dinh-tiet-kiem"]', link: 'https://shopee.vn/product/1/2',
  clicks: '0', visible: 1, sample: 0, sold_count: 50000, sold_period: 'total_min',
};
const env = {
  DATABASE_URL: 'postgresql://test:test@example.invalid/neondb',
  ADMIN_PASSWORD: 'temporary-test-password',
  ASSETS: { fetch: request => new Response(new URL(request.url).pathname) },
};
const authorization = 'Basic ' + Buffer.from('admin:' + env.ADMIN_PASSWORD).toString('base64');

test('Worker phục vụ bộ sưu tập và giữ tham số trên link cũ mà không gọi database', async () => {
  const worker = createWorker(() => assert.fail('asset routes do not touch Neon'));
  const request = suffix => new Request('https://example.invalid' + suffix);
  const assetEnv = {
    ...env,
    ASSETS: {
      fetch(asset) {
        const path = new URL(asset.url).pathname;
        if (path === '/index.html') return new Response(null, { status: 307, headers: { Location: '/' } });
        assert.equal(path, '/');
        return new Response('<div id="root"></div>', { headers: { 'Content-Type': 'text/html' } });
      },
    },
  };
  for (const slug of ['gia-dinh-tiet-kiem', 'decor-tet-2027']) {
    const page = await worker.fetch(request('/bo-suu-tap/' + slug + '?budget=9000'), assetEnv);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('Location'), null);
    assert.match(await page.text(), /id="root"/);
  }
  const old = await worker.fetch(request('/bo-suu-tap/goc-bep-gon-duoi-100k?budget=9000'), env);
  assert.equal(old.headers.get('Location'), '/bo-suu-tap/gia-dinh-tiet-kiem?budget=9000');
  assert.equal((await worker.fetch(request('/bo-suu-tap/khong-ton-tai'), env)).status, 404);
  assert.equal((await worker.fetch(request('/api/admin'), env)).status, 401);
});

test('Worker đọc danh mục, thêm, sửa, ẩn, xóa và chuyển sang Shopee', async () => {
  const state = new Map([['1', { ...product }]]);
  let seeded = 0;
  const worker = createWorker(() => ({
    async transaction(queries) {
      assert.equal(queries.length, 8 + Object.keys(catalog.batches).length);
      seeded++;
    },
    async query(query, params = []) {
      if (!seeded) return [];
      if (query.startsWith('SELECT * FROM')) {
        return [...state.values()].filter(item => item.visible >= 0);
      }
      if (query.startsWith('SELECT id, name, image')) {
        return [...state.values()].filter(item => item.visible === 1).map(({ note, link, ...item }) => item);
      }
      if (query.startsWith('UPDATE products SET clicks')) {
        const item = state.get(params[0]);
        if (item?.visible !== 1) return [];
        item.clicks = String(Number(item.clicks) + 1);
        return [{ link: item.link }];
      }
      if (query.startsWith('UPDATE products SET visible = -1')) {
        const item = state.get(params[0]);
        if (!item || item.visible < 0) return [];
        item.visible = -1;
        return [{ id: item.id }];
      }
      if (query.startsWith('UPDATE products SET name=') || query.startsWith('INSERT INTO products')) {
        assert.match(query, /RETURNING \*/);
        const updating = query.startsWith('UPDATE');
        const id = updating ? params.at(-1) : '2';
        const previous = state.get(id);
        if (updating && !(previous?.visible >= 0)) return [];
        const [name, image, price, description, note, link, category, collections, visible, sample, sold_count, sold_period, price_max] =
          updating ? params.slice(0, -1) : params;
        const item = { id, name, image, price, description, note, link, category, collections: collections ?? previous?.collections, visible, sample, clicks: previous?.clicks || '0',
          sold_count: sold_period == null ? previous?.sold_count : sold_count,
          sold_period: sold_period ?? previous?.sold_period,
          price_max: query.includes('price_max=CASE') && previous?.price_max >= price ? previous.price_max : price_max };
        state.set(id, item);
        return [item];
      }
      assert.fail('unexpected query: ' + query);
    },
  }));
  const get = (path, headers) => worker.fetch(new Request('https://example.invalid' + path, { headers }), env);
  const { products } = await (await get('/api/catalog')).json();
  assert.equal(products.length, 1);
  assert.equal(products[0].note, undefined);
  assert.equal(products[0].sold_count, 50000);
  assert.equal(products[0].sold_period, 'total_min');
  assert.equal(products[0].link, undefined);
  assert.deepEqual(products[0].collections, ['gia-dinh-tiet-kiem']);

  const { csrf } = await (await get('/api/admin', { Authorization: authorization })).json();
  const post = body => worker.fetch(new Request('https://example.invalid/api/admin', {
    method: 'POST', headers: { Authorization: authorization }, body: new URLSearchParams({ csrf, ...body }),
  }), env);
  const fields = { name: 'Giá treo mới', description: 'Dùng để treo đồ.', category: product.category,
    link: 'https://s.shopee.vn/demo', price: '9000', visible: 'on' };
  assert.equal((await post({ ...fields, csrf: 'bad' })).status, 403);
  assert.equal((await post({ ...fields, link: 'https://shopee.vn.evil.invalid/item' })).status, 400);
  assert.equal((await post({ ...fields, sold_count: '-2' })).status, 400);
  assert.equal((await post({ ...fields, sold_count: '5', sold_period: 'invalid' })).status, 400);
  assert.equal((await post({ ...fields, price_max: '8000' })).status, 400);
  assert.equal((await post({ ...fields, price_max: '9500.5' })).status, 400);
  const saved = await (await post({ ...fields, price_max: '15000', sold_count: '1227', sold_period: '30d' })).json();
  assert.equal(saved.product.sold_count, 1227);
  assert.equal(saved.product.price_max, 15000);
  assert.equal((await (await get('/api/catalog')).json()).products.find(item => item.id === '2').price_max, 15000);
  assert.equal(saved.product.sold_period, '30d');
  assert.equal((await post({ ...fields, id: '2', collection_choices: '1', collections: 'invalid' })).status, 400);
  const selected = await (await post({ ...fields, id: '2', collection_choices: '1', collections: 'decor-tet-2027' })).json();
  assert.deepEqual(selected.product.collections, ['decor-tet-2027']);
  assert.equal(saved.product.name, fields.name);
  assert.equal(saved.product.id, '2');
  const edit = await (await post({ ...fields, id: '2', price: '12000' })).json();
  assert.equal(edit.product.price, 12000);
  assert.equal(edit.product.price_max, 15000);
  assert.equal(edit.product.sold_count, 1227);
  assert.deepEqual(edit.product.collections, ['decor-tet-2027']);
  const clear = await (await post({ ...fields, id: '2', sold_count: '', price_max: '' })).json();
  assert.equal(clear.product.sold_count, null);
  assert.equal(clear.product.price_max, null);
  const redirect = await get('/go/2');
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('Location'), fields.link);
  assert.equal(state.get('2').clicks, '1');
  const { visible, ...fieldsToHide } = fields;
  assert.equal((await post({ ...fieldsToHide, id: '2' })).status, 200);
  assert.equal((await get('/go/2')).status, 404);
  assert.equal((await post({ action: 'delete', id: '2' })).status, 200);
  assert.equal((await post({ ...fields, id: '2' })).status, 404);
  const privateData = await (await get('/api/admin', { Authorization: authorization })).json();
  assert.equal(privateData.products.length, 1);
  assert.equal(seeded, 1);
});

test('lượt truy cập được gộp theo trình duyệt trong ngày và báo cáo cần đăng nhập', async () => {
  const visits = new Map();
  let initialized = false;
  const worker = createWorker(() => ({
    async transaction(queries) {
      assert.ok((await Promise.all(queries)).some(query => query.includes('CREATE TABLE IF NOT EXISTS daily_visits')));
      initialized = true;
    },
    async query(query, params) {
      if (!initialized) return query;
      if (/^INSERT INTO daily_visits/.test(query)) {
        assert.match(query, /ON CONFLICT \(day, visitor_key\) DO UPDATE/);
        const [day, key, country, device, source] = params;
        assert.match(key, /^[a-f0-9]{64}$/);
        assert.notEqual(key, visitor);
        const row = visits.get(key) || { day, country, device, source, visitors: 1, views: 0 };
        row.views++;
        visits.set(key, row);
        return [];
      }
      assert.match(query, /FROM daily_visits WHERE day = \$1/);
      return [...visits.values()].filter(row => row.day === params[0]);
    },
  }));
  const visitor = '10000000-0000-4000-8000-000000000001';
  const record = (id, agent = 'iPhone Mobile', origin = 'https://example.invalid') => {
    const request = new Request('https://example.invalid/api/visits', {
      method: 'POST', headers: { Origin: origin, 'User-Agent': agent }, body: new URLSearchParams({ id, source: 'facebook' }),
    });
    request.cf = { country: 'VN' };
    return worker.fetch(request, env);
  };
  assert.equal((await record('invalid')).status, 400);
  assert.equal((await record(visitor, 'iPhone Mobile', 'https://unrelated.invalid')).status, 403);
  assert.equal((await record(visitor, 'Googlebot')).status, 204);
  assert.equal(visits.size, 0);
  assert.equal((await record(visitor)).status, 204);
  assert.equal((await record(visitor)).status, 204);

  const reportUrl = 'https://example.invalid/api/admin/visits';
  assert.equal((await worker.fetch(new Request(reportUrl), env)).status, 401);
  const headers = { Authorization: authorization };
  const report = await (await worker.fetch(new Request(reportUrl, { headers }), env)).json();
  assert.equal(report.groups.length, 1);
  const [row] = report.groups;
  assert.equal(row.country, 'VN');
  assert.equal(row.device, 'mobile');
  assert.equal(row.source, 'facebook');
  assert.equal(row.visitors, 1);
  assert.equal(row.views, 2);
  assert.equal((await worker.fetch(new Request(reportUrl + '?date=2026-02-30', { headers }), env)).status, 400);
});

test('lỗi khởi tạo bảng thống kê không chặn API danh mục', async () => {
  const worker = createWorker(() => ({
    query(query) {
      return query.startsWith('SELECT id, name, image') ? [product] : query;
    },
    async transaction(queries) {
      if (queries.some(query => query.includes('CREATE TABLE IF NOT EXISTS daily_visits'))) {
        throw Object.assign(new Error('permission denied'), { code: '42501' });
      }
    },
  }));
  const report = await worker.fetch(new Request('https://example.invalid/api/admin/visits', {
    headers: { Authorization: authorization },
  }), env);
  assert.equal(report.status, 503);
  assert.equal((await report.json()).code, '42501');

  const catalog = await worker.fetch(new Request('https://example.invalid/api/catalog'), env);
  assert.equal(catalog.status, 200);
  assert.equal((await catalog.json()).products[0].id, '1');

  const unconfigured = await worker.fetch(new Request('https://example.invalid/api/catalog'), { ...env, DATABASE_URL: '' });
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).code, 'DATABASE_URL_MISSING');
});
