// Panel TP Bot. pick(query, max) dan byCode(kod) pulangkan produk, card(p) lukis satu produk.
// Alamat Worker AI. Kosong = domain yang sama.
const WORKER = 'https://go-testpaper.brodaysolution.workers.dev';
const API = WORKER + '/api/ask';

export async function setupAsk({ $, el, pick, byCode, card, contact, showAll }) {
  try {
    const r = await fetch(API);
    if (!r.ok || !(await r.json()).on) return;
  } catch { return; }

  const box = $('ask'), log = $('log'), input = $('askq'), send = $('asksend');
  const history = [];
  const mouse = matchMedia('(hover: hover)').matches;
  // Panel tak mengunci laman: senarai di belakang masih boleh ditatal dan ditekan.
  const toggle = open => {
    if (open) box.show(); else box.close();
    $('askopen').hidden = open;
    document.body.classList.toggle('asking', open);
    if (!open) $('askopen').focus({ preventScroll: true }); else if (mouse) input.focus(); else $('askclose').focus();
  };
  $('askopen').hidden = false;
  // Bila menatal, tinggal ikon sahaja supaya butang tak menutup produk.
  addEventListener('scroll', () => $('askopen').classList.toggle('mini', scrollY > 150), { passive: true });
  $('askopen').onclick = () => toggle(true);
  $('askclose').onclick = () => toggle(false);
  box.onkeydown = e => { if (e.key === 'Escape') toggle(false); };
  // Papan kekunci iPhone menutup bahagian bawah skrin, jadi panel dinaikkan ke atasnya.
  const vv = window.visualViewport;
  if (vv) vv.onresize = vv.onscroll = () => {
    box.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
    box.style.setProperty('--vh', vv.height + 'px');
  };
  for (const b of $('asktries').children) b.onclick = () => submit(b.textContent);
  $('askform').onsubmit = e => { e.preventDefault(); submit(input.value); };

  const jump = m => { log.scrollTop = m.offsetTop - log.offsetTop - 12; };
  const say = (who, ...kids) => { const m = el('div', { className: 'msg ' + who }, ...kids); log.append(m); jump(m); return m; };

  // Butang WhatsApp dengan soalan dan kod agent sudah siap ditulis. Jawapan pendek ("Ya") perlukan soalan sebelumnya.
  const support = text => {
    const before = text.length < 25 && history.findLast(m => m.role === 'user')?.content;
    const { label, href } = contact(`Saya nak tanya: ${before ? `${before} / ` : ''}${text}`);
    return el('a', { className: 'admin', target: '_blank', rel: 'noopener', textContent: label, href });
  };

  async function submit(text) {
    text = text.trim();
    if (!text || send.disabled) return;
    $('asktries').hidden = true;
    log.querySelectorAll('.quick').forEach(q => q.remove());
    input.value = '';
    send.disabled = true;
    say('me', el('p', { textContent: text }));
    const wait = say('ai', el('p', { className: 'wait', textContent: 'Sedang menaip…' }));
    try {
      const r = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ messages: [...history.slice(-10), { role: 'user', content: text }] }),
      });
      if (!r.ok) throw r.status;
      const { reply, points = [], codes = [], searches, question, options = [], admin, link } = await r.json();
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
        if (all.length > items.length && !s.max_price) wait.append(el('button', { type: 'button', className: 'all', textContent: `Lihat semua ${all.length} produk`, onclick: () => { toggle(false); showAll(s.query); } }));
      }
      if (searches.length && !found) wait.append(el('p', { textContent: 'Tiada produk yang sepadan dalam katalog buat masa ini. Cuba tahap, subjek atau bajet lain.' }));
      if (link) wait.append(el('a', { className: 'link', target: '_blank', rel: 'noopener', textContent: link.title, href: link.href }));
      if (admin) {
        wait.append(support(text));
      }
      if (question) wait.append(el('p', { className: 'next', textContent: question }));
      if (options.length) wait.append(el('div', { className: 'quick' }, ...options.map(t => el('button', { type: 'button', textContent: t, onclick: () => submit(t) }))));
      history.push({ role: 'user', content: text }, { role: 'assistant', content: [reply, ...points, question].filter(Boolean).join('\n') + (chosen.length ? ` [Dipaparkan: ${chosen.map(p => p.code).join(', ')}]` : '') || '-' });
    } catch (e) {
      wait.replaceChildren(el('p', { textContent: e === 429 ? 'Terlalu banyak soalan sekarang. Cuba lagi dalam seminit.' : 'AI tak dapat menjawab sekarang. Cuba lagi, atau WhatsApp kami.' }), ...(e === 429 ? [] : [support(text)]));
      input.value = text;
    }
    // Jawapan lebih tinggi daripada "Sedang menaip", jadi tatal semula ke permulaannya.
    jump(wait);
    send.disabled = false;
    if (mouse) input.focus();
  }
}
