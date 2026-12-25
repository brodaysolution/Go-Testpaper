import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, search } from '../public/search.js';
import { compact, priceOf } from '../public/catalog.js';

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
