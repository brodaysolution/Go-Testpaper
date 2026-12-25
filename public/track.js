// Tracking: GA4 dan Meta Pixel yang sama dengan Shop, Kompas dan Class.
// Isi chat, gambar dan teks mesej WhatsApp tidak dihantar ke sini.
const GA = 'G-JMZ26YSWKC', PIXEL = '884628334286994';
// Hanya laman sebenar dikira: bukan localhost dan bukan ujian automatik.
const LIVE = location.hostname === 'go.testpaper.com.my' && !navigator.webdriver;
let extra = {}, on = false;

const load = src => document.head.append(Object.assign(document.createElement('script'), { async: true, src }));

export function start(agent) {
  if (!LIVE || on) return;
  on = true;
  extra = { agent: agent || 'tiada' };
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); }; // GA perlukan objek arguments, bukan array
  gtag('js', new Date());
  gtag('config', GA, extra);
  const f = window.fbq = window._fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
  // disablePushState: tapisan mengubah URL, dan itu bukan paparan laman baru.
  Object.assign(f, { push: f, loaded: true, version: '2.0', queue: [], disablePushState: true });
  // Tanpa autoConfig, Pixel tidak menyalin teks butang (contohnya butang jawapan dalam chat).
  f('set', 'autoConfig', false, PIXEL);
  f('init', PIXEL);
  f('track', 'PageView');
  load('https://www.googletagmanager.com/gtag/js?id=' + GA);
  load('https://connect.facebook.net/en_US/fbevents.js');
}

const ga = (name, data = {}) => { if (on) window.gtag('event', name, { ...extra, ...data }); };
const meta = (name, data = {}, kind = 'trackCustom') => { if (on) window.fbq(kind, name, { ...extra, ...data }); };

// Carian dan tapisan dikira selepas pelanggan berhenti menaip atau memilih.
let timer, lastQ = '', lastPick = '';
export function searched(state, results, first) {
  const pick = JSON.stringify([state.goal, state.level, state.subjects, state.types, state.exams]);
  if (first) { lastPick = pick; lastQ = state.q; return; }
  const now = { ...state };
  clearTimeout(timer);
  timer = setTimeout(() => {
    // Nombor panjang atau emel mungkin maklumat peribadi, jadi tidak dihantar.
    if (now.q.length > 1 && now.q !== lastQ && !/@|\d[\d\s-]{6,}/.test(now.q)) {
      ga('search', { search_term: now.q.slice(0, 80), results });
      meta('Search', { search_string: now.q.slice(0, 80) }, 'track');
    }
    if (pick !== lastPick && (now.goal || now.level || now.subjects || now.types || now.exams)) ga('tapis', { jenis: now.goal, tahap: now.level, subjek: now.subjects, kategori: now.types, peperiksaan: now.exams, results });
    lastQ = now.q; lastPick = pick;
  }, 1500);
}

export const asked = topic => { ga('tanya_tpbot', { topik: topic || 'produk' }); meta('TanyaTPBot', { topik: topic || 'produk' }); };
export const event = (name, metaName) => { ga(name); if (metaName) meta(metaName); };

// Pada body, selepas butang sendiri siap berfungsi tetapi sebelum pendengar GA pada document.
document.body.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  const from = a.closest('#ask') ? 'tpbot' : a.closest('#news') ? 'notifikasi' : 'carian';
  const { code, name, price } = a.dataset;
  if (code) {
    const value = Number(price) || 0;
    ga('select_item', { dari: from, value, currency: 'MYR', items: [{ item_id: code, item_name: name, price: value }] });
    meta('ViewContent', { content_ids: [code], content_name: name, content_type: 'product', value, currency: 'MYR', dari: from }, 'track');
  } else if (a.hostname === 'wa.me') {
    const kepada = /Agent|Admin/.exec(a.getAttribute('aria-label') || a.textContent)?.[0] || 'Team';
    ga('klik_whatsapp', { kepada, dari: from });
    meta('Contact', { kepada, dari: from }, 'track');
    e.stopPropagation(); // link ini mengandungi soalan pelanggan, jadi GA tidak patut menyalinnya
  } else if (a.hostname === 'shop.testpaper.com.my') ga('ke_shop', { dari: from });
});
