import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { displayed, readMessages, rightLevel, pick } from '../worker/index.js';
import { brief } from '../public/catalog.js';
import { knowledge, rphList, testList } from '../worker/prompt.js';
import { today } from '../worker/facts.js';

const env = { ANTHROPIC_API_KEY: 'x', MODEL: 'm', ASK_LIMIT: { limit: async () => ({ success: true }) } };
const post = (body, origin = 'https://go.test') => new Request('https://go.test/api/ask', { method: 'POST', body, headers: { Origin: origin } });

test('mesej dibersihkan dan mesti berakhir dengan pengguna', () => {
  const u = { role: 'user', content: 'a'.repeat(900) }, a = { role: 'assistant', content: 'ok' };
  assert.equal(readMessages(JSON.stringify({ messages: [a, u] })).length, 1);
  assert.equal(readMessages(JSON.stringify({ messages: [u] }))[0].content.length, 500);
  assert.throws(() => readMessages(JSON.stringify({ messages: [u, a] })));
  assert.throws(() => readMessages(JSON.stringify({ messages: [{ role: 'system', content: 'x' }] })));
});
test('gambar hanya pada mesej terakhir, JPEG sahaja dan ada had saiz', () => {
  const ask = (image, content = 'x') => readMessages(JSON.stringify({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content }], image }));
  const out = ask('/9j/AAAA');
  assert.equal(out[0].content, 'a');
  assert.deepEqual(out.at(-1).content.map(b => b.type), ['image', 'text']);
  assert.equal(out.at(-1).content[0].source.data, '/9j/AAAA');
  assert.equal(ask('/9j/' + 'A'.repeat(1_400_000)).length, 3);
  for (const bad of ['iVBORw0KGgo', '/9j/AA AA', '', 5, null, '/9j/' + 'A'.repeat(1_500_000)]) assert.throws(() => ask(bad));
  assert.throws(() => ask(undefined, 'a'.repeat(21000)));
});
test('hanya laman go dibenarkan dari domain lain', async () => {
  const get = (o, method = 'GET') => worker.fetch(new Request('https://w.test/api/ask', { method, headers: { Origin: o } }), env);
  assert.equal((await get('https://go.testpaper.com.my', 'OPTIONS')).headers.get('Access-Control-Allow-Origin'), 'https://go.testpaper.com.my');
  assert.equal((await get('https://go.testpaper.com.my')).headers.get('Access-Control-Allow-Origin'), 'https://go.testpaper.com.my');
  assert.equal((await get('https://lain.test')).headers.get('Access-Control-Allow-Origin'), null);
});
test('permintaan yang tak sah ditolak sebelum AI dipanggil', async () => {
  assert.equal((await worker.fetch(post('{}', 'https://lain.test'), env)).status, 403);
  assert.equal((await worker.fetch(post('{}'), env)).status, 400);
  assert.equal((await worker.fetch(post('{}'), { ...env, ANTHROPIC_API_KEY: '' })).status, 503);
  assert.equal((await worker.fetch(post('{}'), { ...env, ASK_LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
});
test('pengetahuan TP Bot: hanya kelas semasa, harga ikut tarikh promosi', () => {
  const p = (code, name, x = {}) => ({ code, name, view: 'activity', price: 'RM48.00', low: 48, was: 60, end: '2099-01-01 00:00:00', levels: ['Tahun 4'], subjects: [], ...x });
  const b = brief([p('AL2', 'Kelas 2027'), p('AL1', 'Kelas 2026'), p('AL3', 'Kelas 2027', { end: '2020-01-01 00:00:00' }), p('TP1', 'Modul', { view: 'modules' })], Date.parse('2026-12-23'));
  assert.deepEqual(b.classes.map(c => c.code), ['AL2', 'AL3']);
  const text = knowledge(b);
  assert.match(text, /AL2 \| Kelas 2027 \| RM48\.00/);
  assert.match(text, /AL3 \| Kelas 2027 \| RM60\.00/);
  assert.match(text, /TP1/);
});
test('TP Bot nampak semua bahan sesi semasa dan kempen, bukan 30 terbaru sahaja', () => {
  const m = (code, name) => ({ code, name, view: 'modules', price: 'RM15.00', low: 15, was: 0, end: null, levels: ['Tahun 4'], subjects: [] });
  const b = brief([...Array.from({ length: 30 }, (_, i) => m('TP' + i, 'Modul')), m('TP100', 'Matematik Tahun 4 : Ujian Diagnostik 2027'), m('TP101', 'Sains : UASA 2026'), m('TP102', 'Tahun 4 : Topikal 360° Mega Deals 2026'), m('TP103', 'RPH 2027 : Sains'), m('TP104', 'Modul lama')], Date.parse('2026-12-30'));
  assert.deepEqual(b.current.map(p => p.code), ['TP100', 'TP102']);
  assert.match(knowledge(b, Date.parse('2027-01-10T13:59:59Z')), /TP102 \|/);
  assert.doesNotMatch(knowledge(b, Date.parse('2027-01-10T14:00:00Z')), /TP102 \|/);
  assert.match(knowledge(b, Date.parse('2027-01-10T14:00:00Z')), /TP100 \|/);
});
test('fakta yang tamat tarikh tak lagi diberi kepada AI', () => {
  const at = d => knowledge({ classes: [], latest: [] }, Date.parse(d));
  assert.match(at('2026-12-23T04:00:00Z'), /MEGA DEALS 2\.0/);
  assert.match(at('2026-12-23T04:00:00Z'), /POWER UP 2027/);
  assert.match(at('2027-01-10T04:00:00Z'), /KELAS50/);
  assert.match(at('2027-01-10T13:59:59Z'), /KELAS50/);
  assert.doesNotMatch(at('2027-01-10T14:00:00Z'), /KELAS50/);
  assert.doesNotMatch(at('2027-01-04T04:00:00Z'), /POWER UP 2027/);
  assert.match(at('2027-01-10T13:59:59Z'), /Koleksi Topikal 360° ialah/);
  assert.doesNotMatch(at('2027-01-10T14:00:00Z'), /Koleksi Topikal 360° ialah/);
  assert.match(at('2027-01-04T04:00:00Z'), /MRSM/);
  assert.match(at('2026-12-31T04:00:00Z'), /agent percuma/);
  assert.doesNotMatch(at('2027-01-01T04:00:00Z'), /agent percuma/);
  assert.match(at('2027-01-04T04:00:00Z'), /28 Disember 2026/);
  assert.doesNotMatch(at('2027-01-05T04:00:00Z'), /28 Disember 2026/);
  assert.equal(today(Date.parse('2026-12-31T17:00:00Z')), '2027-01-01');
});

test('kod hasil carian yang dipaparkan boleh dirujuk semula', () => {
  assert.deepEqual(displayed([{ role: 'user', content: '[Dipaparkan: TP999]' }, { role: 'assistant', content: 'Ini. [Dipaparkan: TP12 Sains Tingkatan 2 (RM10.00); AL3 Kelas (FREE)]' }]), ['TP12', 'AL3']);
});

test('TP Bot dapat senarai RPH: edisi 2027, pre-order dan tahap', () => {
  const r = (group, level, subject, status, code, now) => [group, level, subject, status, code, '', '', '', 0, now];
  const text = rphList([r('SK', 'Tahun 4', 'Matematik', 'Tersedia', 'TP1', 1), r('SK', 'Tahun 4', 'Muzik', 'Pre-Order', 'TP2', 1), r('KAFA', 'Tahun 3', 'Adab', 'Tersedia', 'TP3', 0), r('Peralihan', 'Peralihan', 'Seni', 'Tersedia', 'TP4', 0), r('Khas', 'Prasekolah', 'Minggu 5 (Rumah)', 'Tersedia', 'TP5', 0)]);
  assert.equal(text, 'SK Tahun 4: Matematik TP1*; Muzik TP2* (pre-order)\nKAFA JAKIM Tahun 3: Adab TP3\nPeralihan: Seni TP4');
});

test('Ujian Diagnostik digandingkan dengan Mega Deals, dan RPH tak ditunjuk kepada ibu bapa', () => {
  const list = [
    { code: 'TP1', name: 'Matematik Tahun 4 : Ujian Diagnostik 2027', levels: ['Tahun 4'], subjects: ['Matematik'] },
    { code: 'TP2', name: 'Tahun 4 : 54 Set (9 Subjek) Topikal 360° Mega Deals 2026', levels: ['Tahun 4'], subjects: [] },
    { code: 'TP3', name: 'RPH', levels: [], subjects: [] }];
  const go = (text, codes = ['TP1'], page = '') => pick(codes, [], list, [{ role: 'user', content: text }], page);
  assert.deepEqual(go('anak lemah matematik'), { codes: ['TP1', 'TP2'], points: ['Untuk latihan setahun: set Topikal 360° Mega Deals, 9 subjek termasuk Matematik'] });
  assert.deepEqual(go('bajet rm15 je').codes, ['TP1']);
  const find = query => pick([], [], list, [{ role: 'user', content: 'nak latihan' }], '', [{ query }]).codes;
  assert.deepEqual(find('sains tahun 4 latihan'), ['TP2']);
  assert.deepEqual(find('sains tahun 5 latihan'), []);
  assert.deepEqual(find('sejarah tahun 4 uasa'), []);
  assert.deepEqual(go('nak latihan', ['TP3']).codes, []);
  assert.deepEqual(go('saya cikgu', ['TP3']).codes, ['TP3']);
  assert.deepEqual(go('sains tahun 3', ['TP3'], 'rph').codes, ['TP3']);
  assert.deepEqual(pick(['TP1'], [], list.filter(p => p.code !== 'TP2'), [{ role: 'user', content: 'anak' }], '').codes, ['TP1']);
});

test('Ujian Diagnostik tahap lain tak diberi', () => {
  const list = [{ code: 'TP1', name: 'Sains Tingkatan 1 : SMK Ujian Diagnostik 2027', levels: ['Tingkatan 1'], subjects: ['Sains'] }];
  const go = text => rightLevel({ reply: 'ada', points: [], codes: ['TP1'], searches: [] }, list, [{ role: 'user', content: text }]);
  assert.deepEqual(go('latihan sains tingkatan 3').codes, []);
  assert.equal(go('latihan sains tingkatan 3').searches[0].query, 'sains tingkatan 3 latihan');
  assert.deepEqual(go('latihan sains form 1').codes, ['TP1']);
  assert.deepEqual(go('anak tahun 6, tahun depan sekolah menengah').codes, ['TP1']);
  assert.equal(testList(list), 'Tingkatan 1: Sains TP1');
});
