import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, TEAM, agentCode, parseAgents, whatsapp, withCode } from '../public/agent.js';

const list = { ABCD1234: '60123456789' }, text = u => new URL(u).searchParams.get('text');
const store = () => { const m = {}; return { setItem: (k, v) => { m[k] = v; }, getItem: k => m[k] ?? null }; };

test('kod agent dari link disimpan untuk lawatan seterusnya', () => {
  const s = store();
  assert.equal(agentCode(new URLSearchParams('code=abcd1234'), s), 'ABCD1234');
  assert.equal(agentCode(new URLSearchParams(''), s), 'ABCD1234');
  assert.equal(agentCode(new URLSearchParams('ref=baru1'), s), 'BARU1');
  assert.equal(agentCode(new URLSearchParams('code=x'), { setItem() { throw 1; } }), 'X');
});
test('WhatsApp ikut agent, selain itu ke Team dengan kod', () => {
  const a = whatsapp('ABCD1234', list, 'Saya sedang cari: BM & Sains.');
  assert.ok(a.href.startsWith('https://wa.me/60123456789?'));
  assert.match(text(a.href), /go\.testpaper\.com\.my[^]*BM & Sains/);
  const b = whatsapp('TIADA1', list);
  assert.ok(b.href.startsWith(`https://wa.me/${TEAM}?`));
  assert.match(text(b.href), /Kod agent: TIADA1/);
  assert.ok(whatsapp('CONSTRUCTOR', list).href.includes(TEAM));
  assert.match(text(a.href), /Kod agent: ABCD1234/);
  assert.match(text(whatsapp('', list).href), /Kod agent: DIGI002/);
});
test('nombor agent yang rosak dibuang', () => {
  assert.deepEqual(parseAgents('window.MD_AGENTS={"A1":"60123456789","B2":"012","C3":"javascript:1"};'), { A1: '60123456789' });
});
test('hal teknikal dan hal lain ke Testpaper walaupun ada agent', () => {
  for (const [topic, who] of [['teknikal', 'Admin Testpaper'], ['lain', 'Team Testpaper']]) {
    const w = whatsapp('ABCD1234', list, 'Tak boleh log masuk.', topic);
    assert.ok(w.href.startsWith(`https://wa.me/${topic === 'teknikal' ? ADMIN : TEAM}?`));
    assert.equal(w.label, 'WhatsApp ' + who);
    assert.match(text(w.href), new RegExp(`Salam ${who}[^]*Kod agent: ABCD1234`));
  }
  assert.equal(whatsapp('ABCD1234', list, '', 'produk').label, 'WhatsApp Agent Testpaper');
  assert.equal(whatsapp('', list, '', 'produk').label, 'WhatsApp Team Testpaper');
});

test('link page Go dalam chat bawa kod agent, link luar kekal', () => {
  assert.equal(withCode('https://go.testpaper.com.my/megadeals-2026/', 'ABCD1234'), 'https://go.testpaper.com.my/megadeals-2026/?code=ABCD1234');
  assert.equal(withCode('https://go.testpaper.com.my/rph-rpt-2027/', ''), 'https://go.testpaper.com.my/rph-rpt-2027/?code=DIGI002');
  assert.equal(withCode('https://shop.testpaper.com.my/refund', 'ABCD1234'), 'https://shop.testpaper.com.my/refund');
});
