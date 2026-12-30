// POST /api/ask: TP Bot jawab soalan pelanggan dan pulangkan kod produk atau carian.
// Produk sebenar dilukis oleh browser daripada katalog, jadi AI tak boleh reka produk.
import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM, SCHEMA, TOPICS, PAGES, knowledge, inSeason } from './prompt.js';
import { LINKS } from './facts.js';
export { News } from './news.js';

const MAX_TEXT = { user: 500, assistant: 2000 }, MAX_TURNS = 12;
const MAX_IMAGE = 1_500_000; // panjang base64; laman mengecilkan gambar kepada 1280px dahulu
// Laman di GitHub Pages memanggil Worker ini dari domain lain.
const SITES = ['https://go.testpaper.com.my'];
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    const allowed = SITES.includes(origin) || origin === new URL(req.url).origin;
    const res = req.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await handle(req, env, allowed);
    res.headers.set('Vary', 'Origin');
    if (allowed) {
      res.headers.set('Access-Control-Allow-Origin', origin);
      res.headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE');
      res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
      res.headers.set('Access-Control-Max-Age', '86400');
    }
    return res;
  },
  // Setiap 10 minit: hantar mesej manual, atau maklumkan produk baru di Shop.
  async scheduled(event, env) {
    const res = await news(env).fetch('https://news/tick');
    console.log('Semakan notifikasi', res.status, await res.text());
  },
};

const news = env => env.NEWS.get(env.NEWS.idFromName('news'));

async function handle(req, env, allowed) {
  const url = new URL(req.url);
  if (url.pathname === '/api/push') return push(req, env, allowed);
  if (url.pathname === '/api/news' && req.method === 'GET') {
    const res = await news(env).fetch('https://news/history');
    return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
  }
  if (url.pathname !== '/api/ask') return json({ error: 'not_found' }, 404);
  if (req.method === 'GET') return json({ on: Boolean(env.ANTHROPIC_API_KEY) });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'off' }, 503);
  if (!allowed) return json({ error: 'origin' }, 403);

  const { success } = await env.ASK_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' });
  if (!success) return json({ error: 'busy' }, 429);

  if (Number(req.headers.get('Content-Length')) > MAX_IMAGE + 20000) return json({ error: 'too_large' }, 413);
  let messages, page;
  try { const body = await req.text(); messages = readMessages(body); page = JSON.parse(body).page; } catch { return json({ error: 'bad_request' }, 400); }

  try {
    return json(await ask(env, messages, Object.hasOwn(PAGES, page) ? page : ''));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) { console.error('Had kadar Anthropic', e.message); return json({ error: 'busy' }, 429); }
    if (e instanceof Anthropic.AuthenticationError) console.error('ANTHROPIC_API_KEY tidak sah');
    else if (e instanceof Anthropic.APIError) console.error('Anthropic', e.status, e.message);
    else console.error('Jawapan tak boleh dibaca', e);
    return json({ error: 'failed' }, 502);
  }
}

async function push(req, env, allowed) {
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) return json({ error: 'method' }, 405);
  if (req.method !== 'GET') {
    if (!allowed) return json({ error: 'origin' }, 403);
    const { success } = await env.ASK_LIMIT.limit({ key: 'push:' + (req.headers.get('CF-Connecting-IP') || 'local') });
    if (!success) return json({ error: 'busy' }, 429);
  }
  const res = await news(env).fetch('https://news/', { method: req.method, body: req.method === 'GET' ? undefined : await req.text() });
  return new Response(res.body, res); // pengepala boleh diubah
}

export function readMessages(body) {
  if (body.length > MAX_IMAGE + 20000) throw new Error('terlalu besar');
  const { messages: list, image } = JSON.parse(body);
  if (image !== undefined && (typeof image !== 'string' || image.length > MAX_IMAGE || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image))) throw new Error('gambar');
  if (body.length - (image?.length || 0) > 20000) throw new Error('terlalu besar');
  if (!Array.isArray(list) || !list.length) throw new Error('kosong');
  let turns = list.slice(-MAX_TURNS).map(({ role, content }) => {
    if (!['user', 'assistant'].includes(role) || typeof content !== 'string' || !content.trim()) throw new Error('bentuk');
    return { role, content: content.trim().slice(0, MAX_TEXT[role]) };
  });
  while (turns.length && turns[0].role !== 'user') turns = turns.slice(1);
  if (turns.at(-1)?.role !== 'user') throw new Error('giliran');
  // Gambar hanya untuk mesej terakhir, dan tidak disimpan.
  if (image) turns.push({ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: turns.pop().content }] });
  return turns;
}

// Kod produk yang sudah dipaparkan dalam chat, termasuk hasil carian. Laman tetap menyemak kod itu dalam katalog.
export const displayed = messages => messages.filter(m => m.role === 'assistant').flatMap(m => [...m.content.matchAll(/\[Dipaparkan: ([^\]]*)/g)].flatMap(x => [...x[1].matchAll(/(?:^|; )([A-Z]{2}\d{1,6})\b/g)].map(y => y[1])));

const said = m => typeof m.content === 'string' ? m.content : m.content.find(b => b.type === 'text').text;

// Peraturan tetap, supaya tak bergantung pada ingatan AI:
// 1. RPH hanya untuk cikgu atau bila diminta. 2. Ujian Diagnostik digandingkan sekali dengan set Mega Deals tahap yang sama.
// Tiada ujian diagnostik untuk subjek itu: carian latihan biasa pun dapat set Mega Deals.
const PLAIN = /^(bahasa melayu|bahasa inggeris|matematik|sains|sejarah) (tahun|tingkatan) ([1-6])(?: latihan)?$/i;
const title = s => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
export function pick(codes, points, list, messages, page, searches = []) {
  const byCode = new Map(list.map(p => [p.code, p])), users = messages.filter(m => m.role === 'user').map(said).join(' ');
  if (page !== 'rph' && !/\brp[htm]\b|\bcikgu\b|\bguru\b|teacher|mengajar/i.test(users)) codes = codes.filter(c => !/\brp[ht]\b/i.test(byCode.get(c)?.name || ''));
  const q = !codes.length && page !== 'rph' && searches.map(s => String(s?.query || '').trim().match(PLAIN)).find(Boolean);
  const test = q ? { levels: [title(`${q[2]} ${q[3]}`)], subjects: [title(q[1])] } : codes.map(c => byCode.get(c)).find(p => /diagnostik/i.test(p?.name || ''));
  const deal = test && list.find(p => /mega deals/i.test(p.name) && p.levels.some(l => test.levels.includes(l)));
  if (!deal || codes.includes(deal.code) || displayed(messages).includes(deal.code) || /bajet|budget|murah|topik|percuma/i.test(users)) return { codes, points };
  const subject = test.subjects.length === 1 ? test.subjects[0] : '';
  if (/islam|arab|jawi/i.test(subject) || (subject === 'Sejarah' && /^Tahun [123]$/.test(test.levels[0]))) return { codes, points };
  const n = deal.name.match(/\((\d+) Subjek\)/i)?.[1];
  const point = `Untuk latihan setahun: set Topikal 360° Mega Deals${n ? `, ${n} subjek` : ''}${subject ? ` termasuk ${subject}` : ''}`;
  return { codes: [test.code, deal.code, ...codes.filter(c => c !== test.code)].filter(Boolean).slice(0, 3), points: [...points.filter(t => !/360|mega ?deals/i.test(t)).slice(0, 2), point] };
}

// Ujian Diagnostik tahap lain tak boleh diberi: tukar kepada carian latihan tahap yang diminta.
export function rightLevel(out, list, messages) {
  const users = messages.filter(m => m.role === 'user').map(said).join(' ');
  const word = { darjah: 'Tahun', tahun: 'Tahun', tingkatan: 'Tingkatan', form: 'Tingkatan', ting: 'Tingkatan' };
  const asked = [...new Set([...users.matchAll(/\b(tahun|darjah|tingkatan|form|ting)\s?([1-6])\b/gi)].map(m => `${word[m[1].toLowerCase()]} ${m[2]}`))];
  if (asked.length !== 1 || /tahun depan|naik|sekarang|2026|2027/i.test(users)) return out;
  const wrong = list.filter(p => out.codes.includes(p.code) && /diagnostik/i.test(p.name) && p.levels.length && !p.levels.includes(asked[0]));
  if (!wrong.length) return out;
  const codes = out.codes.filter(c => !wrong.some(p => p.code === c)), subject = wrong[0].subjects.length === 1 ? wrong[0].subjects[0] : '';
  if (codes.length) return { ...out, codes };
  const name = [subject, asked[0]].filter(Boolean).join(' ');
  return { ...out, codes, points: [], reply: `Ujian Diagnostik 2027 untuk ${name} belum ada buat masa ini. Ini pilihan latihan lain untuk ${asked[0]}.`, searches: [{ title: `Latihan ${name}`, query: `${name} latihan`.toLowerCase(), max_price: 0 }], question: '', options: [] };
}

async function readBrief(env) {
  const read = async (file, empty) => {
    try { return await (await env.ASSETS.fetch('https://assets.local/data/' + file)).json(); }
    catch (e) { console.error(file + ' gagal dibaca', e); return empty; }
  };
  const [brief, rph] = await Promise.all([read('bot.json', { classes: [], latest: [] }), read('rph.json', [])]);
  return { ...brief, rph };
}

async function ask(env, messages, page) {
  const brief = await readBrief(env), list = [...brief.classes, ...brief.latest, ...inSeason(brief.current || [])];
  // Senarai RPH tiada nama penuh, jadi beri nama supaya peraturan RPH mengenalinya.
  const rphs = brief.rph.map(r => ({ code: r[4], name: 'RPH', levels: [], subjects: [] }));
  const known = new Set([...list.map(p => p.code), ...brief.rph.map(r => r[4])]);
  for (const c of displayed(messages)) known.add(c);
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, timeout: 30_000, maxRetries: 1 });
  // Haiku tiada fallback di pihak server.
  const fallback = env.MODEL.includes('haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
  const res = await client.beta.messages.create({
    model: env.MODEL, max_tokens: 4000, system: [{ type: 'text', text: SYSTEM + knowledge(brief), cache_control: { type: 'ephemeral' } }, ...(page ? [{ type: 'text', text: PAGES[page] }] : [])], messages, ...fallback,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
  });
  if (res.stop_reason === 'refusal') return { reply: 'Maaf, saya hanya boleh bantu hal pembelajaran dan produk Testpaper.', searches: [] };
  if (res.stop_reason !== 'end_turn') throw new Error('stop_reason ' + res.stop_reason);
  let out = JSON.parse(res.content.filter(b => b.type === 'text').map(b => b.text).join(''));
  if (typeof out.reply !== 'string' || !Array.isArray(out.codes) || !Array.isArray(out.searches)) throw new Error('bentuk jawapan');
  out = rightLevel(out, list, messages);
  // Gaya Testpaper: tiada tanda seru.
  // Butang menyatakan siapa yang menjawab (agent, Admin atau Team), jadi ayat kekal neutral.
  const calm = t => t.trim().replace(/!+/g, '.').replace(/\bWhatsApp (?:dengan )?admin\b/gi, 'WhatsApp kami').replace(/\b(?:pihak )?admin (?:kami|Testpaper)\b/gi, 'kami').replace(/\b(dengan|kepada|hubungi|tanya) admin\b/gi, '$1 kami');
  const texts = (a, n) => (Array.isArray(a) ? a : []).filter(t => typeof t === 'string' && t.trim()).slice(0, n).map(calm);
  const question = typeof out.question === 'string' ? calm(out.question) : '';
  // Lokasi pejabat hanya bila pelanggan benar-benar bertanya tentangnya.
  const last = said(messages.at(-1));
  const stray = out.link === 'office' && !/pejabat|office|ofis|alamat|lokasi|maps?\b|datang|kat mana|di mana|cawangan|cheras/i.test(last);
  const [title, href] = (!stray && out.link !== page && Object.hasOwn(LINKS, out.link) && LINKS[out.link]) || [];
  const chosen = pick([...new Set(out.codes)].filter(c => known.has(c)).slice(0, 3), texts(out.points, 3), [...list, ...rphs], messages, page, out.searches);
  return {
    reply: calm(out.reply),
    points: chosen.points,
    question,
    options: question ? texts(out.options, 4) : [],
    admin: out.admin === true,
    topic: TOPICS.includes(out.topic) ? out.topic : 'lain',
    photo_note: Array.isArray(messages.at(-1).content) && typeof out.photo_note === 'string' ? out.photo_note.trim().slice(0, 200) : '',
    link: href ? { title, href } : null,
    codes: chosen.codes,
    searches: out.searches.slice(0, 3)
      .filter(s => typeof s?.query === 'string' && s.query.trim())
      .map(s => ({ title: String(s.title || s.query), query: s.query, max_price: Number(s.max_price) || 0 })),
  };
}
