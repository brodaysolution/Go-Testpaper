import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, search } from '../public/search.js';
import { compact, priceOf, arrange, merge } from '../public/catalog.js';

let id = 0;
const P = (name, levels = [], subjects = [], exams = [], low = 10) =>
  ({ id: ++id, code: 'TP' + (100 + id), name, levels, subjects, types: [], exams, schools: [], low });
const ix = buildIndex([
  P('Bahasa Melayu Tahun 4 : Latihan', ['Tahun 4'], ['Bahasa Melayu']),
  P('Matematik Tingkatan 5 : Topikal', ['Tingkatan 5'], ['Matematik']),
  P('Matematik Tahun 5 : Topikal', ['Tahun 5'], ['Matematik']),
  P('Buku Kompas Ulul Albab', ['Tahun 6'], [], ['Pentaksiran Kemasukan Sekolah Khusus (PKSK)']),
  P('Reading Book', ['Tahun 1'], ['Bahasa Inggeris'], [], 0),
]);
const names = q => search(ix, q).items.map(p => p.name);

test('singkatan dan tahap', () => {
  assert.deepEqual(names('BM T4'), ['Bahasa Melayu Tahun 4 : Latihan']);
  assert.deepEqual(names('mate form 5'), ['Matematik Tingkatan 5 : Topikal']);
  assert.deepEqual(names('math tahun lima'), ['Matematik Tahun 5 : Topikal']);
});
test('tag peperiksaan, kod dan percuma', () => {
  assert.deepEqual(names('pksk'), ['Buku Kompas Ulul Albab']);
  assert.deepEqual(names('tp 102'), ['Matematik Tingkatan 5 : Topikal']);
  assert.deepEqual(names('percuma'), ['Reading Book']);
});
test('salah ejaan dan padanan separa', () => {
  assert.equal(names('matemtaik').length, 2);
  const r = search(ix, 'matematik zzzzzz');
  assert.equal(r.exact, false); assert.equal(r.items.length, 2);
  assert.equal(search(ix, 'zzzzzz').items.length, 0);
});
test('promosi tamat kembali ke harga asal', () => {
  const p = compact({ id: 1, code: 'TP1', name: 'A', slug: 'a', base_price: '59.90', base_placeholder: 'RM49.90', base_selling_price: '49.90', base_percent_off: 17, promotion_end: '2027-02-01 00:00:00', taggings: { Subjects: ['Sirah (سيراه)'] } }, 'modules');
  assert.deepEqual(p.subjects, ['Sirah']);
  assert.equal(priceOf(p, Date.parse('2027-01-31T15:59:00Z')).text, 'RM49.90');
  assert.equal(priceOf(p, Date.parse('2027-01-31T16:01:00Z')).text, 'RM59.90');
});

test('TP Bot: subjek tepat dahulu dan RPH hanya bila diminta', async () => {
  const { forChat } = await import('../public/search.js');
  const list = [['A', 'RPH & RPT 2027 : SMK Sains', ['Sains']], ['B', 'Asas Sains Komputer Tingkatan 2', ['Asas Sains Komputer']], ['C', 'Sains Tingkatan 2', ['Sains']], ['D', 'Topikal 360', []]].map(([code, name, subjects]) => ({ code, name, subjects }));
  assert.deepEqual(forChat('sains tingkatan 2 latihan', list).map(p => p.code), ['C', 'D', 'B']);
  assert.equal(forChat('rph sains', list)[0].code, 'A');
});
test('susunan terbaru ikut Shop, bukan nombor ID', () => {
  const m = (id, view = 'modules') => ({ id, code: 'TP' + id, view, low: 1 });
  assert.deepEqual(arrange([m(90), m(15), m(80), m(20)], [m(85, 'activity'), m(5, 'activity')]).map(p => p.id), [90, 85, 15, 80, 20, 5]);
});
test('bacaan terus dari Shop: baru, tukar harga, dibuang, dan respons rosak', () => {
  const m = (id, low = 1, view = 'modules') => ({ id, code: 'TP' + id, view, low });
  const list = arrange([m(9), m(8), m(7), m(6), m(5), m(4)], [m(3, 1, 'activity'), m(2, 1, 'digital')]);
  const kelas = [m(3, 1, 'activity')], ids = r => r.list.map(p => p.id);
  assert.equal(merge(list, [m(9), m(8), m(7)], kelas), null);
  const naik = merge(list, [m(10), m(9), m(8)], kelas);
  assert.deepEqual(ids(naik), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  assert.deepEqual([...naik.changed], ['TP10']);
  assert.deepEqual([...merge(list, [m(9), m(8, 5), m(7)], kelas).changed], ['TP8']);
  assert.deepEqual(ids(merge(list, [m(9), m(7), m(6)], kelas)), [9, 7, 6, 5, 4, 3, 2]); // TP8 dibuang
  assert.deepEqual(ids(merge(list, [m(4), m(9), m(8)], kelas)), [4, 9, 8, 7, 6, 5, 3, 2]); // diterbitkan semula
  assert.equal(merge(list, [], []), null);
  assert.deepEqual(ids(merge(list, [m(9), m(8), m(7)], [m(11, 1, 'activity'), ...kelas])), [11, 9, 8, 7, 6, 5, 4, 3, 2]);
});
test('2027 termasuk KP2027', () => {
  const x = buildIndex([P('RPH & RPT KP2027 : SMK Sains Tingkatan 1'), P('RPH & RPT 2027 : SK Sains Tahun 4'), P('RPH & RPT 2026 : Sains')]);
  assert.equal(search(x, 'RPH 2027').items.length, 2);
  assert.equal(search(x, 'RPH KP2027').items.length, 1);
});
