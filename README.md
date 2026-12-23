# Go-Testpaper

Laman carian produk dan pembantu AI untuk `go.testpaper.com.my`. GitHub Pages menghidang `public/`. Cloudflare Worker menjawab `/api/ask` di alamat workers.dev (ditetapkan dalam `WORKER` di `public/ask.js`).

- `public/`: laman. `search.js` ialah enjin carian (tambah singkatan dalam `SYN`), `ask.js` ialah panel "Tanya AI".
- `worker/`: panggilan ke Claude. Arahan AI ada dalam `prompt.js`.
- `scripts/sync.mjs`: tarik produk dari API Shop ke `public/data/products.json`. `scripts/thumbs.mjs` buat cover kecil dalam `public/t/`. `.github/workflows/sync.yml` menjalankan kedua-duanya setiap 4 jam dan menerbitkan laman.
- `wrangler.jsonc`: nama Worker, model AI (`MODEL`) dan had soalan seminit.

AI hanya pulangkan kata carian. Produk dan harga datang dari katalog, bukan dari AI.
Butang "Tanya AI" tersembunyi sehingga secret `ANTHROPIC_API_KEY` diletak pada Worker.

Pautan boleh dikongsi terus dengan carian, contohnya `/?q=rph+2027` atau `/?tahap=Tahun+4&subjek=Sains`.
`?code=` (kod ejen) dan `utm_*` dibawa sekali ke Shop.

```bash
npm install
npm test
npm run dev    # letak ANTHROPIC_API_KEY=... dalam .dev.vars untuk cuba AI
npm run sync
```
