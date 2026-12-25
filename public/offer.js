// Countdown Surprise Offer. Blok hilang sendiri bila tamat (tengah malam selepas 10 Januari 2027, waktu Malaysia).
import { event } from './track.js';
const END = Date.parse('2027-01-11T00:00:00+08:00');
const box = document.getElementById('offer'), digits = box.querySelectorAll('.clock b'), copy = document.getElementById('offercode');

function tick() {
  const left = Math.ceil((END - Date.now()) / 1000);
  box.hidden = left <= 0;
  if (left <= 0) return;
  [left / 86400, left / 3600 % 24, left / 60 % 60, left % 60].forEach((n, i) => { digits[i].textContent = String(Math.floor(n)).padStart(2, '0'); });
  setTimeout(tick, 1000 - Date.now() % 1000);
}
tick();

const label = copy.lastElementChild;
copy.onclick = async () => {
  try { await navigator.clipboard.writeText('KELAS50'); label.textContent = 'Disalin'; } catch { label.textContent = 'Taip kod ini'; }
  event('salin_kod');
  setTimeout(() => { label.textContent = 'Salin'; }, 2500);
};
