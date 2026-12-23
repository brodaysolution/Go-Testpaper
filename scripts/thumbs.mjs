// Buat thumbnail WebP kecil untuk cover yang belum ada dalam public/t.
// Kalau cover diganti di Shop tanpa nombor baru, padam public/t/<nombor>.webp dan jalankan semula.
import { readFile, readdir, mkdir, unlink } from 'node:fs/promises';
import sharp from 'sharp';
import { COVER } from '../public/catalog.js';

const DIR = new URL('../public/t/', import.meta.url).pathname;
await mkdir(DIR, { recursive: true });
const want = new Set(JSON.parse(await readFile(new URL('../public/data/products.json', import.meta.url), 'utf8')).map(p => p.img));
const have = new Set((await readdir(DIR)).filter(f => f.endsWith('.webp')).map(f => parseInt(f)));
for (const id of have) if (!want.has(id)) await unlink(`${DIR}${id}.webp`);

const queue = [...want].filter(id => id && !have.has(id));
console.log('Thumbnail baru:', queue.length);
let ok = 0, bad = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let id; (id = queue.shift());) {
    try {
      const r = await fetch(COVER + id, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize(208, 290, { fit: 'cover' }).webp({ quality: 68 }).toFile(`${DIR}${id}.webp`);
      if (++ok % 200 === 0) console.log(ok);
    } catch (e) { bad.push(`${id}: ${e.message}`); }
  }
}));
console.log('Siap', ok, 'gagal', bad.length, bad.slice(0, 10)); // yang gagal dicuba lagi pada larian seterusnya
