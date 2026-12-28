# Go-Testpaper

Laman carian produk dan pembantu AI untuk `go.testpaper.com.my`. GitHub Pages menghidang `public/`. Cloudflare Worker menjawab `/api/ask` di alamat workers.dev (ditetapkan dalam `WORKER` di `public/ask.js`).

- `public/`: laman. `search.js` ialah enjin carian (tambah singkatan dalam `SYN`), `ask.js` ialah panel TP Bot.
- `worker/`: panggilan ke Claude. Arahan AI ada dalam `prompt.js`.
- `scripts/sync.mjs`: tarik produk dari API Shop ke `public/data/products.json`. `scripts/thumbs.mjs` buat cover kecil dalam `public/t/`. `.github/workflows/sync.yml` menjalankan kedua-duanya setiap 4 jam dan menerbitkan laman.
- `wrangler.jsonc`: nama Worker, model AI (`MODEL`) dan had soalan seminit.

TP Bot dapat kelas semasa dan 30 produk terbaru daripada `data/bot.json` (dibina oleh sync). Kad produk dan harga dilukis daripada katalog, bukan dari AI.
Butang TP Bot tersembunyi sehingga secret `ANTHROPIC_API_KEY` diletak pada Worker.

Pautan boleh dikongsi terus dengan carian, contohnya `/?q=rph+2027` atau `/?tahap=Tahun+4&subjek=Sains`.
`?code=` (kod ejen) dan `utm_*` dibawa sekali ke Shop.

```bash
npm install
npm test
npm run dev    # letak ANTHROPIC_API_KEY=... dalam .dev.vars untuk cuba AI
npm run sync
```

## Notifikasi dan skrin utama

Butang loceng (`public/news.js`) menghidupkan notifikasi dan membantu pelanggan menambah laman ke skrin utama. `public/sw.js` memaparkan notifikasi. iPhone perlu tambah ke skrin utama dahulu (iOS 16.4 ke atas).
`worker/news.js` menyimpan alamat push dalam Durable Object `News`, tanpa nama atau nombor telefon. Cron setiap 10 minit membaca modul dan kelas terbaru terus dari Shop (8 pagi hingga 10 malam waktu Malaysia) dan memaklumkan yang belum pernah dilihat. Kunci VAPID dijana sendiri pada kali pertama.
Hantar mesej sendiri: ubah `public/data/notify.json` (`time` waktu hantar dengan `+08:00`, `title`, `body`, `url` bermula `/`) dan push. Ia dihantar sekali kepada semua, dalam lebih kurang 10 minit selepas `time` atau selepas laman terbit.
Notifikasi 30 hari lepas dipaparkan dalam panel "Terbaru" pada loceng (`GET /api/news`).
Jangan padam Durable Object itu: semua pelanggan perlu menghidupkan notifikasi semula.

Chat TP Bot disimpan dalam `localStorage` pelanggan selama 7 hari selepas mesej terakhir.
Butang + menghantar satu gambar (dikecilkan ke JPEG 1280px dalam telefon). Gambar pergi ke AI sahaja dan tidak disimpan; hanya ringkasan pendek isinya kekal dalam chat.

## Agent

Link agent: `https://go.testpaper.com.my/?code=KODAGENT`. Kod dibawa ke Shop (tanpa kod: `DIGI002`), dan WhatsApp untuk soalan produk pergi ke nombor agent itu. Masalah teknikal (label "Admin Testpaper") dan hal lain (label "Team Testpaper") sentiasa ke nombor Testpaper; TP Bot menentukan jenisnya melalui `topic`. Kod yang tiada dalam senarai juga ke Testpaper. Mesej WhatsApp sentiasa membawa kod agent. Butang WhatsApp ada di kaki laman, dan dalam chat apabila TP Bot tidak pasti atau pelanggan perlukan bantuan.
Tambah atau ubah agent dalam `event/megadeals-2026/agents.js` di repo Kompas-Testpaper; `scripts/agents.mjs` menyalinnya setiap 4 jam.

Butang Modul, Kelas online dan Modul percuma: link terus `?cari=modul`, `?cari=kelas` atau `?cari=percuma`, boleh digabung dengan tahap dan kod agent, contohnya `/?cari=kelas&tahap=Tahun+5&code=KODAGENT`. Kelas ikut data Shop; laman tidak tahu kelas yang sudah penuh.

## Tracking

`public/track.js` menghantar ke GA4 dan Meta Pixel yang sama dengan Shop, Kompas dan Class. Hanya `go.testpaper.com.my` dikira; localhost dan pelayar automatik tidak. Setiap event membawa `agent` (kod agent atau `tiada`). Isi chat, gambar dan teks mesej WhatsApp tidak dihantar.

| Tindakan | GA4 | Meta Pixel |
|---|---|---|
| Cari | `search` | `Search` |
| Pilih jenis, tahap atau subjek | `tapis` | |
| Tekan produk | `select_item` | `ViewContent` |
| Tekan WhatsApp | `klik_whatsapp` | `Contact` |
| Buka / tanya TP Bot | `buka_tpbot` / `tanya_tpbot` | `TanyaTPBot` |
| Pasang app / hidupkan notifikasi | `pasang_app` / `hidup_notifikasi` | `PasangApp` / `HidupNotifikasi` |
| Ke halaman utama Shop | `ke_shop` | |

## Surprise Offer

Blok `#offer` dalam `index.html` dan countdown dalam `offer.js`. Ia hilang sendiri pada 10 Januari 2027, 10 malam. Jika tebusan habis lebih awal, buang blok itu dan fakta SURPRISE OFFER dalam `worker/facts.js`.
