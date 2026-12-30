// Panel TP Bot. pick(query, max) dan byCode(kod) pulangkan produk, card(p) lukis satu produk.
import { WORKER } from './agent.js';
import { forChat } from './search.js';
import { asked, event } from './track.js';
const API = WORKER + '/api/ask';
// Chat disimpan dalam telefon pelanggan sahaja, dan dibuang 7 hari selepas mesej terakhir.
const KEEP = 7 * 864e5, MAX_SAVED = 20;
const PHOTO_ASK = 'Tolong tengok gambar ini dan cadangkan bahan yang sesuai.', PHOTO_SIDE = 1280;
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.500"/>'),
  gallery: svg('<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.500" cy="9" r="1.200"/>'),
  chat: svg('<path d="M4 20l1.300-4A8 8 0 1 1 8.500 19Z"/>'),
};

// Kecilkan gambar dalam telefon sebelum dihantar. Lukisan semula juga membuang lokasi GPS dalam fail asal.
async function shrink(file) {
  const src = URL.createObjectURL(file), img = new Image();
  try {
    img.src = src;
    await img.decode();
    const k = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', .8);
    if (!url.startsWith('data:image/jpeg;base64,')) throw new Error('jpeg');
    return url;
  } finally { URL.revokeObjectURL(src); }
}

export async function setupAsk({ $, el, pick, byCode, card, contact, linkTo, showAll, page }) {
  try {
    const r = await fetch(API);
    if (!r.ok || !(await r.json()).on) return;
  } catch { return; }

  const box = $('ask'), log = $('log'), input = $('askq'), send = $('asksend');
  const history = [];
  let busy = false, photo = null; // photo: gambar yang menunggu dihantar (data URL)
  const ready = () => { send.disabled = busy || !(input.value.trim() || photo); };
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
  // Tinggal ikon sahaja di telefon (gaya .mini hanya untuk skrin kecil), supaya butang tak menutup pilihan dan produk.
  $('askopen').classList.add('mini');
  $('askopen').hidden = false;
  // Di telefon panel penuh skrin, jadi butang Back menutup chat dan bukan keluar dari laman.
  // Kembali dari Shop atau muat semula membuka chat itu semula.
  const inChat = () => Boolean(window.history.state?.ask);
  const open = () => { if (matchMedia('(max-width: 640px)').matches && !inChat()) History.prototype.pushState.call(window.history, { ask: true }, ''); toggle(true); };
  const close = () => { if (inChat()) window.history.back(); else toggle(false); };
  addEventListener('popstate', () => { if (inChat() !== box.open) toggle(inChat()); });
  $('askopen').onclick = () => { event('buka_tpbot'); open(); };
  $('askclose').onclick = close;
  box.onkeydown = e => { if (e.key === 'Escape') { if (menu.hidden) close(); else showMenu(false); } };
  // Papan kekunci iPhone menutup bahagian bawah skrin, jadi panel dinaikkan ke atasnya.
  const vv = window.visualViewport;
  if (vv) vv.onresize = vv.onscroll = () => {
    box.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
    box.style.setProperty('--vh', vv.height + 'px');
  };
  for (const b of $('asktries').children) b.onclick = () => submit(b.textContent);

  // Butang +: gambar dan WhatsApp.
  const menu = $('askmenu'), plus = $('askplus');
  const showMenu = on => { menu.hidden = !on; plus.setAttribute('aria-expanded', on); };
  plus.onclick = () => {
    if (!menu.hidden) return showMenu(false);
    const item = (icon, text, capture) => {
      const b = el('button', { type: 'button', innerHTML: ICON[icon], onclick: () => { showMenu(false); choose(capture); } });
      b.append(text);
      return b;
    };
    const wa = ({ href }, text) => {
      const a = el('a', { href, target: '_blank', rel: 'noopener', innerHTML: ICON.chat, onclick: () => showMenu(false) });
      a.append(text);
      return a;
    };
    const main = contact(), help = contact('Saya ada masalah teknikal.', 'teknikal');
    menu.replaceChildren(...(matchMedia('(pointer: coarse)').matches ? [item('camera', 'Ambil gambar', true)] : []), item('gallery', 'Pilih gambar', false), wa(main, main.label), ...(main.agent ? [wa(help, 'Masalah teknikal: Admin')] : []),
      el('p', { textContent: 'Tutup nama anak dan sekolah dahulu. Gambar dihantar kepada AI untuk dibaca, dan laman ini tidak menyimpannya.' }));
    showMenu(true);
  };
  box.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !plus.contains(e.target)) showMenu(false); });

  const usual = $('asknote').textContent, hint = input.placeholder;
  const attach = url => {
    photo = url;
    $('askphoto')?.remove();
    if (url) {
      const x = el('button', { type: 'button', innerHTML: '<span aria-hidden="true">×</span>', onclick: () => { attach(null); input.focus(); } });
      x.setAttribute('aria-label', 'Buang gambar');
      $('askbox').before(el('div', { id: 'askphoto' }, el('img', { src: url, alt: 'Gambar yang akan dihantar' }), x));
    }
    input.placeholder = url ? 'Tambah soalan' : hint;
    $('asknote').textContent = usual;
    ready();
  };
  function choose(capture) {
    const f = el('input', { type: 'file', accept: 'image/*' });
    if (capture) f.setAttribute('capture', 'environment');
    f.onchange = async () => {
      if (!f.files[0]) return;
      try { attach(await shrink(f.files[0])); } catch { $('asknote').textContent = 'Gambar tak dapat dibuka. Cuba gambar lain.'; }
    };
    f.click();
  }

  // Mikrofon: suara jadi teks melalui pelayar. Pelanggan semak dahulu, kemudian hantar sendiri.
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('askmic'), note = $('asknote');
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

  // Mesej pelanggan. Gambar hanya kelihatan semasa chat dibuka; selepas itu tinggal tanda.
  const mine = (text, pic) => [
    ...(typeof pic === 'string' ? [el('img', { src: pic, alt: 'Gambar anda' })] : pic ? [el('p', { textContent: '[Gambar]' })] : []),
    ...(pic && text === PHOTO_ASK ? [] : [el('p', { textContent: text })]),
  ];

  // Butang WhatsApp dengan soalan dan kod agent sudah siap ditulis. Jawapan pendek ("Ya") perlukan soalan sebelumnya.
  const support = (text, topic) => {
    const before = text.length < 25 && history.findLast(m => m.role === 'user')?.content;
    const { label, href } = contact(`Saya nak tanya: ${before ? `${before} / ` : ''}${text}`, topic);
    return el('a', { className: 'admin', target: '_blank', rel: 'noopener', textContent: label, href });
  };

  // Lukis satu jawapan. Produk dan harga sentiasa daripada katalog semasa, juga untuk chat lama.
  function answer(wait, text, { reply, points = [], codes = [], searches = [], question, options = [], admin, topic, link, photo_note: photoNote = '' }) {
    wait.replaceChildren(el('p', { textContent: reply }));
    if (points.length) wait.append(el('ul', { className: 'points' }, ...points.map(t => el('li', { textContent: t }))));
    const seen = new Set(), shown = [];
    let found = 0;
    const chosen = codes.map(byCode).filter(Boolean);
    if (chosen.length) {
      chosen.forEach(p => { seen.add(p.code); shown.push(p); });
      found += chosen.length;
      wait.append(el('ul', {}, ...chosen.map(p => card(p))));
    }
    for (const s of searches) {
      const all = forChat(s.query, pick(s.query, s.max_price)), items = all.filter(p => !seen.has(p.code)).slice(0, chosen.length ? 2 : 3);
      if (!items.length) continue;
      items.forEach(p => { seen.add(p.code); shown.push(p); });
      found += items.length;
      wait.append(el('h3', { textContent: s.title }), el('ul', {}, ...items.map(p => card(p))));
      if (all.length > items.length && !s.max_price) wait.append(el('button', { type: 'button', className: 'all', textContent: `Lihat semua ${all.length} produk`, onclick: () => { window.history.replaceState(null, ''); toggle(false); showAll(s.query); } }));
    }
    if (searches.length && !found) wait.append(el('p', { textContent: 'Tiada produk yang sepadan dalam katalog buat masa ini. Cuba tahap, subjek atau bajet lain.' }));
    if (link) wait.append(el('a', { className: 'link', target: '_blank', rel: 'noopener', textContent: link.title, href: linkTo(link.href) }));
    if (admin) {
      wait.append(support(photoNote ? `${text === PHOTO_ASK ? '' : text + ' '}(gambar: ${photoNote})` : text, topic));
    }
    if (question) wait.append(el('p', { className: 'next', textContent: question }));
    if (options.length) wait.append(el('div', { className: 'quick' }, ...options.map(t => el('button', { type: 'button', textContent: t, onclick: () => submit(t) }))));
    // TP Bot perlu tahu produk yang pelanggan nampak, supaya "nak yang tu" merujuk produk yang betul.
    history.push({ role: 'user', content: text }, { role: 'assistant', content: [reply, ...points, question].filter(Boolean).join('\n') + (shown.length ? ` [Dipaparkan: ${shown.slice(0, 5).map(p => `${p.code} ${p.name.replace(/[[\];]/g, '').slice(0, 70)} (${p.price})`).join('; ')}]` : '') + (photoNote ? ` [Isi gambar pelanggan: ${photoNote}]` : '') || '-' });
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
    input.value = ''; attach(null); log.scrollTop = 0;
  };

  async function submit(text) {
    const sent = photo;
    text = text.trim() || (sent ? PHOTO_ASK : '');
    if (!text || busy) return;
    ear?.abort();
    $('asktries').hidden = true;
    log.querySelectorAll('.quick').forEach(q => q.remove());
    input.value = '';
    busy = true;
    attach(null);
    say('me', ...mine(text, sent));
    const wait = say('ai', el('p', { className: 'wait', textContent: sent ? 'Sedang tengok gambar…' : 'Sedang menaip…' }));
    try {
      const r = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ page, messages: [...history.slice(-10), { role: 'user', content: text }], image: sent ? sent.slice(sent.indexOf(',') + 1) : undefined }),
      });
      if (!r.ok) throw r.status;
      const data = await r.json();
      if (sent) data.photo = true; // hanya tanda; gambar tidak disimpan
      answer(wait, text, data);
      remember(text, data);
      store();
      asked(data.topic);
    } catch (e) {
      wait.replaceChildren(el('p', { textContent: e === 429 ? 'Terlalu banyak soalan sekarang. Cuba lagi dalam seminit.' : 'AI tak dapat menjawab sekarang. Cuba lagi, atau WhatsApp kami.' }), ...(e === 429 ? [] : [support(text)]));
      input.value = text === PHOTO_ASK ? '' : text;
      attach(sent);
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
        say('me', ...mine(text, data.photo));
        answer(say('ai'), text, data);
        remember(text, data);
      }
      $('asktries').hidden = true;
    } else store();
  } catch { store(); }
  if (inChat()) toggle(true);
}
