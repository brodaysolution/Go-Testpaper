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

// Harga semasa: promosi yang sudah tamat (waktu Malaysia) kembali ke harga asal.
export function priceOf(p, now = Date.now()) {
  const over = p.end && Date.parse(p.end.replace(' ', 'T') + '+08:00') < now;
  if (over) return { text: 'RM' + p.was.toFixed(2), low: p.was, was: 0 };
  return { text: p.low === 0 && /free/i.test(p.price) ? 'Percuma' : p.price.replace('-', ' – '), low: p.low, was: p.was };
}
