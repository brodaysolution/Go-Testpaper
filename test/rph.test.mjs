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
  assert.deepEqual(baca('RPH RPT KAFA JAKIM: Al Quran Tahun 4'), ['KAFA', 'Tahun 4', 'Al Quran', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH Tahun 5 : Bahasa Arab KSRA Selangor'), ['JAIS', 'Tahun 5', 'Bahasa Arab', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH & RPT 2026 : Bahasa Inggeris Kelas Peralihan'), ['Peralihan', 'Peralihan', 'Bahasa Inggeris', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH & RPT Pendidikan Khas : Pengurusan Diri Tahun 6'), ['Khas', 'Tahun 6', 'Pengurusan Diri', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH & RPT Pendidikan Khas : Bahasa Melayu kefungsian Rendah'), ['Khas', 'Kefungsian Rendah', 'Bahasa Melayu', 'Tersedia', 0]);
  assert.deepEqual(baca('Cadangan Aktiviti PdP Prasekolah 2027 : Minggu 1'), ['Pra', 'Prasekolah', 'Cadangan Aktiviti PdP Minggu 1', 'Tersedia', 0]);
  assert.deepEqual(baca('RPT Prasekolah 2027 : Pakej Lengkap Perancangan Guru'), ['Pra', 'Prasekolah', 'RPT Pakej Lengkap Perancangan Guru', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH Prasekolah 2026 : Bidang Pembelajaran Sains Awal'), ['LPra', 'Prasekolah', 'RPH Sains Awal', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH Prasekolah Pendidikan Khas : Minggu 41 (Melangkah Ke Tahun 1)'), ['Khas', 'Prasekolah', 'Minggu 41 (Melangkah Ke Tahun 1)', 'Tersedia', 0]);
  assert.deepEqual(baca('Koleksi Program Pembentukan Karakter SK Tahun 1 (KP2027) : Kombo, RPH & RPT atau Lembaran Kerja'), ['SK', 'Tahun 1', 'Program Pembentukan Karakter', 'Tersedia', 1]);
  assert.deepEqual(baca('RPH RPT Al-Quran Tahun 6 : KAFA JAWI Wilayah Persekutuan'), ['JAWI', 'Tahun 6', 'Al-Quran', 'Tersedia', 0]);
  assert.deepEqual(baca('Program Pembentukan Karakter (PPK) Tingkatan 1 KP2027 : RPT & Panduan 210 Aktiviti'), ['SMK', 'Tingkatan 1', 'Program Pembentukan Karakter: RPT & Panduan 210 Aktiviti', 'Tersedia', 1]);
  assert.deepEqual(baca('Pembentukan Karakter Tahun 1 (KP2027) : SMART KIDS – Nota, RPH, Panduan & Kit Aktiviti Karakter Edisi VAK'), ['SK', 'Tahun 1', 'Program Pembentukan Karakter: SMART KIDS', 'Tersedia', 1]);
  assert.deepEqual(baca('Program Transisi Tahun 1 2027 : RPH dan Modul Aktiviti Murid (Fasa Penyesuaian dan Fasa Kesediaan)'), ['SK', 'Tahun 1', 'Program Transisi', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH Terbeza 2027 : SK Sains Tahun 3'), ['SK', 'Tahun 3', 'Sains Terbeza', 'Tersedia', 0]);
  assert.deepEqual(baca('RPH & RPT Terbeza 2026 : Matematik Tahun 5'), ['LSK', 'Tahun 5', 'Matematik Terbeza', 'Tersedia', 0]);
  assert.deepEqual(rphRow(p('RPH & RPT 2025 : Sains KSSM', ['Tingkatan 1', 'Tingkatan 2', 'Tingkatan 3'])).filter((_, i) => i < 3 || i === 10), ['LSMK', 'Tingkatan 1–3', 'Sains', '2025']);
  assert.equal(baca('Matematik Tahun 5 : Topikal'), undefined);
});
