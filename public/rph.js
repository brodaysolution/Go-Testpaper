// Senarai RPH & RPT daripada katalog Shop. Dikongsi oleh scripts/sync.mjs dan page RPH.
import { API, listBody, compact, rows, priceOf } from './catalog.js';

// Kumpulan: SK, SMK, Pra (Prasekolah 2027), Khas (Pendidikan Khas), Peralihan, KAFA (JAKIM) dan JAIS (Selangor).
const tidy = s => s.replace(/\s+/g, ' ').trim();
const levelIn = s => s.match(/\b(?:Tahun|Tingkatan) \d\b/i)?.[0];

// Baca nama produk. Pulangkan [kumpulan, tahap, subjek], atau null jika bukan RPH yang disenaraikan.
function read(name, p) {
  const khas = /pendidikan khas/i.test(name), listed = p.levels.find(l => levelIn(l) === l);
  let m = name.match(/^RPH & RPT (?:KP)?2027\s*:\s*(.+)$/i);
  if (m) {
    const n = m[1].match(/^(?:\(Pendidikan Khas\)\s*)?(SK|SMK)\s+(.+?)\s+((?:Tahun|Tingkatan) \d)(.*)$/i), level = n?.[3] || listed;
    if (!level) return null;
    return [khas ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK', level, n ? n[2] + (/DLP/i.test(n[4]) ? ' DLP' : '') : m[1]];
  }
  if (/^Koleksi Program Pembentukan Karakter\b.*\bRPH\b/i.test(name)) {
    const level = levelIn(name) || listed;
    return level ? [khas ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK', level, 'Program Pembentukan Karakter'] : null;
  }
  if ((m = name.match(/^RPH (?:& )?RPT KAFA JAKIM\s*:\s*(.+?)\s+(Tahun \d)$/i))) return ['KAFA', m[2], m[1]];
  if ((m = name.match(/^RPH (Tahun \d)\s*:\s*(.+?)\s+KSRA Selangor$/i))) return ['JAIS', m[1], m[2]];
  if ((m = name.match(/^(Cadangan Aktiviti PdP|RPT) Prasekolah 2027\s*:\s*(.+)$/i))) return ['Pra', 'Prasekolah', `${m[1]} ${m[2]}`];
  if (!/^RP[HT]\b/i.test(name)) return null;
  const subject = name.replace(/^[^:]*:\s*/, '');
  if (/peralihan/i.test(name)) return ['Peralihan', 'Peralihan', tidy(subject.replace(/\s*(?:Kelas Peralihan|KSKP)\s*/i, ' '))];
  if (!khas) return null;
  if (/prasekolah/i.test(name)) return ['Khas', 'Prasekolah', /:/.test(name) ? subject : 'RPT, Takwim PdP & Jadual Waktu'];
  if (/kefungsian rendah/i.test(name)) return ['Khas', 'Kefungsian Rendah', tidy(subject.replace(/kefungsian rendah/i, ''))];
  const level = levelIn(name) || listed;
  return level ? ['Khas', level, tidy(subject.replace(level, ''))] : null;
}

// Produk Shop -> [kumpulan, tahap, subjek, status, kod, slug, harga, kulit, KP2027, edisi 2027].
export function rphRow(p) {
  const pre = /^\s*\[\s*pre-?\s?order\s*\]/i.test(p.name), got = read(tidy(p.name.replace(/^\s*\[[^\]]*\]\s*/, '')), p);
  if (!got) return null;
  const [group, level, subject] = got, now = /2027/.test(p.name);
  const kp = /KP2027/i.test(p.name) || (now && group === 'SMK' && level === 'Tingkatan 1');
  return [group, level, subject, pre ? 'Pre-Order' : 'Tersedia', p.code, p.slug, priceOf(p).text.replace(/\.00/g, ''), p.img, kp ? 1 : 0, now ? 1 : 0];
}
export const rphRows = list => list.map(rphRow).filter(Boolean).sort((a, b) => a[4].localeCompare(b[4], 'en', { numeric: true }));

export async function fromShop() {
  // 'RP' merangkumi RPH dan RPT. Cadangan Aktiviti Prasekolah tiada perkataan itu pada namanya.
  const lists = await Promise.all(['RP', 'Cadangan Aktiviti'].map(async search => {
    const r = await fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ ...JSON.parse(listBody('modules', 1000)), search }),
    });
    if (!r.ok) throw Error('Shop HTTP ' + r.status);
    return rows(await r.json());
  }));
  return rphRows([...new Map(lists.flat().map(x => compact(x, 'modules')).map(p => [p.code, p])).values()]);
}
