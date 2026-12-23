// Notifikasi produk baru. Satu Durable Object menyimpan alamat push setiap telefon (tiada nama atau nombor),
// kunci VAPID yang dijana sendiri, dan kod produk yang sudah pernah dilihat.
import { priceOf } from '../public/catalog.js';
import { encrypt, newKeys, unb64, vapid } from './webpush.js';

const SITE = 'https://go.testpaper.com.my';
// Had pelan percuma ialah 50 permintaan keluar bagi setiap larian, jadi hantar 40 sekali kemudian sambung.
const BATCH = 40;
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

export function message(fresh) {
  const short = n => (n.length > 70 ? n.slice(0, 69).trimEnd() + '…' : n);
  if (fresh.length === 1) return { title: 'Produk baru di Testpaper', body: `${short(fresh[0].name)}, ${priceOf(fresh[0]).text}`, url: '/?q=' + encodeURIComponent(fresh[0].code) };
  const rest = fresh.length - 2;
  return { title: `${fresh.length} produk baru di Testpaper`, body: fresh.slice(0, 2).map(p => short(p.name)).join('\n') + (rest ? `\ndan ${rest} lagi` : ''), url: '/?susun=new' };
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
    if (pathname === '/check') return json(await this.check());
    if (pathname === '/manual') return json(await this.manual());
    if (req.method === 'GET') {
      if (Date.now() - (this.looked || 0) > 30_000) await this.manual().catch(e => console.error('notify.json', e.message));
      return json({ key: this.keys.pub, last: (await this.store.get('manual')) || null });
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
    if (!known) await this.send(sub, { title: 'Notifikasi Testpaper sudah hidup', body: 'Kami beritahu di sini bila ada produk baru.', url: '/' });
    return json({ ok: true });
  }

  drop(endpoint) { this.sql.exec('DELETE FROM subs WHERE endpoint = ?', endpoint); }

  // Dipanggil cron sekali sehari. Kali pertama (biasanya semasa langganan pertama) hanya merekod katalog, tanpa menghantar apa-apa.
  async check() {
    const r = await fetch(`${SITE}/data/products.json?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('products.json ' + r.status);
    const list = await r.json(), seen = await this.store.get('seen');
    if (!Array.isArray(list) || !list.length) throw new Error('katalog kosong');
    const known = new Set(seen), fresh = list.filter(p => !known.has(p.code));
    if (!fresh.length) return { fresh: 0 };
    await this.store.put('seen', [...known, ...fresh.map(p => p.code)]);
    if (!seen) return { fresh: 0, first: true };
    // Lebih 200 sekali gus bermaksud data berubah bentuk, bukan produk baru.
    if (fresh.length > 200) { console.error('Terlalu banyak produk baru, notifikasi tak dihantar', fresh.length); return { fresh: fresh.length, skipped: true }; }
    await this.queue(message(fresh));
    return { fresh: fresh.length };
  }

  async queue(note) {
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
