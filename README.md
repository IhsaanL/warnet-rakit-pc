# Warnet & Rakit PC Simulator

Game simulasi bisnis warnet bertema pantai tropis. Mulai dari ruko kosong di tepi laut, servis PC, rakit PC 3D, pasang bilik, rekrut karyawan, dan bangun warnet sampai lantai 2 VIP. Proyek ini murni HTML, CSS, dan ES Modules tanpa langkah build.

## Ringkasan

- **Lantai warnet 2.5D isometrik**: kelola bilik reguler/VIP, router, listrik/MCB, pelanggan, pesanan, dan kejadian chaos.
- **Meja Rakit & Servis 3D**: bongkar-pasang komponen (CPU, cooler, RAM, GPU, PSU, kabel) dengan bentuk part berbeda tiap tier, minigame kebersihan, serta perbaikan software TechOS.
- **Ekonomi**: tarif sewa, bahan bakar pelanggan, gaji, listrik, ledger **WarnetOS · Keuangan**, laporan harian/mingguan, dan progres offline mode Karir.
- **Simulasi waktu**: siklus siang-malam, kalender, tutup hari otomatis, dan tombol Skip Malam.

## Menjalankan Lokal

Tidak ada `package.json` atau bundler. Browser butuh server HTTP statis agar ES Modules dan import map bekerja (jangan buka `index.html` lewat `file://`).

Pilihan:

1. **VS Code Live Server**: buka folder proyek, klik kanan `index.html` → *Open with Live Server*.
2. **Server statis lain** dari root proyek, misalnya `npx serve .` atau `python -m http.server 8080`, lalu buka `http://localhost:8080`.
3. **Browser langsung** ke URL server statis tersebut (Chrome/Edge/Firefox modern dengan WebGL).

Catatan: Three.js dan font dimuat lewat CDN (import map di `index.html`), jadi koneksi internet diperlukan saat pertama kali memuat.

## Kontrol & Shortcut

### Lantai Warnet (2.5D)
- Klik label di atas monitor untuk melihat tipe, kebahagiaan, dan kebutuhan pelanggan. Klik jumlah meja terisi untuk membuka billing WarnetOS.
- Tombol **+**, **−**, dan **Pusatkan kamera** tersedia untuk layar sentuh.
- **Klik** meja, pelanggan, router, atau gelembung pesanan untuk berinteraksi.
- **Drag** untuk menggeser kamera (pan), **scroll** untuk zoom.
- **W/A/S/D** menggeser kamera lantai.
- **T** mengganti kecepatan waktu 1x/2x.
- **H** menyembunyikan atau menampilkan UI.
- **Esc** menutup panel atau modal.

### Meja Rakit / Servis (3D)
- **Drag kiri** memutar kamera, **drag kanan** menggeser kamera, **scroll** untuk zoom.
- **Dobel klik** komponen untuk memfokuskan kamera ke part tersebut.
- Pilih alat lalu klik komponen yang berkedip; tombol kamera cepat tersedia di HUD meja kerja.
- Waktu berhenti selama berada di Meja Rakit.

## Mode Karir vs Sandbox

| | Karir | Sandbox |
|---|---|---|
| Kas awal | Rp 15.000.000 | Rp 999.999.999 |
| Save | `warnet_sim_save_v3` | `warnet_sim_save_v3_sandbox` |
| Upgrade/ekspansi | Dibeli normal | Semua terbuka sejak awal |
| Progres offline | Aktif (≥5 menit, cap 4 jam) | Diabaikan sepenuhnya |

- Ganti mode lewat layar judul atau tombol mode di topbar. Save tiap mode terpisah dan tidak saling menimpa.
- **Progres offline Karir**: saat save dibuka kembali setelah minimal 5 menit, warnet mendapat pendapatan pasif ±20% dari PC aktif. Kasir menambah retensi billing, Operator menjaga efisiensi. Waktu dihitung maksimal 4 jam, tanpa penalti maling/rusuh, laba bersih minimal Rp 0, dan ringkasannya masuk ledger Keuangan serta modal **Laporan Selama Offline**.

## Tipe pelanggan

| Tipe | Peluang | Durasi relatif | Karakteristik |
|---|---:|---:|---|
| Reguler | 60% | 1× | Durasi dan tip standar |
| YouTuber | 20% | 1,15× | Memilih VIP atau Rig Custom jika tersedia. Lebih sensitif saat PC rusak. Bonus 0,08 reputasi. |
| Streamer | 20% | 1,35× | Lebih sensitif saat Wi-Fi putus. Tip tambahan 20% dari sewa. |

Bonus khusus berlaku saat sesi berbayar berakhir dengan kebahagiaan di atas 80%. Reputasi maksimal tetap 5.

## Fitur Utama

- Furnitur & ruko: bilik reguler/VIP, dekorasi, ekspansi ruko sebelah, dan lantai 2 VIP.
- Karyawan multi-peran: Kasir, Operator, Security (bisa lebih dari satu per peran) dengan gaji harian otomatis.
- Skip Malam → Pagi anti-spam: aktif mulai 18:00, terkunci bila ada pelanggan bermain atau insiden belum selesai.
- WarnetOS: billing sesi, toko sparepart, keamanan/daya, dan laporan keuangan.
- Hardware bertingkat dengan bentuk 3D khas: cooler stock/tower/AIO, GPU 1–3 fan, RAM bare/heatsink/RGB, PSU matte/modular.
- Turnamen 60 detik setelah ekspansi, chaos event, dan graphics scaler Low/Med/High.
- Backup save JSON dan riwayat perubahan di **Update Log** / `CHANGELOG.md`.

## Catatan Deployment

- Situs statis penuh; cukup sajikan root proyek. Untuk Vercel/Netlify/GitHub Pages: tanpa build command, output directory root (`.`) atau langsung `index.html`.
- Tidak ada environment variable atau backend. `.vercel` dan `.env*` sudah diabaikan lewat `.gitignore`.
- Progres tersimpan di `localStorage` browser, jadi tiap origin/domain punya save sendiri. Gunakan HTTPS agar perilaku browser konsisten.
- Aset eksternal berasal dari CDN jsDelivr (Three.js) dan Google Fonts; pastikan keduanya dapat diakses dari domain hosting.
