// Kod agent dan pautan WhatsApp. Link agent: https://go.testpaper.com.my/?code=KODAGENT
// Senarai agent (data/agents.json) disalin oleh sync daripada page Megadeals di Kompas.
// Alamat Worker (AI dan notifikasi).
export const WORKER = 'https://go-testpaper.brodaysolution.workers.dev';
// Dua nombor berbeza: Team untuk produk dan hal lain, Admin untuk masalah teknikal sahaja.
export const TEAM = '60126877488';
export const ADMIN = '60124776184';
// Kod untuk link Shop bila pelanggan datang tanpa kod agent.
export const DEFAULT_CODE = 'DIGI002';
const PAGE = 'go.testpaper.com.my';

export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);

// Kod dalam link menang; jika tiada, guna agent yang dibuka sebelum ini.
export function agentCode(params, store) {
  const code = cleanCode(params.get('code') || params.get('agent') || params.get('ref'));
  try {
    if (code) store.setItem('agent', code);
    return code || cleanCode(store.getItem('agent'));
  } catch { return code; }
}

// Page lain di Go (Megadeals, RPH) perlu kod agent dalam link.
export const withCode = (href, code) => href.startsWith(`https://${PAGE}/`) ? `${href}?code=${encodeURIComponent(code || DEFAULT_CODE)}` : href;

// Soalan produk ke agent yang dikenali. Hal teknikal dan hal lain ke Testpaper walaupun ada agent.
// topic: 'teknikal' (Admin Testpaper), 'lain' (Team Testpaper), selain itu produk. Kod agent sentiasa ada dalam mesej.
export function whatsapp(code, agents, about = '', topic = '') {
  const phone = !['teknikal', 'lain'].includes(topic) && Object.hasOwn(agents, code) ? agents[code] : '';
  const who = phone ? 'Agent Testpaper' : topic === 'teknikal' ? 'Admin Testpaper' : 'Team Testpaper';
  const lines = [`Salam${phone ? '' : ' ' + who}! 👋 Saya dari page ${PAGE}.`, about || 'Saya ada pertanyaan.'];
  lines.push(`(Kod agent: ${code || DEFAULT_CODE})`);
  return { label: 'WhatsApp ' + who, agent: Boolean(phone), href: `https://wa.me/${phone || (topic === 'teknikal' ? ADMIN : TEAM)}?text=${encodeURIComponent(lines.join('\n'))}` };
}

// "window.MD_AGENTS={...};" -> { KOD: nombor }, nombor yang tak sah dibuang.
export function parseAgents(js) {
  const list = JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1));
  return Object.fromEntries(Object.entries(list).filter(([c, n]) => c === cleanCode(c) && /^60\d{8,10}$/.test(n)));
}
