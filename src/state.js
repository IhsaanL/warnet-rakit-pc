/* Game economy, warnet stations, furniture, inventory, customer jobs, persistence. */
const SAVE_KEY = 'warnet_sim_save_v2';
const SAVE_VERSION = 2;
const ROOM_UPGRADE_KEYS = ['ac', 'fan', 'rug', 'poster', 'neon', 'chairs', 'snack', 'ups'];

export const CUSTOMER_NAMES = [
  'Budi', 'Siti', 'Raka', 'Nabila', 'Joko', 'Ayu', 'Dimas', 'Putri',
  'Fajar', 'Intan', 'Bagas', 'Citra', 'Reza', 'Dewi', 'Yoga', 'Salsa',
];

const CUSTOMER_LOOKS = [
  { shirt: '#ff9e7a', hair: '#4b2e1f', skin: '#eab68f' },
  { shirt: '#76d9cb', hair: '#2c211b', skin: '#f1c49d' },
  { shirt: '#ffd166', hair: '#6b3e22', skin: '#c98d63' },
  { shirt: '#a78bfa', hair: '#241a15', skin: '#e8b28a' },
  { shirt: '#7dd3fc', hair: '#4a3122', skin: '#f2cfaf' },
  { shirt: '#f472b6', hair: '#2f2018', skin: '#d69a6e' },
];

export const FAULT_TYPES = {
  dust: { label: 'Kipas berdebu', icon: '🌫️', fee: 650 },
  paste: { label: 'Pasta kering', icon: '🥵', fee: 750 },
  cable: { label: 'Kabel LAN longgar', icon: '🔌', fee: 500 },
  psu: { label: 'PSU bermasalah', icon: '⚡', fee: 1100 },
  ram: { label: 'RAM bermasalah', icon: '🧠', fee: 850 },
  bsod: { label: 'Blue screen!', icon: '💙', fee: 950 },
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
  {
    id: 's1', slot: 1, name: 'Bilik Reguler 1', tier: 'standard', rate: 8000,
    furniturePrice: 400000, pcPrice: 900000,
  },
  {
    id: 's2', slot: 2, name: 'Bilik Reguler 2', tier: 'standard', rate: 8000,
    furniturePrice: 400000, pcPrice: 900000,
  },
  {
    id: 's3', slot: 3, name: 'Bilik Reguler 3', tier: 'standard', rate: 8000,
    furniturePrice: 400000, pcPrice: 900000,
  },
  {
    id: 's4', slot: 4, name: 'Bilik Reguler 4', tier: 'standard', rate: 8000,
    furniturePrice: 400000, pcPrice: 900000,
  },
  {
    id: 's5', slot: 5, name: 'Bilik VIP 5', tier: 'vip', rate: 12000,
    furniturePrice: 650000, pcPrice: 1400000,
  },
  {
    id: 's6', slot: 6, name: 'Bilik VIP 6', tier: 'vip', rate: 12000,
    furniturePrice: 650000, pcPrice: 1400000,
  },
];

const BOOTH_FURNITURE_ITEMS = STATION_DEFS.map((station) => ({
  id: `booth-${station.id}`,
  kind: 'booth',
  stationId: station.id,
  emoji: station.tier === 'vip' ? '👑' : '🪑',
  name: `Meja & Kursi ${station.name}`,
  price: station.furniturePrice,
  desc: station.tier === 'vip'
    ? 'Bilik VIP dengan meja kayu, kursi, dan panel pastel. Pasang PC setelah furniture siap.'
    : 'Meja kayu dan kursi untuk bilik reguler. Pasang PC setelah furniture siap.',
}));

const ROOM_FURNITURE_ITEMS = [
  {
    id: 'router', kind: 'room', special: 'router', emoji: '📶', name: 'Router Wi-Fi',
    price: 180000, desc: 'Wajib untuk pelanggan online. Tanpa router, warnet belum bisa melayani game online.',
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
];

const BUILD_TEMPLATES = [
  {
    id: 'order_1', customer: 'Pak Hendra', emoji: '🧔', title: 'PC Editing Hemat',
    target: 'Rig Editing', budget: 6.5, payout: 4200, rep: 0.22,
    note: 'Butuh PC stabil untuk edit video ringan. Rapi kabelnya, ya!',
  },
  {
    id: 'order_2', customer: 'Kak Nadia', emoji: '👩', title: 'PC Gaming RGB',
    target: 'Rig Gaming', budget: 11, payout: 6400, rep: 0.3,
    note: 'Pengen RGB pastel dan performa kencang buat main game cozy.',
  },
  {
    id: 'order_3', customer: 'Bang Fikri', emoji: '🧑', title: 'PC Warnet Tangguh',
    target: 'Rig Warnet', budget: 8, payout: 5100, rep: 0.26,
    note: 'PC buat warnet, harus adem, awet, dan gampang diservis.',
  },
  {
    id: 'order_4', customer: 'Bu Ratna', emoji: '👩‍🦱', title: 'PC Kasir Toko',
    target: 'Rig Kantor', budget: 5, payout: 3300, rep: 0.18,
    note: 'Yang penting nyala, cepat, dan kabelnya nggak semrawut.',
  },
];

let orderCounter = 5;

function makeStations() {
  return STATION_DEFS.map((def) => ({
    ...def,
    owned: false,
    hasPC: false,
    customRig: false,
    caseFan: false,
    condition: 0,
    faults: [],
    customer: null,
    minutes: 0,
    totalPaid: 0,
    income: 0,
  }));
}

export function defaultState() {
  return {
    version: SAVE_VERSION,
    cash: 3500000,
    reputation: 3,
    day: 1,
    customersServed: 0,
    totalEarned: 0,
    repairsDone: 0,
    buildsDone: 0,
    stations: makeStations(),
    router: { owned: false, online: false, drops: 0 },
    upgrades: Object.fromEntries(ROOM_UPGRADE_KEYS.map((key) => [key, false])),
    inventory: { customRig: 0, caseFan: 0 },
    buildOrders: BUILD_TEMPLATES.slice(0, 3).map((o) => ({ ...o })),
    activeOrderId: null,
    savedAt: Date.now(),
  };
}

export const state = loadGame();

export function hasSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.version === SAVE_VERSION);
  } catch {
    return false;
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SAVE_VERSION) return defaultState();
    const fresh = defaultState();
    const merged = { ...fresh, ...parsed };
    merged.router = { ...fresh.router, ...(parsed.router || {}) };
    merged.upgrades = { ...fresh.upgrades, ...(parsed.upgrades || {}) };
    merged.inventory = { ...fresh.inventory, ...(parsed.inventory || {}) };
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
      if (!next.hasPC) {
        next.customer = null;
        next.faults = [];
        next.minutes = 0;
        next.income = 0;
      }
      return next;
    });
    merged.buildOrders = Array.isArray(parsed.buildOrders) && parsed.buildOrders.length
      ? parsed.buildOrders : fresh.buildOrders;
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
    return merged;
  } catch (error) {
    console.warn('Save tidak bisa dimuat, mulai baru.', error);
    return defaultState();
  }
}

export function saveGame() {
  try {
    state.savedAt = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Save gagal disimpan.', error);
  }
}

export function resetGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* storage may be blocked */ }
  const fresh = defaultState();
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, fresh);
  saveGame();
}

export function formatRupiah(value) {
  const rounded = Math.max(0, Math.round(value));
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

export function addCash(value) {
  state.cash = Math.max(0, state.cash + value);
  if (value > 0) state.totalEarned += value;
}

export function spendCash(value) {
  if (state.cash < value) return false;
  state.cash -= value;
  return true;
}

export function stationIsActive(station) {
  return Boolean(station?.owned && station.hasPC);
}

export function hourlyRate(station) {
  const base = station.rate || (station.tier === 'vip' ? 12000 : 8000);
  if (!station.customRig) return base;
  return Math.round(base * (station.tier === 'vip' ? 2 : 1.25));
}

export function comfortRating() {
  const score = ['ac', 'fan', 'rug', 'poster', 'neon'].filter((key) => state.upgrades[key]).length;
  return 1 + score * 0.35;
}

export function stationHasFreeBooth() {
  return state.stations.find((station) => stationIsActive(station) && !station.customer && station.faults.length === 0);
}

export function makeCustomer() {
  const looks = CUSTOMER_LOOKS[Math.floor(Math.random() * CUSTOMER_LOOKS.length)];
  const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];
  const chairBonus = state.upgrades.chairs ? 22 : 0;
  const duration = 75 + Math.floor(Math.random() * 85) + chairBonus;
  return {
    name,
    ...looks,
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

export function rollFault(station) {
  if (!stationIsActive(station) || station.faults.length || !station.customer) return null;
  const pool = ['dust', 'dust', 'cable', 'paste', 'bsod'];
  if (station.tier === 'vip' || Math.random() < 0.35) pool.push('psu', 'ram');
  const type = pool[Math.floor(Math.random() * pool.length)];
  const template = FAULT_TYPES[type];
  const fault = {
    type,
    label: template.label,
    icon: template.icon,
    fee: Math.round(template.fee * (station.tier === 'vip' ? 1.35 : 1)),
    startedAt: Date.now(),
  };
  station.faults.push(fault);
  if (fault.type !== 'dust') station.customer.happiness = Math.max(5, station.customer.happiness - 8);
  return fault;
}

export function repairStation(stationId) {
  const station = state.stations.find((s) => s.id === stationId);
  if (!station) return null;
  const fee = station.faults.reduce((sum, fault) => sum + fault.fee, 0);
  station.faults = [];
  station.condition = Math.min(100, station.condition + 12);
  state.repairsDone += 1;
  return { station, fee: fee || 500 };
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
    if (station.owned) return { ok: false, message: 'Meja & kursi bilik ini sudah terpasang.' };
    if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk meja & kursi.' };
    spendCash(item.price);
    station.owned = true;
    station.condition = Math.max(station.condition, 70);
    saveGame();
    return { ok: true, message: `${item.name} siap. Sekarang pasang PC-nya!` };
  }
  if (item.special === 'router') {
    if (state.router.owned) return { ok: false, message: 'Router Wi-Fi sudah terpasang.' };
    if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk router.' };
    spendCash(item.price);
    state.router.owned = true;
    state.router.online = true;
    saveGame();
    return { ok: true, message: 'Router Wi-Fi aktif. Pelanggan online bisa datang!' };
  }
  const upgradeKey = item.upgrade || item.id;
  if (state.upgrades[upgradeKey]) return { ok: false, message: 'Furniture ini sudah terpasang.' };
  if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup untuk furniture ini.' };
  spendCash(item.price);
  state.upgrades[upgradeKey] = true;
  saveGame();
  return { ok: true, message: `${item.name} terpasang. Ruko makin nyaman!` };
}

export function installBoothPC(stationId) {
  const station = state.stations.find((entry) => entry.id === stationId);
  if (!station) return { ok: false, message: 'Bilik tidak ditemukan.' };
  if (!station.owned) return { ok: false, message: 'Beli meja & kursi bilik dulu.' };
  if (station.hasPC) return { ok: false, message: 'PC sudah terpasang di bilik ini.' };
  const price = station.pcPrice || 900000;
  if (state.cash < price) return { ok: false, message: 'Uang belum cukup untuk merakit PC bilik.' };
  spendCash(price);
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
  station.rate = (station.rate || (station.tier === 'vip' ? 12000 : 8000)) + 350;
  station.condition = Math.min(100, station.condition + 25);
  saveGame();
  return true;
}

export function buyShopItem(itemId) {
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, message: 'Barang tidak ditemukan.' };
  if (state.cash < item.price) return { ok: false, message: 'Uang belum cukup. Servis atau tarik pelanggan dulu!' };
  if (!item.repeat && state.upgrades[itemId]) return { ok: false, message: 'Upgrade ini sudah terpasang.' };
  state.cash -= item.price;
  if (state.upgrades[itemId] !== undefined) {
    state.upgrades[itemId] = true;
  } else if (itemId === 'customRig') {
    state.inventory.customRig += 1;
  } else if (itemId === 'caseFan') {
    state.inventory.caseFan = (state.inventory.caseFan || 0) + 1;
  }
  saveGame();
  return { ok: true, message: `${item.name} berhasil dibeli!` };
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
      payout: Math.round(template.payout * (1 + Math.random() * 0.25)),
    });
  }
  state.buildOrders = available;
  return available;
}

export function completeBuildOrder(orderId, quality = 1) {
  const index = state.buildOrders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;
  const order = state.buildOrders[index];
  const payout = Math.round(order.payout * Math.max(0.6, Math.min(1.2, quality)));
  addCash(payout);
  state.reputation = Math.min(5, state.reputation + order.rep);
  state.buildsDone += 1;
  state.activeOrderId = null;
  state.buildOrders.splice(index, 1);
  ensureBuildOrders();
  saveGame();
  return { order, payout };
}

export function acceptBuildOrder(orderId) {
  const order = state.buildOrders.find((entry) => entry.id === orderId);
  if (!order) return null;
  state.activeOrderId = order.id;
  return order;
}

export function cancelActiveOrder() {
  state.activeOrderId = null;
}

export function settleCustomer(station, satisfaction) {
  const customer = station.customer;
  if (!customer) return 0;
  const tip = satisfaction > 80 ? Math.round(station.income * 0.12) : 0;
  const bonus = tip + (customer.orderServed ? 120 : 0);
  addCash(bonus);
  leaveStation(station, satisfaction > 30 ? 'happy' : 'sad');
  saveGame();
  return bonus;
}

export function nextDay() {
  state.day += 1;
  addCash(state.reputation >= 4 ? 900 : 450);
  saveGame();
}
