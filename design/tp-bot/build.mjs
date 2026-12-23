// Tiga pilihan logo TP Bot, dilukis semula daripada maskot dalam logo rasmi Testpaper.
// node design/tp-bot/build.mjs, kemudian salin pilihan ke public/assets/bot.svg
import { writeFileSync } from 'node:fs';
const INK = '#1c1a4a', SUN = '#ffd53d', PINK = '#d6125a';

// Koordinat sama seperti maskot asal (lebar 1050).
const cap = `<path d="M600 75 890 120 1035 385 846 418C830 340 770 285 645 272L682 190Z" fill="#08090c" stroke="#08090c" stroke-width="14" stroke-linejoin="round"/>
<path d="M690 184C760 172 830 200 868 240" fill="none" stroke="#34357f" stroke-width="9"/>
<path d="M840 120C846 160 856 190 874 226" fill="none" stroke="${SUN}" stroke-width="11"/>
<path d="M872 262C868 310 852 350 838 392M884 266C890 320 884 370 880 412M892 264C912 310 922 350 924 396M898 260C930 300 946 336 952 380" fill="none" stroke="#e2304a" stroke-width="11" stroke-linecap="round"/>
<circle cx="880" cy="250" r="24" fill="${SUN}" stroke="#34357f" stroke-width="12"/>`;
const body = `<path d="M412 1010C404 860 404 700 420 610 446 440 560 283 690 283 806 283 860 372 832 476 806 580 744 640 722 716 712 800 720 900 740 1010Z" fill="#62c06f" stroke="#0f8243" stroke-width="26"/>
<path d="M430 790C520 880 620 890 704 850" fill="none" stroke="#12916b" stroke-width="16"/>
<path d="M408 640C450 690 500 716 552 722 622 724 680 716 732 700 700 740 660 760 612 776L572 734 536 734 480 756C440 720 416 690 408 640Z" fill="#fff" stroke="#111" stroke-width="12" stroke-linejoin="round"/>
<path d="M538 752 566 752 606 872 558 954 498 874Z" fill="#27235f" stroke="#111" stroke-width="12" stroke-linejoin="round"/><circle cx="552" cy="732" r="22" fill="#fff" stroke="#111" stroke-width="10"/>`;
const face = `<g fill="#cdebf5" stroke="#111" stroke-width="16"><circle cx="590" cy="401" r="72"/><circle cx="756" cy="478" r="72"/></g>
<path d="M660 426Q678 420 692 442" fill="none" stroke="#111" stroke-width="16"/>
<g fill="#0b0b10"><ellipse cx="610" cy="418" rx="23" ry="29"/><ellipse cx="728" cy="476" rx="23" ry="29"/></g><g fill="#fff"><circle cx="617" cy="406" r="8"/><circle cx="735" cy="464" r="8"/></g>
<path d="M586 496C590 552 640 572 686 538" fill="none" stroke="#111" stroke-width="15" stroke-linecap="round"/>`;
const headset = `<path d="M470 520C420 330 540 235 672 232 830 232 905 390 842 560" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round"/>
<rect x="418" y="452" width="70" height="132" rx="34" transform="rotate(12 453 518)" fill="${PINK}" stroke="#fff" stroke-width="14"/>
<rect x="808" y="500" width="70" height="132" rx="34" transform="rotate(18 843 566)" fill="${PINK}" stroke="#fff" stroke-width="14"/>
<path d="M452 580C456 640 500 640 560 622" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/><circle cx="572" cy="616" r="24" fill="${PINK}" stroke="#fff" stroke-width="10"/>`;
const svg = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${inner.replace(/\n/g, '')}</svg>\n`;
const place = (s, x, y, inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;

// 1 Cikgu: maskot dalam bulatan kuning.
writeFileSync(new URL('1-cikgu.svg', import.meta.url), svg(`<defs><clipPath id="a"><path d="M0 0H200V100A92 92 0 0 1 8 100H0Z"/></clipPath></defs><circle cx="100" cy="100" r="92" fill="${SUN}" stroke="${INK}" stroke-width="8"/><g clip-path="url(#a)">${place(.22, -51, -4, cap + body + face)}</g><path d="M8 100A92 92 0 0 0 192 100" fill="none" stroke="${INK}" stroke-width="8"/>`));
// 2 Chat: maskot muncul dari gelembung mesej.
writeFileSync(new URL('2-chat.svg', import.meta.url), svg(`<defs><clipPath id="b"><path d="M0 0H200V120Q188 163 148 163H52Q12 163 12 120V60H0Z"/></clipPath></defs><path d="M52 40H148Q188 40 188 80V126Q188 166 148 166H92L52 194V166Q12 166 12 126V80Q12 40 52 40Z" fill="${PINK}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><g clip-path="url(#b)">${place(.185, -28, -4, cap + body + face)}</g>`));
// 3 Bot: maskot dengan set kepala, muka dekat supaya jelas pada saiz kecil.
writeFileSync(new URL('3-bot.svg', import.meta.url), svg(`<defs><clipPath id="c"><rect x="8" y="8" width="184" height="184" rx="52"/></clipPath></defs><rect x="8" y="8" width="184" height="184" rx="52" fill="${INK}"/><g clip-path="url(#c)">${place(.25, -64, -22, body.replace(/#08090c/g, INK) + headset + face)}</g><rect x="8" y="8" width="184" height="184" rx="52" fill="none" stroke="${SUN}" stroke-width="8"/>`));
