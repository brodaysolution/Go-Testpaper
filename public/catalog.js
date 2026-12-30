// Bentuk data produk. Dikongsi oleh scripts/sync.mjs (Node) dan app.js (browser).
export const API = 'https://shop.testpaper.com.my/api/list';
export const COVER = 'https://products.testpaper.com.my/product/asset/cover/';
export const VIEWS = ['modules', 'activity', 'digital', 'merchandise'];

export const listBody = (view, limit, page = 1) => JSON.stringify({
  view, category: 'category', ages: null, levels: null, categories: null, assessments: null,
  title: '', search: null, filters: {}, sort: { type: 'latest', orderBy: null }, limit, page,
});

// Buang ejaan jawi/arab dalam kurungan: "Sirah (سيراه)" -> "Sirah"
const clean = s => s.replace(/\s*\([^)]*[\u0600-\u06FF][^)]*\)/g, '').trim();
const tags = a => [...new Set((a || []).map(clean).map(s => (s === 'Pra' ? 'Prasekolah' : s)))];

export function compact(x, view) {
  const t = x.taggings || {};
  return {
    id: x.id, code: x.code, name: x.name.replace(/\s+/g, ' ').trim(), slug: x.slug, view,
    img: Number(x.image?.match(/\/(\d+)$/)?.[1]) || 0, price: x.base_placeholder, low: Number(x.base_selling_price) || 0,
    was: x.base_percent_off > 0 ? Number(x.base_price) : 0,
    end: x.base_percent_off > 0 ? x.promotion_end : null,
    levels: tags(t.Levels), subjects: tags(t.Subjects), types: tags(t.Categories),
    exams: tags(t.Assessments), schools: tags(t.Schools),
  };
}

// API kadang-kadang pulangkan products sebagai objek, bukan array.
export const rows = json => Object.values(json?.data?.products ?? {});

// Susunan "terbaru" ikut Shop (tarikh terbit), bukan nombor ID: produk lama yang diterbitkan semula naik ke atas.
// Kelas dan produk lain diselitkan mengikut ID.
export function arrange(modules, others) {
  const rest = [...others].sort((a, b) => b.id - a.id), out = [];
  const top = Array(modules.length);
  for (let i = modules.length - 1, m = 0; i >= 0; i--) top[i] = m = Math.max(m, modules[i].id);
  let j = 0;
  modules.forEach((p, i) => { while (j < rest.length && rest[j].id > top[i]) out.push(rest[j++]); out.push(p); });
  return out.concat(rest.slice(j));
}

// Gabungkan data simpanan dengan bacaan terus dari Shop: modul terbaru (head) dan semua kelas.
// Pulangkan null jika tiada apa berubah.
export function merge(list, head, classes) {
  const old = list.filter(p => p.view === 'modules'), oldClasses = list.filter(p => p.view === 'activity');
  const live = new Set(head.map(p => p.code)), top = new Set(old.slice(0, head.length).map(p => p.code));
  // Modul yang sepatutnya masih dalam head tetapi tiada, sudah dibuang dari Shop.
  const safe = head.length - head.filter(p => !top.has(p.code)).length;
  const modules = [...head, ...old.filter((p, i) => !live.has(p.code) && i >= safe)];
  // Respons kelas yang kosong atau separuh tidak boleh memadam kelas.
  const kelas = classes.length >= oldClasses.length / 2 ? classes : oldClasses;
  const next = arrange(head.length ? modules : old, [...kelas, ...list.filter(p => p.view !== 'modules' && p.view !== 'activity')]);
  const before = new Map(list.map(p => [p.code, JSON.stringify(p)]));
  const changed = new Set(next.filter(p => before.get(p.code) !== JSON.stringify(p)).map(p => p.code));
  if (!changed.size && next.length === list.length && next.every((p, i) => p.code === list[i].code)) return null;
  return { list: next, changed };
}

// Harga semasa: promosi yang sudah tamat (waktu Malaysia) kembali ke harga asal.
export function priceOf(p, now = Date.now()) {
  const over = p.end && Date.parse(p.end.replace(' ', 'T') + '+08:00') < now;
  if (over) return { text: 'RM' + p.was.toFixed(2), low: p.was, was: 0 };
  return { text: p.low === 0 && /free/i.test(p.price) ? 'Percuma' : p.price.replace('-', ' – '), low: p.low, was: p.was };
}

// Ringkasan untuk TP Bot: kelas yang belum luput tahunnya, 30 modul terbaru, dan semua modul sesi baharu atau kempen semasa.
// RPH tidak disertakan kerana TP Bot ada senarainya sendiri.
export function brief(list, now = Date.now()) {
  const year = new Date(now + 45 * 864e5).getFullYear();
  const live = p => { const y = p.name.match(/20[2-9]\d/g); return !y || Math.max(...y) >= year; };
  const slim = ({ code, name, price, low, was, end, levels, subjects }) => ({ code, name, price, low, was, end, levels, subjects: subjects.slice(0, 6) });
  const modules = list.filter(p => p.view === 'modules'), dated = p => /20[2-9]\d/.test(p.name) && live(p);
  return {
    classes: list.filter(p => p.view === 'activity' && live(p)).map(slim),
    latest: modules.slice(0, 30).map(slim),
    current: modules.slice(30).filter(p => (dated(p) || /mega deals/i.test(p.name)) && !/\bRP[HT]\b/i.test(p.name)).slice(0, 120).map(slim),
  };
}
