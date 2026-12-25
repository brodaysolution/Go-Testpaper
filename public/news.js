// Butang loceng: panel "Terbaru" (notifikasi 30 hari lepas), hidup/mati notifikasi dan "Tambah ke skrin utama".
import { WORKER } from './agent.js';
import { event } from './track.js';
const API = WORKER + '/api/push';
const ua = navigator.userAgent;
const IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
// Pelayar dalam Facebook, Instagram, TikTok dan lain-lain tak menyokong notifikasi.
const INAPP = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|Line\/|; wv\)/.test(ua);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const CAN_PUSH = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// Chrome perlukan start_url. iPhone pula simpan app berasingan daripada Safari, jadi tanpa start_url
// app dibuka dengan alamat laman semasa dan kod agent dalam alamat itu ikut sekali.
if (!IOS) document.querySelector('link[rel=manifest]').href = 'app.webmanifest';

let prompt; // tawaran pasang daripada Chrome
let redraw = () => {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; redraw(); });
addEventListener('appinstalled', () => { prompt = null; redraw(); event('pasang_app', 'PasangApp'); });

const save = (method, sub) => fetch(API, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub), signal: AbortSignal.timeout(20000) }).then(r => { if (!r.ok) throw new Error(r.status); });

// Produk dalam satu notifikasi, dibaca daripada pautannya. Mesej promo tiada kod.
export function codesOf(url) {
  const q = new URL(url, 'https://go.testpaper.com.my').searchParams, one = q.get('q') || '';
  return q.get('baru')?.split(',').filter(Boolean) || (/^[A-Z]{2}\d+$/.test(one) ? [one] : []);
}
const day = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
export function when(at, now = Date.now()) {
  const d = new Date(at + 8 * 36e5), h = d.getUTCHours();
  const time = `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'pagi' : h < 19 ? 'petang' : 'malam'}`;
  const name = day(at) === day(now) ? 'Hari ini' : day(at) === day(now - 864e5) ? 'Semalam' : new Date(at).toLocaleDateString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'long' });
  return `${name}, ${time}`;
}

// Senarai "Terbaru" dan nombor pada loceng. Yang sudah dilihat diingat dalam telefon pelanggan.
async function setupList({ $, el, card, byCode, from }) {
  // Pelawat kali pertama hanya nampak nombor untuk 3 hari lepas.
  let seen = Date.now() - 3 * 864e5, items = null;
  try { seen = Number(localStorage.getItem('newsseen')) || seen; } catch { /* tiada storan */ }
  const mark = t => { seen = Math.max(seen, t); try { localStorage.setItem('newsseen', seen); } catch { /* tiada storan */ } count(); };
  const count = () => {
    const n = (items || []).filter(i => i.at > seen).reduce((s, i) => s + (codesOf(i.url).length || 1), 0);
    $('bellcount').hidden = !n;
    $('bellcount').textContent = n > 99 ? '99+' : n;
    $('bell').setAttribute('aria-label', n ? `Notifikasi, ${n} baru` : 'Notifikasi');
  };
  const group = i => {
    const all = codesOf(i.url), found = all.map(byCode).filter(Boolean);
    const head = el('header', {}, el('h3', { textContent: i.title }), el('time', { textContent: when(i.at) }));
    const fresh = i.at > seen ? ' new' : '';
    if (!found.length) return el('section', { className: 'note' + fresh }, el('a', { className: 'promo', href: i.url }, head, el('p', { textContent: i.body })));
    return el('section', { className: 'note' + fresh }, head, el('ul', {}, ...found.slice(0, 5).map(p => el('li', {}, ...card(p).children))),
      ...(all.length > 5 ? [el('a', { className: 'link', href: i.url, textContent: `Lihat semua ${all.length} produk` })] : []));
  };
  const load = async () => {
    const r = await fetch(WORKER + '/api/news', { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(r.status);
    items = (await r.json()).items;
    // Datang dengan menekan notifikasi: notifikasi itu dikira sudah dilihat.
    const opened = from && items.find(i => codesOf(i.url).join() === from);
    if (opened && opened.at > seen) mark(opened.at); else count();
  };
  const draw = () => $('newslist').replaceChildren(...(items?.length ? items.map(group) : [el('p', { className: 'hint', textContent: items ? 'Belum ada notifikasi dalam 30 hari lepas.' : 'Senarai tak dapat dimuatkan sekarang.' })]));
  const first = load().catch(e => console.error('Senarai Terbaru', e));
  return async () => {
    if (!items) { $('newslist').replaceChildren(el('p', { className: 'hint', textContent: 'Memuatkan…' })); await first; if (!items) await load().catch(() => {}); }
    draw();
    $('newslist').scrollTop = 0;
    if (items?.length) mark(items[0].at);
  };
}

export async function setupNews({ $, el, ...rest }) {
  const box = $('news'), body = $('newsbody');
  const showList = await setupList({ $, el, ...rest });
  let sub = null, busy = false, error = '';
  const reg = CAN_PUSH && (!IOS || installed()) ? await navigator.serviceWorker.register('sw.js').catch(() => null) : null;
  if (reg) sub = await reg.pushManager.getSubscription().catch(() => null);

  async function on() {
    if (await Notification.requestPermission() !== 'granted') return;
    await navigator.serviceWorker.ready;
    const { key } = await (await fetch(API, { signal: AbortSignal.timeout(20000) })).json();
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    // Pelayan tak dapat dihubungi: batalkan, supaya butang tak menunjukkan "hidup" secara palsu.
    try { await save('POST', s); } catch (e) { await s.unsubscribe(); throw e; }
    sub = s;
    event('hidup_notifikasi', 'HidupNotifikasi');
  }
  async function off() {
    await save('DELETE', sub).catch(() => { /* alamat mati dibuang sendiri oleh Worker */ });
    await sub.unsubscribe();
    sub = null;
  }
  const run = job => async () => {
    if (busy) return;
    busy = true; error = ''; redraw();
    try { await job(); } catch (e) { console.error(e); error = 'Tak berjaya sekarang. Cuba lagi sebentar.'; }
    busy = false; redraw();
  };

  const p = (textContent, className = '') => el('p', { textContent, className });
  const button = (textContent, onclick, className = 'main') => el('button', { type: 'button', textContent, onclick, className, disabled: busy });
  const steps = (...list) => el('ol', {}, ...list.map(textContent => el('li', { textContent })));

  redraw = () => {
    const out = [];
    $('bell').classList.toggle('on', !!sub);
    if (IOS && !installed()) {
      const share = '“Tambah ke Skrin Utama” (Add to Home Screen)';
      out.push(el('details', {}, el('summary', { textContent: 'Hidupkan notifikasi di iPhone' }),
        INAPP ? steps('Buka go.testpaper.com.my dalam Safari.', `Tekan butang Kongsi, kemudian ${share}.`, 'Buka Testpaper dari ikon baru itu dan tekan loceng.')
          : steps('Tekan butang Kongsi (kotak dengan anak panah ke atas) pada Safari.', `Pilih ${share}.`, 'Buka Testpaper dari ikon baru itu dan tekan loceng.')));
    } else if (!reg) {
      out.push(p('Pelayar ini tak menyokong notifikasi. Buka go.testpaper.com.my dalam Chrome (Android) atau Safari (iPhone).'));
    } else if (sub) {
      out.push(button('Matikan notifikasi', run(off), 'quiet'));
    } else if (Notification.permission === 'denied') {
      out.push(p('Notifikasi untuk laman ini telah disekat. Buka tetapan laman pada pelayar atau telefon, benarkan Notifikasi, kemudian muat semula.'));
    } else {
      out.push(p('Dapatkan notifikasi sebaik ada modul atau kelas baru. Tak perlu nama atau nombor telefon.'), button(busy ? 'Sebentar…' : 'Hidupkan notifikasi', run(on)));
    }
    if (error) out.push(p(error, 'bad'));
    if (!installed() && prompt) out.push(button('Tambah ke skrin utama', async () => { const x = prompt; prompt = null; await x.prompt(); await x.userChoice; redraw(); }, 'plain'));
    else if (!installed() && !IOS && /Android/.test(ua) && !INAPP) out.push(p('Untuk letak ikon Testpaper di skrin utama: buka menu ⋮ pada pelayar dan pilih “Tambah ke skrin utama”.', 'hint'));
    body.replaceChildren(...out);
  };
  redraw();

  $('bell').hidden = false;
  const open = () => { error = ''; redraw(); box.showModal(); showList(); };
  $('bell').onclick = open;
  $('newsclose').onclick = () => box.close();
  box.onclick = e => { if (e.target === box) box.close(); };

  // Buka panel sekali bila app baru dipasang, sebab langkah seterusnya ialah menghidupkan notifikasi.
  try {
    if (installed() && reg && !sub && Notification.permission === 'default' && !localStorage.getItem('newsasked')) { localStorage.setItem('newsasked', 1); open(); }
    // Alamat push boleh bertukar sendiri, jadi daftar semula sebulan sekali.
    if (sub && Date.now() - (localStorage.getItem('newsat') || 0) > 30 * 864e5) save('POST', sub).then(() => localStorage.setItem('newsat', Date.now())).catch(() => {});
  } catch { /* tiada storan */ }
}
