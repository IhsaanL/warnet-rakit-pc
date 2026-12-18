# Changelog

Semua perubahan penting proyek **Warnet & Rakit PC Simulator**. Versi mengikuti penomoran rilis yang dipakai di menu **Update Log** dalam game; isi tiap versi dirangkum dari riwayat commit Git dan fitur yang benar-benar terpasang.

## [v1.7.0] - 2026-12-18

- Tiga casing baru melengkapi enam pilihan. Cedar memiliki kisi kayu, Blade memakai panel bersudut dengan aksen dua warna, dan Reef memiliki ruang samping berkaca dengan tiga kipas RGB.
- Seri Frost menghadirkan CPU Ryzeno, GPU GeoForce, RAM Glacier, PSU Polar, dan pendingin Blizzard dua menara. Pilihan memengaruhi harga, performa, konsumsi daya, dan panas rakitan.
- Pelajar memilih bilik reguler untuk sesi pendek. Pro Player mengutamakan VIP atau Rig Custom untuk sesi latihan panjang.
- Pelanggan reguler yang membayar dan pulang dengan kebahagiaan di atas 80% dapat kembali sebagai Langganan. Mereka mengingat bilik favorit dan memberi tip tambahan 15% jika tetap puas.
- Musik instrumental santai mulai saat masuk permainan. Menu Atur menyediakan sakelar musik dan tombol Simpan & Kembali ke Menu.
- Rambut karyawan tidak lagi menutupi pipi.

## [v1.6.1] - 2026-12-18

- Teknisi memperbaiki PC otomatis. Minigame mie dan es teh memberi bonus jika tiga langkah tepat waktu.
- Pemain bisa memilih komponen sesuai anggaran, melihat baki dari atas, dan membuka panduan komponen.
- Tersedia opsi bahasa Inggris, zoom dua jari dan kontrol untuk menciutkan antarmuka di HP.
- Bantuan menyediakan tiga slot penyimpanan manual per mode dan opsi Urungkan. Font dan Three.js tersedia lokal.

## [v1.6.0] - 2026-12-18

- Tema Pantai Tropis menyatukan layar pembuka, logo, menu permainan, dan lingkungan isometrik.
- Jalan pesisir, pohon kelapa, teras kayu, ombak, dan perahu layar mengelilingi ruko. Pencahayaan luar dan dalam berubah mengikuti jam permainan.
- Papan nama retro mengikuti nama warnet pemain. Dinding, lantai kayu, pintu masuk, meja kasir, dan meja rakit mendapat desain baru.

## [v1.5.0] - 2026-12-18

- YouTuber dan streamer datang bersama pelanggan reguler. Durasi sesi, dampak gangguan, dan bonus bergantung pada tipe pelanggan.
- Label di atas bilik, layar REC dan LIVE, serta detail pelanggan di panel meja dan billing WarnetOS.
- Tata letak baru untuk statistik, menu pengelolaan, aksi harian, dan kontrol kamera. Latar mengikuti ukuran layar serta gerakan kamera.
- Pelanggan di save lama tetap bisa melanjutkan sesi sebagai pelanggan reguler.

## [v1.4.0] - 2026-12-17

### Added
- Progres offline khusus mode Karir: dihitung saat save Karir dibuka kembali setelah minimal 5 menit. Pendapatan pasif ±20% dari PC aktif, **Kasir** menahan billing (+8% per orang, maks. 3), **Operator** menjaga efisiensi (mengurangi dampak bilik rusak dan menambah efisiensi hingga +15%).
- Akumulasi offline dibatasi maksimal 4 jam (14.400 detik). Selisih waktu negatif diabaikan, tidak ada pemicu maling/kerusuhan, dan laba bersih di-clamp minimal Rp 0. Ringkasan laba bersih masuk ledger **WarnetOS · Keuangan** dengan kategori `Billing Sewa PC`.
- Modal **Laporan Selama Offline** berisi durasi pergi, peringatan batas 4 jam bila melewati batas, pemasukan, pengeluaran listrik & gaji, serta laba bersih.
- Tombol dan modal **Update Log** di topbar.
- `CHANGELOG.md` dan `README.md`.
- Kontrol kamera **W/A/S/D** untuk menggeser kamera lantai warnet.

### Changed
- Bentuk 3D part di Meja Rakit/Servis dibedakan jelas per tier:
  - **CPU Cooler**: stock bulat low-profile radial vs tower heatsink bersirip tinggi dengan dua heatpipe vs AIO pump + selang melengkung + radiator & 3 fan di atap casing.
  - **GPU**: compact single-fan vs dual-fan vs triple-fan panjang dengan backplate berventilasi dan aksen RGB tipis.
  - **RAM**: PCB hijau polos tanpa heatsink vs heatsink aluminium bersudut vs heatsink tinggi bersirip dengan diffuser RGB menyala.
  - **PSU**: baja matte polos non-modular vs modular dengan soket konektor recessed dan kabel hitam braided.
- Slot RAM dan tinggi dudukan komponen disejajarkan agar part menempel rapi pada soket/slot saat dipasang.
- Nama part `Tower Heatsink 4-Pipe` disesuaikan menjadi `Tower Heatsink Dual-Pipe`.

## [v1.3.0] - 2026-12-17 (commit `5caf033`)

### Added
- Karyawan multi-peran dengan jumlah bebas per peran: **Kasir**, **Operator**, dan **Security**. Gaji harian otomatis dipotong saat tutup hari dan tercatat sebagai `Gaji Karyawan`.
- Aksi otomatis karyawan: Kasir mengantar pesanan dan mencegat pelanggan kabur, Operator membersihkan bilik kotor dan menangani kabel/debu, Security mencegat maling dan pelanggan rusuh.
- Tombol **Skip Malam → Pagi** mulai pukul 18:00 yang terkunci bila masih ada pelanggan bermain atau insiden maling/rusuh belum selesai; memanggil tutup buku lalu membuka hari berikutnya pukul 07:00.
- Mode **Karir** dan **Sandbox** dengan kunci save terpisah. Sandbox memberi kas Rp 999.999.999, semua upgrade/part terbuka, dan ekspansi ruko aktif.
- Migrasi save lama untuk staff berbentuk boolean ke jumlah staff baru.

### Changed
- Bilik kotor menyimpan nilai `dirt` 0–100 dan menampilkan penanda `🧹 KOTOR`.
- Topbar dan layar judul menampilkan status mode aktif.

## [v1.2.0] - 2026-12-10 (commit `107e9cb`, `3d512a8`, `c677065`, `ae5a1b1`)

### Added
- Siklus siang-malam, kalender dan jam di HUD, peringatan tutup hari 23:45, serta laporan rekap tutup hari.
- Riwayat laporan 7 hari, rollup keuangan mingguan, dan delta rekap dibanding hari sebelumnya.
- Backup save ke JSON dan muat ulang backup.
- Pintasan keyboard `T` (kecepatan waktu 1x/2x) dan `H` (sembunyikan UI), serta halaman bantuan shortcut.
- Peredam animasi (`prefers-reduced-motion`) dan HUD ringkas untuk layar sempit.

### Changed
- Trafik kendaraan lebih halus, lalu lintas malam akhir pekan, tombol tutup warung lebih awal.
- Area luar ruko diperluas dengan trotoar, langit malam, lampu jalan, pepohonan, dan bayangan latar.

## [v1.1.0] - 2026-12-07 s.d. 2026-12-08 (commit `4823a65`, `360c142`, `4df183c`, `7666605`, `9570c64`, `e57c576`, `e0b94a0`)

### Added
- **WarnetOS** kasir: ringkasan sesi aktif, tarif, toko sparepart, keamanan/daya, dan ledger keuangan.
- Monitor bench live di Meja Rakit, perbaikan software **TechOS** (driver, malware, boot, bloatware), dan gerbang diagnostik sebelum POST.
- Hardware bertingkat (budget/mid/high) dengan part 3D yang menyorot komponen kabel.
- Kamera bebas, NPC bervariasi, chaos event, ekspansi lantai 2 VIP, graphics scaler, dan animasi 3D.
- Sistem listrik/MCB, lingkungan jalan isometrik, serta minigame servis (kabel LAN dan sekring).
- Karyawan senior otomatis, kas awal dinaikkan, dan harga sewa dapat diatur.

## [v1.0.0] - 2026-11-29 (commit `f43337b`)

### Added
- Rilis awal **Warnet & Rakit PC Simulator**: warnet isometrik, pembelian furnitur, pemasangan PC, dan meja rakit PC 3D.
