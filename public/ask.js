// Panel TP Bot. pick(query, max) dan byCode(kod) pulangkan produk, card(p) lukis satu produk.
import { WORKER } from './agent.js';
const API = WORKER + '/api/ask';
// Chat disimpan dalam telefon pelanggan sahaja, dan dibuang 7 hari selepas mesej terakhir.
const KEEP = 7 * 864e5, MAX_SAVED = 20;

export async function setupAsk({ $, el, pick, byCode, card, contact, showAll }) {
  try {
    const r = await fetch(API);
    if (!r.ok || !(await r.json()).on) return;
  } catch { return; }

  const box = $('ask'), log = $('log'), input = $('askq'), send = $('asksend');
  const history = [];
  let busy = false;
  const ready = () => { send.disabled = busy || !input.value.trim(); };
  input.addEventListener('input', ready);
  let turns = []; // [{ text, data }]: soalan dan jawapan penuh, untuk dilukis semula
  const store = () => { try { if (turns.length) localStorage.setItem('chat', JSON.stringify({ at: Date.now(), turns })); else localStorage.removeItem('chat'); } catch { /* tiada storan */ } };
  const mouse = matchMedia('(hover: hover)').matches;
  const toggle = open => {
    if (open) box.show(); else box.close();
    $('askopen').hidden = open;
    document.body.classList.toggle('asking', open);
    if (open && log.lastElementChild?.matches('.msg')) jump(log.lastElementChild);
    if (!open) $('askopen').focus({ preventScroll: true }); else if (mouse) input.focus(); else $('askclose').focus();
  };
  $('askopen').hidden = false;
  // Bila menatal, tinggal ikon sahaja supaya butang tak menutup produk.
  addEventListener('scroll', () => $('askopen').classList.toggle('mini', scrollY > 150), { passive: true });
  // Di telefon panel penuh skrin, jadi butang Back menutup chat dan bukan keluar dari laman.
  // Kembali dari Shop atau muat semula membuka chat itu semula.
  const inChat = () => Boolean(window.history.state?.ask);
  const open = () => { if (matchMedia('(max-width: 640px)').matches && !inChat()) window.history.pushState({ ask: true }, ''); toggle(true); };
  const close = () => { if (inChat()) window.history.back(); else toggle(false); };
  addEventListener('popstate', () => { if (inChat() !== box.open) toggle(inChat()); });
  $('askopen').onclick = open;
  $('askclose').onclick = close;
  box.onkeydown = e => { if (e.key === 'Escape') { if (menu.hidden) close(); else showMenu(false); } };
  // Papan kekunci iPhone menutup bahagian bawah skrin, jadi panel dinaikkan ke atasnya.
  const vv = window.visualViewport;
  if (vv) vv.onresize = vv.onscroll = () => {
    box.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
    box.style.setProperty('--vh', vv.height + 'px');
  };
  for (const b of $('asktries').children) b.onclick = () => submit(b.textContent);

  // Butang +: contoh soalan dan WhatsApp.
  const menu = $('askmenu'), plus = $('askplus');
  const showMenu = on => { menu.hidden = !on; plus.setAttribute('aria-expanded', on); };
  plus.onclick = () => {
    if (!menu.hidden) return showMenu(false);
    const { label, href } = contact();
    menu.replaceChildren(...[...$('asktries').children].map(b => el('button', { type: 'button', textContent: b.textContent, onclick: () => { showMenu(false); submit(b.textContent); } })),
      el('a', { href, target: '_blank', rel: 'noopener', textContent: label, onclick: () => showMenu(false) }));
    showMenu(true);
  };
  box.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !plus.contains(e.target)) showMenu(false); });

  // Mikrofon: suara jadi teks melalui pelayar. Pelanggan semak dahulu, kemudian hantar sendiri.
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('askmic'), note = $('asknote'), usual = note.textContent;
  let ear = null;
  if (Speech) {
    mic.hidden = false;
    mic.onclick = () => {
      if (ear) return ear.stop();
      const before = input.value.trim();
      let problem = '';
      ear = new Speech();
      ear.lang = 'ms-MY';
      ear.interimResults = true;
      ear.onresult = e => { input.value = [before, ...[...e.results].map(r => r[0].transcript.trim())].filter(Boolean).join(' ').slice(0, 500); ready(); };
      ear.onerror = e => { problem = e.error === 'not-allowed' ? 'Mikrofon tak dibenarkan. Benarkan dalam tetapan pelayar.' : e.error === 'aborted' ? '' : 'Suara tak dapat dikesan. Cuba lagi atau taip soalan.'; };
      ear.onend = () => { ear = null; mic.setAttribute('aria-pressed', false); note.textContent = problem || usual; };
      mic.setAttribute('aria-pressed', true);
      note.textContent = 'Sedang mendengar…';
      try { ear.start(); } catch { ear.onend(); }
    };
  }
  $('askform').onsubmit = e => { e.preventDefault(); submit(input.value); };

  const jump = m => { log.scrollTop = m.offsetTop - log.offsetTop - 12; };
  const say = (who, ...kids) => { const m = el('div', { className: 'msg ' + who }, ...kids); log.append(m); jump(m); return m; };

  // Butang WhatsApp dengan soalan dan kod agent sudah siap ditulis. Jawapan pendek ("Ya") perlukan soalan sebelumnya.
  const support = text => {
    const before = text.length < 25 && history.findLast(m => m.role === 'user')?.content;
    const { label, href } = contact(`Saya nak tanya: ${before ? `${before} / ` : ''}${text}`);
    return el('a', { className: 'admin', target: '_blank', rel: 'noopener', textContent: label, href });
  };

  // Lukis satu jawapan. Produk dan harga sentiasa daripada katalog semasa, juga untuk chat lama.
  function answer(wait, text, { reply, points = [], codes = [], searches = [], question, options = [], admin, link }) {
    wait.replaceChildren(el('p', { textContent: reply }));
    if (points.length) wait.append(el('ul', { className: 'points' }, ...points.map(t => el('li', { textContent: t }))));
    const seen = new Set();
    let found = 0;
    const chosen = codes.map(byCode).filter(Boolean);
    if (chosen.length) {
      chosen.forEach(p => seen.add(p.code));
      found += chosen.length;
      wait.append(el('ul', {}, ...chosen.map(p => card(p))));
    }
    for (const s of searches) {
      const all = pick(s.query, s.max_price), items = all.filter(p => !seen.has(p.code)).slice(0, chosen.length ? 2 : 3);
      if (!items.length) continue;
      items.forEach(p => seen.add(p.code));
      found += items.length;
      wait.append(el('h3', { textContent: s.title }), el('ul', {}, ...items.map(p => card(p))));
      if (all.length > items.length && !s.max_price) wait.append(el('button', { type: 'button', className: 'all', textContent: `Lihat semua ${all.length} produk`, onclick: () => { window.history.replaceState(null, ''); toggle(false); showAll(s.query); } }));
    }
    if (searches.length && !found) wait.append(el('p', { textContent: 'Tiada produk yang sepadan dalam katalog buat masa ini. Cuba tahap, subjek atau bajet lain.' }));
    if (link) wait.append(el('a', { className: 'link', target: '_blank', rel: 'noopener', textContent: link.title, href: link.href }));
    if (admin) {
      wait.append(support(text));
    }
    if (question) wait.append(el('p', { className: 'next', textContent: question }));
    if (options.length) wait.append(el('div', { className: 'quick' }, ...options.map(t => el('button', { type: 'button', textContent: t, onclick: () => submit(t) }))));
    history.push({ role: 'user', content: text }, { role: 'assistant', content: [reply, ...points, question].filter(Boolean).join('\n') + (chosen.length ? ` [Dipaparkan: ${chosen.map(p => p.code).join(', ')}]` : '') || '-' });
  }

  function remember(text, data) {
    $('asknew').hidden = false;
    turns = [...turns, { text, data }].slice(-MAX_SAVED);
  }

  $('asknew').onclick = () => {
    if (busy) return;
    turns = []; history.length = 0; store();
    log.querySelectorAll('.msg').forEach((m, i) => { if (i) m.remove(); });
    $('asktries').hidden = false; $('asknew').hidden = true;
    input.value = ''; ready(); log.scrollTop = 0;
  };

  async function submit(text) {
    text = text.trim();
    if (!text || busy) return;
    ear?.abort();
    $('asktries').hidden = true;
    log.querySelectorAll('.quick').forEach(q => q.remove());
    input.value = '';
    busy = true;
    ready();
    say('me', el('p', { textContent: text }));
    const wait = say('ai', el('p', { className: 'wait', textContent: 'Sedang menaip…' }));
    try {
      const r = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ messages: [...history.slice(-10), { role: 'user', content: text }] }),
      });
      if (!r.ok) throw r.status;
      const data = await r.json();
      answer(wait, text, data);
      remember(text, data);
      store();
    } catch (e) {
      wait.replaceChildren(el('p', { textContent: e === 429 ? 'Terlalu banyak soalan sekarang. Cuba lagi dalam seminit.' : 'AI tak dapat menjawab sekarang. Cuba lagi, atau WhatsApp kami.' }), ...(e === 429 ? [] : [support(text)]));
      input.value = text;
    }
    // Jawapan lebih tinggi daripada "Sedang menaip", jadi tatal semula ke permulaannya.
    jump(wait);
    busy = false;
    ready();
    if (mouse) input.focus();
  }

  // Pulangkan chat yang belum luput.
  try {
    const old = JSON.parse(localStorage.getItem('chat'));
    if (old && Date.now() - old.at < KEEP) {
      for (const { text, data } of old.turns) {
        log.querySelectorAll('.quick').forEach(q => q.remove());
        say('me', el('p', { textContent: text }));
        answer(say('ai'), text, data);
        remember(text, data);
      }
      $('asktries').hidden = true;
    } else store();
  } catch { store(); }
  if (inChat()) toggle(true);
}
