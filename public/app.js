import { API, COVER, listBody, compact, rows, priceOf } from './catalog.js';
import { buildIndex, search } from './search.js';
import { setupAsk } from './ask.js';
import { setupNews } from './news.js';
import { DEFAULT_CODE, agentCode, whatsapp } from './agent.js';

const $ = id => document.getElementById(id);
const SHOP = 'https://shop.testpaper.com.my', STEP = 24;
const LEVELS = ['Prasekolah', ...[1, 2, 3, 4, 5, 6].map(n => 'Tahun ' + n), ...[1, 2, 3, 4, 5].map(n => 'Tingkatan ' + n), 'Tingkatan 6'];
const TRIES = ['RPH 2027', 'UASA tahun 6', 'UPKK', 'PKSK', 'SPM', 'Percuma'];
const FACETS = { subjects: 'Semua subjek', types: 'Semua jenis', exams: 'Semua peperiksaan' };
const PARAM = { q: 'q', level: 'tahap', subjects: 'subjek', types: 'jenis', exams: 'peperiksaan', sort: 'susun' };

const params = new URLSearchParams(location.search);
const state = Object.fromEntries(Object.entries(PARAM).map(([k, name]) => [k, params.get(name) || '']));
if (!LEVELS.includes(state.level)) state.level = '';
if (!['new', 'low', 'high'].includes(state.sort)) state.sort = '';

// Kod agent dan utm_* dibawa sekali ke Shop, dan kekal dalam URL bila laman dikongsi.
const agent = agentCode(params, localStorage);
const carry = new URLSearchParams([...params].filter(([k]) => k.startsWith('utm_')));
if (agent) carry.set('code', agent);
const shopQuery = new URLSearchParams(carry);
shopQuery.set('code', agent || DEFAULT_CODE);
document.querySelectorAll('a[href="https://shop.testpaper.com.my"]').forEach(a => { a.href += '?' + shopQuery; });

let agents = {};
// about: apa yang pelanggan sedang cari atau tanya, masuk dalam mesej WhatsApp.
const contact = about => whatsapp(agent, agents, about);
function updateContact() {
  const looking = [state.q, state.level, state.subjects, state.types, state.exams].filter(Boolean).join(', ');
  const { label, href } = contact(looking && `Saya sedang cari: ${looking}.`);
  for (const a of document.querySelectorAll('.wa')) { a.href = href; a.setAttribute('aria-label', label); }
  $('walabel').textContent = label;
}

// Produk dalam notifikasi: /?baru=TP1,TP2 memaparkan produk itu sahaja sehingga pelanggan mencari yang lain.
let picks = new Set((params.get('baru') || '').split(',').filter(Boolean).slice(0, 30));
const idle = () => Object.values(state).every(v => !v);

let index, shown = STEP, results = [];

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const inLevel = (p, l) => p.levels.some(x => x === l || x.startsWith(l + ' '));

for (const t of TRIES) $('tries').append(el('button', { type: 'button', textContent: t, onclick: () => { clearAll(); state.q = t; update(); } }));
// Semua tahap nampak sekali gus: satu baris untuk Tahun, satu baris untuk Tingkatan.
const levelButton = (l, text = l) => {
  const b = el('button', { type: 'button', textContent: text, onclick: () => { state.level = state.level === l ? '' : l; update(); } });
  b.dataset.level = l;
  b.setAttribute('aria-label', l || text);
  return b;
};
const levelRow = (name, ...kids) => el('div', { className: 'row' }, el('span', { textContent: name }), ...kids);
$('levels').append(
  levelRow('Tahap', levelButton('', 'Semua'), levelButton('Prasekolah')),
  ...['Tahun', 'Tingkatan'].map(t => levelRow(t, ...[1, 2, 3, 4, 5, 6].map(n => levelButton(`${t} ${n}`, n)))));

function card(p, i = 9) {
  const { text, was } = priceOf(p), qs = shopQuery.toString();
  const img = el('img', { alt: '', loading: i < 4 ? 'eager' : 'lazy', decoding: 'async', width: 104, height: 145, src: `t/${p.img}.webp` });
  // Produk baru belum ada thumbnail: guna cover asal, kemudian logo.
  img.onerror = () => {
    img.onerror = () => { img.onerror = null; img.src = 'assets/logo.webp'; img.style.objectFit = 'contain'; };
    img.src = COVER + p.img;
  };
  const lv = p.levels.length > 3 ? `${p.levels.length} tahap` : p.levels.join(', ');
  const sub = p.subjects.length > 2 ? `${p.subjects.length} subjek` : p.subjects.join(', ');
  return el('li', {}, el('a', { className: 'card', href: `${SHOP}/${p.view}/${encodeURIComponent(p.code)}/details/${encodeURIComponent(p.slug)}?${qs}` },
    img, el('div', { className: 'info' },
      el('h2', { textContent: p.name }),
      el('p', { className: 'meta', textContent: [lv, sub, p.code].filter(Boolean).join(' · ') }),
      el('div', { className: 'buy' },
        el('span', {}, el('b', { textContent: text }), ...(was ? [el('s', { textContent: 'RM' + was.toFixed(2) })] : [])),
        el('span', { className: 'go', textContent: 'Lihat' })))));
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
  history.replaceState(history.state, '', location.pathname + (url.size ? '?' + url : ''));
  updateContact();
  if (!index) return;

  const found = search(index, state.q), keys = Object.keys(FACETS);
  const base = found.items.filter(p => !state.level || inLevel(p, state.level));
  const pass = skip => base.filter(p => keys.every(k => k === skip || !state[k] || p[k].includes(state[k])));
  // Kiraan setiap menu ambil kira pilihan lain, supaya pilihan kosong tak ditawarkan.
  keys.forEach(k => fill(k, pass(k)));
  results = pass();
  if (picks.size) results = results.filter(p => picks.has(p.code));
  if (state.sort === 'new') results.sort((a, b) => b.id - a.id);
  if (state.sort) { const d = { low: 1, high: -1 }[state.sort]; if (d) results.sort((a, b) => d * (priceOf(a).low - priceOf(b).low)); }

  const picked = state.level || keys.some(k => state[k]);
  $('reset').hidden = !picked && !state.q && !picks.size;
  $('tries').classList.toggle('used', !!(picked || state.q));
  const n = results.length.toLocaleString('en-MY');
  $('status').textContent = !results.length ? 'Tiada produk dijumpai. Cuba perkataan lain atau kurangkan pilihan.'
    : picks.size ? `${n} produk baru`
    : !picked && !state.q ? `Terbaru daripada ${n} produk`
    : !found.exact ? `Tiada yang kena semua perkataan. ${n} produk paling hampir:`
    : found.fixed.length ? `${n} produk untuk “${found.fixed.map(f => f[1]).join(' ')}”`
    : `${n} produk`;
  shown = STEP;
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
fetch('data/agents.json').then(r => r.json()).then(a => { agents = a; updateContact(); }).catch(() => { /* kekal ke admin */ });
try {
  const r = await fetch('data/products.json');
  if (!r.ok) throw new Error(r.status);
  const list = await r.json();
  index = buildIndex(list);
  update();
  // Biar gambar siap dulu, kecuali pelanggan datang dari notifikasi untuk produk yang belum ada dalam data.
  const have = new Set(list.map(p => p.code)), wanted = [...picks, ...(/^[A-Z]{2}\d+$/.test(state.q) ? [state.q] : [])];
  setTimeout(refresh, wanted.some(c => !have.has(c)) ? 0 : 4000, list);
  setupAsk({ $, el, card, pick, contact, byCode: c => index.docs.find(d => d.p.code === c)?.p, showAll: q => { clearAll(); state.q = q; update(); $('form').scrollIntoView(); } });
} catch (e) {
  console.error(e);
  $('status').replaceChildren('Produk tak dapat dimuatkan. ', el('a', { href: `${SHOP}/?${shopQuery}`, textContent: 'Cari terus di Shop' }));
}

// Produk yang baru naik di Shop selepas kemas kini terakhir. Gagal pun tak apa.
async function refresh(list) {
  try {
    const newest = async view => {
      const r = await fetch(API, { method: 'POST', body: listBody(view, 40), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      return rows(await r.json()).map(x => compact(x, view));
    };
    const known = new Set(list.map(p => p.code)), fresh = (await Promise.all(['modules', 'activity'].map(newest))).flat().filter(p => !known.has(p.code));
    if (!fresh.length) return;
    index = buildIndex([...fresh, ...list].sort((a, b) => b.id - a.id));
    if (shown === STEP && scrollY < 200) update({ typing: true });
  } catch { /* guna data sedia ada */ }
}
