// Senarai RPH & RPT daripada katalog Shop. Dikongsi oleh scripts/sync.mjs dan page RPH.
import { API, listBody, compact, rows, priceOf } from './catalog.js';

// Kumpulan: SK, SMK, Pra (Prasekolah 2027), Khas (Pendidikan Khas), Peralihan, KAFA (JAKIM), JAWI (KAFA Jawi Wilayah Persekutuan) dan JAIS (Selangor).
const tidy = s => s.replace(/\s+/g, ' ').trim();
const levelIn = s => s.match(/\b(?:Tahun|Tingkatan) \d\b/i)?.[0];

// RPH 2027 dengan corak nama yang belum dikenali tetap disenaraikan ikut tag Shop, supaya bahan baru tidak tertinggal.
function other(name, p, khas, listed) {
  if (!/\bRP[HT]\b/i.test(name) || !/2027/.test(name)) return null;
  const level = levelIn(name) || listed;
  if (!level) return /prasekolah/i.test(name) ? ['Pra', 'Prasekolah', tidy(name.replace(/\s*Prasekolah 2027\s*:?/i, ' '))] : null;
  const cut = s => tidy(s.replace(level, '').replace(/\(?\b(?:KP)?2027\b\)?/g, '').replace(/\(Pendidikan Khas\)/i, '').replace(/^RP[HT](?:\s*&?\s*RP[HT])?\b/i, ''));
  const [head, body] = [name.split(':')[0], name.split(':').slice(1).join(':')].map(cut).map(x => x.replace(/^(SK|SMK)\b\s*/, ''));
  // Nama subjek ada bersama tahap: "RPH Terbeza 2027 : SK Sains Tahun 3" -> "Sains Terbeza".
  const subject = levelIn(name.split(':').slice(1).join(':')) ? tidy(body + ' ' + head) : head || body;
  return [khas ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK', level, subject || 'RPH & RPT'];
}

// Baca nama produk. Pulangkan [kumpulan, tahap, subjek], atau null jika bukan RPH yang disenaraikan.
function read(name, p) {
  const khas = /pendidikan khas/i.test(name), listed = p.levels.find(l => levelIn(l) === l);
  let m = name.match(/^RPH & RPT (?:KP)?2027\s*:\s*(.+)$/i);
  if (m) {
    const n = m[1].match(/^(?:\(Pendidikan Khas\)\s*)?(SK|SMK)\s+(.+?)\s+((?:Tahun|Tingkatan) \d)(.*)$/i), level = n?.[3] || listed;
    if (!level) return null;
    return [khas ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK', level, n ? n[2] + (/DLP/i.test(n[4]) ? ' DLP' : '') : m[1]];
  }
  if ((m = name.match(/^(?:Koleksi )?(?:Program )?Pembentukan Karakter\b[^:]*(?::\s*(.*))?$/i)) && /\bRP[HT]\b/i.test(name)) {
    const level = levelIn(name) || listed, more = /^Koleksi/i.test(name) ? '' : tidy((m[1] || '').split(/ [–-] /)[0]);
    return level ? [khas ? 'Khas' : level.startsWith('Tahun') ? 'SK' : 'SMK', level, 'Program Pembentukan Karakter' + (more ? ': ' + more : '')] : null;
  }
  if ((m = name.match(/^RPH (?:& )?RPT\s+(.+?)\s+(Tahun \d)\s*:\s*KAFA JAWI\b/i))) return ['JAWI', m[2], m[1]];
  if ((m = name.match(/^RPH (?:& )?RPT KAFA JAKIM\s*:\s*(.+?)\s+(Tahun \d)$/i))) return ['KAFA', m[2], m[1]];
  if ((m = name.match(/^RPH (Tahun \d)\s*:\s*(.+?)\s+KSRA Selangor$/i))) return ['JAIS', m[1], m[2]];
  if ((m = name.match(/^(Cadangan Aktiviti PdP|RPT) Prasekolah 2027\s*:\s*(.+)$/i))) return ['Pra', 'Prasekolah', `${m[1]} ${m[2]}`];
  if (!/^RP[HT]\b/i.test(name)) return other(name, p, khas, listed);
  const subject = name.replace(/^[^:]*:\s*/, '');
  if (/peralihan/i.test(name)) return ['Peralihan', 'Peralihan', tidy(subject.replace(/\s*(?:Kelas Peralihan|KSKP)\s*/i, ' '))];
  if (!khas) return other(name, p, khas, listed);
  if (/prasekolah/i.test(name)) return ['Khas', 'Prasekolah', /:/.test(name) ? subject : 'RPT, Takwim PdP & Jadual Waktu'];
  if (/kefungsian rendah/i.test(name)) return ['Khas', 'Kefungsian Rendah', tidy(subject.replace(/kefungsian rendah/i, ''))];
  const level = levelIn(name) || listed;
  return level ? ['Khas', level, tidy(subject.replace(level, ''))] : null;
}

// RPH edisi 2025, 2026 dan yang tidak bertulis tahun. Pulangkan [kumpulan, tahap, subjek, edisi].
function old(name, p) {
  if (!/\bRP[HT]\b/i.test(name)) return null;
  const edition = name.match(/\b(?:20\d\d|TS\d\d)\b/)?.[0] || '', one = levelIn(name);
  const years = p.levels.filter(l => levelIn(l) === l).sort(), pra = /prasekolah/i.test(name);
  const range = years.length > 1 && years[0].split(' ')[0] === years.at(-1).split(' ')[0] ? `${years[0]}–${years.at(-1).split(' ')[1]}` : years[0];
  const level = pra ? 'Prasekolah' : one || range || 'Semua';
  const group = pra ? 'LPra' : /^Tingkatan/.test(level) || (level === 'Semua' && /KSSM|KBD/.test(name)) ? 'LSMK' : 'LSK';
  const [head, ...rest] = name.split(/\s*:\s*/), extra = /terbeza/i.test(head) ? ' Terbeza' : '';
  const kind = /intervensi/i.test(head) ? 'Modul Intervensi ' : pra ? head.replace(/\s*Prasekolah.*/i, '') + ' ' : '';
  const subject = (rest.join(': ') || name.replace(/^RP[HT](?: & RP[HT])?\s+/i, '')).replace(one || '\0', '')
    .replace(/Bidang Pembelajaran|\(Bonus RPM\)|KSSR Semakan|KSSM|KBD/gi, '');
  return [group, level, tidy(kind + subject + extra), edition];
}

// Produk Shop -> [kumpulan, tahap, subjek, status, kod, slug, harga, kulit, KP2027, edisi 2027, edisi lama].
export function rphRow(p) {
  const pre = /^\s*\[\s*pre-?\s?order\s*\]/i.test(p.name), name = tidy(p.name.replace(/^\s*\[[^\]]*\]\s*/, '')), got = read(name, p) || old(name, p);
  if (!got) return null;
  const [group, level, subject, edition] = got, now = /2027/.test(p.name);
  const kp = /KP2027/i.test(p.name) || (now && group === 'SMK' && level === 'Tingkatan 1');
  return [group, level, subject, pre ? 'Pre-Order' : 'Tersedia', p.code, p.slug, priceOf(p).text.replace(/\.00/g, ''), p.img, kp ? 1 : 0, now ? 1 : 0, ...(edition ? [edition] : [])];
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
