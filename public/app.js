import { API, COVER, listBody, compact, rows, priceOf, brief, merge } from './catalog.js';
import { buildIndex, search } from './search.js';
import { setupAsk } from './ask.js';
import { setupNews } from './news.js';
import { DEFAULT_CODE, agentCode, whatsapp, withCode } from './agent.js';
import { start, searched } from './track.js';

const $ = id => document.getElementById(id);
const SHOP = 'https://shop.testpaper.com.my', STEP = 24;
const LEVELS = ['Prasekolah', ...[1, 2, 3, 4, 5, 6].map(n => 'Tahun ' + n), ...[1, 2, 3, 4, 5].map(n => 'Tingkatan ' + n), 'Tingkatan 6'];
const TRIES = ['RPH 2027', 'UASA tahun 6', 'UPKK', 'PKSK', 'SPM', 'Percuma'];
const FACETS = { subjects: 'Semua subjek', types: 'Semua jenis', exams: 'Semua peperiksaan' };
const PARAM = { q: 'q', level: 'tahap', subjects: 'subjek', types: 'jenis', exams: 'peperiksaan', sort: 'susun', goal: 'cari' };

const params = new URLSearchParams(location.search);
const state = Object.fromEntries(Object.entries(PARAM).map(([k, name]) => [k, params.get(name) || '']));
if (!LEVELS.includes(state.level)) state.level = '';
// Pintasan di atas carian. Kelas bertanya tahap, kemudian tujuan.
const NOT_LESSON = ['TP11']; // kalendar akademik: percuma, tapi bukan bahan latihan
const GOALS = {
  modul: ['Modul', p => p.view === 'modules', '<path d="M5 4h10a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3ZM9 9h6M9 13h6"/>'],
  kelas: ['Kelas online', p => classes.has(p.code), '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="m10.500 8.500 4 2.500-4 2.500ZM8 21h8"/>'],
  percuma: ['Modul percuma', p => p.view === 'modules' && !NOT_LESSON.includes(p.code) && priceOf(p).low === 0, '<path d="M4 10h16v10H4ZM3 6.500h18V10H3ZM12 6.500V20M12 6.500c-5 0-5-4-2.500-4S12 6.500 12 6.500Zm0 0c5 0 5-4 2.500-4S12 6.500 12 6.500Z"/>'],
};
const AIM = { 'Ujian Akhir Sesi Akademik (UASA)': 'UASA', 'Matriks Pembelajaran Malaysia': 'Matriks', 'Pentaksiran Kemasukan Sekolah Khusus (PKSK)': 'PKSK (SBP)', 'Ujian Penilaian Kelas KAFA (UPKK)': 'KAFA', 'Ujian Kecenderungan Kemasukan MRSM (UKKM)': 'UKKM (MRSM)' };
if (!GOALS[state.goal]) state.goal = '';
if (!['new', 'low', 'high'].includes(state.sort)) state.sort = '';

// Kod agent dan utm_* dibawa sekali ke Shop, dan kekal dalam URL bila laman dikongsi.
const agent = agentCode(params, localStorage);
// Butang di bar atas ke page Go lain: kod agent dibawa sekali.
for (const a of document.querySelectorAll(".shop[href^='/']")) a.href = `${a.getAttribute('href')}?code=${encodeURIComponent(agent || DEFAULT_CODE)}`;
start(agent);
const carry = new URLSearchParams([...params].filter(([k]) => k.startsWith('utm_')));
if (agent) carry.set('code', agent);
const shopQuery = new URLSearchParams(carry);
shopQuery.set('code', agent || DEFAULT_CODE);
document.querySelectorAll('a[href="https://shop.testpaper.com.my"]').forEach(a => { a.href += '?' + shopQuery; });

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let agents = {};
// about: apa yang pelanggan sedang cari atau tanya, masuk dalam mesej WhatsApp.
const contact = (about, topic) => whatsapp(agent, agents, about, topic);
function updateContact() {
  const looking = [state.q, state.level, state.subjects, state.types, state.exams].filter(Boolean).join(', ');
  const { label, href } = contact(looking && `Saya sedang cari: ${looking}.`);
  const help = contact('Saya ada masalah teknikal.', 'teknikal');
  // Page lama dalam cache belum ada pautan ini.
  if ($('watech')) $('watech').href = help.href;
  for (const a of document.querySelectorAll('.wa')) { a.href = href; a.setAttribute('aria-label', label); }
  $('walabel').textContent = label;
}

// Produk dalam notifikasi: /?baru=TP1,TP2 memaparkan produk itu sahaja sehingga pelanggan mencari yang lain.
let picks = new Set((params.get('baru') || '').split(',').filter(Boolean).slice(0, 30));
const idle = () => Object.values(state).every(v => !v);

let stock, checked = 0, busy = false, waiting = false; // data semasa dan bacaan terus dari Shop
const REST = 60_000;
let ready = false, index, classes = new Set(), shown = STEP, results = [];
// Kelas semasa sahaja; kelas tahun lepas tidak masuk.
const setIndex = list => { classes = new Set(brief(list).classes.map(p => p.code)); index = buildIndex(list); };

const inLevel = (p, l) => p.levels.some(x => x === l || x.startsWith(l + ' '));

for (const t of TRIES) $('tries').append(el('button', { type: 'button', textContent: t, onclick: () => { clearAll(); state.q = t; update(); } }));
// Semua tahap nampak sekali gus: satu baris untuk Tahun, satu baris untuk Tingkatan.
const levelButton = (l, text = l) => {
  const b = el('button', { type: 'button', textContent: text, onclick: () => { state.level = state.level === l ? '' : l; if (state.goal === 'kelas') state.exams = ''; update(); } });
  b.dataset.level = l;
  b.setAttribute('aria-label', l || text);
  return b;
};
const levelRow = (name, ...kids) => el('div', { className: 'row' }, el('span', { textContent: name }), ...kids);
$('levels').append(
  levelRow('Tahap', levelButton('', 'Semua'), levelButton('Prasekolah')),
  ...['Tahun', 'Tingkatan'].map(t => levelRow(t, ...[1, 2, 3, 4, 5, 6].map(n => levelButton(`${t} ${n}`, n)))));

// Dibina di sini supaya laman lama dalam cache pelayar tetap berfungsi.
const group = (id, label) => { const e = el('div', { id }); e.setAttribute('role', 'group'); e.setAttribute('aria-label', label); return e; };
$('tries').before(group('goals', 'Apa yang anda cari?'), el('h2', { id: 'ask1', textContent: 'Anak anda tahap apa?', hidden: true }));
$('levels').after(
  el('button', { type: 'button', id: 'other', hidden: true, textContent: 'Tahap anak tiada di sini? Tanya TP Bot', onclick: () => { if ($('askopen').hidden) open(contact('Saya cari kelas online untuk anak.').href, '_blank', 'noopener'); else $('askopen').click(); } }),
  el('h2', { id: 'ask2', textContent: 'Kelas untuk apa?', hidden: true }), group('aims', 'Tujuan kelas'));
for (const [k, [name, , icon]] of Object.entries(GOALS)) {
  const b = el('button', { type: 'button', innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${name.replace('&', '&amp;')}</span><small></small>`, onclick: () => { const on = state.goal === k; clearAll(); state.goal = on ? '' : k; update(); } });
  b.dataset.goal = k;
  $('goals').append(b);
}

function card(p, i = 9) {
  const { text, was } = priceOf(p), qs = shopQuery.toString();
  const img = el('img', { alt: '', loading: i < 4 ? 'eager' : 'lazy', decoding: 'async', width: 104, height: 145, src: `t/${p.img}.webp` });
  // Produk baru belum ada thumbnail: guna cover asal, kemudian logo.
  img.onerror = () => {
    img.onerror = () => { img.onerror = null; img.src = 'assets/logo.webp'; img.style.objectFit = 'contain'; };
    img.src = COVER + p.img;
  };
  const lv = p.levels.length > 3 ? `${p.levels.length} tahap` : p.levels.join(', ');
  const sub = p.view === 'activity' && p.subjects.length < 6 ? p.subjects.join(', ') : p.subjects.length > 2 ? `${p.subjects.length} subjek` : p.subjects.join(', ');
  const a = el('a', { className: 'card', href: `${SHOP}/${p.view}/${encodeURIComponent(p.code)}/details/${encodeURIComponent(p.slug)}?${qs}` },
    img, el('div', { className: 'info' },
      el('h2', { textContent: p.name }),
      el('p', { className: 'meta', textContent: [lv, sub, p.code].filter(Boolean).join(' · ') }),
      el('div', { className: 'buy' },
        el('span', {}, el('b', { textContent: text }), ...(was ? [el('s', { textContent: 'RM' + was.toFixed(2) })] : [])),
        el('span', { className: 'go', textContent: 'Lihat' }))));
  Object.assign(a.dataset, { code: p.code, name: p.name, price: priceOf(p).low });
  return el('li', {}, a);
}

function fill(key, items) {
  const count = new Map();
  for (const p of items) for (const t of p[key]) count.set(t, (count.get(t) || 0) + 1);
  if (state[key] && !count.has(state[key])) count.set(state[key], 0);
  const s = $(key);
  s.replaceChildren(el('option', { value: '', textContent: FACETS[key] }),
    ...[...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t, n]) => el('option', { value: t, textContent: `${t} (${n})` })));
  s.value = state[key];
  s.classList.toggle('on', !!state[key]);
}

function draw() {
  $('list').replaceChildren(...results.slice(0, shown).map((p, i) => card(p, i)));
  $('more').hidden = results.length <= shown;
}

function update({ typing = false } = {}) {
  if (!typing) $('q').value = state.q;
  $('clear').hidden = !state.q;
  $('sort').value = state.sort;
  document.querySelectorAll('#levels button').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === state.level));
  const url = new URLSearchParams(carry);
  for (const [k, name] of Object.entries(PARAM)) if (state[k]) url.set(name, state[k]);
  if (picks.size && !idle()) picks = new Set();
  if (picks.size) url.set('baru', [...picks].join(','));
  // Kaedah asal, supaya GA tidak mengira setiap tapisan sebagai paparan laman baru.
  History.prototype.replaceState.call(history, history.state, '', location.pathname + (url.size ? '?' + url : ''));
  updateContact();
  if (!index) return;

  const found = search(index, state.q), keys = Object.keys(FACETS);
  const wanted = GOALS[state.goal]?.[1] || (() => true), kelas = state.goal === 'kelas';
  const pool = found.items.filter(wanted), base = pool.filter(p => !state.level || inLevel(p, state.level));
  document.querySelectorAll('#goals button').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.goal === state.goal);
    b.lastChild.textContent = index.docs.filter(d => GOALS[b.dataset.goal][1](d.p)).length.toLocaleString('en-MY') + (b.dataset.goal === 'kelas' ? ' kelas' : ' modul');
  });
  document.body.classList.toggle('kelas', kelas);
  // Dalam kelas, hanya tahap yang ada kelas dipaparkan.
  document.querySelectorAll('#levels button').forEach(b => { const l = b.dataset.level; b.hidden = kelas && !!l && l !== state.level && !pool.some(p => inLevel(p, l)); });
  document.querySelectorAll('#levels .row').forEach(r => { r.hidden = ![...r.querySelectorAll('button')].some(b => !b.hidden); });
  $('ask1').hidden = !kelas;
  $('other').hidden = !kelas || !!state.level;
  const aims = kelas ? [...new Set(base.flatMap(p => p.exams))].filter(x => AIM[x]) : [];
  $('ask2').hidden = $('aims').hidden = !(kelas && state.level && (aims.length > 1 || state.exams));
  $('aims').replaceChildren(...['', ...aims].map(x => { const b = el('button', { type: 'button', textContent: x ? AIM[x] : 'Semua', onclick: () => { state.exams = x; update(); } }); b.setAttribute('aria-pressed', x === state.exams); return b; }));
  const pass = skip => base.filter(p => keys.every(k => k === skip || !state[k] || p[k].includes(state[k])));
  // Kiraan setiap menu ambil kira pilihan lain, supaya pilihan kosong tak ditawarkan.
  keys.forEach(k => fill(k, pass(k)));
  results = pass();
  if (picks.size) results = results.filter(p => picks.has(p.code));
  if (state.sort === 'new') { const at = new Map(index.docs.map((d, i) => [d.p.code, i])); results.sort((a, b) => at.get(a.code) - at.get(b.code)); };
  if (state.sort) { const d = { low: 1, high: -1 }[state.sort]; if (d) results.sort((a, b) => d * (priceOf(a).low - priceOf(b).low)); }

  const picked = state.goal || state.level || keys.some(k => state[k]);
  $('reset').hidden = !picked && !state.q && !picks.size;
  $('tries').classList.toggle('used', !!(picked || state.q));
  const n = results.length.toLocaleString('en-MY');
  $('status').textContent = kelas && results.length ? `${n} kelas ${state.level ? 'untuk ' + state.level : 'online'}` : !results.length ? 'Tiada produk dijumpai. Cuba perkataan lain atau kurangkan pilihan.'
    : picks.size ? `${n} produk baru`
    : !picked && !state.q ? `Terbaru daripada ${n} produk`
    : !found.exact ? `Tiada yang kena semua perkataan. ${n} produk paling hampir:`
    : found.fixed.length ? `${n} produk untuk “${found.fixed.map(f => f[1]).join(' ')}”`
    : `${n} produk`;
  shown = STEP;
  searched(state, results.length, !ready);
  ready = true;
  draw();
}

// Untuk TP Bot: produk yang sepadan, yang terbaru didahulukan.
function pick(q, max) {
  const items = search(index, q, { fresh: 10 }).items;
  return max ? items.filter(p => priceOf(p).low <= max) : items;
}

function clearAll() { picks = new Set(); for (const k in state) state[k] = ''; }

let timer;
$('q').oninput = e => { state.q = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(update, 60, { typing: true }); };
$('form').onsubmit = e => { e.preventDefault(); $('q').blur(); $('levels').scrollIntoView({ block: 'center' }); };
$('clear').onclick = () => { state.q = ''; update(); $('q').focus(); };
$('reset').onclick = () => { clearAll(); update(); };
$('more').onclick = () => {
  $('list').append(...results.slice(shown, shown + STEP).map(p => card(p)));
  shown += STEP;
  $('more').hidden = results.length <= shown;
};
for (const k of [...Object.keys(FACETS), 'sort']) $(k).onchange = e => { state[k] = e.target.value; update(); };

update();
setupNews({ $, el, card, byCode: c => index?.docs.find(d => d.p.code === c)?.p, from: params.get('baru') || params.get('q') });
fetch('data/agents.json').then(r => r.json()).then(a => { agents = a; updateContact(); }).catch(() => { /* kekal ke Team */ });
try {
  const r = await fetch('data/products.json');
  if (!r.ok) throw new Error(r.status);
  const list = stock = await r.json();
  setIndex(list);
  update();
  // Biar gambar siap dulu, kecuali pelanggan datang dari notifikasi untuk produk yang belum ada dalam data.
  const have = new Set(list.map(p => p.code)), wanted = [...picks, ...(/^[A-Z]{2}\d+$/.test(state.q) ? [state.q] : [])];
  setTimeout(refresh, wanted.some(c => !have.has(c)) ? 0 : 1000);
  setupAsk({ $, el, card, pick, contact, linkTo: h => withCode(h, agent), byCode: c => index.docs.find(d => d.p.code === c)?.p, showAll: q => { clearAll(); state.q = q; update(); $('form').scrollIntoView(); } });
} catch (e) {
  console.error(e);
  $('status').replaceChildren('Produk tak dapat dimuatkan. ', el('a', { href: `${SHOP}/?${shopQuery}`, textContent: 'Cari terus di Shop' }));
}

// Bacaan terus dari Shop: 100 modul terbaru dan semua kelas, termasuk harga, nama dan produk yang dibuang.
// Berjalan selepas laman siap, setiap 3 minit, dan bila pelanggan kembali ke tab ini. Gagal pun tak apa.
async function refresh() {
  if (busy || !stock || document.hidden || Date.now() - checked < REST) return;
  busy = true;
  try {
    const live = async view => {
      const r = await fetch(API, { method: 'POST', body: listBody(view, 100), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(15000), priority: 'low' });
      if (!r.ok) throw new Error('Shop HTTP ' + r.status);
      return rows(await r.json()).map(x => compact(x, view));
    };
    const next = merge(stock, ...await Promise.all(['modules', 'activity'].map(live)));
    checked = Date.now();
    if (!next) return;
    stock = next.list;
    setIndex(stock);
    if (scrollY < 200 && document.activeElement?.tagName !== 'SELECT') redraw();
    else { patch(next.changed); waiting = true; }
  } catch { /* guna data sedia ada, cuba lagi kemudian */ }
  finally { busy = false; }
}
function redraw() {
  const keep = shown;
  waiting = false;
  update({ typing: true });
  if (keep > shown) { shown = keep; draw(); }
}
// Pelanggan sedang menatal: tukar harga dan nama pada kad yang sama, tanpa menggerakkan senarai.
function patch(changed) {
  const now = new Map(stock.map(p => [p.code, p]));
  results = results.map(p => now.get(p.code) || p);
  document.querySelectorAll('#list > li').forEach((li, i) => { if (results[i] && changed.has(results[i].code)) li.replaceWith(card(results[i], i)); });
}
addEventListener('scroll', () => { if (waiting && scrollY < 200) redraw(); }, { passive: true });
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 180_000);
