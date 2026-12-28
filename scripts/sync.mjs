// Tarik semua produk dari shop.testpaper.com.my ke public/data/products.json
import { readFile, writeFile } from 'node:fs/promises';
import { API, VIEWS, listBody, compact, rows, brief } from '../public/catalog.js';

const OUT = new URL('../public/data/products.json', import.meta.url);
const LIMIT = 500;

async function page(view, n) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(API, {
        method: 'POST', body: listBody(view, LIMIT, n), signal: AbortSignal.timeout(60_000),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const json = await r.json();
      if (!Number.isInteger(json?.data?.total_modules)) throw new Error('Bentuk respons API sudah berubah');
      return json;
    } catch (e) {
      if (i === 4) throw new Error(`${view} halaman ${n}: ${e.message}`);
      await new Promise(ok => setTimeout(ok, 3000 * i));
    }
  }
}

const all = new Map();
for (const view of VIEWS) {
  const first = await page(view, 1), total = first.data.total_modules, got = new Map();
  const add = j => rows(j).forEach(x => got.set(x.code, compact(x, view)));
  add(first);
  for (let n = 2; n <= Math.ceil(total / LIMIT); n++) add(await page(view, n));
  if (got.size < total * 0.98) throw new Error(`${view}: dapat ${got.size} daripada ${total}`);
  console.log(view, got.size);
  got.forEach((p, code) => all.set(code, p));
}

// Jangan ganti katalog yang elok dengan respons yang rosak atau separuh.
const old = await readFile(OUT, 'utf8').then(s => JSON.parse(s).length, () => 0);
if (all.size < old * 0.8) throw new Error(`Produk susut dari ${old} ke ${all.size}. Data lama dikekalkan.`);

const list = [...all.values()].sort((a, b) => b.id - a.id);
await writeFile(OUT, '[\n' + list.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
// Kelas semasa dan produk terbaru, untuk pengetahuan TP Bot.
await writeFile(new URL('../public/data/bot.json', import.meta.url), JSON.stringify(brief(list), null, 1) + '\n');
// Harga dan nombor kulit untuk senarai di page RPH.
const page27 = await readFile(new URL('../public/rph-rpt-2027/index.html', import.meta.url), 'utf8');
const { products } = JSON.parse(page27.match(/id="initial">(.*?)<\/script>/s)[1]);
const rph = Object.values(products).map(path => all.get(path.split('/')[0])).filter(Boolean).map(p => [p.code, [p.price, p.img]]);
await writeFile(new URL('../public/data/rph.json', import.meta.url), JSON.stringify(Object.fromEntries(rph)) + '\n');
console.log('Jumlah', list.length, 'RPH', rph.length);
