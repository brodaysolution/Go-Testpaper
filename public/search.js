// Enjin carian: singkatan, tahap (T4, form 5), awalan perkataan dan salah ejaan.
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();

// Singkatan -> frasa yang dicari. Tambah di sini kalau pelanggan guna istilah lain.
const SYN = {
  bm: ['bahasa melayu'], malay: ['bahasa melayu'], melayu: ['melayu'],
  bi: ['bahasa inggeris', 'english'], english: ['bahasa inggeris', 'english'], inggeris: ['inggeris', 'english'],
  bc: ['bahasa cina'], mandarin: ['bahasa cina'], ba: ['bahasa arab'],
  mate: ['matematik'], math: ['matematik', 'mathematics'], maths: ['matematik', 'mathematics'],
  mathematics: ['matematik', 'mathematics'], mt: ['matematik'],
  addmath: ['matematik tambahan'], addmaths: ['matematik tambahan'],
  sn: ['sains'], science: ['sains', 'science'], sej: ['sejarah'], history: ['sejarah'],
  geo: ['geografi'], geography: ['geografi'], pi: ['pendidikan islam'], pai: ['pendidikan islam'], agama: ['agama', 'pendidikan islam'],
  pm: ['pendidikan moral'], pjk: ['pendidikan jasmani'], pj: ['pendidikan jasmani'], pk: ['pendidikan kesihatan'],
  psv: ['pendidikan seni visual'], rbt: ['reka bentuk dan teknologi'], ask: ['asas sains komputer'],
  bio: ['biologi'], biology: ['biologi'], chemistry: ['kimia'], chem: ['kimia'], physics: ['fizik'],
  akaun: ['prinsip perakaunan', 'akaun'], pqs: ['pendidikan al quran dan al sunnah'], psi: ['pendidikan syariah islamiah'],
  ppki: ['ppki', 'pendidikan khas'], pra: ['prasekolah'], tadika: ['prasekolah'], preschool: ['prasekolah'],
  mrsm: ['mrsm', 'ukkm'], sbp: ['sbp', 'pksk'], free: ['percuma'], trial: ['percubaan', 'trial'],
  jsu: ['jsu', 'jadual spesifikasi ujian'], matriks: ['matriks', 'mpt4', 'mptg3'], mpm: ['matriks pembelajaran'],
  upsa: ['upsa', 'uspt'], uspt: ['uspt', 'upsa'],
  bbm: ['bahan bantu mengajar', 'bbm'], nota: ['nota'],
};
const STOP = new Set('untuk dan yang nak cari saya anak murid cikgu soalan buku modul peperiksaan exam paper testpaper di ke the for'.split(' '));
const NUM = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6 };

export function parse(q) {
  let s = ' ' + norm(q) + ' ';
  const terms = [];
  const level = (re, make) => { s = s.replace(re, (_, n) => { terms.push({ level: make(NUM[n] || n) }); return ' '; }); };
  const n = '(satu|dua|tiga|empat|lima|enam|[1-6])(?= )';
  s = s.replace(/ (add|additional) (maths?|mathematics) /g, ' addmath ').replace(/ (tp|al|dl|md) (\d+)(?= )/g, ' $1$2');
  level(new RegExp(` (?:tahun|thn|darjah|drj|year|yr|std|standard) ?${n}`, 'g'), k => [`tahun ${k}`]);
  level(new RegExp(` (?:tingkatan|ting|tkt|tg|form|f) ?${n}`, 'g'), k => [`tingkatan ${k}`]);
  level(/ t ?([1-6])(?= )/g, k => [`tahun ${k}`, `tingkatan ${k}`]); // T4 boleh jadi dua-dua
  const words = s.split(' ').filter(Boolean), must = words.filter(w => !STOP.has(w));
  for (const w of new Set(must.length || terms.length ? must : words)) terms.push({ word: w, alts: SYN[w] || [w] });
  return terms;
}

function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = cur;
  }
  return prev[b.length];
}

// Susunan untuk TP Bot: RPH cikgu hanya bila diminta, dan subjek yang tepat dahulu ("sains" bukan "Asas Sains Komputer").
export function forChat(query, products) {
  const q = query.toLowerCase(), words = new Set(q.split(/\s+/)), teacher = /\brp[ht]\b/.test(q);
  const off = p => (p.subjects.length > 0 && !p.subjects.some(s => s.toLowerCase().split(/\s+/).every(w => words.has(w)))) ? 1 : 0;
  return products.filter(p => teacher || !/\brp[ht]\b/i.test(p.name)).sort((a, b) => off(a) - off(b));
}

// products mesti tersusun dari yang terbaru.
export function buildIndex(products) {
  const vocab = new Map();
  const docs = products.map((p, i) => {
    // KP2027 juga dijumpai bila orang cari "2027".
    const name = ` ${norm(p.code)} ${norm(p.name).replace(/\bkp(20\d\d)\b/g, 'kp$1 $1')} `;
    const tag = ' ' + [...p.levels, ...p.subjects, ...p.types, ...p.exams, ...p.schools, ...(p.low === 0 ? ['percuma'] : [])].map(norm).join(' | ') + ' ';
    for (const w of new Set((name + tag).split(' '))) if (w.length > 3 && !/\d/.test(w)) vocab.set(w, (vocab.get(w) || 0) + 1);
    const years = (p.name.match(/20[2-9]\d/g) || []).map(Number);
    return { p, name, tag, year: years.length ? Math.max(...years) : 0, fresh: 1 - i / products.length };
  });
  return { docs, vocab };
}

function hit(d, t) {
  let best = 0;
  if (t.level) {
    for (const l of t.level) best = Math.max(best, d.name.includes(` ${l} `) ? 10 : d.tag.includes(` ${l} `) ? 7 : 0);
    return best;
  }
  for (const a of t.alts) {
    if (d.name.includes(` ${a} `)) return 10;
    if (d.tag.includes(` ${a} `)) best = Math.max(best, 6);
    if (a.length > 1 && !/^\d+$/.test(a)) {
      if (d.name.includes(` ${a}`)) best = Math.max(best, 7);
      else if (d.tag.includes(` ${a}`)) best = Math.max(best, 4);
    }
  }
  return best;
}

// Pulangkan { items, exact, fixed }: exact=false bila tiada produk kena semua perkataan.
// fresh: berapa kuat produk baru didahulukan.
export function search(index, q, { now = new Date(), fresh = 2 } = {}) {
  const terms = parse(q);
  if (!terms.length) return { items: index.docs.map(d => d.p), exact: true, fixed: [] };
  const fixed = [];
  for (const t of terms) {
    if (t.level || t.word.length < 4 || /\d/.test(t.word) || index.docs.some(d => hit(d, t))) continue;
    const max = t.word.length > 6 ? 2 : 1;
    let best = null;
    for (const [w, count] of index.vocab) {
      const k = distance(t.word, w, max);
      if (k <= max && (!best || k < best.k || (k === best.k && count > best.count))) best = { w, k, count };
    }
    if (best) { t.alts = [best.w]; fixed.push([t.word, best.w]); }
  }
  const year = now.getFullYear(), scored = [];
  let top = 0;
  for (const d of index.docs) {
    let n = 0, score = d.fresh * fresh + (d.year ? (d.year >= year ? 2 : -2) : 0);
    for (const t of terms) { const h = hit(d, t); if (h) { n++; score += h; } }
    if (n) { scored.push({ p: d.p, n, score, fresh: d.fresh }); top = Math.max(top, n); }
  }
  const items = scored.filter(x => x.n === top).sort((a, b) => b.score - a.score || b.fresh - a.fresh).map(x => x.p);
  return { items, exact: top === terms.length, fixed };
}
