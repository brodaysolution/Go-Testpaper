// Notifikasi produk baru. Satu Durable Object menyimpan alamat push setiap telefon (tiada nama atau nombor),
// kunci VAPID yang dijana sendiri, dan kod produk yang sudah pernah dilihat.
import { API, compact, listBody, priceOf, rows } from '../public/catalog.js';
import { encrypt, newKeys, unb64, vapid } from './webpush.js';

const SITE = 'https://go.testpaper.com.my';
// Had pelan percuma ialah 50 permintaan keluar bagi setiap larian, jadi hantar 40 sekali kemudian sambung.
const BATCH = 40;
// Waktu Malaysia untuk memaklumkan produk baru: 8 pagi hingga 10 malam.
const DAY = [8, 22];
const KEEP = 30 * 864e5;
// Hanya pelayan push sebenar diterima, supaya Worker tak boleh disuruh memanggil alamat lain.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+(push\.apple\.com|notify\.windows\.com|push\.services\.mozilla\.com))$/;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export function readSub(body) {
  if (body.length > 3000) throw new Error('terlalu besar');
  const { endpoint, keys } = JSON.parse(body), u = new URL(endpoint);
  if (u.protocol !== 'https:' || u.port || !PUSH_HOSTS.test(u.hostname)) throw new Error('alamat');
  if (unb64(keys.p256dh).length !== 65 || unb64(keys.auth).length !== 16) throw new Error('kunci');
  return { endpoint: u.href, p256dh: keys.p256dh, auth: keys.auth };
}

const KIND = { modules: 'module', activity: 'class' };
export function message(fresh) {
  const short = n => (n.length > 70 ? n.slice(0, 69).trimEnd() + '…' : n);
  if (fresh.length === 1) return { title: `New ${KIND[fresh[0].view] || 'product'} at Testpaper`, body: `${short(fresh[0].name)}, ${priceOf(fresh[0]).text}`, url: '/?q=' + encodeURIComponent(fresh[0].code) };
  const rest = fresh.length - 2;
  return { title: `${fresh.length} new products at Testpaper`, body: fresh.slice(0, 2).map(p => short(p.name)).join('\n') + (rest ? `\ndan ${rest} lagi` : ''), url: '/?baru=' + fresh.slice(0, 30).map(p => encodeURIComponent(p.code)).join(',') };
}

// 40 modul dan kelas terbaru terus dari Shop.
async function latest() {
  const lists = await Promise.all(['modules', 'activity', 'digital'].map(async view => {
    const r = await fetch(API, { method: 'POST', body: listBody(view, 40), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${view} ${r.status}`);
    return rows(await r.json()).map(x => compact(x, view));
  }));
  if (!lists[0].length) throw new Error('modules kosong');
  return lists.flat();
}
// Seluruh katalog laman go, dikemas kini setiap 4 jam.
async function catalogue() {
  const r = await fetch(`${SITE}/data/products.json?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('products.json ' + r.status);
  const list = await r.json();
  if (!Array.isArray(list) || !list.length) throw new Error('katalog kosong');
  return list;
}

export class News {
  constructor(state) {
    this.store = state.storage;
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, sent INTEGER NOT NULL DEFAULT 0)');
    state.blockConcurrencyWhile(async () => {
      this.keys = await this.store.get('vapid');
      if (!this.keys) await this.store.put('vapid', this.keys = await newKeys());
    });
  }

  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (pathname === '/tick') return json(await this.tick());
    if (pathname === '/history') return json({ items: await this.history() });
    if (req.method === 'GET') {
      if (Date.now() - (this.looked || 0) > 30_000) await this.manual().catch(e => console.error('notify.json', e.message));
      return json({ key: this.keys.pub, last: (await this.store.get('manual')) || null, check: this.last || null });
    }
    let sub;
    try { sub = readSub(await req.text()); } catch { return json({ error: 'bad_request' }, 400); }
    if (req.method === 'DELETE') { this.drop(sub.endpoint); return json({ ok: true }); }
    const known = [...this.sql.exec('SELECT 1 FROM subs WHERE endpoint = ?', sub.endpoint)].length;
    const job = await this.store.get('job');
    this.sql.exec('INSERT INTO subs VALUES (?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth', sub.endpoint, sub.p256dh, sub.auth, job?.id || 0);
    // Rekod katalog sebaik ada pelanggan pertama, supaya produk selepas ini dikira baru.
    if (!(await this.store.get('seen'))) await this.check().catch(e => console.error('Katalog tak dapat direkod', e.message));
    // Mesej pertama membuktikan notifikasi benar-benar sampai ke telefon itu.
    if (!known) await this.send(sub, { title: 'Testpaper notifications are on', body: 'Kami beritahu di sini bila ada produk baru.', url: '/' });
    return json({ ok: true });
  }

  drop(endpoint) { this.sql.exec('DELETE FROM subs WHERE endpoint = ?', endpoint); }

  // Dipanggil cron setiap 10 minit. Mesej manual didahulukan; produk baru menunggu giliran seterusnya.
  async tick(now = Date.now()) {
    const manual = await this.manual().catch(e => { console.error('notify.json', e.message); return {}; });
    if (manual.sent) return { manual: true };
    // Produk yang naik lewat malam dimaklumkan pada pagi esok.
    const hour = new Date(now + 8 * 36e5).getUTCHours();
    return hour >= DAY[0] && hour < DAY[1] ? this.check() : { night: true };
  }

  // Semakan pertama (biasanya semasa langganan pertama) hanya merekod seluruh katalog, tanpa menghantar apa-apa.
  async check() {
    const seen = await this.store.get('seen');
    let list, from = 'shop';
    if (seen) list = await latest().catch(e => console.error('API Shop gagal, guna katalog laman', e.message));
    if (!list) { list = await catalogue(); from = 'laman'; }
    const known = new Set(seen), fresh = list.filter(p => !known.has(p.code));
    this.last = { at: new Date().toISOString(), from, fresh: seen ? fresh.length : 0 };
    if (!fresh.length) return this.last;
    await this.store.put('seen', [...known, ...fresh.map(p => p.code)]);
    if (!seen) return this.last;
    // Terlalu banyak sekali gus bermaksud data berubah bentuk, bukan produk baru.
    if (fresh.length > 60) { console.error('Terlalu banyak produk baru, notifikasi tak dihantar', fresh.length); return { ...this.last, skipped: true }; }
    await this.queue(message(fresh));
    return this.last;
  }

  // Notifikasi 30 hari lepas, terbaru dahulu, untuk panel "Terbaru" di laman.
  async history() {
    let log = await this.store.get('log');
    if (!log) {
      // Notifikasi yang dihantar sebelum sejarah mula disimpan.
      const job = await this.store.get('job'), manual = await this.store.get('manual');
      log = job ? [{ at: job.id, ...job.note }] : [];
      if (manual) {
        const n = await fetch(`${SITE}/data/notify.json`).then(r => r.json()).catch(() => ({}));
        if (n.time === manual && n.title !== job?.note.title) log.push({ at: Date.parse(manual), title: n.title, body: n.body, url: n.url });
      }
      await this.store.put('log', log);
    }
    return log.filter(n => n.at > Date.now() - KEEP).sort((a, b) => b.at - a.at);
  }

  async queue(note) {
    const log = await this.history();
    await this.store.put('log', [{ at: Date.now(), ...note }, ...log].slice(0, 60));
    await this.store.put('job', { id: Date.now(), note });
    await this.store.setAlarm(Date.now());
  }

  // Mesej yang ditulis sendiri dalam public/data/notify.json. Setiap "time" dihantar sekali sahaja,
  // selepas waktunya tiba dan tidak lewat lebih daripada sehari.
  async manual() {
    this.looked = Date.now();
    const r = await fetch(`${SITE}/data/notify.json?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('notify.json ' + r.status);
    const { time, title, body, url } = await r.json(), late = Date.now() - Date.parse(time);
    if (!(late >= 0 && late < 864e5) || !title || !body || !/^\/(?!\/)/.test(url) || time === await this.store.get('manual')) return { sent: false };
    await this.store.put('manual', time);
    await this.queue({ title: String(title).slice(0, 80), body: String(body).slice(0, 200), url });
    return { sent: true };
  }

  async alarm() {
    const job = await this.store.get('job');
    if (!job) return;
    const batch = [...this.sql.exec('SELECT * FROM subs WHERE sent < ? LIMIT ?', job.id, BATCH)];
    if (!batch.length) return;
    // Tanda dahulu: jika larian ini terputus, lebih baik terlepas daripada hantar dua kali.
    for (const s of batch) this.sql.exec('UPDATE subs SET sent = ? WHERE endpoint = ?', job.id, s.endpoint);
    if (batch.length === BATCH) await this.store.setAlarm(Date.now() + 1000);
    const tokens = {};
    await Promise.all(batch.map(s => this.send(s, job.note, tokens)));
  }

  async send(sub, note, tokens = {}) {
    try {
      const { origin } = new URL(sub.endpoint);
      const res = await fetch(sub.endpoint, {
        method: 'POST', body: await encrypt(JSON.stringify(note), sub), signal: AbortSignal.timeout(15000),
        headers: { Authorization: await (tokens[origin] ??= vapid(sub.endpoint, this.keys, SITE)), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
      });
      // Pelanggan sudah mematikan notifikasi atau membuang app.
      if (res.status === 404 || res.status === 410) this.drop(sub.endpoint);
      else if (!res.ok) console.error('Push gagal', origin, res.status, (await res.text()).slice(0, 200));
    } catch (e) { console.error('Push gagal', e.message); }
  }
}
