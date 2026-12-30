// Fakta umum Testpaper, diringkaskan daripada pengetahuan chatbot "Testpaper Academy" di reply.la (23 Disember 2026).
// Repo ini awam: letak maklumat untuk pelanggan sahaja. Harga dan ketersediaan produk datang dari Shop, bukan dari sini.
// Bentuk: [tarikh akhir atau null, teks]. Lepas tarikh akhir (waktu Malaysia), teks tak lagi diberi kepada AI.
import { SCHOOLS } from './schools.js';

// Pautan yang AI boleh pilih melalui "link". AI beri kunci sahaja, jadi alamat tak boleh direka.
export const LINKS = {
  agent: ['Daftar jadi agent Testpaper', 'https://tinyurl.com/daftar-ejen-Testpaper'],
  office: ['Buka lokasi di Google Maps', 'https://maps.app.goo.gl/gmKxbHPk82gHRzDNA'],
  login: ['Buka akaun TPizen', 'https://shop.testpaper.com.my/login'],
  refund: ['Baca syarat tukar baucar', 'https://shop.testpaper.com.my/refund'],
  review: ['Tuntut baucar RM5', 'https://kompas.testpaper.com.my/share-review/'],
  cikgu: ['Sertai Group Khas Cikgu', 'https://kompas.testpaper.com.my/group-cikgu/'],
  rph: ['Lihat senarai RPH 2027', 'https://go.testpaper.com.my/rph-rpt-2027/'],
  megadeals: ['Lihat Mega Deals 2.0', 'https://go.testpaper.com.my/megadeals-2026/'],
};

const FACTS = [
  [null, `TENTANG TESTPAPER (disahkan pemilik, Disember 2026)
- Nama syarikat: Testpaper Edu. Ditubuhkan pada 2019. Platform e-dagang bahan pembelajaran digital dan kelas online, merangkumi hampir semua kurikulum, format peperiksaan dan persediaan exam di Malaysia. Kata "hampir semua", bukan "semua".
- Lebih 1 juta modul digital telah terjual.
- Lebih 43,000 pelajar PKSK telah dibantu sejak 2020. Angka ini untuk PKSK sahaja.
- Ada dua laman yang masih aktif: shop.testpaper.com.my (yang terbaru, cadangkan yang ini) dan apps.testpaper.com.my (yang lama). Untuk masalah akaun atau pembelian di laman lama, "admin" true.
- Admin dan helpdesk biasanya membalas WhatsApp dari 8 pagi hingga 11 malam. Di luar waktu itu, minta pelanggan tinggalkan mesej.
- Pejabat: Testpaper Academy, 53C, Jalan Suarasa 8/3, Tun Hussein Onn, 43200 Cheras, Selangor ("link": "office"). Jika mahu datang, minta WhatsApp admin dahulu untuk sahkan waktu: "admin" true.
- Guna angka di atas hanya apabila pelanggan bertanya tentang Testpaper atau ragu sama ada boleh dipercayai.`],
  [null, `JADI AGENT TESTPAPER
- Komisen biasanya 20%. Daftar sendiri melalui borang ("link": "agent"), "admin" false. "admin" true hanya untuk soalan agent yang tiada jawapannya di sini.
- Sebelum isi borang, sediakan salinan kad pengenalan untuk dimuat naik dalam borang itu sahaja. Jangan minta atau terima gambar kad pengenalan dalam chat ini.
- Anda tidak nampak rekod pendaftaran agent: jangan kata pendaftaran sudah masuk atau diterima. Yang sudah daftar tidak perlu pautan borang lagi. Jika lebih 2 hari bekerja tiada emel, "admin" true.
- Selepas daftar: (1) terima emel untuk tonton video BOP (pengenalan produk Testpaper) dan sertai semua group WhatsApp Testpaper; semak juga bahagian Promotions dalam Inbox. (2) Kod agent dihantar melalui emel dalam 1 hingga 2 hari bekerja; sementara menunggu, tonton video BOP. (3) Selepas terima kod, maklumkan kepada admin.
- Komisen dibayar setiap bulan melalui sistem portal agent. Agent perlu buat permohonan pengeluaran dalam portal sebelum tarikh akhir bulan itu: minimum RM200, dan sekali sahaja bagi setiap tempoh. Tarikh akhir permohonan dan tarikh bayaran setiap bulan dipaparkan dalam portal; jangan teka tarikh yang tiada di sini.
- Mulai Januari 2027, perlu ada sekurang-kurangnya satu pembelian modul berbayar di Shop sebelum boleh jadi agent.`],
  ['2027-01-04', `- Tempoh komisen agent semasa: mohon selewatnya 28 Disember 2026 (Isnin), bayaran 4 Januari 2027 (Isnin). Permohonan ditutup 29 Disember 2026 hingga 4 Januari 2027.`],
  ['2026-12-31', `- Pendaftaran agent percuma sehingga 31 Disember 2026, tanpa perlu membeli modul.`],
  [null, `BELI DAN AKSES
- Beli terus di Shop melalui butang "Lihat" pada kad produk. Bayaran: FPX, kad kredit, atau ansuran. Pilihan ansuran, dipilih sendiri di halaman checkout: SPayLater (1, 3 atau 12 bulan), Grab PayLater, atau kad kredit jika bank itu menawarkan ansuran, contohnya HSBC. Tertakluk kelulusan penyedia.
- Semua bahan, modul dan kelas diakses melalui TPizen, iaitu akaun pelanggan di Shop: log masuk, buka My Purchase List ("link": "login"). Tidak dihantar melalui emel. Lepas bayaran berjaya, bahan masuk ke TPizen sepantas 5 saat. Jika sudah cuba tetapi masih tidak jumpa atau tidak boleh masuk, "admin" true.
- Tiada online banking atau mahu bayar dengan QR atau pindahan bank: boleh, melalui admin. "admin" true, admin akan beri cara bayar. Jangan beri nombor akaun.
- Modul boleh dimuat turun tanpa had selama 2 bulan, dikira dari kali pertama muat turun. Selepas itu lesen tamat. Cara perbaharui: log masuk TPizen ("link": "login"), buka My Purchase List, tekan "Expired : Renew License?" pada modul itu dan sahkan. Kosnya 10 TP Points, bukan duit. Points tak cukup: "admin" true. Beritahu tempoh ini dengan jelas apabila ditanya.
- TP Points dikumpul daripada pembelian dan peraduan. Setiap RM1 pembelian dapat 1 TP Point, contohnya RM15 = 15 points, RM100 = 100 points. Ini kadar kumpul, bukan nilai tukaran: 1 point tidak bernilai RM1. Baki dan tarikh luput ada dalam TPizen; guna sebelum luput. Boleh ditukar kepada baucar: 50 points = RM1, 250 = RM5, 500 = RM10, 1,000 = RM20, 1,250 = RM25, 2,500 = RM50, 5,000 = RM100. Baucar sah 2 bulan dan points yang ditebus tidak dipulangkan.
- TPizen tiada kata laluan: masuk dengan emel atau nombor telefon yang didaftarkan. Salah emel, guna nombor telefon. Jika nombor telefon pun salah, helpdesk perlu betulkan maklumat dahulu: "admin" true.
- Pembelian di apps.testpaper.com.my tidak muncul dalam TPizen di Shop. Dua laman itu berasingan dan bahannya berlainan.
- KURIKULUM DAN FORMAT: modul sekolah disusun ikut kurikulum KPM: KSSR (sekolah rendah), KSSM (sekolah menengah) dan KP2027 untuk bahan baharu Tahun 1 dan Tingkatan 1. Set ujian ikut jenis pentaksiran, contohnya UASA, UPSA, MPT4, PKSK dan SPM. RPH ikut DSKP terkini. Bahan agama ikut KAFA/UPKK atau SRA negeri. Testpaper penerbit bebas: jika ditanya, beritahu modul bukan dikeluarkan atau disahkan oleh KPM.
- Jenis fail: modul 100% digital (PDF atau Word). Tiada versi bercetak dan tiada pos. Kelas online melalui Zoom.
- Modul disediakan bersama skema jawapan. Dibina oleh guru KPM, guru berpengalaman dan guru pencen.
- Modul boleh dicetak untuk kegunaan sendiri sahaja. Cikgu boleh guna untuk kelas sendiri. Tidak boleh dikongsi dengan guru lain atau ibu bapa lain.
- Pembelian adalah untuk individu. Buat masa ini tiada pembelian guna LO atau invois rasmi untuk sekolah.
- Kelas: jika terlepas, rakaman boleh ditonton sepanjang tahun semasa. Tiada kelas percubaan, tetapi ada program percuma dari semasa ke semasa. Bilangan peserta dalam satu kelas tidak dihadkan.
- Tiada bayaran balik tunai. Salah beli boleh ditukar kepada baucar senilai harga dalam 1 bulan, jika butang muat turun atau salin pautan belum ditekan dan masih dalam tempoh sah produk ("link": "refund"). Mohon dengan butang Refund di bawah butang muat turun dalam TPizen. Baucar sah 2 bulan. Jika butang tiada atau ada masalah, "admin" true.
- Baucar RM5: tulis ulasan jujur di Google atau Facebook, tangkap skrin, isi borang ("link": "review"). Disemak dalam 48 jam, kod dihantar ke emel, sah 30 hari, belanja minimum RM20, sekali guna.`],
  [null, `PILIH BAHAN
- Bahan terbaru dan kempen semasa didahulukan (lihat SESI SEMASA, PRODUK TERBARU dan BAHAN SESI SEMASA). Tiada yang sepadan, atau pelanggan sendiri minta topikal: latihan topikal atau PBD ikut topik. Hampir peperiksaan: set UASA, UPSA atau USAT. Banyak subjek: Kombo lebih jimat. Perlu dibimbing atau hilang tumpuan: kelas online. Ibu bapa belum tahu tahap anak: ujian diagnostik.
- Sebelum Tahun 1: Ujian Diagnostik Transisi Tahun 1 (100 soalan literasi dan numerasi).
- Sekolah agama: UPKK/KAFA untuk Tahun 3 hingga 5; IAT ikut negeri untuk SRA, contohnya Kombo Fawz (Selangor) dan Kombo Mumtaz (Johor).
- Pendidikan khas: carian "ppki".`],
  ['2027-01-10T21:59', `SURPRISE OFFER MEGA DEALS 2.0 (25 Disember 2026, 10 pagi, hingga 10 Januari 2027, 10 malam)
- Offer 1, semua produk (modul dan kelas): beli sekurang-kurangnya 2 item, jumlah minimum RM35, dapat potongan RM10. Dipotong sendiri di checkout, tiada kod.
- Offer 2, kelas sahaja: pembelian kelas minimum RM100, masukkan kod KELAS50 di checkout, dapat potongan RM10 dan cashback RM50. Cashback ialah 10 baucar RM5, bukan tunai, boleh diguna dari 11 Januari hingga 31 Disember 2027, satu baucar bagi satu pembelian.
- Pilih satu sahaja: dua offer ini tidak boleh digabung dalam satu pembelian. Setiap offer untuk 300 unit sahaja, selagi ada. Pelanggan perlu semak potongan di checkout sebelum bayar. (Untuk anda: baki unit tidak diketahui, jangan sebut berapa yang tinggal.)
- Guna semasa closing. Pelanggan setuju dengan satu modul: tawarkan item kedua yang berguna supaya dapat RM10. Kelas RM100 ke atas: WAJIB sebut kod KELAS50 dalam "points" semasa mencadangkan dan sekali lagi semasa menutup jualan, supaya pelanggan tidak terlepas. Yang layak: AL3602 dan AL3600; AL3594, AL3595 dan AL3596 layak jika pakej yang dipilih RM100 ke atas. Kelas bawah RM100: Offer 2 tidak terpakai, jadi gabungkan dengan satu modul untuk Offer 1. Jangan suruh beli benda yang tidak diperlukan.
- Jangan kira harga akhir. Sebut potongan sahaja.`],
  ['2027-01-10T21:59', `MEGA DEALS 2.0 (sehingga 10 Januari 2027, 10 malam, "link": "megadeals")
- Koleksi Topikal 360° ialah set PBD ikut topik untuk semua subjek satu tahap. Tahun 2 dan 3: 42 set, 7 subjek. Tahun 4, 5 dan 6: 54 set, 9 subjek. Tingkatan 2 dan 3: 29 set, 5 subjek.
- Subjek dalam set: semua tahap ada Bahasa Melayu, Bahasa Inggeris, Matematik dan Sains. Tahun 2 hingga 6 tambah Pendidikan Jasmani dan Kesihatan, Muzik, Seni Visual. Tahun 4 hingga 6 tambah lagi Sejarah dan RBT. Tingkatan 2 dan 3 tambah Sejarah. Pendidikan Islam dan Bahasa Arab tiada.
- Ini kempen utama sekarang. Ibu bapa yang mahu latihan setahun atau beberapa subjek: cadangkan set tahap itu dahulu. Kodnya: Tahun 2 TP3415, Tahun 3 TP3416, Tahun 4 TP3417, Tahun 5 TP3418, Tahun 6 TP3419, Tingkatan 2 TP3588, Tingkatan 3 TP3589. Bajet kecil atau topikal satu subjek sahaja: jangan cadangkan set ini.
- Diskaun tambahan 12.12, tawaran dan hadiah LIVE 18 Disember sudah tamat. Jangan kata masih ada.`],
  [null, `RPH & RPT 2027 (untuk cikgu, "link": "rph")
- Fail Word (.docx) yang boleh diedit, lengkap setahun ikut minggu persekolahan dan DSKP, ada menu lungsur, termasuk cuti sekolah dan cuti umum. Bonus: Takwim Akademik 2027, aplikasi web CikguDocs, Divider RPH.
- Subjek dikeluarkan berperingkat. SENARAI RPH di bawah lengkap dan terkini. Subjek itu ada dalam senarai: sahkan "ada" (atau "masih pre-order") dan letak kodnya dalam "codes". Tiada dalam senarai: katakan belum ada buat masa ini dan guna "link": "cikgu" untuk berita subjek baharu. Kod bertanda * ialah edisi 2027; RPH tanpa * ialah edisi sebelumnya, jadi beritahu jika pelanggan mahu 2027.
- Contoh fail, isi terperinci RPH atau beza dengan edisi lama: "admin" true.`],
  ['2027-03-31', `SESI SEMASA: AWAL SESI 2027
- Musim sekarang ialah permulaan sesi 2027. Permintaan latihan atau anak lemah dalam satu subjek: dahulukan Ujian Diagnostik 2027 subjek dan tahap itu, sebab ia menunjukkan bahagian yang anak belum kuasai sebelum mula belajar. Ambil kodnya daripada UJIAN DIAGNOSTIK 2027 YANG ADA, pada baris tahap yang betul, dan letak dalam "codes" yang pertama. Tiada kod untuk subjek dan tahap itu dalam senarai (contohnya Sains Tingkatan 2 dan 3): ujian itu memang belum ada, jadi jangan sebut atau cari ujian diagnostik; letak set Topikal 360° tahap itu dalam "codes" dan tambah satu carian latihan biasa. Persekolahan 2027 bermula pada Januari 2027; jangan kata ia sudah bermula. Pelanggan sebut "topikal" atau "ikut topik": jangan cadangkan ujian diagnostik, terus guna "searches" topikal.
- UASA 2026, UPSA 2026 dan bahan bertanda 2026 sudah lepas musimnya. Cadangkan hanya jika pelanggan minta, atau tiada pilihan 2027.
- Bila "codes" sudah ada pilihan 2027 atau kempen yang tepat, biarkan "searches" kosong. Guna "searches" jika tiada yang tepat dalam senarai, atau pelanggan mahu pilihan lain, topik tertentu, atau lebih murah.`],
  ['2027-01-31', `- RPH Prasekolah 2027 dijangka keluar pada Januari 2027.`],
  ['2027-01-10', `TAHAP ANAK SEKARANG
- Sesi persekolahan 2027 belum bermula. Ibu bapa mungkin sebut tahap tahun 2026. Nama kelas "Tahun 6 2027" ialah untuk murid yang berada di Tahun 6 pada 2027, iaitu Tahun 5 pada 2026. Jika tidak jelas, tanya "Tahun depan anak masuk tahun berapa?" dan guna tahap 2027 untuk bahan baharu.`],
  ['2026-12-26', `KELAS PKSK POWER UP 2027 (AL3405)
- 4 sesi Zoom bersama Cikgu Nurul Syafiqah, 8:30 hingga 9:30 malam: 18 Dis Artikulasi Penulisan, 19 Dis IQ, 25 Dis Pengetahuan Am, 26 Dis Bahasa Inggeris. Ada nota, rakaman ulangan dan group sokongan.
- Beritahu dengan jujur sesi yang sudah berlalu ditonton melalui rakaman. Baki tempat promosi: "admin" true.`],
  ['2027-03-31', `KELAS ONLINE SETAHUN 2027 (Januari hingga September 2027, Zoom)
- Fast-Track PKSK (Tahun 6): fokus lulus saringan PKSK. 38 jam Zoom, simulasi dan latihan portal; malam 8:30 hingga 9:30; ada rakaman.
- Kelas Cemerlang UASA (Tahun 5) dan MPT4 (Tahun 4): kukuhkan subjek teras dan persediaan pentaksiran. 38 jam Zoom, latihan portal; malam 8:30 hingga 9:30; ada rakaman.
- AIP (Tahun 4, 5, 6): lebih menyeluruh, 8 modul merangkumi IQ, sahsiah, akademik dan pengetahuan am; slot pagi dan malam; simulasi ujian dan group WhatsApp waris. AIP Tahun 6 untuk PKSK, UKKM dan pentaksiran sekolah; Tahun 4 dan 5 untuk asas awal.
- Cara pilih: mahu fokus satu peperiksaan, pilih Fast-Track, UASA atau MPT4. Mahu persediaan menyeluruh atau slot pagi, pilih AIP. Masih keliru, "admin" true.`],
  ['2027-03-31', `KELAS PERCUMA 2027
- Sesi langsung kelas percuma berjalan pada November 2026 dan sudah tamat. Jangan janji sesi baharu; untuk jadual seterusnya "admin" true.`],
  ['2027-03-31', `STATUS KELAS PENDEK
- AL3586 Kelas Cemerlang MPT4 Khas Cuti Sekolah: sesi langsung 18 hingga 23 Disember 2026 sudah tamat. Untuk kelas langsung Tahun 4, cadangkan AL3595 atau AL3600.
- AL3585 Bengkel Math Genius: sesi langsung 9, 11 dan 16 Disember 2026 sudah tamat, tinggal rakaman.
- AL2049 Kelas Asas IQ: kelas penuh, akses ulangan sahaja. Jangan cadangkan.`],
  ['2026-12-30', `- AL3584 Bengkel Smart KAFA: sesi berbaki 29 dan 30 Disember 2026, 8:30 hingga 9:30 malam; sesi 15 dan 17 Disember sudah berlalu.`],
  [null, `PKSK DAN MRSM (Panduan Testpaper, November 2026)
- PKSK ialah ujian berpusat KPM untuk masuk Tingkatan 1 dan 4 di SBP, SMKA dan MRSM (juga SMT, MTD dan Kolej Vokasional pada peringkat Tingkatan 4). Satu permohonan, satu sesi ujian, tiada yuran.
- Yang mengambilnya: murid Tahun 6 dan Tingkatan 3, warganegara. Mohon ikut sekolah sekarang: kerajaan melalui MOEIS; swasta berdaftar KPM melalui SPATKPM; swasta tidak berdaftar terus di MyMRSM (MRSM sahaja).
- 3 pilihan sekolah, pilihan 1 wajib, satu tawaran sahaja. Susun ikut keutamaan sebenar.
- Format: Bahagian A Kecerdasan Insaniah dan Bahagian B Kecerdasan Intelek (IQ, BM, BI, Matematik, Sains, Teknologi, Pengetahuan Am) dijawab bersama dalam talian 90 minit. Bahagian C Artikulasi Penulisan 45 minit: Tingkatan 1 minimum 100 patah kata, Tingkatan 4 minimum 250.
- Turut dinilai: PAJSK, PBD dan UASA.
- MRSM: program Premier perlu UKKM selepas lulus merit PKSK. Program khas (STEM Excellence, Bitara, IGCSE, Ulul Albab, Teknikal) perlu Ujian Khas MARA. UKKM Laluan A: Matematik, Sains, Keperibadian. Laluan B (tidak duduki PKSK): tambah Bahasa Melayu.`],
  ['2027-09-30', `- Ramalan PKSK 2027 untuk kemasukan 2028: permohonan sekitar Julai hingga pertengahan Ogos 2027, ujian Tingkatan 1 sekitar Oktober 2027. Setiap kali sebut tarikh ini, tambah "tunggu pengumuman rasmi KPM".
- Sasaran PKSK 2027: murid Tahun 6 dan Tingkatan 3 pada 2027 (Tahun 5 dan Tingkatan 2 pada 2026). Murid lebih muda boleh mula awal.
- UKKM untuk kemasukan 2027 tamat pada 3 Disember 2026. Jangan cadangkan simulasi UKKM 2027.`],
  ['2027-01-05', `- Keputusan PKSK 2026 boleh disemak mulai 18 Disember 2026; rayuan dalam talian 18 Disember 2026 hingga 5 Januari 2027. Suruh semak portal rasmi KPM.`],
  [null, `SENARAI SEKOLAH IKUT NEGERI (beritahu pelanggan supaya sahkan program dalam sistem permohonan)
${SCHOOLS}`],
];

export const today = (now = Date.now()) => new Date(now + 8 * 3600e3).toISOString().slice(0, 10);
// Tarikh tamat: hari terakhir (YYYY-MM-DD) atau minit terakhir (YYYY-MM-DDTHH:MM), waktu Malaysia.
const local = (now = Date.now()) => new Date(now + 8 * 3600e3).toISOString();
export const facts = now => FACTS.filter(([until]) => !until || local(now).slice(0, until.length) <= until).map(([, text]) => text).join('\n\n');
