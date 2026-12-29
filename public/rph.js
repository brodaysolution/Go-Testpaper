// Senarai RPH & RPT 2027 daripada katalog Shop. Dikongsi oleh scripts/sync.mjs dan page RPH.
import { API, listBody, compact, rows, priceOf } from './catalog.js';

// Produk Shop -> [kumpulan, tahap, subjek, status, kod, slug, harga, kulit, KP2027], atau null jika bukan RPH 2027.
export function rphRow(p) {
  const pre = /^\s*\[\s*pre-?\s?order\s*\]/i.test(p.name);
  const name = p.name.replace(/^\s*\[[^\]]*\]\s*/, '').match(/^RPH & RPT (?:KP)?2027\s*:\s*(.+)$/i)?.[1];
  if (!name) return null;
  const m = name.match(/^(\(Pendidikan Khas\)\s*)?(SK|SMK)\s+(.+?)\s+((?:Tahun|Tingkatan) \d)(.*)$/i);
  const level = m?.[4] || p.levels.find(l => /^(Tahun|Tingkatan) \d$/.test(l));
  if (!level) return null;
  const group = m?.[1] || /pendidikan khas/i.test(name) ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK';
  const subject = m ? m[3] + (/DLP/i.test(m[5]) ? ' DLP' : '') : name;
  const kp = /KP2027/i.test(p.name) || (group === 'SMK' && level === 'Tingkatan 1');
  return [group, level, subject, pre ? 'Pre-Order' : 'Tersedia', p.code, p.slug, priceOf(p).text.replace(/\.00/g, ''), p.img, kp ? 1 : 0];
}
export const rphRows = list => list.map(rphRow).filter(Boolean).sort((a, b) => a[4].localeCompare(b[4], 'en', { numeric: true }));

export async function fromShop() {
  const r = await fetch(API, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(25000),
    body: JSON.stringify({ ...JSON.parse(listBody('modules', 500)), search: 'RPH & RPT' }),
  });
  if (!r.ok) throw Error('Shop HTTP ' + r.status);
  return rphRows(rows(await r.json()).map(x => compact(x, 'modules')));
}
