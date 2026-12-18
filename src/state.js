/* Game economy, warnet stations, furniture, inventory, customer jobs, persistence. */
const MODE_KEY = 'warnet_game_mode';
const SAVE_KEYS = {
  career: 'warnet_sim_save_v3',
  sandbox: 'warnet_sim_save_v3_sandbox',
};
const SAVE_VERSION = 3;
const GRAPHICS_KEY = 'warnet_graphics_quality';
const OFFLINE_MIN_MS = 5 * 60 * 1000;
const OFFLINE_MAX_MS = 4 * 60 * 60 * 1000;
const OFFLINE_PASSIVE_RATE = 0.2;
export const OFFLINE_MAX_SECONDS = OFFLINE_MAX_MS / 1000;

function readGameMode() {
  try {
    return localStorage.getItem(MODE_KEY) === 'sandbox' ? 'sandbox' : 'career';
  } catch {
    return 'career';
  }
}

let gameMode = readGameMode();

export function getGameMode() {
  return gameMode;
}

export function getSaveKey(mode = gameMode) {
  return SAVE_KEYS[mode] || SAVE_KEYS.career;
}
const GRAPHICS_LEVELS = ['low', 'medium', 'high'];
const ROOM_UPGRADE_KEYS = ['ac', 'fan', 'rug', 'poster', 'neon', 'chairs', 'snack', 'ups'];
const DECOR_KEYS = ['ac', 'fan', 'rug', 'poster', 'neon', 'chairs'];

export const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const DAY_START_MINUTES = 8 * 60;
export const MINUTES_PER_DAY = 24 * 60;
export const DAY_REAL_SECONDS = 150;
const GAME_MINUTES_PER_SECOND = MINUTES_PER_DAY / DAY_REAL_SECONDS;

/* One source of truth for the HUD, 2.5D canvas, and WebGL bench. */
export const GRAPHICS = {
  low: { label: 'Low', dpr: 1, shadows: false, lightPools: false, traffic: 2, pedestrians: 2, particles: 0.3, aa: false, webglShadows: false },
  medium: { label: 'Med', dpr: 1.25, shadows: true, lightPools: true, traffic: 4, pedestrians: 4, particles: 1, aa: true, webglShadows: true },
  high: { label: 'High', dpr: 'native', shadows: true, lightPools: true, traffic: 6, pedestrians: 7, particles: 1, aa: true, webglShadows: true },
};

export function getGraphicsQuality() {
  try {
    const saved = localStorage.getItem(GRAPHICS_KEY);
    return GRAPHICS_LEVELS.includes(saved) ? saved : 'medium';
  } catch {
    return 'medium';
  }
}

export function setGraphicsQuality(level) {
  const next = GRAPHICS_LEVELS.includes(level) ? level : 'medium';
  try { localStorage.setItem(GRAPHICS_KEY, next); } catch { /* storage may be blocked */ }
  return next;
}

export const POWER_BASE_WATTS = 1300;
export const POWER_STEPS = [
  { watts: 1300, price: 0 },
  { watts: 2200, price: 900000 },
  { watts: 3500, price: 1600000 },
  { watts: 5500, price: 2400000 },
];

export const BASE_PRICES = {
  reguler: 8000,
  vip: 12000,
  mie: 1500,
  teh: 800,
};

export const ELECTRICITY_TARIFF = 2000;
export const OPERATING_HOURS = 12;

/* Cash ledger categories. Extra "Lain" buckets only appear for uncategorized flows. */
export const LEDGER_INCOME_CATEGORIES = ['Billing Sewa PC', 'Jasa Servis PC', 'Denda Pelanggan'];
export const LEDGER_EXPENSE_CATEGORIES = ['Gaji Karyawan', 'Tagihan Listrik', 'Belanja Sparepart', 'Kerugian Maling/Kabur'];
export const LEDGER_LIMIT = 50;
const DAY_REPORT_LIMIT = 7;

function zeroCategories(categories) {
  return Object.fromEntries(categories.map((category) => [category, 0]));
}

function createFinance(day = 1) {
  return {
    day,
    dayIncome: 0,
    dayExpense: 0,
    totalIncome: 0,
    totalExpense: 0,
    incomeByCategory: zeroCategories(LEDGER_INCOME_CATEGORIES),
    expenseByCategory: zeroCategories(LEDGER_EXPENSE_CATEGORIES),
  };
}

/* Realistic hardware tiers shared by the 3D bench, billing, power, and heat sims. */
export const HARDWARE_TIERS = {
  frost: {
    label: 'Frost',
    parts: {
      cpu: { name: 'Ryzeno 7 5700X', perf: 69, watts: 65, heat: 53 },
      gpu: { name: 'GeoForce RTX 4060 Ice', perf: 66, watts: 115, heat: 94 },
      ram: { name: 'Glacier DDR4 64GB', perf: 36, watts: 10, heat: 12 },
      psu: { name: 'Polar 700W Gold', perf: 19, watts: 16, heat: 14, capacity: 700 },
      cooler: { name: 'Blizzard Twin Tower', perf: 25, watts: 8, heat: 6 },
    },
  },
  budget: {
    label: 'Budget',
    parts: {
      cpu: { name: 'Intel Core i3-12100F', perf: 38, watts: 58, heat: 35 },
      gpu: { name: 'GeForce GTX 1650 Single Fan', perf: 34, watts: 75, heat: 60 },
      ram: { name: 'DDR4 16GB 3200', perf: 16, watts: 6, heat: 8 },
      psu: { name: '450W 80+ Bronze', perf: 10, watts: 12, heat: 12, capacity: 450 },
      cooler: { name: 'Boxed Stock Cooler', perf: 8, watts: 4, heat: 4 },
    },
  },
  mid: {
    label: 'Mid-Range',
    parts: {
      cpu: { name: 'AMD Ryzen 5 5600', perf: 58, watts: 65, heat: 48 },
      gpu: { name: 'GeForce RTX 3060 Dual', perf: 55, watts: 170, heat: 120 },
      ram: { name: 'DDR4 32GB 3600', perf: 30, watts: 8, heat: 10 },
      psu: { name: '650W 80+ Bronze Modular', perf: 16, watts: 15, heat: 16, capacity: 650 },
      cooler: { name: 'Tower Heatsink 4-Pipe', perf: 18, watts: 5, heat: 5 },
    },
  },
  high: {
    label: 'High-End',
    parts: {
      cpu: { name: 'Intel Core i7-13700K', perf: 82, watts: 125, heat: 95 },
      gpu: { name: 'GeForce RTX 4070 Ti Triple', perf: 88, watts: 285, heat: 190 },
      ram: { name: 'DDR5 32GB 6000 RGB', perf: 40, watts: 10, heat: 12 },
      psu: { name: '750W 80+ Gold Modular', perf: 22, watts: 18, heat: 18, capacity: 750 },
      cooler: { name: 'AIO 360mm ARGB', perf: 30, watts: 10, heat: 8 },
    },
  },
};

export const HARDWARE = Object.fromEntries(Object.entries(HARDWARE_TIERS).map(([tier, def]) => {
  const parts = def.parts;
  return [tier, {
    tier,
    label: def.label,
    parts,
    performanceScore: parts.cpu.perf + parts.gpu.perf + parts.ram.perf + parts.psu.perf + parts.cooler.perf,
    wattage: parts.cpu.watts + parts.gpu.watts + parts.ram.watts + parts.psu.watts + parts.cooler.watts,
    heatOutput: parts.cpu.heat + parts.gpu.heat + parts.ram.heat + parts.psu.heat + parts.cooler.heat,
    psuCapacity: parts.psu.capacity,
  }];
}));

export function stationHardwareTier(station) {
  if (!station) return 'budget';
  if (station.customRig) return 'high';
  return station.tier === 'vip' ? 'mid' : 'budget';
}

export function stationHardware(station) {
  return HARDWARE[stationHardwareTier(station)];
}

/* Build customers pick hardware that matches their stated budget. */
export function orderHardwareTier(order) {
  if (!order) return 'budget';
  if (['budget', 'mid', 'high'].includes(order.tier)) return order.tier;
  const budget = Number(order.budget) || 0;
  if (budget >= 9.5) return 'high';
  if (budget >= 7) return 'mid';
  return 'budget';
}

export const HARDWARE_ITEMS = [
  ...['CPU','GPU','RAM','PSU','Cooler'].map((cat, index) => {
    const part = HARDWARE.frost.parts[cat.toLowerCase()];
    return { id: 'frost-' + cat.toLowerCase(), cat, tier: 'frost', name: part.name,
      price: [2950000, 4950000, 1820000, 1190000, 790000][index],
      stats: (part.capacity || part.watts) + 'W · perf ' + part.perf };
  }),
  { id: 'cpu-i3-12100f', cat: 'CPU', tier: 'budget', name: 'Intel Core i3-12100F', price: 1250000, stats: '4C/8T · 58W · perf 38' },
  { id: 'cpu-r5-5600', cat: 'CPU', tier: 'mid', name: 'AMD Ryzen 5 5600', price: 2350000, stats: '6C/12T · 65W · perf 58' },
  { id: 'cpu-i7-13700k', cat: 'CPU', tier: 'high', name: 'Intel Core i7-13700K', price: 5200000, stats: '16C/24T · 125W · perf 82' },
  { id: 'gpu-gtx1650', cat: 'GPU', tier: 'budget', name: 'GeForce GTX 1650 Single Fan', price: 1800000, stats: '75W · 1 fan · perf 34' },
  { id: 'gpu-rtx3060', cat: 'GPU', tier: 'mid', name: 'GeForce RTX 3060 Dual', price: 4200000, stats: '170W · 2 fan · perf 55' },
  { id: 'gpu-rtx4070ti', cat: 'GPU', tier: 'high', name: 'GeForce RTX 4070 Ti Triple', price: 8500000, stats: '285W · 3 fan · RGB · perf 88' },
  { id: 'ram-ddr4-16', cat: 'RAM', tier: 'budget', name: 'DDR4 16GB 3200', price: 650000, stats: 'Bare PCB · 6W · perf 16' },
  { id: 'ram-ddr4-32', cat: 'RAM', tier: 'mid', name: 'DDR4 32GB 3600', price: 1250000, stats: 'Aluminium heatsink · 8W · perf 30' },
  { id: 'ram-ddr5-32', cat: 'RAM', tier: 'high', name: 'DDR5 32GB 6000 RGB', price: 2100000, stats: 'RGB diffuser · 10W · perf 40' },
  { id: 'psu-450-bronze', cat: 'PSU', tier: 'budget', name: '450W 80+ Bronze', price: 550000, stats: 'Non-modular · 450W · 12W' },
  { id: 'psu-650-bronze', cat: 'PSU', tier: 'mid', name: '650W 80+ Bronze Modular', price: 950000, stats: 'Modular · 650W · 15W' },
  { id: 'psu-750-gold', cat: 'PSU', tier: 'high', name: '750W 80+ Gold Modular', price: 1450000, stats: 'Modular · 750W · 18W' },
  { id: 'cooler-stock', cat: 'Cooler', tier: 'budget', name: 'Boxed Stock Cooler', price: 180000, stats: 'Round low-profile · 4W · perf 8' },
  { id: 'cooler-tower', cat: 'Cooler', tier: 'mid', name: 'Tower Heatsink Dual-Pipe', price: 480000, stats: '120mm fan · 5W · perf 18' },
  { id: 'cooler-aio360', cat: 'Cooler', tier: 'high', name: 'AIO 360mm ARGB', price: 1650000, stats: '3-fan radiator · 10W · perf 30' },
];

export const STAFF_TYPES = [
  {
    id: 'teknisi', emoji: '🛠️', name: 'Teknisi PC', fee: 850000, wage: 110000,
    desc: 'Otomatis memperbaiki PC mati dan gangguan hardware atau software dalam 12 detik.',
  },
  {
    id: 'kasir', emoji: '🧑‍💼', name: 'Kasir', fee: 450000, wage: 60000,
    desc: 'Menagih pembayaran, mengantar pesanan, dan mencegat pelanggan yang kabur tanpa bayar.',
  },
  {
    id: 'operator', emoji: '🧹', name: 'Operator', fee: 600000, wage: 80000,
    desc: 'Membersihkan bilik kotor, menyemprot debu PC, dan menjaga cooling tetap prima.',
  },
  {
    id: 'security', emoji: '💂', name: 'Security', fee: 700000, wage: 90000,
    desc: 'Mencegat maling dan menenangkan pelanggan rusuh sebelum rugi membesar.',
  },
];

export const CUSTOMER_NAMES = [
  'Budi', 'Siti', 'Raka', 'Nabila', 'Joko', 'Ayu', 'Dimas', 'Putri',
  'Fajar', 'Intan', 'Bagas', 'Citra', 'Reza', 'Dewi', 'Yoga', 'Salsa',
];

const FEMALE_NAMES = [
  'Siti', 'Nabila', 'Ayu', 'Putri', 'Intan', 'Citra', 'Dewi', 'Salsa',
  'Rina', 'Maya', 'Laras', 'Tiara', 'Fitri', 'Nadia',
];
const MALE_NAMES = [
  'Budi', 'Raka', 'Joko', 'Dimas', 'Fajar', 'Bagas', 'Reza', 'Yoga',
  'Andi', 'Gilang', 'Rizky', 'Bayu', 'Arif', 'Doni', 'Ilham', 'Tegar',
];
const SKIN_TONES = ['#eab68f', '#f1c49d', '#c98d63', '#e8b28a', '#f2cfaf', '#d69a6e', '#b87f56'];
const MALE_SHIRTS = ['#ff9e7a', '#76d9cb', '#ffd166', '#7dd3fc', '#9ad3a8', '#b9c6d8', '#f2b06e', '#8fb8de'];
const FEMALE_SHIRTS = ['#f472b6', '#a78bfa', '#ffb3c7', '#7dd3fc', '#ffd166', '#9fe0cf', '#f6a6a0', '#c7a7e8'];
const HAIR_COLORS = ['#2c211b', '#4b2e1f', '#6b3e22', '#241a15', '#4a3122', '#2f2018', '#3f2a1d'];
const FEMALE_HAIRSTYLES = ['ponytail', 'bun', 'bob', 'long'];
const MALE_HAIRSTYLES = ['short', 'cap', 'spiky'];
const ACCESSORIES = ['headset', 'glasses', 'none'];

const randPick = (list) => list[Math.floor(Math.random() * list.length)];

/* ~70% male / ~30% female, with varied hair, outfit, and accessories. */
function makeCustomerLook(gender) {
  const female = gender === 'female';
  return {
    gender,
    shirt: randPick(female ? FEMALE_SHIRTS : MALE_SHIRTS),
    hair: randPick(HAIR_COLORS),
    skin: randPick(SKIN_TONES),
    hairStyle: randPick(female ? FEMALE_HAIRSTYLES : MALE_HAIRSTYLES),
    accessory: randPick(ACCESSORIES),
  };
}

export const FAULT_TYPES = {
  dust: { label: 'Kipas berdebu', icon: '🌫️', fee: 120000 },
  paste: { label: 'Pasta kering', icon: '🥵', fee: 150000 },
  cable: { label: 'Kabel LAN longgar', icon: '🔌', fee: 140000 },
  psu: { label: 'PSU bermasalah', icon: '⚡', fee: 240000 },
  ram: { label: 'RAM bermasalah', icon: '🧠', fee: 190000 },
  bsod: { label: 'Blue screen!', icon: '💙', fee: 270000 },
  driver: { label: 'Driver GPU korup', icon: '🧩', fee: 180000, software: true },
  malware: { label: 'Malware memperlambat PC', icon: '🦠', fee: 160000, software: true },
  boot: { label: 'Boot record rusak', icon: '💠', fee: 210000, software: true },
  bloat: { label: 'Bloatware & startup padat', icon: '🧹', fee: 130000, software: true },
};

const SOFTWARE_FAULT_IDS = new Set(['driver', 'malware', 'boot', 'bloat']);

export function isSoftwareFaultType(type) {
  return SOFTWARE_FAULT_IDS.has(type);
}

export const TOURNAMENT = {
  duration: 60,
  minBooths: 4,
  baseReward: 750000,
  boothReward: 150000,
};

/* Per-room furniture. Each id is also the upgrade flag used by the 2D renderer. */
export const ROOM_UPGRADES = [
  {
    id: 'ac', emoji: '❄️', name: 'AC Dinding', price: 950000,
    desc: 'Udara adem. Kenyamanan naik dan pelanggan lebih sabar.',
  },
  {
    id: 'fan', emoji: '🌀', name: 'Kipas Angin', price: 180000,
    desc: 'Sirkulasi udara murah. Sedikit menambah kenyamanan ruko.',
  },
  {
    id: 'rug', emoji: '🟫', name: 'Karpet Cozy', price: 220000,
    desc: 'Lantai hangat dan empuk. Ruko terasa lebih betah.',
  },
  {
    id: 'poster', emoji: '🖼️', name: 'Poster Gaming', price: 150000,
    desc: 'Dinding tidak kosong lagi. Tambah kenyamanan ruangan.',
  },
  {
    id: 'neon', emoji: '🌈', name: 'Lampu Neon', price: 350000,
    desc: 'Cahaya pastel khas warnet. Pelanggan datang lebih cepat.',
  },
  {
    id: 'chairs', emoji: '🪑', name: 'Kursi Gaming', price: 750000,
    desc: 'Kursi empuk untuk semua bilik. Pelanggan duduk lebih lama.',
  },
  {
    id: 'snack', emoji: '🍜', name: 'Rak Mie & Kulkas Es Teh', price: 600000,
    desc: 'Membuka pesanan makanan/minuman untuk cash tambahan.',
  },
];

const STATION_DEFS = [
  ...[1, 2, 3, 4].map((slot) => ({
    id: `s${slot}`, slot, name: `Bilik Reguler ${slot}`, tier: 'standard', rate: 8000,
    furniturePrice: 400000, pcPrice: 900000, floor: 1, expansion: null,
  })),
  ...[5, 6].map((slot) => ({
    id: `s${slot}`, slot, name: `Bilik VIP ${slot}`, tier: 'vip', rate: 12000,
    furniturePrice: 650000, pcPrice: 1400000, floor: 1, expansion: null,
  })),
  ...[7, 8, 9, 10].map((slot) => ({
    id: `s${slot}`, slot, name: `Bilik Reguler ${slot}`, tier: 'standard', rate: 8000,
    furniturePrice: 350000, pcPrice: 900000, floor: 1, expansion: 'side',
  })),
  ...Array.from({ length: 6 }, (_, index) => ({
    id: `v2-${index + 1}`, slot: index + 1, name: `Bilik VIP Esports ${index + 1}`,
    tier: 'vip', rate: 12000, furniturePrice: 800000, pcPrice: 1800000,
    floor: 2, expansion: 'floor2',
  })),
];

const BOOTH_FURNITURE_ITEMS = STATION_DEFS.map((station) => ({
  id: `booth-${station.id}`,
  kind: 'booth',
  stationId: station.id,
  expansion: station.expansion,
  emoji: station.tier === 'vip' ? '👑' : '🪑',
  name: `Meja & Kursi ${station.name}`,
  price: station.furniturePrice,
  desc: station.tier === 'vip'
    ? 'Bilik VIP dengan meja kayu, kursi, dan panel pastel. Pasang PC setelah furniture siap.'
    : 'Meja kayu dan kursi untuk bilik reguler. Pasang PC setelah furniture siap.',
}));

const ROOM_FURNITURE_ITEMS = [
  {
    id: 'expansion-side', kind: 'room', special: 'expansion', expansion: 'side',
    emoji: '🏬', name: 'Akuisisi Ruko Sebelah', price: 8500000,
    desc: 'Beli ruko sebelah: 4 bilik tambahan + sofa tunggu. Dinding kanan dibuka.',
  },
  {
    id: 'expansion-floor2', kind: 'room', special: 'expansion', expansion: 'floor2',
    emoji: '🏗️', name: 'Bangun Lantai 2', price: 15000000,
    desc: 'Bangun lantai 2 berisi 6 bilik VIP esports. Butuh ruko sebelah dulu.',
  },
  {
    id: 'router', kind: 'room', special: 'router', emoji: '📶', name: 'Router Wi-Fi',
    price: 180000, desc: 'Wajib untuk pelanggan online. Tanpa router, warnet belum bisa melayani game online.',
  },
  {
    id: 'power', kind: 'room', special: 'power', emoji: '⚡', name: 'Upgrade Daya Listrik PLN',
    price: POWER_STEPS[1].price,
    desc: 'Naikkan meteran 1300W → 2200W → 3500W → 5500W. Cegah MCB jeglek saat bilik, AC, dan neon menyala.',
  },
  ...ROOM_UPGRADES.map((upgrade) => ({
    ...upgrade,
    kind: 'room',
    upgrade: upgrade.id,
  })),
];

export const FURNITURE_ITEMS = [...BOOTH_FURNITURE_ITEMS, ...ROOM_FURNITURE_ITEMS];

export const SHOP_ITEMS = [
  {
    id: 'ups', emoji: '🔋', name: 'UPS Listrik', price: 8000,
    desc: 'Melindungi PC dari mati lampu. Peluang rusak turun.',
  },
  {
    id: 'customRig', emoji: '🖥️', name: 'Rig Rakitan Custom', price: 8500,
    desc: 'Sekali pakai. Pasang di booth VIP untuk tarif 2x lipat.', repeat: true,
  },
  {
    id: 'caseFan', emoji: '🌀', name: 'Fan RGB Cozy', price: 3200,
    desc: 'Upgrade pendinginan satu PC. Kondisi +25 dan tarif naik sedikit.', repeat: true,
  },
  {
    id: 'aio240', kind: 'hardware', emoji: '❄️', name: 'AIO 240mm ARGB', price: 1450000,
    desc: 'Stok cooler AIO 240mm: pompa menyala, tabung braided, radiator berusuk.', repeat: true,
  },
  {
    id: 'aio360', kind: 'hardware', emoji: '🌊', name: 'AIO 360mm ARGB', price: 2100000,
    desc: 'Stok AIO 360mm untuk rig flagship. Tiga fan radiator dan pompa RGB.', repeat: true,
  },
  {
    id: 'gpuTriple', kind: 'hardware', emoji: '🎮', name: 'GPU Triple-Fan Flagship', price: 4800000,
    desc: 'Stok kartu grafis shroud angular, backplate, RGB, dan tiga fan berputar.', repeat: true,
  },
  {
    id: 'nvmeHeatsink', kind: 'hardware', emoji: '💾', name: 'SSD NVMe Heatsink', price: 850000,
    desc: 'Stok M.2 NVMe dengan heatsink aluminium berusuk.', repeat: true,
  },
  {
    id: 'ddr5Rgb', kind: 'hardware', emoji: '🧠', name: 'RAM DDR5 RGB Kit', price: 1250000,
    desc: 'Stok kit DDR5 dengan diffuser RGB dan heatsink pastel.', repeat: true,
  },
  {
    id: 'psuGold', kind: 'hardware', emoji: '🔌', name: 'PSU 80+ Gold Modular', price: 1150000,
    desc: 'Stok PSU modular bersertifikat 80+ Gold dengan port kabel modular.', repeat: true,
  },
];

const BUILD_TEMPLATES = [
  {
    id: 'order_1', customer: 'Pak Hendra', emoji: '🧔', title: 'PC Editing Hemat', tier: 'budget',
    target: 'Rig Editing', budget: 6.5, payout: 4580000, rep: 0.22,
    note: 'Butuh PC stabil untuk edit video ringan. Rapi kabelnya, ya!',
  },
  {
    id: 'order_2', customer: 'Kak Nadia', emoji: '👩', title: 'PC Gaming RGB', tier: 'high',
    target: 'Rig Gaming', budget: 21, payout: 19800000, rep: 0.3,
    note: 'Pengen RGB pastel dan performa kencang buat main game cozy.',
  },
  {
    id: 'order_3', customer: 'Bang Fikri', emoji: '🧑', title: 'PC Warnet Tangguh', tier: 'mid',
    target: 'Rig Warnet', budget: 10.5, payout: 9680000, rep: 0.26,
    note: 'PC buat warnet, harus adem, awet, dan gampang diservis.',
  },
  {
    id: 'order_4', customer: 'Bu Ratna', emoji: '👩‍🦱', title: 'PC Kasir Toko', tier: 'budget',
    target: 'Rig Kantor', budget: 5, payout: 4580000, rep: 0.18,
    note: 'Yang penting nyala, cepat, dan kabelnya nggak semrawut.',
  },
];

const BUILD_LABOR = { budget: 150000, mid: 600000, high: 1100000 };
export const BUILD_ITEMS = [...HARDWARE_ITEMS,
  { cat: 'Case', tier: 'budget', name: 'Sand • Classic', price: 150000 },
  { cat: 'Case', tier: 'mid', name: 'Graphite • Airflow', price: 250000 },
  { cat: 'Case', tier: 'high', name: 'Pearl • Aurora RGB', price: 400000 },
  { cat: 'Case', tier: 'cedar', name: 'Cedar • Studio Wood', price: 320000 },
  { cat: 'Case', tier: 'blade', name: 'Blade • Stealth ARGB', price: 490000 },
  { cat: 'Case', tier: 'reef', name: 'Reef • Panorama RGB', price: 680000 },
];
export const BUILD_CATS = [...new Set(BUILD_ITEMS.map(item => item.cat))];

export function orderHardware(order) {
  const tiers = order.config;
  if (!tiers) return HARDWARE[orderHardwareTier(order)];
  const parts = {};
  for (const cat of BUILD_CATS) {
    if (cat === 'Case') continue;
    const key = cat.toLowerCase();
    parts[key] = HARDWARE[tiers[cat]].parts[key];
  }
  const sum = key => Object.values(parts).reduce((n, part) => n + part[key], 0);
  return { parts, label: BUILD_ITEMS.find(i => i.cat === 'Case' && i.tier === tiers.Case).name,
    performanceScore: sum('perf'), wattage: sum('watts'), heatOutput: sum('heat'), psuCapacity: parts.psu.capacity };
}

export function buildError(order) {
  const c = order.config;
  if (!c || !BUILD_CATS.every(cat => BUILD_ITEMS.some(i => i.cat === cat && i.tier === c[cat]))) return 'Pilih semua komponen.';
  if (buildPayoutFor(order) > order.budget * 1e6) return 'Melebihi anggaran pelanggan.';
  if (['mid','frost'].includes(c.CPU) && c.RAM === 'high') return 'Ryzen / Ryzeno perlu DDR4.';
  if (c.CPU === 'high' && c.Cooler === 'budget') return 'Core i7 perlu Tower atau AIO.';
  const hw = orderHardware(order);
  if (Math.round(hw.wattage * 1.32) > hw.psuCapacity) return 'Pilih PSU lebih kuat.';
  const rgb = ['high','blade','reef'].includes(c.Case) || c.RAM === 'high' || c.Cooler === 'high';
  if (orderHardwareTier(order) === 'high' && (c.GPU === 'budget' || !rgb)) return 'Gaming perlu RTX dan RGB.';
  return '';
}

/* Customer budget covers the parts; labor is the player's actual build margin. */
export function buildPartsCost(order) {
  const tier = orderHardwareTier(order);
  return BUILD_ITEMS
    .filter((part) => part.tier === (order.config?.[part.cat] ?? tier))
    .reduce((sum, part) => sum + part.price, 0);
}

export function buildLaborCost(order) {
  return BUILD_LABOR[orderHardwareTier(order)];
}

export function buildPayoutFor(order) {
  return buildPartsCost(order) + buildLaborCost(order);
}

let orderCounter = 5;

function makeStations() {
  return STATION_DEFS.map((def) => ({
    ...def,
    owned: false,
    hasPC: false,
    customRig: false,
    caseFan: false,
    condition: 0,
    dirt: 0,
    faults: [],
    customer: null,
    minutes: 0,
    totalPaid: 0,
    income: 0,
  }));
}

function applySandboxUnlocks(fresh) {
  fresh.cash = 999999999;
  fresh.upgrades = Object.fromEntries(ROOM_UPGRADE_KEYS.map((key) => [key, true]));
  fresh.expansions = { side: true, floor2: true };
  fresh.router = { owned: true, online: true, drops: 0 };
  fresh.maxPowerWatts = POWER_STEPS[POWER_STEPS.length - 1].watts;
  const stock = 5;
  fresh.inventory = {
    customRig: stock, caseFan: stock, aio240: stock, aio360: stock,
    gpuTriple: stock, nvmeHeatsink: stock, ddr5Rgb: stock, psuGold: stock,
    ...Object.fromEntries(HARDWARE_ITEMS.map((part) => [part.id, stock])),
  };
}

export function defaultState(mode = gameMode) {
  const fresh = {
    version: SAVE_VERSION,
    gameMode: mode,
    cash: 15000000,
    reputation: 3,
    day: 1,
    dayOfWeekIndex: 0,
    gameTimeMinutes: DAY_START_MINUTES,
    customersServed: 0,
    returningGuests: [],
    totalEarned: 0,
    repairsDone: 0,
    buildsDone: 0,
    warnetName: 'Warnet Cozy',
    pricing: { ...BASE_PRICES },
    staff: { kasir: 0, operator: 0, security: 0, teknisi: 0 },
    decorOff: {},
    expansions: { side: false, floor2: false },
    stations: makeStations(),
    router: { owned: false, online: false, drops: 0 },
    maxPowerWatts: POWER_BASE_WATTS,
    powerTripped: false,
    upgrades: Object.fromEntries(ROOM_UPGRADE_KEYS.map((key) => [key, false])),
    inventory: {
      customRig: 0, caseFan: 0, aio240: 0, aio360: 0, gpuTriple: 0,
      nvmeHeatsink: 0, ddr5Rgb: 0, psuGold: 0,
      ...Object.fromEntries(HARDWARE_ITEMS.map((part) => [part.id, 0])),
    },
    tournament: { active: false, remaining: 0, startedAt: 0, lastResult: null },
    alerts: [],
    ledger: [],
    dayReports: [],
    finance: createFinance(1),
    buildOrders: BUILD_TEMPLATES.slice(0, 3).map((order) => ({ ...order, payout: buildPayoutFor(order) })),
    activeOrderId: null,
    offlineReport: null,
    lastActiveTimestamp: Date.now(),
    savedAt: Date.now(),
  };
  if (mode === 'sandbox') applySandboxUnlocks(fresh);
  return fresh;
}

function normalizeLedger(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.category === 'string' && Number(entry.amount))
    .map((entry) => ({
      at: Number(entry.at) || Date.now(),
      day: Math.max(1, Math.round(Number(entry.day) || 1)),
      time: typeof entry.time === 'string' ? entry.time.slice(0, 5) : null,
      category: entry.category.slice(0, 40),
      description: String(entry.description || entry.category).slice(0, 90),
      amount: Math.round(Number(entry.amount)),
    }))
    .sort((a, b) => b.at - a.at)
    .slice(0, LEDGER_LIMIT);
}

function normalizeDayReports(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === 'object' && Number.isFinite(Number(entry.day)))
    .map((entry) => {
      const day = Math.max(1, Math.round(Number(entry.day) || 1));
      const income = Math.max(0, Math.round(Number(entry.income) || 0));
      const expense = Math.max(0, Math.round(Number(entry.expense) || 0));
      const net = Number.isFinite(Number(entry.net)) ? Math.round(Number(entry.net)) : income - expense;
      return {
        at: Number(entry.at) || Date.now(),
        day,
        dayName: typeof entry.dayName === 'string' && entry.dayName.trim()
          ? entry.dayName.trim().slice(0, 12)
          : WEEKDAYS[(day - 1) % 7],
        income,
        expense,
        net,
        electricity: Math.max(0, Math.round(Number(entry.electricity) || 0)),
        wages: Math.max(0, Math.round(Number(entry.wages) || 0)),
        bonus: Math.max(0, Math.round(Number(entry.bonus) || 0)),
      };
    })
    .slice(0, DAY_REPORT_LIMIT);
}

function normalizeFinance(raw, day, ledger) {
  const fresh = createFinance(day);
  if (!raw || typeof raw !== 'object') {
    if (!ledger.length) return fresh;
    return ledger.reduce((finance, entry) => {
      const amount = Math.abs(entry.amount);
      const income = entry.amount > 0;
      if (income) {
        finance.totalIncome += amount;
        finance.incomeByCategory[entry.category] = (finance.incomeByCategory[entry.category] || 0) + amount;
      } else {
        finance.totalExpense += amount;
        finance.expenseByCategory[entry.category] = (finance.expenseByCategory[entry.category] || 0) + amount;
      }
      if (entry.day === day) {
        if (income) finance.dayIncome += amount; else finance.dayExpense += amount;
      }
      return finance;
    }, fresh);
  }
  const safe = (value) => Math.max(0, Math.round(Number(value) || 0));
  fresh.totalIncome = safe(raw.totalIncome);
  fresh.totalExpense = safe(raw.totalExpense);
  fresh.day = Math.round(Number(raw.day) || day);
  fresh.dayIncome = fresh.day === day ? safe(raw.dayIncome) : 0;
  fresh.dayExpense = fresh.day === day ? safe(raw.dayExpense) : 0;
  const mergeCategories = (target, source) => {
    if (!source || typeof source !== 'object') return;
    Object.entries(source).forEach(([category, value]) => {
      if (typeof category === 'string' && category.trim()) {
        target[category] = safe(value);
      }
    });
  };
  mergeCategories(fresh.incomeByCategory, raw.incomeByCategory);
  mergeCategories(fresh.expenseByCategory, raw.expenseByCategory);
  return fresh;
}

function ensureFinanceDay() {
  if (!state.finance || typeof state.finance !== 'object') state.finance = createFinance(state.day);
  if (!Array.isArray(state.ledger)) state.ledger = [];
  if (state.finance.day !== state.day) {
    state.finance.day = state.day;
    state.finance.dayIncome = 0;
    state.finance.dayExpense = 0;
  }
}

export function recordTransaction(category, description, amount) {
  const value = Math.round(Number(amount) || 0);
  if (!value) return null;
  ensureFinanceDay();
  const finance = state.finance;
  const income = value > 0;
  const label = typeof category === 'string' && category.trim()
    ? category.trim().slice(0, 40)
    : income ? 'Pemasukan Lain' : 'Pengeluaran Lain';
  const entry = {
    at: Date.now(),
    day: state.day,
    time: formatGameClock(),
    category: label,
    description: String(description || label).slice(0, 90),
    amount: value,
  };
  state.ledger.unshift(entry);
  if (state.ledger.length > LEDGER_LIMIT) state.ledger.length = LEDGER_LIMIT;
  const absolute = Math.abs(value);
  if (income) {
    finance.totalIncome += absolute;
    finance.dayIncome += absolute;
    finance.incomeByCategory[label] = (finance.incomeByCategory[label] || 0) + absolute;
  } else {
    finance.totalExpense += absolute;
    finance.dayExpense += absolute;
    finance.expenseByCategory[label] = (finance.expenseByCategory[label] || 0) + absolute;
  }
  return entry;
}

export function financeSummary() {
  ensureFinanceDay();
  const finance = state.finance;
  return {
    day: state.day,
    dayOfWeekIndex: state.dayOfWeekIndex,
    dayName: weekdayName(),
    clock: formatGameClock(),
    clockLabel: gameClockLabel(),
    dayIncome: finance.dayIncome,
    dayExpense: finance.dayExpense,
    dayNet: finance.dayIncome - finance.dayExpense,
    totalIncome: finance.totalIncome,
    totalExpense: finance.totalExpense,
    totalNet: finance.totalIncome - finance.totalExpense,
    incomeByCategory: { ...finance.incomeByCategory },
    expenseByCategory: { ...finance.expenseByCategory },
    dayReports: (state.dayReports || []).map((report) => ({ ...report })),
    ledger: state.ledger.slice(0, LEDGER_LIMIT),
  };
}

export const state = loadGame();

function formatDurationLabel(ms) {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} menit`;
  return minutes > 0 ? `${hours} jam ${minutes} menit` : `${hours} jam`;
}

function offlineHourlyRate(gameState, station) {
  const tier = station.tier === 'vip' ? 'vip' : 'reguler';
  const configured = Number(gameState.pricing?.[tier]) || BASE_PRICES[tier];
  const perfBonus = Math.round(stationHardware(station).performanceScore * 7);
  let base = configured + perfBonus + (station.caseFan ? 350 : 0);
  if (station.customRig) base = Math.round(base * (station.tier === 'vip' ? 2 : 1.25));
  return base;
}

function offlineWatts(gameState) {
  let watts = 110;
  gameState.stations.forEach((station) => {
    if (!station.owned || !station.hasPC) return;
    watts += 60 + stationHardware(station).wattage + (station.caseFan ? 12 : 0);
  });
  const decorOn = (key) => Boolean(gameState.upgrades?.[key]) && !gameState.decorOff?.[key];
  if (decorOn('ac')) watts += 420;
  if (decorOn('fan')) watts += 55;
  if (decorOn('neon')) watts += 70;
  if (decorOn('snack')) watts += 175;
  if (gameState.router?.owned) watts += 18;
  return watts;
}

function offlineDailyWages(gameState) {
  return STAFF_TYPES.reduce((sum, type) => {
    const count = Math.max(0, Math.round(Number(gameState.staff?.[type.id]) || 0));
    return sum + count * type.wage;
  }, 0);
}

/* Career-only offline accrual: ~20% passive rate, capped at 4h, no chaos penalties, net >= 0. */
function simulateOffline(merged, elapsedMs, now) {
  const creditedMs = Math.min(elapsedMs, OFFLINE_MAX_MS);
  const hours = creditedMs / 3600000;
  const active = merged.stations.filter((station) => station.owned && station.hasPC);
  const brokenBooths = active.filter((station) => Array.isArray(station.faults) && station.faults.length).length;
  const kasir = Math.max(0, Math.round(Number(merged.staff?.kasir) || 0));
  const operator = Math.max(0, Math.round(Number(merged.staff?.operator) || 0));
  const grossHourly = active.reduce((sum, station) => sum + offlineHourlyRate(merged, station), 0);
  // Kasir retains more billing; Operator keeps booths efficient even when some PCs are faulted.
  const kasirBoost = 1 + Math.min(3, kasir) * 0.08;
  const efficiency = Math.max(0.5, Math.min(1.15, 1 - brokenBooths * 0.08 + Math.min(3, operator) * 0.05));
  const revenue = Math.round(grossHourly * hours * OFFLINE_PASSIVE_RATE * kasirBoost * efficiency);
  const electricity = Math.round((offlineWatts(merged) / 1000) * hours * ELECTRICITY_TARIFF * 0.5);
  const wages = Math.round(offlineDailyWages(merged) * (hours / OPERATING_HOURS));
  const totalExpenses = electricity + wages;
  const net = Math.max(0, Math.round(revenue - totalExpenses));
  const report = {
    at: now,
    awayMs: elapsedMs,
    creditedMs,
    capped: elapsedMs > OFFLINE_MAX_MS,
    hours: Math.round(hours * 100) / 100,
    awayLabel: formatDurationLabel(elapsedMs),
    creditedLabel: formatDurationLabel(creditedMs),
    activePcs: active.length,
    kasirBoostPct: Math.round((kasirBoost - 1) * 100),
    operatorEfficiencyPct: Math.round(efficiency * 100),
    revenue,
    expenses: { total: totalExpenses, electricity, wages },
    net,
  };
  if (net > 0) {
    merged.cash = Math.max(0, (Number(merged.cash) || 0) + net);
    merged.totalEarned = (Number(merged.totalEarned) || 0) + net;
    const entry = {
      at: now,
      day: merged.day,
      time: formatGameClock(merged.gameTimeMinutes),
      category: 'Billing Sewa PC',
      description: `Pendapatan pasif offline · ${report.creditedLabel}`,
      amount: net,
    };
    merged.ledger = [entry, ...(Array.isArray(merged.ledger) ? merged.ledger : [])].slice(0, LEDGER_LIMIT);
    if (merged.finance && typeof merged.finance === 'object') {
      merged.finance.totalIncome += net;
      merged.finance.dayIncome += net;
      merged.finance.incomeByCategory['Billing Sewa PC'] =
        (merged.finance.incomeByCategory['Billing Sewa PC'] || 0) + net;
    }
  }
  return report;
}

function normalizeStaff(raw, fresh) {
  const next = { ...fresh };
  if (!raw || typeof raw !== 'object') return next;
  const numeric = Object.keys(fresh).some((role) => typeof raw[role] === 'number');
  if (numeric) {
    Object.keys(fresh).forEach((role) => {
      next[role] = Math.max(0, Math.min(20, Math.round(Number(raw[role]) || 0)));
    });
    return next;
  }
  // Legacy v3 saves stored one hire per role as booleans.
  if (raw.operator) next.kasir += 1;
  if (raw.technician) next.operator += 1;
  if (raw.senior) next.operator += 2;
  return next;
}

export function hasSavedGame(mode = gameMode) {
  try {
    const raw = localStorage.getItem(getSaveKey(mode));
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.version === SAVE_VERSION);
  } catch {
    return false;
  }
}

function loadGame(mode = gameMode) {
  try {
    const raw = localStorage.getItem(getSaveKey(mode));
    if (!raw) return defaultState(mode);
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SAVE_VERSION) return defaultState(mode);
    const fresh = defaultState(mode);
    const merged = { ...fresh, ...parsed };
    merged.gameMode = mode;
    merged.returningGuests = Array.isArray(parsed.returningGuests) ? parsed.returningGuests.slice(-24) : [];
    merged.router = { ...fresh.router, ...(parsed.router || {}) };
    merged.upgrades = { ...fresh.upgrades, ...(parsed.upgrades || {}) };
    merged.inventory = { ...fresh.inventory, ...(parsed.inventory || {}) };
    merged.pricing = { ...fresh.pricing, ...(parsed.pricing || {}) };
    merged.staff = normalizeStaff(parsed.staff, fresh.staff);
    merged.decorOff = { ...fresh.decorOff, ...(parsed.decorOff || {}) };
    merged.expansions = { ...fresh.expansions, ...(parsed.expansions || {}) };
    merged.tournament = { ...fresh.tournament };
    merged.alerts = Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 12) : [];
    merged.day = Math.max(1, Math.round(Number(parsed.day) || fresh.day));
    const savedWeekday = Math.round(Number(parsed.dayOfWeekIndex));
    merged.dayOfWeekIndex = Number.isFinite(savedWeekday) && savedWeekday >= 0 && savedWeekday <= 6
      ? savedWeekday
      : (merged.day - 1) % 7;
    const savedMinutes = Number(parsed.gameTimeMinutes);
    merged.gameTimeMinutes = Number.isFinite(savedMinutes) && savedMinutes >= 0 && savedMinutes < MINUTES_PER_DAY
      ? Math.round(savedMinutes)
      : DAY_START_MINUTES;
    merged.ledger = normalizeLedger(parsed.ledger);
    merged.dayReports = normalizeDayReports(parsed.dayReports);
    merged.finance = normalizeFinance(parsed.finance, merged.day, merged.ledger);
    const validWatts = POWER_STEPS.some((step) => step.watts === Number(parsed.maxPowerWatts));
    merged.maxPowerWatts = validWatts ? Number(parsed.maxPowerWatts) : POWER_BASE_WATTS;
    merged.powerTripped = false;
    merged.warnetName = typeof parsed.warnetName === 'string' && parsed.warnetName.trim()
      ? parsed.warnetName.trim().slice(0, 18) : fresh.warnetName;
    merged.stations = fresh.stations.map((station) => {
      const saved = Array.isArray(parsed.stations)
        ? parsed.stations.find((entry) => entry.id === station.id)
        : null;
      if (!saved) return station;
      const next = { ...station, ...saved };
      next.owned = Boolean(saved.owned);
      next.hasPC = next.owned && Boolean(saved.hasPC);
      next.faults = Array.isArray(saved.faults) ? saved.faults : [];
      next.minutes = Number(saved.minutes) || 0;
      next.income = Number(saved.income) || 0;
      next.condition = Number(saved.condition) || 0;
      next.dirt = Math.max(0, Math.min(100, Number(saved.dirt) || 0));
      if (!next.hasPC) {
        next.customer = null;
        next.faults = [];
        next.minutes = 0;
        next.income = 0;
      }
      return next;
    });
    merged.stations.forEach((station) => {
      if (!station.expansion || merged.expansions[station.expansion]) return;
      station.owned = false;
      station.hasPC = false;
      station.customer = null;
      station.faults = [];
      station.minutes = 0;
      station.income = 0;
    });
    merged.buildOrders = (Array.isArray(parsed.buildOrders) && parsed.buildOrders.length
      ? parsed.buildOrders : fresh.buildOrders)
      .map((order) => ({ ...order, payout: buildPayoutFor(order) }));
    merged.activeOrderId = null;
    const idleFor = Date.now() - (Number(parsed.savedAt) || 0);
    if (idleFor > 15 * 60 * 1000) {
      merged.stations.forEach((station) => {
        if (station.customer) {
          station.customer = null;
          station.minutes = 0;
        }
      });
      if (merged.router.owned) merged.router.online = true;
    }
    const now = Date.now();
    const lastActive = Number(parsed.lastActiveTimestamp ?? parsed.savedAt);
    merged.lastActiveTimestamp = Number.isFinite(lastActive) && lastActive > 0 ? lastActive : now;
    merged.offlineReport = null;
    if (mode === 'career') {
      const elapsed = now - merged.lastActiveTimestamp;
      if (elapsed >= OFFLINE_MIN_MS) {
        merged.offlineReport = simulateOffline(merged, elapsed, now);
      }
    }
    merged.lastActiveTimestamp = now;
    merged.savedAt = now;
    return merged;
  } catch (error) {
    console.warn('Save tidak bisa dimuat, mulai baru.', error);
    return defaultState(mode);
  }
}

export function saveGame() {
  try {
    state.savedAt = Date.now();
    if (gameMode === 'career') state.lastActiveTimestamp = Date.now();
    state.gameMode = gameMode;
    localStorage.setItem(getSaveKey(), JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn('Save gagal disimpan.', error);
    return false;
  }
}

// Manual saves are independent of the autosave and scoped to the active mode.
function checkpointKey(slot) {
  if (![1, 2, 3, 'undo'].includes(slot)) throw new Error('Invalid slot');
  return getSaveKey() + ':checkpoint:' + slot;
}

export function readCheckpoint(slot) {
  const raw = localStorage.getItem(checkpointKey(slot));
  if (!raw) return null;
  const save = JSON.parse(raw);
  if (save?.version !== SAVE_VERSION || save.gameMode !== gameMode ||
      !Array.isArray(save.stations) || !Number.isFinite(save.cash) || !Number.isFinite(save.day)) {
    throw new Error('Invalid checkpoint');
  }
  return save;
}

export function writeCheckpoint(slot) {
  const now = Date.now();
  const snapshot = { ...state, gameMode, activeOrderId: null, offlineReport: null,
    savedAt: now, lastActiveTimestamp: now };
  localStorage.setItem(checkpointKey(slot), JSON.stringify(snapshot));
}

export function restoreCheckpoint(slot) {
  const save = readCheckpoint(slot);
  if (!save) throw new Error('Empty slot');
  // Refresh both clocks so the restored session does not earn offline income.
  save.savedAt = save.lastActiveTimestamp = Date.now();
  const current = JSON.stringify({ ...state, gameMode, savedAt: Date.now(), activeOrderId: null });
  const previous = localStorage.getItem(checkpointKey('undo'));
  localStorage.setItem(checkpointKey('undo'), current);
  try {
    localStorage.setItem(getSaveKey(), JSON.stringify(save));
  } catch (error) {
    if (previous) localStorage.setItem(checkpointKey('undo'), previous);
    else localStorage.removeItem(checkpointKey('undo'));
    throw error;
  }
}

export function switchGameMode(nextMode) {
  const mode = nextMode === 'sandbox' ? 'sandbox' : 'career';
  if (mode === gameMode) return { ok: true, mode, changed: false };
  saveGame();
  gameMode = mode;
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* storage may be blocked */ }
  const loaded = loadGame(mode);
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, loaded);
  saveGame();
  return { ok: true, mode, changed: true };
}

export function resetGame() {
  try { localStorage.removeItem(getSaveKey()); } catch { /* storage may be blocked */ }
  const fresh = defaultState();
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, fresh);
  saveGame();
}

export function formatRupiah(value) {
  const rounded = Math.max(0, Math.round(value));
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

/* Calendar + clock helpers shared by the HUD, 2.5D lighting, and spawn pacing. */
export function weekdayName(index = state.dayOfWeekIndex) {
  return WEEKDAYS[Math.max(0, Math.min(6, Math.round(Number(index) || 0)))];
}

export function gameHour() {
  const minutes = Number(state.gameTimeMinutes);
  return Math.floor((Number.isFinite(minutes) ? Math.max(0, minutes) : DAY_START_MINUTES) / 60) % 24;
}

export function formatGameClock(minutes = state.gameTimeMinutes) {
  const safe = Number.isFinite(Number(minutes)) ? Number(minutes) : DAY_START_MINUTES;
  const total = Math.round(((safe % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  const hour = Math.floor(total / 60) % 24;
  const minute = total % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function gameClockLabel() {
  return `Hari ${Math.max(1, Math.round(Number(state.day) || 1))} • ${weekdayName()} • ${formatGameClock()}`;
}

/* Weekday routine vs. weekend nightlife: drives spawn rate, session length, and rowdy risk. */
const TRAFFIC_KEYS = [
  { h: 0, base: 0.6, weekend: 1.42 },
  { h: 5, base: 0.55, weekend: 1.32 },
  { h: 7.5, base: 0.85, weekend: 1.22 },
  { h: 10, base: 1, weekend: 1.26 },
  { h: 15, base: 1.08, weekend: 1.3 },
  { h: 19, base: 1.12, weekend: 1.36 },
  { h: 22, base: 0.85, weekend: 1.5 },
  { h: 24, base: 0.6, weekend: 1.42 },
];

const smoothstep = (t) => t * t * (3 - 2 * t);

function sampleTraffic(hour) {
  let index = 0;
  while (index < TRAFFIC_KEYS.length - 2 && hour >= TRAFFIC_KEYS[index + 1].h) index += 1;
  const from = TRAFFIC_KEYS[index];
  const to = TRAFFIC_KEYS[index + 1];
  const raw = clampNumber((hour - from.h) / Math.max(0.001, to.h - from.h), 0, 1);
  const t = smoothstep(raw);
  return {
    base: from.base + (to.base - from.base) * t,
    weekend: from.weekend + (to.weekend - from.weekend) * t,
  };
}

/* Friday night ramps into weekend pacing instead of snapping at 18:00. */
function weekendness(index, hour) {
  if (index >= 5) return 1;
  if (index === 4) return smoothstep(clampNumber((hour - 16) / 4, 0, 1));
  return 0;
}

export function trafficFactor() {
  const index = Math.round(Number(state.dayOfWeekIndex) || 0);
  const hour = Math.min(24, (Number(state.gameTimeMinutes) || 0) / 60);
  const sample = sampleTraffic(hour);
  const mix = weekendness(index, hour);
  return Math.round((sample.base + (sample.weekend - sample.base) * mix) * 100) / 100;
}

export function rowdyRisk() {
  return Math.round((1 + Math.max(0, trafficFactor() - 1) * 0.55) * 100) / 100;
}

export function trafficInfo() {
  const factor = trafficFactor();
  if (factor < 0.75) return { label: 'Sepi', tone: 'quiet' };
  if (factor < 1.1) return { label: 'Lancar', tone: 'normal' };
  if (factor < 1.3) return { label: 'Ramai', tone: 'busy' };
  return { label: 'Padat', tone: 'peak' };
}

export function timeOfDay() {
  const hour = gameHour();
  if (hour >= 4 && hour < 10) return { label: 'Pagi', icon: '🌅' };
  if (hour >= 10 && hour < 16) return { label: 'Siang', icon: '☀️' };
  if (hour >= 16 && hour < 19) return { label: 'Sore', icon: '🌇' };
  return { label: 'Malam', icon: '🌙' };
}

/* Cost preview for the 23:45 heads-up and the day-close recap. */
export function projectedDailyCost() {
  return dailyElectricityBill() + dailyWages();
}

export function addCash(value, meta = null) {
  const delta = Math.round(Number(value) || 0);
  if (!delta) return 0;
  const before = state.cash;
  state.cash = Math.max(0, state.cash + delta);
  const actual = Math.round(state.cash - before);
  if (actual > 0) state.totalEarned += actual;
  if (actual) {
    recordTransaction(
      meta?.category || (actual > 0 ? 'Pemasukan Lain' : 'Pengeluaran Lain'),
      meta?.description || 'Transaksi kas',
      actual,
    );
  }
  return actual;
}

export function spendCash(value, meta = null) {
  const amount = Math.round(Number(value) || 0);
  if (amount <= 0 || state.cash < amount) return false;
  state.cash -= amount;
  recordTransaction(
    meta?.category || 'Pengeluaran Lain',
    meta?.description || 'Transaksi kas',
    -amount,
  );
  return true;
}

export function stationIsActive(station) {
  return Boolean(station?.owned && station.hasPC);
}

export function hourlyRate(station) {
  const tier = station.tier === 'vip' ? 'vip' : 'reguler';
  const configured = Number(state.pricing?.[tier]) || BASE_PRICES[tier];
  const perfBonus = Math.round(stationHardware(station).performanceScore * 7);
  let base = configured + perfBonus + (station.caseFan ? 350 : 0);
  if (station.customRig) base = Math.round(base * (station.tier === 'vip' ? 2 : 1.25));
  return base;
}

export function decorVisible(key) {
  return Boolean(state.upgrades[key]) && !state.decorOff?.[key];
}

/* Live electrical load, in watts. Kept deliberately flat so the HUD stays cheap. */
export function currentWatts() {
  let watts = 110; // kasir, lampu dasar, monitor standby
  state.stations.forEach((station) => {
    if (!stationIsActive(station)) return;
    watts += 60 + stationHardware(station).wattage;
    if (station.caseFan) watts += 12;
  });
  if (decorVisible('ac')) watts += 420;
  if (decorVisible('fan')) watts += 55;
  if (decorVisible('neon')) watts += 70;
  if (decorVisible('snack')) watts += 175;
  if (state.router.owned) watts += 18;
  if (state.tournament?.active) watts += state.stations.filter(stationIsActive).length * 45;
  return watts;
}

export function dailyElectricityBill() {
  return Math.round((currentWatts() / 1000) * OPERATING_HOURS * ELECTRICITY_TARIFF);
}

export function nextPowerStep() {
  const index = POWER_STEPS.findIndex((step) => step.watts === state.maxPowerWatts);
  return POWER_STEPS[index + 1] || null;
}

export function tripPower() {
  if (state.powerTripped) return false;
  state.powerTripped = true;
  saveGame();
  return true;
}

export function restorePower() {
  if (!state.powerTripped) return false;
  state.powerTripped = false;
  saveGame();
  return true;
}

/* 1 = fair price for the hardware, below 1 = overpriced. */
export function priceFairness(station) {
  const tier = station.tier === 'vip' ? 'vip' : 'reguler';
  const fairCeiling = station.customRig ? (station.tier === 'vip' ? 2 : 1.25) : 1;
  const ratio = hourlyRate(station) / (BASE_PRICES[tier] * fairCeiling);
  return clampNumber(1.2 - Math.max(0, ratio - 1) * 0.45, 0.25, 1.2);
}

/* Customer traffic multiplier: cheap booths pull more people, overpriced booths scare them off. */
export function demandFactor() {
  const active = state.stations.filter(stationIsActive);
  if (!active.length) return 1;
  const score = active.reduce((sum, station) => {
    const tier = station.tier === 'vip' ? 'vip' : 'reguler';
    const fairCeiling = station.customRig ? (station.tier === 'vip' ? 2 : 1.25) : 1;
    const ratio = hourlyRate(station) / (BASE_PRICES[tier] * fairCeiling);
    return sum + clampNumber(1.6 - ratio * 0.6, 0.25, 1.5);
  }, 0) / active.length;
  const rigBonus = active.some((station) => station.customRig) ? 1.08 : 1;
  return clampNumber(score * rigBonus, 0.25, 1.6);
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function comfortRating() {
  const score = ['ac', 'fan', 'rug', 'poster', 'neon'].filter(decorVisible).length;
  return 1 + score * 0.35;
}

/* Active PCs heat the room; AC and fans fight back. Drives happiness decay in the 2D sim. */
export function roomTemperature() {
  const heat = state.stations
    .filter(stationIsActive)
    .reduce((sum, station) => sum + stationHardware(station).heatOutput, 0);
  let temp = 26.6 + heat / 260;
  if (decorVisible('ac')) temp -= 5.4;
  if (decorVisible('fan')) temp -= 1.7;
  if (state.expansions?.floor2) temp -= 0.6;
  if (state.tournament?.active) temp += 1.4;
  return Math.round(clampNumber(temp, 17, 40) * 10) / 10;
}

export function stationHasFreeBooth() {
  return state.stations.find((station) => stationIsActive(station) && !station.customer && station.faults.length === 0);
}

const CUSTOMER_TYPES = {
  loyal: {
    label: 'Langganan', icon: '⭐', color: '#995416', session: 1.25,
    hint: 'Kembali ke bilik favorit. Tip ekstra 15% jika kebahagiaan di atas 80%.',
  },
  student: {
    label: 'Pelajar', icon: '📚', color: '#2766a2', session: .75,
    hint: 'Mengerjakan tugas sebentar dan lebih suka bilik reguler.',
  },
  esports: {
    label: 'Pro Player', icon: '🏆', color: '#893470', session: 1.5,
    hint: 'Latihan panjang. Memilih bilik VIP atau Rig Custom jika tersedia.',
  },
  regular: {
    label: 'Reguler', icon: '🎮', color: '#236e61', session: 1,
    hint: 'Main santai. Layani pesanan agar pelanggan tetap senang.',
  },
  youtuber: {
    label: 'YouTuber', icon: '🎥', color: '#b83842', session: 1.15,
    hint: 'Merekam video. Kerusakan PC bikin cepat kecewa. Bonus 0,08 reputasi jika kebahagiaan di atas 80%.',
  },
  streamer: {
    label: 'Streamer', icon: '🎙️', color: '#7041b8', session: 1.35,
    hint: 'Siaran langsung. Jaga Wi-Fi tetap stabil. Tip ekstra 20% dari sewa jika kebahagiaan di atas 80%.',
  },
};

// Customers in older saves have no type.
export function customerProfile(customer) {
  return Object.hasOwn(CUSTOMER_TYPES, customer?.type) ? CUSTOMER_TYPES[customer.type] : CUSTOMER_TYPES.regular;
}

export function makeCustomer() {
  const roll = Math.random();
  const available = state.returningGuests.filter(guest => !state.stations.some(s => s.customer?.name === guest.name));
  const guest = roll >= .8 && available.length ? randPick(available) : null;
  const type = guest ? 'loyal' : roll < .2 ? 'youtuber' : roll < .4 ? 'streamer'
    : roll < .6 ? 'regular' : roll < .7 ? 'student' : roll < .8 ? 'esports' : 'regular';
  const profile = CUSTOMER_TYPES[type];
  const female = Math.random() < 0.3;
  const gender = female ? 'female' : 'male';
  const looks = makeCustomerLook(gender);
  if (type !== 'regular') {
    looks.shirt = profile.color;
    looks.accessory = type === 'student' ? 'glasses' : 'headset';
  }
  const name = randPick(female ? FEMALE_NAMES : MALE_NAMES);
  const chairBonus = decorVisible('chairs') ? 22 : 0;
  const sessionBoost = trafficFactor() >= 1.3 ? 1.2 : 1;
  const duration = Math.round((75 + Math.floor(Math.random() * 85) + chairBonus) * sessionBoost * profile.session);
  return {
    type,
    name,
    ...looks,
    ...(guest || {}),
    visits: (guest?.visits || 0) + 1,
    happiness: 100,
    patience: 100,
    elapsed: 0,
    duration,
    order: null,
    orderTimer: 10 + Math.random() * 20,
    spent: 0,
    arrivedAt: Date.now(),
  };
}

export function seatCustomer(station, customer = makeCustomer()) {
  if (!stationIsActive(station)) return null;
  station.customer = customer;
  station.minutes = 0;
  station.income = 0;
  station.totalPaid = 0;
  customer.happiness = 100;
  state.customersServed += 1;
  saveGame();
  return customer;
}

export function leaveStation(station, mood = 'happy') {
  const customer = station.customer;
  if (!customer) return;
  station.customer = null;
  station.minutes = 0;
  station.income = 0;
  if (mood === 'happy') {
    state.reputation = Math.min(5, state.reputation + 0.012);
  } else {
    state.reputation = Math.max(1, state.reputation - 0.06);
  }
}

function faultFee(station, base) {
  const tier = stationHardwareTier(station);
  const multiplier = tier === 'high' ? 1.8 : tier === 'mid' ? 1.4 : 1;
  return Math.round(base * multiplier);
}

function makeFault(type, station) {
  const template = FAULT_TYPES[type];
  if (!template) return null;
  return {
    type,
    label: template.label,
    icon: template.icon,
    fee: faultFee(station, template.fee),
    software: Boolean(template.software),
    startedAt: Date.now(),
  };
}

export function rollFault(station) {
  if (!stationIsActive(station) || station.faults.length || !station.customer) return null;
  const hardwarePool = ['dust', 'dust', 'cable', 'paste', 'bsod'];
  if (station.tier === 'vip' || Math.random() < 0.35) hardwarePool.push('psu', 'ram');
  const softwarePool = ['driver', 'malware', 'boot', 'bloat'];
  const softwareJob = Math.random() < 0.45;
  const pool = softwareJob ? softwarePool : hardwarePool;
  const type = pool[Math.floor(Math.random() * pool.length)];
  const fault = makeFault(type, station);
  station.faults.push(fault);
  // Hybrid jobs mix one software task into a hardware fault (or vice versa).
  if (Math.random() < 0.35) {
    const secondaryPool = softwareJob ? hardwarePool : softwarePool;
    const secondaryType = secondaryPool[Math.floor(Math.random() * secondaryPool.length)];
    if (secondaryType !== type && !station.faults.some((entry) => entry.type === secondaryType)) {
      station.faults.push(makeFault(secondaryType, station));
    }
  }
  if (fault.type !== 'dust') station.customer.happiness = Math.max(5, station.customer.happiness - 8);
  return fault;
}

export function repairStation(stationId, faultType = null) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station) return null;
  const target = faultType
    ? station.faults.find((fault) => fault.type === faultType)
    : null;
  if (faultType && !target) return null;
  const fee = target ? target.fee : station.faults.reduce((sum, fault) => sum + fault.fee, 0);
  station.faults = faultType
    ? station.faults.filter((fault) => fault.type !== faultType)
    : [];
  station.condition = Math.min(100, station.condition + 12);
  state.repairsDone += 1;
  return { station, fee: fee || 120000 };
}

export function upgradeCondition(stationId) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !station.hasPC) return false;
  station.condition = Math.min(100, station.condition + 22);
  if (station.customer) station.customer.happiness = Math.min(100, station.customer.happiness + 10);
  return true;
}

export function buyFurnitureItem(itemId) {
  const item = FURNITURE_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, message: 'Furniture tidak ditemukan.' };
  if (item.kind === 'booth') {
    const station = state.stations.find((entry) => entry.id === item.stationId);
    if (!station) return { ok: false, message: 'Bilik tidak ditemukan.' };
    if (item.expansion && !state.expansions[item.expansion]) {
      return {
        ok: false,
        message: item.expansion === 'floor2'
          ? 'Bangun Lantai 2 dulu sebelum membeli bilik esports.'
          : 'Akuisisi Ruko Sebelah dulu sebelum membeli bilik tambahan.',
      };
    }
    if (station.owned) return { ok: false, message: 'Meja & kursi bilik ini sudah terpasang.' };
    if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk meja & kursi.' };
    spendCash(item.price, { category: 'Pengeluaran Lain', description: item.name });
    station.owned = true;
    station.condition = Math.max(station.condition, 70);
    saveGame();
    return { ok: true, message: `${item.name} siap. Sekarang pasang PC-nya!` };
  }
  if (item.special === 'power') {
    const next = nextPowerStep();
    if (!next) return { ok: false, message: 'Daya listrik sudah maksimal 5500W.' };
    if (state.cash < next.price) return { ok: false, message: 'Uang belum cukup untuk upgrade daya PLN.' };
    spendCash(next.price, { category: 'Pengeluaran Lain', description: `Daya PLN ${next.watts}W` });
    state.maxPowerWatts = next.watts;
    state.powerTripped = false;
    saveGame();
    return { ok: true, message: `Daya PLN naik ke ${next.watts}W. MCB lebih tahan beban!` };
  }
  if (item.special === 'router') {
    if (state.router.owned) return { ok: false, message: 'Router Wi-Fi sudah terpasang.' };
    if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk router.' };
    spendCash(item.price, { category: 'Pengeluaran Lain', description: item.name });
    state.router.owned = true;
    state.router.online = true;
    saveGame();
    return { ok: true, message: 'Router Wi-Fi aktif. Pelanggan online bisa datang!' };
  }
  if (item.special === 'expansion') {
    const key = item.expansion;
    if (state.expansions[key]) return { ok: false, message: 'Ekspansi ini sudah selesai dibangun.' };
    if (key === 'floor2' && !state.expansions.side) {
      return { ok: false, message: 'Akuisisi Ruko Sebelah dulu, baru bangun lantai 2.' };
    }
    if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk ekspansi ruko.' };
    spendCash(item.price, { category: 'Pengeluaran Lain', description: item.name });
    state.expansions[key] = true;
    saveGame();
    return {
      ok: true,
      message: key === 'side'
        ? '🏬 Ruko sebelah jadi! 4 bilik baru dan sofa tunggu siap dipakai.'
        : '🏗️ Lantai 2 berdiri! 6 bilik VIP esports siap diisi.',
    };
  }
  const upgradeKey = item.upgrade || item.id;
  if (state.upgrades[upgradeKey]) return { ok: false, message: 'Furniture ini sudah terpasang.' };
  if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk furniture ini.' };
  spendCash(item.price, { category: 'Pengeluaran Lain', description: item.name });
  state.upgrades[upgradeKey] = true;
  saveGame();
  return { ok: true, message: `${item.name} terpasang. Ruko makin nyaman!` };
}

export function installBoothPC(stationId) {
  const station = state.stations.find((entry) => entry.id === stationId);
  if (!station) return { ok: false, message: 'Bilik tidak ditemukan.' };
  if (station.expansion && !state.expansions[station.expansion]) {
    return { ok: false, message: 'Bilik ini butuh ekspansi ruko dulu.' };
  }
  if (!station.owned) return { ok: false, message: 'Beli meja & kursi bilik dulu.' };
  if (station.hasPC) return { ok: false, message: 'PC sudah terpasang di bilik ini.' };
  const price = station.pcPrice || 900000;
  if (state.cash < price) return { ok: false, message: 'Uang belum cukup untuk merakit PC bilik.' };
  spendCash(price, { category: 'Pengeluaran Lain', description: `Rakit PC ${station.name}` });
  station.hasPC = true;
  station.condition = Math.max(82, station.condition || 0);
  saveGame();
  return { ok: true, message: `${station.name} siap! PC aktif dan bisa disewakan.` };
}

export function installCustomRig(stationId) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !station.hasPC || station.tier !== 'vip' || station.customRig) return false;
  if (state.inventory.customRig <= 0) return false;
  state.inventory.customRig -= 1;
  station.customRig = true;
  station.condition = Math.min(100, station.condition + 10);
  saveGame();
  return true;
}

export function installCaseFan(stationId) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !station.hasPC || station.caseFan || (state.inventory.caseFan || 0) <= 0) return false;
  state.inventory.caseFan -= 1;
  station.caseFan = true;
  station.condition = Math.min(100, station.condition + 25);
  saveGame();
  return true;
}

export function setStationTier(stationId, tier) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !station.owned) return { ok: false, message: 'Beli meja & kursi bilik dulu.' };
  if (station.floor === 2) return { ok: false, message: 'Bilik lantai 2 khusus VIP esports.' };
  const nextTier = tier === 'vip' ? 'vip' : 'standard';
  if (station.tier === nextTier) return { ok: false, message: 'Bilik sudah bertipe itu.' };
  station.tier = nextTier;
  station.name = `Bilik ${nextTier === 'vip' ? 'VIP' : 'Reguler'} ${station.slot}`;
  saveGame();
  return { ok: true, message: `${station.name} siap dipakai.` };
}

export function toggleStationRig(stationId) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !station.hasPC) return { ok: false, message: 'Pasang PC dulu di bilik ini.' };
  if (station.customRig) {
    station.customRig = false;
    state.inventory.customRig = (state.inventory.customRig || 0) + 1;
    saveGame();
    return { ok: true, message: `Rig custom ${station.name} dilepas ke stok.` };
  }
  if ((state.inventory.customRig || 0) > 0) {
    state.inventory.customRig -= 1;
  } else {
    const donor = state.stations.find((s) => s.id !== station.id && s.customRig);
    if (!donor) return { ok: false, message: 'Belum punya Rig Custom. Beli dulu di Toko.' };
    donor.customRig = false;
  }
  station.customRig = true;
  station.condition = Math.min(100, station.condition + 10);
  saveGame();
  return { ok: true, message: `${station.name} kini memakai Rig Custom.` };
}

export function toggleDecor(key) {
  if (!DECOR_KEYS.includes(key) || !state.upgrades[key]) {
    return { ok: false, message: 'Beli dekorasi ini dulu di Toko Furnitur.' };
  }
  state.decorOff = state.decorOff || {};
  state.decorOff[key] = !state.decorOff[key];
  saveGame();
  return {
    ok: true,
    message: state.decorOff[key] ? 'Dekorasi disembunyikan.' : 'Dekorasi ditampilkan lagi.',
  };
}

export function staffCount(role) {
  return Math.max(0, Math.round(Number(state.staff?.[role]) || 0));
}

export function dailyWages() {
  return STAFF_TYPES.reduce((sum, type) => sum + staffCount(type.id) * type.wage, 0);
}

export function hireStaff(staffId) {
  const type = STAFF_TYPES.find((entry) => entry.id === staffId);
  if (!type) return { ok: false, message: 'Karyawan tidak ditemukan.' };
  if (state.cash < type.fee) return { ok: false, message: 'Uang belum cukup untuk biaya rekrut.' };
  spendCash(type.fee, { category: 'Pengeluaran Lain', description: `Rekrut ${type.name}` });
  state.staff[staffId] = staffCount(staffId) + 1;
  saveGame();
  return {
    ok: true,
    message: `${type.name} #${state.staff[staffId]} bergabung. Gaji ${formatRupiah(type.wage)}/hari per orang.`,
  };
}

export function fireStaff(staffId) {
  const type = STAFF_TYPES.find((entry) => entry.id === staffId);
  if (!type || staffCount(staffId) <= 0) return { ok: false, message: 'Karyawan ini belum bekerja.' };
  state.staff[staffId] = staffCount(staffId) - 1;
  saveGame();
  return { ok: true, message: `Satu ${type.name} berhenti bekerja.` };
}

export function buyShopItem(itemId) {
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, message: 'Barang tidak ditemukan.' };
  if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup. Servis atau tarik pelanggan dulu!' };
  if (!item.repeat && state.upgrades[itemId]) return { ok: false, message: 'Upgrade ini sudah terpasang.' };
  spendCash(item.price, {
    category: item.kind === 'hardware' ? 'Belanja Sparepart' : 'Pengeluaran Lain',
    description: item.name,
  });
  if (state.upgrades[itemId] !== undefined) {
    state.upgrades[itemId] = true;
  } else if (itemId === 'customRig') {
    state.inventory.customRig += 1;
  } else if (itemId === 'caseFan') {
    state.inventory.caseFan = (state.inventory.caseFan || 0) + 1;
  } else if (item.kind === 'hardware') {
    state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
  }
  saveGame();
  return { ok: true, message: `${item.name} berhasil dibeli!` };
}

export function buyHardwarePart(partId) {
  const part = HARDWARE_ITEMS.find((entry) => entry.id === partId);
  if (!part) return { ok: false, message: 'Sparepart tidak ditemukan.' };
  if (state.cash < part.price) return { ok: false, message: 'Kas belum cukup untuk sparepart ini.' };
  spendCash(part.price, { category: 'Belanja Sparepart', description: part.name });
  state.inventory[part.id] = (state.inventory[part.id] || 0) + 1;
  saveGame();
  return { ok: true, message: `${part.name} masuk inventaris.` };
}

export function logAlert(text, tone = 'warn') {
  state.alerts = Array.isArray(state.alerts) ? state.alerts : [];
  state.alerts.unshift({ text, tone, at: Date.now() });
  state.alerts = state.alerts.slice(0, 12);
}

export function ensureBuildOrders() {
  const available = state.buildOrders.filter((order) => !order.done);
  while (available.length < 3) {
    const template = BUILD_TEMPLATES[orderCounter % BUILD_TEMPLATES.length];
    orderCounter += 1;
    available.push({
      ...template,
      id: `order_${Date.now()}_${orderCounter}`,
      customer: CUSTOMER_NAMES[(orderCounter * 3) % CUSTOMER_NAMES.length],
      payout: buildPayoutFor(template),
    });
  }
  state.buildOrders = available;
  return available;
}

export function completeBuildOrder(orderId, quality = 1) {
  const index = state.buildOrders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;
  const order = state.buildOrders[index];
  const qualityFactor = Math.max(0.6, Math.min(1.2, quality));
  const parts = buildPartsCost(order);
  const labor = Math.min(Math.round(order.budget * 1e6) - parts, Math.round(buildLaborCost(order) * qualityFactor));
  const payout = parts + labor;
  addCash(parts, { category: 'Pemasukan Lain', description: `Reimbursement sparepart · ${order.title}` });
  addCash(labor, { category: 'Jasa Servis PC', description: `Upah rakit · ${order.title}` });
  state.reputation = Math.min(5, state.reputation + order.rep);
  state.buildsDone += 1;
  state.activeOrderId = null;
  state.buildOrders.splice(index, 1);
  ensureBuildOrders();
  saveGame();
  return { order, payout, parts, labor };
}

export function acceptBuildOrder(orderId, config) {
  const order = state.buildOrders.find((entry) => entry.id === orderId);
  if (!order) return null;
  const tier = orderHardwareTier(order);
  const selection = config || order.config || Object.fromEntries(BUILD_CATS.map(cat => [cat, tier]));
  if (buildError({ ...order, config: selection })) return null;
  order.config = { ...selection };
  order.payout = buildPayoutFor(order);
  state.activeOrderId = order.id;
  return order;
}

export function cancelActiveOrder() {
  state.activeOrderId = null;
}

export function settleCustomer(station, satisfaction) {
  const customer = station.customer;
  if (!customer) return 0;
  const bill = Math.round(station.income || 0);
  if (bill > 0) {
    recordTransaction('Billing Sewa PC', `${customer.name} · ${station.name}`, bill);
  }
  const perfFactor = 1 + stationHardware(station).performanceScore / 800;
  const tipRate = (station.customRig ? 0.18 : 0.12) * perfFactor;
  const tip = satisfaction > 80
    ? Math.round(station.income * tipRate * priceFairness(station))
    : 0;
  const happyCreator = satisfaction > 80 && bill > 0;
  if (bill > 0 && ['regular', 'loyal'].includes(customer.type)) {
    state.returningGuests = state.returningGuests.filter(g => g.name !== customer.name);
    if (satisfaction > 80) {
      const { name, gender, shirt, hair, skin, hairStyle, accessory, visits } = customer;
      state.returningGuests.push({ name, gender, shirt, hair, skin, hairStyle, accessory,
        visits: visits || 1, favorite: customer.favorite || station.id });
      if (state.returningGuests.length > 24) state.returningGuests.shift();
    }
  }
  const streamTip = happyCreator && customer.type === 'streamer' ? Math.round(station.income * 0.2) : 0;
  const loyaltyTip = happyCreator && customer.type === 'loyal' ? Math.round(bill * .15) : 0;
  const bonus = tip + streamTip + loyaltyTip + (customer.orderServed ? 120 : 0);
  addCash(bonus, { category: 'Billing Sewa PC', description: `Tip & pesanan · ${customer.name} (${customerProfile(customer).label})` });
  if (happyCreator && customer.type === 'youtuber') state.reputation = Math.min(5, state.reputation + 0.08);
  leaveStation(station, satisfaction > 30 ? 'happy' : 'sad');
  saveGame();
  return bonus;
}

function completeDay() {
  const summaryDay = state.day;
  const summaryWeekday = state.dayOfWeekIndex;
  const bonus = state.reputation >= 4 ? 900 : 450;
  addCash(bonus, { category: 'Pemasukan Lain', description: `Bonus reputasi hari ${summaryDay}` });
  const wages = dailyWages();
  if (wages > 0) addCash(-wages, { category: 'Gaji Karyawan', description: `Gaji karyawan hari ${summaryDay}` });
  const power = dailyElectricityBill();
  addCash(-power, { category: 'Tagihan Listrik', description: `Listrik hari ${summaryDay}` });
  const snapshot = financeSummary();
  const summary = {
    day: summaryDay,
    dayName: weekdayName(summaryWeekday),
    income: snapshot.dayIncome,
    expense: snapshot.dayExpense,
    net: snapshot.dayNet,
    electricity: power,
    wages,
    bonus,
    at: Date.now(),
  };
  state.dayReports = [
    { ...summary },
    ...(Array.isArray(state.dayReports) ? state.dayReports : []),
  ].slice(0, DAY_REPORT_LIMIT);
  state.day += 1;
  state.dayOfWeekIndex = (summaryWeekday + 1) % 7;
  ensureFinanceDay();
  saveGame();
  return {
    bonus,
    wages,
    power,
    day: state.day,
    dayName: weekdayName(),
    summary,
  };
}

/* Advance the in-game clock; returns a day-close report when crossing midnight. */
export function advanceGameClock(dt, speed = 1) {
  const step = Math.max(0, Number(dt) || 0) * Math.max(0, Number(speed) || 1) * GAME_MINUTES_PER_SECOND;
  if (!step) return null;
  state.gameTimeMinutes = (Number(state.gameTimeMinutes) || 0) + step;
  let report = null;
  while (state.gameTimeMinutes >= MINUTES_PER_DAY) {
    state.gameTimeMinutes -= MINUTES_PER_DAY;
    report = completeDay();
  }
  return report;
}

export function nextDay() {
  state.gameTimeMinutes = 0;
  return completeDay();
}

/* Night skip: close the day at 00:00 (wages + electricity) then open at 07:00. */
export function skipToMorning() {
  const report = completeDay();
  state.gameTimeMinutes = 7 * 60;
  saveGame();
  return report;
}

/* 60-second high-load esports event. Unlocks once the ruko has been expanded. */
export function tournamentUnlocked() {
  return Boolean(state.expansions?.side || state.expansions?.floor2);
}

export function tournamentReady() {
  if (!tournamentUnlocked()) {
    return { ok: false, message: 'Turnamen terbuka setelah ekspansi ruko dibeli.' };
  }
  const active = state.stations.filter(stationIsActive);
  if (active.length < TOURNAMENT.minBooths) {
    return { ok: false, message: `Butuh minimal ${TOURNAMENT.minBooths} bilik aktif untuk turnamen.` };
  }
  return { ok: true, message: 'Turnamen siap dimulai.' };
}

export function startTournament() {
  if (state.tournament?.active) {
    return { ok: false, message: 'Turnamen sedang berjalan.' };
  }
  const ready = tournamentReady();
  if (!ready.ok) return ready;
  if (state.powerTripped) {
    return { ok: false, message: 'Listrik mati. Reset MCB dulu sebelum turnamen.' };
  }
  state.tournament = {
    active: true,
    remaining: TOURNAMENT.duration,
    startedAt: Date.now(),
    lastResult: null,
  };
  saveGame();
  return { ok: true, message: '🏆 Turnamen dimulai! 60 detik beban tinggi untuk semua bilik.' };
}

export function tickTournament(dt) {
  const game = state.tournament;
  if (!game?.active) return null;
  game.remaining = Math.max(0, game.remaining - dt);
  if (game.remaining > 0) return null;
  game.active = false;
  const active = state.stations.filter(stationIsActive);
  const faults = active.reduce((sum, station) => sum + station.faults.length, 0);
  const success = !state.powerTripped
    && faults === 0
    && active.length >= TOURNAMENT.minBooths
    && currentWatts() <= state.maxPowerWatts;
  const cash = success
    ? TOURNAMENT.baseReward + TOURNAMENT.boothReward * active.length
    : 50000;
  const reputation = success ? 0.45 : -0.05;
  addCash(cash);
  state.reputation = clampNumber(state.reputation + reputation, 1, 5);
  const result = {
    success,
    cash,
    reputation,
    booths: active.length,
    faults,
    powerTripped: state.powerTripped,
  };
  game.lastResult = result;
  game.remaining = 0;
  saveGame();
  return result;
}
