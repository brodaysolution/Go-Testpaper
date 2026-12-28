// Salin senarai agent daripada page Megadeals di Kompas, supaya satu senarai sahaja diurus.
import { readFile, writeFile } from 'node:fs/promises';
import { parseAgents } from '../public/agent.js';

const SRC = 'https://kompas.testpaper.com.my/event/megadeals-2026/agents.js';
const OUT = new URL('../public/data/agents.json', import.meta.url);
const r = await fetch(SRC, { signal: AbortSignal.timeout(30_000) });
if (!r.ok) throw new Error('Senarai agent: HTTP ' + r.status);
const js = await r.text(), agents = parseAgents(js), n = Object.keys(agents).length;
// Nombor yang agent hantar sendiri kepada kami. Menang atas senarai Kompas, dan boleh menambah kod baru.
const baru = await readFile(new URL('./agents-baru.json', import.meta.url), 'utf8'), fix = parseAgents(baru);
if (Object.keys(fix).length !== Object.keys(JSON.parse(baru)).length) throw new Error('agents-baru.json: ada kod atau nombor tak sah.');
const raw = (js.match(/":"/g) || []).length, old = await readFile(OUT, 'utf8').then(s => Object.keys(JSON.parse(s)).length, () => 0);
if (!n || n < old * 0.5) throw new Error(`Agent susut dari ${old} ke ${n}. Senarai lama dikekalkan.`);
Object.assign(agents, fix);
await writeFile(OUT, JSON.stringify(agents, null, 0).replaceAll(',', ',\n') + '\n');
console.log(`Agent ${n}` + (raw > n ? `, ${raw - n} dibuang kerana nombor tak sah` : ''));
