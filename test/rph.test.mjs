import test from 'node:test';
import assert from 'node:assert/strict';
import { rphRow } from '../public/rph.js';

const p = (name, levels = []) => ({ name, levels, code: 'TP1', slug: 's', price: 'RM30.00', low: 30, was: 0, end: null, img: 1 });
const baca = (name, levels) => rphRow(p(name, levels))?.filter((_, i) => i < 4 || i === 8);

test('nama produk Shop jadi baris senarai RPH', () => {
  assert.deepEqual(baca('RPH & RPT 2027 : SK Sains Terbeza Tahun 4 [DLP]'), ['SK', 'Tahun 4', 'Sains Terbeza DLP', 'Tersedia', 0]);
  assert.deepEqual(baca('[PRE-ORDER]RPH & RPT 2027 : SMK Al-Syariah Tingkatan 5'), ['SMK', 'Tingkatan 5', 'Al-Syariah', 'Pre-Order', 0]);
  assert.deepEqual(baca('RPH & RPT 2027 : SK Matematik Tahun 1 (KP2027)'), ['SK', 'Tahun 1', 'Matematik', 'Tersedia', 1]);
  assert.deepEqual(baca('RPH & RPT 2027 : (Pendidikan Khas) SK Bahasa Melayu Tahun 1'), ['Khas', 'Tahun 1', 'Bahasa Melayu', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH & RPT KP2027 : (Pendidikan Khas) SMK Sejarah Tingkatan 1'), ['Khas', 'Tingkatan 1', 'Sejarah', 'Tersedia', 1]);
  assert.equal(baca('RPH & RPT Terbeza 2026 : Matematik Tahun 5'), undefined);
});
