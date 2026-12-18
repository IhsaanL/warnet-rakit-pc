export let en = false;
try { en = localStorage.getItem('warnet.language') === 'en'; } catch { /* private browsing */ }

// Match full instructions before shorter labels, including labels in generated panels.
const phrases = {
  'Musik Santai': 'Chill music', 'Simpan & Kembali ke Menu': 'Save & return to menu',
  'Kunjungan ke-': 'Visit #', 'Pelajar': 'Student', 'Langganan': 'Regular guest',
  'Kembali ke bilik favorit. Tip ekstra 15% jika kebahagiaan di atas 80%.': 'Returns to a favorite booth. Adds a 15% tip above 80% happiness.',
  'Mengerjakan tugas sebentar dan lebih suka bilik reguler.': 'Short study session. Prefers regular booths.',
  'Latihan panjang. Memilih bilik VIP atau Rig Custom jika tersedia.': 'Long practice session. Prefers VIP booths or custom PCs.',
  'Mode Sandbox aktif. Kas melimpah, semua part & upgrade terbuka.': 'Sandbox active. All parts and upgrades unlocked.',
  'Mode Karir aktif. Save Karir kamu aman dan terpisah.': 'Career active. Your career save is separate.',
  'Sandbox siap. Kas Rp 999.999.999, semua part & upgrade terbuka!': 'Sandbox ready. Rp 999.999.999 and all upgrades unlocked!',
  'Ruko kosong siap. Mulai dari Rp 15.000.000!': 'Your café is ready. Start with Rp 15.000.000!',
  'Ruko kosong. Beli meja, PC pertama, dan router Wi-Fi.': 'Buy a desk, your first PC and a Wi-Fi router.',
  'Meja & Kursi': 'Desk & chair', 'Akuisisi Ruko Sebelah': 'Buy adjacent space',
  'Bilik VIP dengan meja kayu, kursi, dan panel pastel. Pasang PC setelah furniture siap.': 'VIP desk, chair and pastel panels. Install a PC next.',
  'Meja kayu dan kursi untuk bilik reguler. Pasang PC setelah furniture siap.': 'Regular desk and chair. Install a PC next.',
  'Beli ruko sebelah: 4 bilik tambahan + sofa tunggu. Dinding kanan dibuka.': 'Open the right wall for four more booths and a waiting sofa.',
  'Bangun lantai 2 berisi 6 bilik VIP esports. Butuh ruko sebelah dulu.': 'Add six VIP esports booths upstairs. Buy the adjacent space first.',
  'Udara adem. Kenyamanan naik dan pelanggan lebih sabar.': 'Cool air improves comfort and patience.',
  'Sirkulasi udara murah. Sedikit menambah kenyamanan ruko.': 'Inexpensive airflow improves comfort slightly.',
  'Lantai hangat dan empuk. Ruko terasa lebih betah.': 'A soft floor makes the café more comfortable.',
  'Dinding tidak kosong lagi. Tambah kenyamanan ruangan.': 'Decorate the wall to improve comfort.',
  'Cahaya pastel khas warnet. Pelanggan datang lebih cepat.': 'Pastel light attracts customers faster.',
  'Kursi empuk untuk semua bilik. Pelanggan duduk lebih lama.': 'Soft chairs encourage longer visits.',
  'Membuka pesanan makanan/minuman untuk cash tambahan.': 'Unlock food and drink orders for extra income.',
  'Booth kosong dan siap menerima pelanggan berikutnya.': 'Ready for the next customer.',
  'Bersih dan siap dipakai. Upgrade kondisi biar pelanggan makin betah.': 'Clean and ready. Improve condition for happier customers.',
  'Kerusakan': 'Faults', 'Bawa PC ke meja rakit untuk memperbaikinya.': 'Take the PC to the bench for repairs.',
  'Kondisi': 'Condition', 'sabar': 'patience', 'pulih': 'repaired', 'diantar': 'delivered',
  'Unduh Backup': 'Download backup', 'Muat Backup': 'Load backup', 'Mulai Ulang Warnet': 'Reset café',
  'Lihat Baki Komponen': 'View parts tray', 'Meja Rakit / Servis': 'Build / repair bench', 'Progres': 'Progress',
  'Belum ada karyawan. Pilih peran sesuai kebutuhan.': 'No employees yet. Choose a role to hire.',
  'Butuh Ruko': 'Expand first', 'Ruko': 'Shop space', 'Ekspansi': 'Expansion', 'Terkunci': 'Locked',
  'PC Aktif': 'PC ready', 'Terpasang': 'Installed', 'Bangun': 'Build', 'Selesai': 'Done',
  'Beli meja & kursi bilik, pasang PC, lalu lengkapi router dan dekorasi ruko. Furniture langsung muncul di lantai warnet.': 'Buy a desk and chair, install a PC, then add a router and decorations. Furniture appears immediately.',
  'Belanja komponen, dekorasi, dan upgrade meja biar pelanggan makin betah.': 'Buy components, decorations and upgrades to keep customers happy.',
  'Ganti nama, tentukan harga sendiri, dan atur bilik sesukamu. Harga murah menarik pelanggan; harga terlalu mahal membuat mereka kabur.': 'Rename your café, set prices and manage booths. Lower prices attract customers.',
  'Kipas berdebu': 'Dusty fan', 'Pasta kering': 'Dry thermal paste', 'Kabel LAN longgar': 'Loose LAN cable',
  'PSU bermasalah': 'Faulty PSU', 'RAM bermasalah': 'Faulty RAM', 'Biaya servis': 'Service fee',
  'Wajib untuk pelanggan online. Tanpa router, warnet belum bisa melayani game online.': 'Required for online gaming.',
  'Sen': 'Mon', 'Sel': 'Tue', 'Rab': 'Wed', 'Kam': 'Thu', 'Jum': 'Fri', 'Sab': 'Sat', 'Min': 'Sun',
  'Edisi Pantai Tropis': 'Tropical Beach Edition',
  'Warnet & Rakit PC': 'Internet Café & PC Builder',
  'Buka warnet di tepi pantai. Rakit PC pertama, layani pelanggan, lalu bangun lantai VIP milikmu.': 'Open a seaside internet café. Build your first PC, serve customers and open a VIP floor.',
  'Karir: mulai dari ruko kosong dan bangun warnet dari nol. Save terpisah dari Sandbox.': 'Career: build a café from scratch. Saves separately from Sandbox.',
  'Sandbox: kas melimpah, semua part & upgrade terbuka. Save terpisah dari Karir.': 'Sandbox: plenty of cash and all upgrades unlocked. Saves separately from Career.',
  'Progres tersimpan otomatis di browser ini.': 'Progress is saved automatically in this browser.',
  'Mulai Game Baru': 'New Game', 'Lanjutkan': 'Continue', 'Mode Karir': 'Career Mode', 'Mode Sandbox': 'Sandbox Mode',
  'Beli meja, PC, dan router di Furnitur.': 'Buy desks, PCs and a router in Furniture.',
  'Beli Router Wi-Fi agar pelanggan online bisa datang.': 'Buy a Wi-Fi router to attract customers.',
  'Warnet sepi. Pelanggan akan segera datang…': 'Quiet for now. Customers will arrive soon…',
  'Mati lampu! Klik Box Sekring MCB di dinding untuk reset.': 'Blackout! Tap the breaker box on the wall to reset.',
  'pesanan menunggu. Klik gelembung': 'orders waiting. Tap the bubble',
  'PC bermasalah. Klik meja untuk servis.': 'PCs need repairs. Tap a desk to service it.',
  'Potensi pendapatan': 'Potential income', 'Cara Main': 'How to play', 'Kenali Komponen PC': 'PC parts guide',
  'Tarik Pelanggan': 'Attract', 'Tutup Warung': 'Close shop', 'Skip Malam': 'Skip night',
  'Kembali ke Warnet': 'Back to café', 'Meja Rakit & Servis': 'Build & repair',
  'Pilih PC warnet yang perlu diservis, atau ambil pesanan rakitan dari pelanggan.': 'Choose a café PC to repair or a customer build.',
  'Belum ada PC rusak. Servis pelanggan akan muncul di sini.': 'No broken PCs. Repair jobs will appear here.',
  'Pesanan Rakit Customer': 'Customer builds', 'Servis Warnet': 'Café repairs',
  'PC Editing Hemat': 'Budget editing PC', 'PC Warnet Tangguh': 'Durable café PC', 'PC Kasir Toko': 'Checkout PC',
  'Butuh PC stabil untuk edit video ringan. Rapi kabelnya, ya!': 'I need a stable PC for light video editing. Keep those cables tidy!',
  'Pengen RGB pastel dan performa kencang buat main game cozy.': 'Pastel RGB and fast performance for cozy games, please.',
  'PC buat warnet, harus adem, awet, dan gampang diservis.': 'A cool, durable café PC that is easy to service.',
  'Yang penting nyala, cepat, dan kabelnya nggak semrawut.': 'Fast startup and tidy cables, please.',
  'Melebihi anggaran pelanggan.': 'Over customer budget.', 'Pilih PSU lebih kuat.': 'Choose a more powerful PSU.',
  'Ryzen / Ryzeno perlu DDR4.': 'Ryzen / Ryzeno requires DDR4.', 'Gaming perlu RTX dan RGB.': 'Gaming requires RTX and RGB.',
  'Core i7 perlu Tower atau AIO.': 'Core i7 requires a tower cooler or AIO.',
  'Rekrut banyak karyawan per peran. Gaji dipotong otomatis pukul 00:00 dan tercatat di Keuangan.': 'Hire multiple staff per role. Wages are deducted at midnight and logged in Finance.',
  'Menagih pembayaran, mengantar pesanan, dan mencegat pelanggan yang kabur tanpa bayar.': 'Collects payments, delivers orders and stops customers leaving without paying.',
  'Membersihkan bilik kotor, menyemprot debu PC, dan menjaga cooling tetap prima.': 'Cleans booths, removes dust and maintains cooling.',
  'Mencegat maling dan menenangkan pelanggan rusuh sebelum rugi membesar.': 'Stops thieves and calms disruptive customers.',
  'Otomatis memperbaiki PC mati dan gangguan hardware atau software dalam 12 detik.': 'Automatically fixes dead PCs and hardware or software faults in 12 seconds.',
  'dipotong otomatis saat hari berganti.': 'deducted at midnight.',
  'Mie Instan': 'Instant noodles', 'Es Teh': 'Iced tea', 'Rak Mie & Kulkas Es Teh': 'Noodle bar & tea fridge',
  'AC Dinding': 'Wall AC', 'Kipas Angin': 'Room fan', 'Kursi Gaming': 'Gaming chair', 'Lampu Neon': 'Neon sign',
  'Tes Daya': 'Power test', 'Langkah Kerja': 'Steps', 'Pasang CPU ke socket': 'Install CPU in socket',
  'Oleskan thermal paste': 'Apply thermal paste', 'kartu grafis': 'graphics card', 'Jalankan POST test': 'Run POST test',
  'Klik chip CPU di baki. Latch akan mengunci otomatis.': 'Click the CPU in the tray. The latch locks automatically.',
  'di baki sampai clip mengunci': 'in the tray until the clips lock', 'di baki': 'in the tray', 'di socket': 'in the socket',
  'lalu klik': 'then click', 'Klik komponen untuk berinteraksi': 'Click a part to interact',
  'Dobel klik komponen untuk fokus kamera': 'Double-click a part to focus',
  'Drag putar · klik kanan geser · scroll zoom': 'Drag to orbit · right-drag to pan · scroll to zoom',
  'Bantuan': 'Help', 'Sembunyikan UI': 'Hide UI', 'Tampilkan UI': 'Show UI', 'Pusatkan kamera': 'Center camera',
  'Bersihkan': 'Clean', 'Perbesar': 'Zoom in', 'Perkecil': 'Zoom out', 'Rakit PC': 'Build PC',
  'Teknisi PC': 'PC technician', 'Kasir': 'Cashier', 'Rekrut': 'Hire', 'Karyawan': 'Employees',
  'Gaji': 'Wages', 'gaji': 'wages', 'karyawan aktif': 'active staff', 'bekerja': 'working', 'orang': 'person',
  'Karir': 'Career', 'Kas': 'Cash', 'Reputasi': 'Reputation', 'Pelanggan': 'Customers', 'Daya': 'Power',
  'Warnet': 'Café', 'Furnitur': 'Furniture', 'Atur': 'Manage', 'Toko': 'Shop', 'Staf': 'Staff',
  'Lantai': 'Floor', 'Turnamen': 'Tournament', 'Bilik': 'Booth', 'Reguler': 'Regular', 'terisi': 'occupied',
  'Pagi': 'Morning', 'Siang': 'Daytime', 'Malam': 'Night', 'Sore': 'Evening', 'Lancar': 'Steady', 'Ramai': 'Busy', 'Sepi': 'Quiet',
  'Senin': 'Monday', 'Selasa': 'Tuesday', 'Rabu': 'Wednesday', 'Kamis': 'Thursday', 'Jumat': 'Friday', 'Sabtu': 'Saturday', 'Minggu': 'Sunday',
  'Hari': 'Day', 'hari': 'day', 'jam': 'hour', 'detik': 'seconds', 'juta': 'million', 'Upah': 'Labor', 'upah': 'labor',
  'sparepart': 'parts', 'reputasi': 'reputation', 'kondisi': 'condition', 'Beli': 'Buy', 'Pasang': 'Install',
  'Alat': 'Tools', 'Kabel': 'Cable', 'Soket': 'Socket', 'Obeng': 'Screwdriver', 'Depan': 'Front', 'Belakang': 'Rear',
  'Atas': 'Top', 'Bawah': 'Bottom', 'Kanan': 'Right', 'Kiri': 'Left', 'Kamera': 'Camera', 'Klik': 'Click', 'Pilih': 'Choose',
  'Simpan': 'Save', 'Tutup': 'Close', 'Keuangan': 'Finance', 'Grafik': 'Graphics', 'Suara': 'Sound',
};
const keys = Object.keys(phrases).sort((a,b) => b.length-a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const pattern = new RegExp('(?<![a-zA-Z])(' + keys.join('|') + ')(?![a-zA-Z])', 'g');
export function translate(value) {
  return en ? value.replace(pattern, key => phrases[key]) : value;
}

export function setupLanguage() {
  const originals = new WeakMap();
  function update(node) {
    if (!node.parentElement || node.parentElement.closest('script,style,[data-language],textarea,.help-grid,#changelog-modal')) return;
    const old = originals.get(node);
    const original = old?.translated === node.data ? old.original : node.data;
    const translated = translate(original);
    if (translated !== node.data) {
      originals.set(node, { original, translated });
      node.data = translated;
    }
  }
  function scan(root) {
    if (root.nodeType === 3) return update(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) update(walker.currentNode);
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') update(record.target);
      else record.addedNodes.forEach(scan);
    }
  });
  function apply() {
    observer.disconnect();
    document.documentElement.lang = en ? 'en' : 'id';
    document.querySelectorAll('[data-language]').forEach(button => {
      button.textContent = en ? 'Bahasa Indonesia' : 'English';
      button.onclick = () => {
        en = !en;
        try { localStorage.setItem('warnet.language', en ? 'en' : 'id'); } catch { /* session only */ }
        apply();
      };
    });
    scan(document.body);
    if (en) observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }
  apply();
}
