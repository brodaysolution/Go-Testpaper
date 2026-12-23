import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, hkdfSync, webcrypto } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';
import { News, message, readSub } from '../worker/news.js';
import { b64, encrypt, newKeys, unb64, vapid } from '../worker/webpush.js';

// Telefon palsu: ada kunci sendiri dan boleh membuka mesej, seperti pelayar sebenar.
function phone(n) {
  const ecdh = createECDH('prime256v1'), auth = Buffer.alloc(16, n), pub = ecdh.generateKeys();
  const open = body => {
    const b = Buffer.from(body), salt = b.subarray(0, 16), len = b[20], theirs = b.subarray(21, 21 + len), data = b.subarray(21 + len);
    const ikm = Buffer.from(hkdfSync('sha256', ecdh.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), pub, theirs]), 32));
    const key = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), iv = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
    const d = createDecipheriv('aes-128-gcm', key, iv);
    d.setAuthTag(data.subarray(-16));
    const text = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
    assert.equal(text.at(-1), 2);
    return JSON.parse(text.subarray(0, -1));
  };
  return { sub: { endpoint: `https://fcm.googleapis.com/fcm/send/p${n}`, keys: { p256dh: b64(pub), auth: b64(auth) } }, open };
}

function object() {
  const db = new DatabaseSync(':memory:'), kv = new Map(), wait = [];
  const storage = {
    alarm: null, get: async k => structuredClone(kv.get(k)), put: async (k, v) => { kv.set(k, structuredClone(v)); }, setAlarm: async t => { storage.alarm = t; },
    sql: { exec: (q, ...a) => { const s = db.prepare(q); return /^SELECT/.test(q) ? s.all(...a) : (s.run(...a), []); } },
  };
  const news = new News({ storage, blockConcurrencyWhile: f => wait.push(f()) });
  return { news, storage, ready: () => Promise.all(wait), count: () => db.prepare('SELECT count(*) n FROM subs').get().n };
}
const product = (code, x = {}) => ({ code, name: 'Modul ' + code, price: 'RM5.00', low: 5, was: 0, end: null, ...x });
const call = (news, method, body) => news.fetch(new Request('https://news/', { method, body: body && JSON.stringify(body) }));

test('mesej yang disulitkan boleh dibuka oleh telefon', async () => {
  const p = phone(1), note = { title: 'Produk baru', body: 'Sains Tahun 4 – RM5' };
  assert.deepEqual(p.open(await encrypt(JSON.stringify(note), p.sub.keys)), note);
});
test('token VAPID sah untuk pelayan push', async () => {
  const k = await newKeys(), [, t, pub] = (await vapid('https://web.push.apple.com/abc', k, 'https://go.testpaper.com.my')).match(/^vapid t=(.+), k=(.+)$/);
  const [h, c, s] = t.split('.'), claims = JSON.parse(Buffer.from(c, 'base64url'));
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.ok(claims.exp * 1000 < Date.now() + 864e5);
  const key = await webcrypto.subtle.importKey('raw', unb64(pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64(s), Buffer.from(`${h}.${c}`)));
});
test('hanya alamat pelayan push sebenar diterima', () => {
  const { sub } = phone(2), read = endpoint => readSub(JSON.stringify({ ...sub, endpoint }));
  assert.ok(read('https://web.push.apple.com/Qx') && read('https://updates.push.services.mozilla.com/wpush/v2/x') && read('https://wns2-sg2p.notify.windows.com/w/?token=x'));
  for (const bad of ['https://evil.test/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8080/x', 'https://evilpush.apple.com/x']) assert.throws(() => read(bad), bad);
  assert.throws(() => readSub(JSON.stringify({ ...sub, keys: { p256dh: 'AA', auth: 'AA' } })));
});
test('teks notifikasi untuk satu atau banyak produk', () => {
  assert.deepEqual(message([product('TP9', { view: 'modules' })]), { title: 'New module at Testpaper', body: 'Modul TP9, RM5.00', url: '/?q=TP9' });
  const m = message([1, 2, 3, 4, 5].map(n => product('TP' + n)));
  assert.equal(m.title, '5 new products at Testpaper');
  assert.equal(m.url, '/?baru=TP1,TP2,TP3,TP4,TP5');
  assert.match(m.body, /Modul TP1\nModul TP2\ndan 3 lagi/);
  assert.ok(Buffer.byteLength(JSON.stringify(message([product('A', { name: 'é'.repeat(900) }), product('B', { name: 'é'.repeat(900) })]))) < 3000);
});
test('dari langgan hingga notifikasi: sekali setiap telefon, berkelompok, alamat mati dibuang', async t => {
  let list = [product('TP1')], shop = true;
  const sent = [], dead = new Set();
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).includes('/data/products.json')) return Response.json(list);
    if (String(url).endsWith('/api/list')) return shop ? Response.json({ data: { products: JSON.parse(init.body).view === 'modules' ? list.map(p => ({ code: p.code, name: p.name, base_placeholder: p.price, base_selling_price: 5 })) : [] } }) : new Response(null, { status: 500 });
    if (String(url).includes('/data/notify.json')) return new Response(null, { status: 404 });
    sent.push({ url: String(url), body: init.body });
    return new Response(null, { status: dead.has(String(url)) ? 410 : 201 });
  });
  const o = object(); await o.ready();
  assert.equal(unb64((await (await call(o.news, 'GET')).json()).key).length, 65);
  assert.equal((await call(o.news, 'POST', { endpoint: 'https://evil.test/' })).status, 400);

  const phones = Array.from({ length: 45 }, (_, i) => phone(i));
  for (const p of phones) assert.equal((await call(o.news, 'POST', p.sub)).status, 200);
  await call(o.news, 'POST', phones[0].sub); // daftar semula tidak menghantar mesej selamat datang lagi
  assert.equal(sent.length, 45);
  assert.match(phones[0].open(sent[0].body).title, /notifications are on/);

  const noon = Date.parse('2026-12-23T04:00:00Z'), night = Date.parse('2026-12-23T15:00:00Z');
  assert.equal((await o.news.tick(noon)).fresh, 0);
  assert.equal(o.storage.alarm, null);

  list = [product('TP2'), ...list]; sent.length = 0;
  dead.add(phones[3].sub.endpoint);
  await call(o.news, 'DELETE', phones[4].sub);
  assert.deepEqual(await o.news.tick(night), { night: true });
  const r = await o.news.tick(noon);
  assert.equal(r.from, 'shop'); assert.equal(r.fresh, 1);
  while (o.storage.alarm) { o.storage.alarm = null; const before = sent.length; await o.news.alarm(); assert.ok(sent.length - before <= 40); }
  assert.equal(sent.length, 44);
  assert.equal(new Set(sent.map(s => s.url)).size, 44);
  assert.equal(phones[44].open(sent.find(s => s.url === phones[44].sub.endpoint).body).url, '/?q=TP2');
  assert.equal(o.count(), 43);

  shop = false; list = [product('TP3'), ...list]; // Shop gagal: guna katalog laman
  const f = await o.news.tick(noon);
  assert.equal(f.from, 'laman'); assert.equal(f.fresh, 1);
  o.storage.alarm = null;

  list = Array.from({ length: 300 }, (_, i) => product('X' + i)); // data rosak: jangan hantar
  assert.equal((await o.news.check()).skipped, true);
  assert.equal(o.storage.alarm, null);
});
test('langganan hanya dari laman go', async () => {
  const env = { ASK_LIMIT: { limit: async () => ({ success: true }) }, NEWS: { idFromName: n => n, get: () => ({ fetch: async () => Response.json({ ok: true }) }) } };
  const post = o => worker.fetch(new Request('https://w.test/api/push', { method: 'POST', body: '{}', headers: { Origin: o } }), env);
  assert.equal((await post('https://lain.test')).status, 403);
  const ok = await post('https://go.testpaper.com.my');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://go.testpaper.com.my');
});
test('mesej manual dihantar sekali, pada waktunya', async t => {
  let note = { time: new Date(Date.now() - 6e4).toISOString(), title: 'Hai', body: 'Teks', url: '/?q=TP1' };
  t.mock.method(globalThis, 'fetch', async () => Response.json(note));
  const o = object(); await o.ready();
  assert.deepEqual(await o.news.history(), []);
  assert.deepEqual(await o.news.manual(), { sent: true });
  assert.deepEqual((await o.news.history()).map(n => [n.title, n.url]), [['Hai', '/?q=TP1']]);
  assert.ok(o.storage.alarm);
  assert.deepEqual(await o.news.manual(), { sent: false });
  for (const bad of [{ time: new Date(Date.now() + 36e5).toISOString() }, { time: '2020-01-01' }, { time: 'x' }, { url: 'https://evil.test' }, { url: '//evil.test' }]) {
    note = { time: new Date(Date.now() - 3e4).toISOString(), title: 'a', body: 'b', url: '/', ...bad };
    assert.deepEqual(await o.news.manual(), { sent: false }, JSON.stringify(bad));
  }
});
test('sejarah: notifikasi lama diambil, yang lebih 30 hari digugurkan', async t => {
  const time = new Date(Date.now() - 36e5).toISOString();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ time, title: 'Promo', body: 'b', url: '/' }));
  const o = object(); await o.ready();
  await o.storage.put('manual', time);
  await o.storage.put('job', { id: Date.now(), note: { title: '3 new', body: 'x', url: '/?baru=A1' } });
  assert.deepEqual((await o.news.history()).map(n => n.title), ['3 new', 'Promo']);
  await o.storage.put('log', [{ at: Date.now() - 31 * 864e5, title: 'lama' }, { at: Date.now(), title: 'baru' }]);
  assert.deepEqual((await o.news.history()).map(n => n.title), ['baru']);
});
