// Panel "Tanya AI". pick(query, max) pulangkan produk, card(p) lukis satu produk.
// Alamat Worker AI, contohnya 'https://go-testpaper.NAMA.workers.dev'. Kosong = domain yang sama.
const WORKER = '';
const API = WORKER + '/api/ask';

export async function setupAsk({ $, el, pick, card, showAll }) {
  try {
    const r = await fetch(API);
    if (!r.ok || !(await r.json()).on) return;
  } catch { return; }

  const box = $('ask'), log = $('log'), input = $('askq'), send = $('asksend');
  const history = [];
  $('askopen').hidden = false;
  $('askopen').onclick = () => { box.showModal(); input.focus(); };
  $('askclose').onclick = () => box.close();
  box.onclick = e => { if (e.target === box) box.close(); };
  for (const b of $('asktries').children) b.onclick = () => submit(b.textContent);
  $('askform').onsubmit = e => { e.preventDefault(); submit(input.value); };

  const say = (who, ...kids) => { const m = el('div', { className: 'msg ' + who }, ...kids); log.append(m); m.scrollIntoView({ block: 'start' }); return m; };

  async function submit(text) {
    text = text.trim();
    if (!text || send.disabled) return;
    $('asktries').hidden = true;
    input.value = '';
    send.disabled = true;
    say('me', el('p', { textContent: text }));
    const wait = say('ai', el('p', { className: 'wait', textContent: 'Sedang mencari…' }));
    try {
      const r = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ messages: [...history.slice(-6), { role: 'user', content: text }] }),
      });
      if (!r.ok) throw r.status;
      const { reply, searches } = await r.json();
      wait.replaceChildren(el('p', { textContent: reply }));
      const seen = new Set();
      let found = 0;
      for (const s of searches) {
        const all = pick(s.query, s.max_price), items = all.filter(p => !seen.has(p.code)).slice(0, 3);
        if (!items.length) continue;
        items.forEach(p => seen.add(p.code));
        found += items.length;
        wait.append(el('h3', { textContent: s.title }), el('ul', {}, ...items.map(p => card(p))));
        if (all.length > items.length && !s.max_price) wait.append(el('button', { type: 'button', className: 'all', textContent: `Lihat semua ${all.length} produk`, onclick: () => { box.close(); showAll(s.query); } }));
      }
      if (searches.length && !found) wait.append(el('p', { textContent: 'Tiada produk yang sepadan dalam katalog buat masa ini. Cuba tahap, subjek atau bajet lain.' }));
      history.push({ role: 'user', content: text }, { role: 'assistant', content: reply || '-' });
    } catch (e) {
      wait.replaceChildren(el('p', { textContent: e === 429 ? 'Terlalu banyak soalan sekarang. Cuba lagi dalam seminit.' : 'AI tak dapat menjawab sekarang. Cuba lagi, atau guna kotak carian.' }));
      input.value = text;
    }
    send.disabled = false;
    if (matchMedia('(hover: hover)').matches) input.focus();
  }
}
