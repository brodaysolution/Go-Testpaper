// TP Bot untuk page RPH. Fail ini, gaya dan katalog hanya dimuat bila pelanggan menekan butang TP Bot.
import { setupAsk } from './ask.js';
import { buildIndex, search } from './search.js';
import { COVER, priceOf } from './catalog.js';
import { withCode } from './agent.js';

const PANEL = `<header><img src="/assets/tp-bot.svg#diam" width="46" height="46" alt=""><h2 id="asktitle">TP Bot</h2>
    <button type="button" id="asknew" hidden>Chat baru</button>
    <button type="button" id="askclose" aria-label="Tutup"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
  <div id="log" aria-live="polite">
    <div class="msg ai"><p>Hai cikgu, saya TP Bot. Tanya tentang RPH, RPT atau bahan mengajar yang lain.</p></div>
    <div id="asktries">
      <button type="button">Ada RPH Matematik Tahun 4?</button>
      <button type="button">Apa itu KP2027?</button>
      <button type="button">Macam mana nak dapat RM10 OFF?</button>
    </div>
  </div>
  <form id="askform">
    <div id="askmenu" hidden></div>
    <div id="askbox">
      <button type="button" id="askplus" aria-label="Hantar gambar atau WhatsApp" aria-expanded="false" aria-controls="askmenu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      <input id="askq" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="Tanya TP Bot" aria-label="Soalan anda">
      <button type="button" id="askmic" aria-label="Cakap soalan anda" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg></button>
      <button id="asksend" aria-label="Hantar" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.500 21 12 4 19.500 5.500 13.200 13 12 5.500 10.800Z" fill="currentColor" stroke="none"/></svg></button>
    </div>
    <small id="asknote">AI boleh tersilap. Jangan tulis maklumat peribadi.</small>
  </form>`;
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// contact(soalan, topik) pulangkan pautan WhatsApp. Pulangkan false jika bot sedang ditutup.
export async function startBot({ code, contact }) {
  const [list] = await Promise.all([
    fetch('/data/products.json').then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }),
    new Promise((ok, no) => document.head.append(el('link', { rel: 'stylesheet', href: '/bot.css', onload: ok, onerror: no }))),
  ]);
  const index = buildIndex(list), all = new Map(list.map(p => [p.code, p]));
  const box = el('dialog', { id: 'ask', innerHTML: PANEL });
  box.setAttribute('aria-labelledby', 'asktitle');
  document.body.append(box);
  const card = p => {
    const { text } = priceOf(p), img = el('img', { alt: '', loading: 'lazy', width: 64, height: 89, src: `/t/${p.img}.webp` });
    img.onerror = () => { img.onerror = null; img.src = COVER + p.img; };
    return el('li', {}, el('a', { className: 'card', href: `https://shop.testpaper.com.my/${p.view}/${encodeURIComponent(p.code)}/details/${encodeURIComponent(p.slug)}?code=${encodeURIComponent(code)}` },
      img, el('div', { className: 'info' }, el('h2', { textContent: p.name }), el('p', { className: 'meta', textContent: [p.levels.length > 3 ? p.levels.length + ' tahap' : p.levels.join(', '), p.code].filter(Boolean).join(' · ') }),
        el('div', { className: 'buy' }, el('b', { textContent: text }), el('span', { className: 'go', textContent: 'Lihat' })))));
  };
  const pick = (q, max) => { const items = search(index, q, { fresh: 10 }).items; return max ? items.filter(p => priceOf(p).low <= max) : items; };
  $('askopen').onclick = null;
  await setupAsk({ page: 'rph', $, el, card, pick, contact, byCode: c => all.get(c), linkTo: h => withCode(h, code), showAll: q => { location.href = `/?q=${encodeURIComponent(q)}&code=${encodeURIComponent(code)}`; } });
  return Boolean($('askopen').onclick);
}
