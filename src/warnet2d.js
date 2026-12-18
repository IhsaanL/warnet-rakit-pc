/* 2.5D isometric warnet — sunlight, coffee-stained keyboards, cozy chaos. */
import {
  state, addCash, formatRupiah, hourlyRate, makeCustomer, seatCustomer,
  settleCustomer, rollFault, saveGame, stationIsActive, comfortRating,
  demandFactor, priceFairness, decorVisible, BASE_PRICES,
  currentWatts, tripPower, restorePower, roomTemperature,
  tickTournament, GRAPHICS, getGraphicsQuality, logAlert, recordTransaction,
  trafficFactor, rowdyRisk, staffCount, customerProfile,
} from './state.js';
import { audio } from './audio.js';

const VIEW_W = 1440;
const VIEW_H = 760;
const ORIGIN_X = 620;
const ORIGIN_Y = 176;
const TILE_W = 84;
const TILE_H = 42;

const BOOTH_LAYOUT = {
  s1: { x: 2.5, y: 1.55 },
  s2: { x: 5.45, y: 1.55 },
  s3: { x: 8.4, y: 1.55 },
  s4: { x: 3.9, y: 4.35 },
  s5: { x: 6.75, y: 4.35 },
  s6: { x: 9.55, y: 4.35 },
  s7: { x: 11.7, y: 1.9 },
  s8: { x: 13.55, y: 1.9 },
  s9: { x: 11.7, y: 4.75 },
  s10: { x: 13.55, y: 4.75 },
};
const FLOOR2_LAYOUT = {
  'v2-1': { x: 2.5, y: 1.55 },
  'v2-2': { x: 5.45, y: 1.55 },
  'v2-3': { x: 8.4, y: 1.55 },
  'v2-4': { x: 3.9, y: 4.35 },
  'v2-5': { x: 6.75, y: 4.35 },
  'v2-6': { x: 9.55, y: 4.35 },
};
const CASHIER = { x: 1.55, y: 6.7 };
const SNACK = { x: 4.8, y: 7.0 };
const ENTRANCE = { x: 10.2, y: 0.3 };
const STAFF_HOME = {
  kasir: { x: 1.15, y: 7.25 },
  operator: { x: 9.55, y: 6.15 },
  security: { x: 9.7, y: 1.25 },
};

const iso = (x, y, z = 0) => ({
  x: ORIGIN_X + (x - y) * (TILE_W / 2),
  y: ORIGIN_Y + (x + y) * (TILE_H / 2) - z,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* Smooth 24-hour palette: bright day, golden sunset, cool night. */
const LIGHT_KEYS = [
  { h: 0, sky: [[11, 19, 42], [20, 30, 58], [31, 42, 70]], night: 0.82, warm: 0, lamp: 1 },
  { h: 4.5, sky: [[24, 34, 64], [40, 48, 78], [64, 58, 82]], night: 0.68, warm: 0, lamp: 0.9 },
  { h: 6, sky: [[94, 74, 92], [146, 104, 104], [206, 142, 106]], night: 0.38, warm: 0.2, lamp: 0.55 },
  { h: 7, sky: [[255, 226, 178], [255, 218, 174], [255, 214, 170]], night: 0.06, warm: 0.12, lamp: 0.18 },
  { h: 8, sky: [[255, 241, 207], [255, 230, 196], [251, 215, 177]], night: 0, warm: 0, lamp: 0 },
  { h: 15.5, sky: [[255, 241, 207], [255, 230, 196], [251, 215, 177]], night: 0, warm: 0, lamp: 0 },
  { h: 16.8, sky: [[255, 231, 185], [255, 201, 144], [255, 174, 113]], night: 0.03, warm: 0.22, lamp: 0.12 },
  { h: 18, sky: [[240, 160, 122], [218, 132, 112], [168, 115, 112]], night: 0.25, warm: 0.32, lamp: 0.55 },
  { h: 19.5, sky: [[58, 62, 102], [74, 72, 110], [112, 88, 110]], night: 0.5, warm: 0.1, lamp: 0.9 },
  { h: 21, sky: [[11, 19, 42], [20, 30, 58], [31, 42, 70]], night: 0.8, warm: 0, lamp: 1 },
  { h: 24, sky: [[11, 19, 42], [20, 30, 58], [31, 42, 70]], night: 0.82, warm: 0, lamp: 1 },
];

const mixRgb = (a, b, t) => a.map((value, index) => Math.round(value + (b[index] - value) * t));
const cssRgb = (rgb) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

function sampleLight(minutes) {
  const safe = ((Number(minutes) || 0) % 1440 + 1440) % 1440;
  const hour = safe / 60;
  let index = 0;
  while (index < LIGHT_KEYS.length - 2 && hour >= LIGHT_KEYS[index + 1].h) index += 1;
  const from = LIGHT_KEYS[index];
  const to = LIGHT_KEYS[index + 1];
  const raw = clamp((hour - from.h) / Math.max(0.001, to.h - from.h), 0, 1);
  const t = raw * raw * (3 - 2 * raw);
  return {
    sky: from.sky.map((color, stop) => cssRgb(mixRgb(color, to.sky[stop], t))),
    night: from.night + (to.night - from.night) * t,
    warm: from.warm + (to.warm - from.warm) * t,
    lamp: from.lamp + (to.lamp - from.lamp) * t,
  };
}

function rr(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function poly(ctx, points, fill, stroke = null, lineWidth = 1) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

export class Warnet2D {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;
    this.time = 0;
    this.floor = 1;
    this.quality = getGraphicsQuality();
    this.graphics = GRAPHICS[this.quality];
    this.spawnTimer = 2.5;
    this.chaosTimer = 22;
    this.routerTimer = 55;
    this.routerReboot = 0;
    this.surgeTimer = rand(95, 185);
    this.overloadTimer = 0;
    this.pedTimer = rand(1.5, 4);
    this.vehicles = Array.from({ length: 6 }, (_, index) => ({
      lane: index % 2,
      x: rand(5.5, 15),
      speed: rand(1.15, 1.75),
      kind: pick(['motor', 'sedan', 'angkot']),
      color: pick(['#f2a65a', '#7fc8d8', '#e98b8b', '#9ad3a8', '#f0d178']),
    }));
    this.pedestrians = [];
    this.cityCache = null;
    this.soundTimer = 2.2;
    this.steamTimer = 0;
    this.statusClock = 0;
    this.lastStatus = '';
    this.hits = [];
    this.hover = null;
    this.particles = [];
    this.floaters = [];
    this.view = { scale: 1, x: 0, y: 0 };
    this.camera = { zoom: 1, panX: 0, panY: 0 };
    this.pointer = { down: false, dragging: false, startX: 0, startY: 0, lastX: 0, lastY: 0 };
    this.chaosEvents = [];
    this.troubleTimer = rand(30, 55);
    this.feedEl = document.getElementById('event-feed');
    this.statusEl = document.getElementById('floor-status-text');
    this.motes = Array.from({ length: 26 }, () => ({
      x: rand(250, 1050),
      y: rand(150, 560),
      r: rand(1, 2.6),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.3, 1),
    }));
    this.state = state;
    this.staffActors = {};
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.onWheel = this.onWheel.bind(this);
    this.resize = this.resize.bind(this);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.resize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.canvas.parentElement || this.canvas);
    }
    this.resize();
    state.stations.forEach((station) => {
      station.faults = Array.isArray(station.faults) ? station.faults : [];
      if (station.customer) station.customer.walk = 1;
    });
    this.setStatus('Ruko kosong. Beli meja, PC pertama, dan router Wi-Fi.');
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.resize);
    if (this.resizeObserver) this.resizeObserver.disconnect();
  }

  setFloor(floor) {
    this.floor = floor === 2 ? 2 : 1;
    this.hits = [];
    this.hover = null;
    this.lastStatus = '';
  }

  applyGraphics() {
    this.quality = getGraphicsQuality();
    this.graphics = GRAPHICS[this.quality];
    this.pedestrians = this.pedestrians.slice(0, this.graphics.pedestrians);
    this.resize();
  }

  roomWidth() {
    return this.floor === 1 && state.expansions?.side ? 15 : 11;
  }

  layoutFor(station) {
    if (!station) return null;
    return (station.floor || 1) === 2 ? FLOOR2_LAYOUT[station.id] : BOOTH_LAYOUT[station.id];
  }

  visibleOnFloor(station) {
    return (station?.floor || 1) === this.floor;
  }

  makeStaffActor(role, index) {
    const base = STAFF_HOME[role] || { x: 7, y: 7 };
    const home = {
      x: base.x + (index % 2) * 0.62,
      y: base.y + Math.floor(index / 2) * 0.5,
    };
    return {
      key: `${role}-${index}`,
      role,
      index,
      x: home.x,
      y: home.y,
      home,
      phase: 'idle',
      progress: 0,
      task: null,
      bubble: '',
      bubbleTimer: 0,
      workTimer: 0,
    };
  }

  syncStaffActors() {
    const wanted = new Set();
    Object.keys(STAFF_HOME).forEach((role) => {
      const count = Math.min(6, staffCount(role));
      for (let index = 0; index < count; index += 1) {
        const key = `${role}-${index}`;
        wanted.add(key);
        if (!this.staffActors[key]) this.staffActors[key] = this.makeStaffActor(role, index);
      }
    });
    Object.keys(this.staffActors).forEach((key) => {
      if (!wanted.has(key)) delete this.staffActors[key];
    });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const cap = this.graphics?.dpr === 'native' ? (window.devicePixelRatio || 1) : this.graphics?.dpr || 1.25;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, cap));
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (this.canvas.width !== pxW) this.canvas.width = pxW;
    if (this.canvas.height !== pxH) this.canvas.height = pxH;
    const narrow = cssW <= 580 || (cssW <= 760 && window.innerHeight > 530);
    const scale = Math.min(cssW / (narrow ? 800 : 1100), cssH / 710);
    this.view = {
      scale,
      dpr,
      cssW,
      cssH,
      x: cssW / 2 - (narrow ? 680 : VIEW_W / 2) * scale + (narrow ? 0 : 26),
      y: cssH / 2 - 354 * scale - (narrow ? 36 : 0),
    };
    this.clampCamera();
  }

  /* Camera: zoom about canvas center, clamped pan. */
  screenTransform() {
    const { scale: base, cssW = 1, cssH = 1, x, y } = this.view;
    const expanded = this.roomWidth() > 11;
    const zoom = this.camera.zoom * (expanded ? 0.88 : 1);
    const scale = base * zoom;
    return {
      scale,
      x: x * zoom + (cssW / 2) * (1 - zoom) + this.camera.panX - (expanded ? 75 * scale : 0),
      y: y * zoom + (cssH / 2) * (1 - zoom) + this.camera.panY - (expanded ? 46 * scale : 0),
    };
  }

  clampCamera() {
    const { cssW = 1, cssH = 1 } = this.view;
    const zoom = this.camera.zoom;
    const maxX = Math.max(0, (VIEW_W * this.view.scale * zoom - cssW) / 2) + 80;
    const maxY = Math.max(0, (VIEW_H * this.view.scale * zoom - cssH) / 2) + 80;
    this.camera.panX = clamp(this.camera.panX, -maxX, maxX);
    this.camera.panY = clamp(this.camera.panY, -maxY, maxY);
  }

  onWheel(event) {
    event.preventDefault();
    this.zoomBy(event.deltaY > 0 ? 1 / 1.12 : 1.12);
  }

  zoomBy(factor) {
    this.camera.zoom = clamp(this.camera.zoom * factor, 0.8, 3);
    this.clampCamera();
  }

  panBy(dx, dy) {
    this.camera.panX += dx;
    this.camera.panY += dy;
    this.clampCamera();
  }

  resetCamera() {
    this.camera.zoom = 1;
    this.camera.panX = 0;
    this.camera.panY = 0;
  }

  /* ---------------- simulation ---------------- */
  update(dt) {
    const step = clamp(dt, 0, 0.25);
    this.time += step;
    this.statusClock += step;
    this.soundTimer -= step;
    this.steamTimer -= step;

    this.updateBooths(step);
    this.updateSpawn(step);
    this.updateChaos(step);
    this.updateTrouble(step);
    this.updateRouter(step);
    this.updateStaff(step);
    this.updatePower(step);
    this.updateStreet(step);
    this.updateParticles(step);
    const tournamentResult = tickTournament(step);
    if (tournamentResult) {
      this.addFeed(
        tournamentResult.success
          ? `🏆 Turnamen sukses! +${formatRupiah(tournamentResult.cash)}`
          : '🏆 Turnamen berakhir. PC tumbang atau listrik padam…',
        tournamentResult.success ? 'good' : 'bad',
      );
      this.notify(
        tournamentResult.success
          ? `🏆 Turnamen sukses! ${tournamentResult.booths} bilik bertahan. +${formatRupiah(tournamentResult.cash)} & reputasi naik!`
          : `🏆 Turnamen gagal: ${tournamentResult.powerTripped ? 'listrik padam' : `${tournamentResult.faults} PC rusak`}.`,
        tournamentResult.success ? 'good' : 'bad',
      );
      audio.play(tournamentResult.success ? 'cash' : 'error');
    }

    if (this.soundTimer <= 0) {
      const busy = state.stations.some((s) => stationIsActive(s) && s.customer && !s.faults.length);
      if (busy) audio.play('keyboard');
      this.soundTimer = rand(1.8, 3.6);
    }
    if (this.steamTimer <= 0) {
      if (state.upgrades.snack) this.spawnSteam();
      this.steamTimer = rand(0.3, 0.75);
    }
    if (this.statusClock > 0.5) {
      this.updateStatus();
      this.statusClock = 0;
    }
  }

  updateBooths(dt) {
    const comfort = comfortRating();
    const decay = 1 / comfort;
    const heat = clamp((roomTemperature() - 27) * 0.03, 0, 0.75);
    const tournamentBoost = state.tournament?.active ? 1.5 : 1;
    state.stations.forEach((station) => {
      if (!stationIsActive(station)) return;
      const customer = station.customer;
      if (!customer) return;
      customer.walk = customer.walk == null ? 1 : customer.walk;
      if (customer.walk < 1) {
        customer.walk = Math.min(1, customer.walk + dt / 2);
        return;
      }

      if (state.powerTripped) return;
      const hasFault = station.faults.length > 0;
      const online = state.router.online;
      const fair = priceFairness(station);
      const cozy = decorVisible('ac');
      customer.elapsed += dt;
      station.minutes = Math.min(999, station.minutes + dt);

      if (!hasFault && online) {
        const earned = (hourlyRate(station) / 60) * dt * tournamentBoost;
        station.income += earned;
        station.totalPaid += earned;
        customer.spent += earned;
        customer.floatBucket = (customer.floatBucket || 0) + earned;
        state.cash += earned;
        state.totalEarned += earned;
        station.condition = Math.max(45, station.condition - dt * 0.012);
        station.dirt = Math.min(100, (Number(station.dirt) || 0) + dt * 0.3);
        if (customer.floatBucket > 280) {
          this.addFloater(station, `+${formatRupiah(customer.floatBucket)}`, '#2f8d72');
          customer.floatBucket = 0;
        }
      }

      if (hasFault) {
        const sensitivity = customer.type === 'youtuber' ? 1.6 : 1;
        customer.happiness = Math.max(0, customer.happiness - dt * (cozy ? 0.65 : 1.05) * decay * (1 + heat) * sensitivity);
      } else if (!online) {
        const sensitivity = customer.type === 'streamer' ? 2.5 : 1;
        customer.happiness = Math.max(0, customer.happiness - dt * 0.45 * decay * (1 + heat) * sensitivity);
      } else if (customer.order) {
        customer.happiness = Math.max(0, customer.happiness - dt * 0.16 * decay * (1 + heat));
      } else {
        customer.happiness = Math.min(100, customer.happiness + dt * (cozy ? 0.22 : 0.08) * comfort * fair / (1 + heat));
      }
      if (online && fair < 0.75) {
        customer.happiness = Math.max(0, customer.happiness - dt * 0.35 * (0.75 - fair) / decay);
      }

      customer.orderTimer = (customer.orderTimer || 0) - dt;
      if (!customer.order && customer.orderTimer <= 0 && online && !hasFault && state.upgrades.snack) {
        const kind = Math.random() < 0.56 ? 'mie' : 'teh';
        const base = BASE_PRICES[kind];
        const price = Math.max(250, Number(state.pricing?.[kind]) || base);
        const ratio = price / base;
        const orderChance = clamp((1.35 - Math.max(0, ratio - 1) * 0.55) * clamp(trafficFactor(), 0.8, 1.25), 0.15, 1.5);
        if (Math.random() <= orderChance) {
          const patience = rand(24, 38) * clamp(1.25 - Math.max(0, ratio - 1) * 0.3, 0.45, 1.25);
          customer.order = {
            kind,
            label: kind === 'mie' ? 'Mie Instan' : 'Es Teh',
            icon: kind === 'mie' ? '🍜' : '🧋',
            reward: Math.round(price),
            patience,
            maxPatience: patience,
          };
          audio.play('order');
          this.addFeed(`${customer.name} pesan ${customer.order.label} ${customer.order.icon}`, 'warn');
        } else {
          customer.orderTimer = rand(16, 30);
        }
      }

      if (customer.order) {
        const kasirBoost = 1 / (1 + 0.35 * Math.min(2, staffCount('kasir')));
        customer.order.patience -= dt * kasirBoost;
        if (customer.order.patience <= 0) {
          customer.happiness = Math.max(0, customer.happiness - 16);
          this.addFeed(`${customer.name} batal pesan. Laper, nih…`, 'bad');
          customer.order = null;
          customer.orderTimer = rand(28, 46);
        }
      }

      if (customer.elapsed >= customer.duration || customer.happiness <= 0) {
        this.departCustomer(station, customer);
      }
    });
  }

  departCustomer(station, customer) {
    const satisfied = customer.happiness >= 38;
    // dine-and-dash: broke/unhappy customer bolts instead of paying
    const owes = Math.round((station.income || 0) * 0.5);
    if (!satisfied && owes > 400 && Math.random() < 0.45 && (station.floor || 1) === this.floor) {
      const layout = this.layoutFor(station);
      if (layout) {
        const bill = Math.round(station.income || 0);
        if (bill > 0) recordTransaction('Billing Sewa PC', `${customer.name} · ${station.name}`, bill);
        if (staffCount('kasir') > 0) {
          // Kasir mencegat pelanggan yang mencoba kabur di pintu; tagihan penuh tertagih.
          this.addFeed(`🧑‍💼 Kasir mencegat ${customer.name}! Tagihan ${formatRupiah(bill)} tertagih.`, 'cash');
          this.notify(`🧑‍💼 Kasir mencegat ${customer.name}. Tagihan ${formatRupiah(bill)} aman!`, 'cash');
          this.bubbleRole('kasir', 'Kabur, ya? Bayar dulu!');
          station.dirt = Math.min(100, (Number(station.dirt) || 0) + 6);
          audio.play('cash');
        } else {
          this.chaosEvents.push({
            type: 'dash', stationId: station.id, name: customer.name,
            shirt: customer.shirt, skin: customer.skin, hair: customer.hair,
            fee: owes,
            start: { x: layout.x + 0.15, y: layout.y + 0.88 }, progress: 0, duration: 4.2, age: 0,
          });
          addCash(-owes, { category: 'Kerugian Maling/Kabur', description: `Kabur tanpa bayar · ${customer.name}` });
          this.addFeed(`💨 ${customer.name} kabur tanpa bayar! Kejar & klik dia!`, 'bad');
          this.notify(`💨 ${customer.name} kabur! Klik dia sebelum keluar pintu.`, 'bad');
          logAlert(`${customer.name} kabur tanpa bayar di ${station.name}`, 'bad');
          audio.play('error');
        }
      }
      station.dirt = Math.min(100, (Number(station.dirt) || 0) + 6);
      station.customer = null;
      station.minutes = 0;
      station.income = 0;
      state.reputation = Math.max(1, state.reputation - 0.03);
      saveGame();
      return;
    }
    const promoted = customer.type === 'youtuber' && customer.happiness > 80 && Math.round(station.income) > 0;
    const bonus = settleCustomer(station, customer.happiness);
    this.addFloater(station, bonus > 0 ? `+tip ${formatRupiah(bonus)}` : 'Pulang…', satisfied ? '#2f8d72' : '#b65e4e');
    this.addFeed(
      promoted ? `🎥 ${customer.name} merekomendasikan warnetmu!`
        : `${customerProfile(customer).label} · ${customer.name} pulang ${satisfied ? 'senang 😊' : 'kecewa 😞'}`,
      satisfied ? 'good' : 'bad',
    );
    if (satisfied) audio.play('cash');
    station.customer = null;
  }

  updateSpawn(dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    if (state.powerTripped) {
      this.spawnTimer = 3;
      return;
    }
    const active = state.stations.filter(stationIsActive);
    if (!state.router.owned) {
      this.spawnTimer = 4;
      return;
    }
    if (!active.length) {
      this.spawnTimer = 4;
      return;
    }
    const empty = active.filter((s) => !s.customer && s.faults.length === 0);
    if (!empty.length) {
      this.spawnTimer = 3;
      return;
    }
    const customers = active.filter((s) => s.customer).length;
    const traffic = trafficFactor();
    const maxCrowd = 5 + (decorVisible('neon') ? 1 : 0) + (traffic >= 1.25 ? 1 : 0);
    if (customers >= maxCrowd) {
      this.spawnTimer = rand(5, 8);
      return;
    }
    const customer = makeCustomer();
    const preferred = customer.type === 'youtuber' ? empty.filter(s => s.customRig || s.tier === 'vip') : [];
    const station = pick(preferred.length ? preferred : empty);
    customer.walk = 0;
    customer.orderTimer = rand(9, 24) * (state.upgrades.snack ? 0.8 : 1) / clamp(traffic, 0.7, 1.3);
    seatCustomer(station, customer);
    const profile = customerProfile(customer);
    this.addFeed(`${profile.icon} ${profile.label} · ${customer.name} di ${station.name}`, 'good');
    const speedBoost = decorVisible('neon') ? 0.8 : 1;
    const demand = demandFactor();
    this.spawnTimer = rand(10, 18) * speedBoost / clamp(state.reputation / 3, 0.7, 1.3) / demand / clamp(traffic, 0.55, 1.5);
  }

  updateChaos(dt) {
    this.chaosTimer -= dt;
    if (this.chaosTimer > 0) return;
    const candidates = state.stations.filter((s) => stationIsActive(s) && s.customer && s.faults.length === 0);
    if (!candidates.length) {
      this.chaosTimer = 7;
      return;
    }
    const station = pick(candidates);
    const fault = rollFault(station);
    if (!fault) {
      this.chaosTimer = 6;
      return;
    }
    this.addFeed(`${station.name}: ${fault.icon} ${fault.label}!`, 'bad');
    this.notify(`⚠️ ${station.name} rusak: ${fault.label}. Klik meja untuk servis!`, 'bad');
    logAlert(`${station.name} rusak: ${fault.label}`, 'warn');
    this.burstSparks(station);
    audio.play('spark');
    const protection = state.upgrades.ups ? 0.72 : 1;
    const tournamentPressure = state.tournament?.active ? 0.32 : 1;
    this.chaosTimer = rand(22, 38) * protection * tournamentPressure * (decorVisible('ac') ? 0.92 : 1);
  }

  hasTrouble() {
    return this.chaosEvents.some((ev) => ev.type === 'thief' || ev.type === 'rowdy' || ev.type === 'dash');
  }

  bubbleRole(role, text) {
    const actor = Object.values(this.staffActors).find((entry) => entry.role === role);
    if (!actor) return;
    actor.bubble = text;
    actor.bubbleTimer = 3;
  }

  securityIntercept(ev) {
    this.bubbleRole('security', ev.type === 'thief' ? 'Maling, berhenti!' : 'Tenang, pak!');
    this.calmTroublemaker(ev, true);
  }

  /* ---------------- troublemaker events ---------------- */
  updateTrouble(dt) {
    const securityCount = staffCount('security');
    // advance existing events
    for (let i = this.chaosEvents.length - 1; i >= 0; i -= 1) {
      const ev = this.chaosEvents[i];
      ev.age += dt;
      if (securityCount > 0 && (ev.type === 'rowdy' || ev.type === 'thief')) {
        ev.securityTimer = (ev.securityTimer == null ? (ev.type === 'thief' ? 2.2 : 1.4) : ev.securityTimer) - dt * Math.min(2, securityCount);
        if (ev.securityTimer <= 0) {
          this.securityIntercept(ev);
          continue;
        }
      }
      if (ev.type === 'rowdy') {
        ev.timer -= dt;
        const station = state.stations.find((s) => s.id === ev.stationId);
        if (!station?.customer || station.customer.walk < 1) {
          this.chaosEvents.splice(i, 1);
          continue;
        }
        // desk slamming accelerates hardware wear
        station.condition = Math.max(18, station.condition - dt * 0.55);
        if (ev.timer <= 0) {
          this.chaosEvents.splice(i, 1);
          this.addFeed(`${ev.name} akhirnya tenang sendiri.`, 'warn');
        }
      } else if (ev.type === 'dash') {
        ev.progress = Math.min(1, ev.progress + dt / ev.duration);
        if (ev.progress >= 1) {
          this.chaosEvents.splice(i, 1);
          state.reputation = Math.max(1, state.reputation - 0.08);
          this.addFeed(`💨 ${ev.name} kabur tanpa bayar! -${formatRupiah(ev.fee)}`, 'bad');
          this.notify(`💨 ${ev.name} kabur! Tagihan ${formatRupiah(ev.fee)} hangus.`, 'bad');
          audio.play('error');
          saveGame();
        }
      } else if (ev.type === 'thief') {
        ev.timer -= dt;
        if (ev.phase === 'in') {
          ev.t = Math.min(1, ev.t + dt / 3.4);
          if (ev.t >= 1) { ev.phase = 'loot'; ev.timer = 1.4; }
        } else if (ev.phase === 'loot') {
          if (ev.timer <= 0) { ev.phase = 'out'; ev.t = 0; }
        } else if (ev.phase === 'out') {
          ev.t = Math.min(1, ev.t + dt / 3.4);
          if (ev.t >= 1) {
            this.chaosEvents.splice(i, 1);
            const target = state.stations.find((entry) => entry.id === ev.stationId);
            const loss = Math.round((target ? hourlyRate(target) : 8000) * rand(1.5, 3.4));
            addCash(-loss, { category: 'Kerugian Maling/Kabur', description: 'Maling lolos membawa uang & spare part' });
            state.reputation = Math.max(1, state.reputation - 0.06);
            this.addFeed(`🕵️ Maling lolos! -${formatRupiah(loss)} & spare part raib.`, 'bad');
            this.notify(`🕵️ Maling kabur! Kehilangan ${formatRupiah(loss)}.`, 'bad');
            audio.play('error');
            saveGame();
          }
        }
      }
    }

    // spawn a rowdy customer or a thief every so often
    this.troubleTimer -= dt;
    if (this.troubleTimer > 0) return;
    this.troubleTimer = rand(26, 44) / clamp(trafficFactor(), 0.7, 1.3);
    const activeEvents = this.chaosEvents.filter((ev) => ev.type !== 'dash').length;
    if (activeEvents >= 2 || state.powerTripped) return;
    const seated = state.stations.filter((s) => stationIsActive(s) && s.customer?.walk >= 1 && (s.floor || 1) === this.floor);
    const hasRowdy = this.chaosEvents.some((ev) => ev.type === 'rowdy');
    if (seated.length && !hasRowdy && Math.random() < clamp(0.6 * rowdyRisk(), 0, 0.92)) {
      const station = pick(seated);
      this.chaosEvents.push({
        type: 'rowdy', stationId: station.id, name: station.customer.name,
        timer: rand(13, 18), age: 0,
      });
      this.addFeed(`😠 ${station.customer.name} mengamuk di ${station.name}! Klik untuk menenangkan.`, 'bad');
      this.notify(`😠 ${station.customer.name} rusuh! Klik pelanggan untuk menegur.`, 'bad');
      logAlert(`Pelanggan rusuh di ${station.name}: ${station.customer.name}`, 'bad');
      audio.play('error');
      return;
    }
    const targets = state.stations.filter((s) => stationIsActive(s) && !s.customer && (s.floor || 1) === this.floor);
    if (!targets.length) return;
    const target = pick(targets);
    const layout = this.layoutFor(target);
    if (!layout) return;
    this.chaosEvents.push({
      type: 'thief', stationId: target.id, name: 'Maling',
      phase: 'in', t: 0, timer: 0, age: 0,
      from: { x: 11.75, y: -1.2 },
      to: { x: layout.x + 0.4, y: layout.y + 1.15 },
    });
    this.addFeed(`🕵️ Sosok mencurigakan mendekati ${target.name}!`, 'bad');
    this.notify('🕵️ Maling mendekati PC kosong! Klik dia sebelum kabur.', 'bad');
    logAlert(`Maling mendekati ${target.name}`, 'bad');
    audio.play('error');
  }

  rowdyFor(stationId) {
    return this.chaosEvents.find((ev) => ev.type === 'rowdy' && ev.stationId === stationId) || null;
  }

  calmTroublemaker(ev, bySecurity = false) {
    if (!ev) return;
    const index = this.chaosEvents.indexOf(ev);
    if (index === -1) return;
    this.chaosEvents.splice(index, 1);
    const station = state.stations.find((s) => s.id === ev.stationId);
    if (ev.type === 'rowdy') {
      if (station?.customer) station.customer.happiness = Math.max(5, station.customer.happiness - 6);
      state.reputation = Math.min(5, state.reputation + 0.01);
      this.addFeed(bySecurity ? `💂 Security menenangkan ${ev.name}.` : `😌 ${ev.name} ditegur dan tenang.`, 'good');
      this.notify(bySecurity ? '💂 Security menenangkan pelanggan rusuh.' : '😌 Pelanggan rusuh berhasil ditenangkan.', 'good');
      audio.play('click');
      saveGame();
    } else if (ev.type === 'dash') {
      addCash(ev.fee, { category: 'Denda Pelanggan', description: `Tagihan kabur · ${ev.name}` });
      state.reputation = Math.min(5, state.reputation + 0.01);
      this.addFeed(`💰 ${ev.name} tertangkap! Tagihan ${formatRupiah(ev.fee)} dibayar.`, 'cash');
      this.notify(`💰 Tagihan ${formatRupiah(ev.fee)} berhasil ditagih!`, 'cash');
      audio.play('cash');
      saveGame();
    } else if (ev.type === 'thief') {
      const reward = bySecurity ? 350 : 250;
      addCash(reward, { category: 'Denda Pelanggan', description: bySecurity ? 'Security mencegat maling' : 'Bonus tangkap maling' });
      state.reputation = Math.min(5, state.reputation + (bySecurity ? 0.03 : 0.02));
      this.addFeed(bySecurity
        ? `💂 Security mencegat maling! Bonus +${formatRupiah(reward)}.`
        : `👮 Maling tertangkap! Bonus keamanan +${formatRupiah(reward)}.`, 'good');
      this.notify(bySecurity ? '💂 Security mencegat maling sebelum kabur!' : '👮 Maling tertangkap sebelum kabur!', 'good');
      audio.play('cash');
      saveGame();
    }
  }

  troublePosition(ev) {
    if (ev.type === 'rowdy') {
      const station = state.stations.find((s) => s.id === ev.stationId);
      const layout = station ? this.layoutFor(station) : null;
      if (!layout) return null;
      const chair = iso(layout.x + 0.15, layout.y + 0.88, 0);
      return { x: chair.x + 4, y: chair.y - 27 };
    }
    if (ev.type === 'dash') {
      const door = iso(ENTRANCE.x - 0.05, ENTRANCE.y + 0.4, 0);
      const outside = iso(11.9, -1.3, 0);
      const start = iso(ev.start.x, ev.start.y, 0);
      const t = ev.progress;
      const mid = Math.min(1, t / 0.35);
      if (t < 0.35) {
        return { x: start.x + (door.x - start.x) * mid, y: start.y + (door.y - start.y) * mid };
      }
      const f = (t - 0.35) / 0.65;
      return { x: door.x + (outside.x - door.x) * f, y: door.y + (outside.y - door.y) * f };
    }
    const door = iso(ENTRANCE.x - 0.05, ENTRANCE.y + 0.4, 0);
    const outside = iso(11.9, -1.3, 0);
    const start = iso(ev.from.x, ev.from.y, 0);
    const end = iso(ev.to.x, ev.to.y, 0);
    if (ev.phase === 'in') {
      if (ev.t < 0.35) {
        const f = ev.t / 0.35;
        return { x: start.x + (door.x - start.x) * f, y: start.y + (door.y - start.y) * f };
      }
      const f = (ev.t - 0.35) / 0.65;
      return { x: door.x + (end.x - door.x) * f, y: door.y + (end.y - door.y) * f };
    }
    if (ev.phase === 'loot') return { x: end.x, y: end.y };
    if (ev.t < 0.35) {
      const f = ev.t / 0.35;
      return { x: end.x + (door.x - end.x) * f, y: end.y + (door.y - end.y) * f };
    }
    const f = (ev.t - 0.35) / 0.65;
    return { x: door.x + (outside.x - door.x) * f, y: door.y + (outside.y - door.y) * f };
  }

  drawTrouble(now) {
    if (this.floor !== 1) return;
    const { ctx } = this;
    this.chaosEvents.forEach((ev) => {
      const pos = this.troublePosition(ev);
      if (!pos) return;
      if (ev.type === 'rowdy') {
        const station = state.stations.find((s) => s.id === ev.stationId);
        if (!station?.customer) return;
        const bx = pos.x;
        const by = pos.y - 88 + Math.sin(now * 0.02) * 2;
        ctx.save();
        ctx.shadowColor = 'rgba(210, 62, 45, .4)';
        ctx.shadowBlur = this.graphics?.shadows ? 12 : 0;
        ctx.fillStyle = '#ffe9e4';
        ctx.strokeStyle = '#e05a44';
        ctx.lineWidth = 2.2;
        rr(ctx, bx - 42, by, 84, 26, 12);
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d8432f';
        ctx.beginPath(); ctx.arc(bx - 28, by + 13, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 10px "Nunito", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', bx - 28, by + 17);
        ctx.fillStyle = '#a93222';
        ctx.font = '800 9px "Nunito", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('RUSUH! Klik', bx - 14, by + 17);
        ctx.restore();
        this.addHit({ type: 'trouble', event: ev, x: bx - 48, y: by - 8, w: 96, h: 48, priority: 14 });
      } else {
        const bob = Math.sin(now * 0.02 + ev.age) * 2;
        const isThief = ev.type === 'thief';
        ctx.save();
        this.shadowAt({ x: pos.x, y: pos.y + 3 }, 16, 5, 0.16);
        ctx.strokeStyle = isThief ? '#2c3338' : '#5f4b3b';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        const stride = Math.sin(now * 0.02) * 5;
        ctx.beginPath(); ctx.moveTo(pos.x - 3, pos.y - 18); ctx.lineTo(pos.x - 5 + stride, pos.y - 1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pos.x + 3, pos.y - 18); ctx.lineTo(pos.x + 5 - stride, pos.y - 1); ctx.stroke();
        ctx.fillStyle = isThief ? '#3d4a4f' : ev.shirt || '#ff9e7a';
        ctx.strokeStyle = 'rgba(80, 50, 35, .25)'; ctx.lineWidth = 1.3;
        rr(ctx, pos.x - 10, pos.y - 41 + bob, 20, 25, 7); ctx.fill(); ctx.stroke();
        if (isThief) {
          // hoodie + mask
          ctx.fillStyle = '#2b3539';
          ctx.beginPath(); ctx.arc(pos.x, pos.y - 49 + bob, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#eab68f';
          rr(ctx, pos.x - 8, pos.y - 47 + bob, 16, 7, 3); ctx.fill();
          ctx.fillStyle = '#ffe7a1';
          ctx.beginPath(); ctx.arc(pos.x + 9, pos.y - 34 + bob, 3, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = ev.skin || '#eab68f';
          ctx.beginPath(); ctx.arc(pos.x, pos.y - 49 + bob, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = ev.hair || '#2c211b';
          ctx.beginPath(); ctx.arc(pos.x, pos.y - 51 + bob, 10.5, Math.PI, Math.PI * 2); ctx.fill();
        }
        // badge
        const label = isThief ? 'MALING! Klik' : 'KABUR! Klik';
        ctx.font = '800 8.5px "Nunito", sans-serif';
        const w = ctx.measureText(label).width + 24;
        const bx = clamp(pos.x - w / 2, 6, VIEW_W - w - 6);
        const by = pos.y - 78 + bob;
        ctx.shadowColor = 'rgba(210, 62, 45, .35)';
        ctx.shadowBlur = this.graphics?.shadows ? 10 : 0;
        ctx.fillStyle = '#ffe9e4';
        ctx.strokeStyle = '#e05a44';
        ctx.lineWidth = 2;
        rr(ctx, bx, by, w, 22, 10);
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d8432f';
        ctx.textAlign = 'left';
        ctx.fillText(`${isThief ? '🕵️' : '💨'} ${label}`, bx + 8, by + 15);
        ctx.restore();
        this.addHit({ type: 'trouble', event: ev, x: bx - 4, y: by - 10, w: w + 8, h: 72, priority: 14 });
      }
    });
  }

  updateRouter(dt) {
    if (!state.router.owned) return;
    if (this.routerReboot > 0) {
      this.routerReboot -= dt;
      if (this.routerReboot <= 0) {
        this.routerReboot = 0;
        state.router.online = true;
        state.router.drops += 1;
        this.addFeed('Router menyala lagi. WiFi lancar! 📶', 'good');
        this.notify('📶 Router berhasil di-reboot. Internet kembali!', 'good');
        audio.play('post');
        saveGame();
      }
      return;
    }
    if (!state.router.online) return;
    this.routerTimer -= dt;
    if (this.routerTimer > 0) return;
    const busy = state.stations.some((s) => stationIsActive(s) && s.customer);
    this.routerTimer = rand(45, 80);
    if (!busy) return;
    state.router.online = false;
    this.addFeed('WiFi putus! Pelanggan gelisah…', 'bad');
    this.notify('📶 WiFi putus! Klik router di dinding untuk reboot.', 'bad');
    audio.play('error');
  }

  /* ---------------- power capacity & blackout ---------------- */
  updatePower(dt) {
    const active = state.stations.some(stationIsActive);
    if (state.powerTripped) {
      this.overloadTimer = 0;
      this.surgeTimer = Math.max(45, this.surgeTimer);
      return;
    }
    if (active && currentWatts() > state.maxPowerWatts) {
      this.overloadTimer += dt;
      if (this.overloadTimer >= 2.2) this.triggerBlackout('overload');
    } else {
      this.overloadTimer = Math.max(0, this.overloadTimer - dt);
    }
    this.surgeTimer -= dt;
    if (this.surgeTimer <= 0) {
      this.surgeTimer = rand(150, 300);
      if (active) this.triggerBlackout('surge');
    }
  }

  triggerBlackout(reason) {
    if (!tripPower()) return;
    this.overloadTimer = 0;
    this.surgeTimer = rand(150, 300);
    audio.play('breaker');
    this.addFeed(reason === 'surge'
      ? '⚡ Lonjakan listrik PLN! MCB jeglek.'
      : '⚡ Beban listrik berlebih! MCB jeglek.', 'bad');
    this.notify(reason === 'surge'
      ? '⚡ Mati lampu! Ada lonjakan PLN. Klik Box Sekring di dinding.'
      : '⚡ Daya kewalahan! Klik Box Sekring MCB untuk nyalakan lagi.', 'bad');
  }

  /* ---------------- street ambience ---------------- */
  updateStreet(dt) {
    const farX = state.expansions?.side ? 17 : 14.1;
    this.vehicles.forEach((vehicle) => {
      const direction = vehicle.lane === 0 ? 1 : -1;
      vehicle.x += vehicle.speed * dt * direction;
      if (vehicle.x > farX) vehicle.x = 4.8;
      if (vehicle.x < 4.8) vehicle.x = farX;
    });
    this.pedTimer -= dt;
    if (this.pedTimer <= 0 && this.pedestrians.length < this.graphics.pedestrians) {
      const direction = Math.random() < 0.5 ? 1 : -1;
      this.pedestrians.push({
        x: direction > 0 ? 4.9 : farX,
        y: rand(-1.9, -1.25),
        dir: direction,
        speed: rand(0.55, 0.9),
        color: pick(['#f2a65a', '#7fc8d8', '#e98b8b', '#9ad3a8', '#c7a7e8', '#f0d178']),
        phase: rand(0, Math.PI * 2),
      });
      this.pedTimer = rand(2.5, 6);
    }
    this.pedestrians.forEach((ped) => {
      ped.x += ped.speed * dt * ped.dir;
      ped.phase += dt * 7;
    });
    this.pedestrians = this.pedestrians.filter((ped) => ped.x > 4.4 && ped.x < farX + 0.3);
  }

  currentLighting() {
    return this.currentLight || sampleLight(state.gameTimeMinutes);
  }

  lampLevel() {
    return this.currentLighting().lamp;
  }

  isEvening() {
    return this.lampLevel() > 0.45;
  }

  updateStaff(dt) {
    this.syncStaffActors();
    Object.values(this.staffActors).forEach((actor) => {
      actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
      if (actor.phase === 'idle') {
        this.assignStaffTask(actor);
        return;
      }
      if (actor.phase === 'to' || actor.phase === 'back') {
        actor.progress = Math.min(1, actor.progress + dt / 1.4);
        const t = actor.progress;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        actor.x = actor.fromX + (actor.toX - actor.fromX) * ease;
        actor.y = actor.fromY + (actor.toY - actor.fromY) * ease;
        if (actor.progress >= 1) {
          if (actor.phase === 'to') {
            actor.phase = 'working';
            actor.workTimer = actor.task?.work || 1.2;
          } else {
            actor.phase = 'idle';
          }
        }
        return;
      }
      if (actor.phase === 'working') {
        actor.workTimer -= dt;
        if (actor.workTimer <= 0) {
          this.finishStaffTask(actor);
          actor.phase = 'back';
          actor.progress = 0;
          actor.fromX = actor.x;
          actor.fromY = actor.y;
          actor.toX = actor.home.x;
          actor.toY = actor.home.y;
        }
      }
    });
  }

  startStaffWalk(actor, x, y, bubble, task, work) {
    actor.task = { ...task, work };
    actor.bubble = bubble;
    actor.bubbleTimer = 5.5;
    actor.phase = 'to';
    actor.progress = 0;
    actor.fromX = actor.x;
    actor.fromY = actor.y;
    actor.toX = x;
    actor.toY = y;
  }

  assignStaffTask(actor) {
    if (actor.role === 'kasir') {
      if (!state.upgrades.snack) return;
      const takenStations = new Set(Object.values(this.staffActors)
        .filter((other) => other !== actor && other.task?.kind === 'order')
        .map((other) => other.task.stationId));
      const station = state.stations.find((s) => stationIsActive(s) && s.customer?.order && !takenStations.has(s.id));
      if (!station) return;
      const layout = this.layoutFor(station);
      if (!layout) return;
      this.startStaffWalk(actor, layout.x + 0.15, layout.y + 1.55,
        'Antar Pesanan...', { kind: 'order', stationId: station.id }, 0.8);
      return;
    }
    if (actor.role === 'security') {
      if (actor.index > 0) return;
      const trouble = this.chaosEvents.find((ev) => ev.type === 'thief' || ev.type === 'rowdy');
      if (!trouble) return;
      const station = state.stations.find((entry) => entry.id === trouble.stationId);
      const layout = station ? this.layoutFor(station) : null;
      const tx = layout ? layout.x + 0.15 : 9.7;
      const ty = layout ? layout.y + 1.35 : 1.25;
      this.startStaffWalk(actor, tx, ty,
        trouble.type === 'thief' ? 'Kejar Maling!' : 'Tegur yang Rusuh!',
        { kind: 'calm', event: trouble }, 1.2);
      return;
    }
    // Operator: bersihkan bilik kotor, debu, kabel LAN, lalu bantu reboot router/MCB.
    if (actor.index === 0 && state.powerTripped) {
      this.startStaffWalk(actor, 9.0, 0.9, 'Reset MCB...', { kind: 'power' }, 2.6);
      return;
    }
    if (actor.index === 0 && state.router.owned && !state.router.online && this.routerReboot <= 0) {
      this.startStaffWalk(actor, 6.65, 0.8, 'Restart Wi-Fi...', { kind: 'router' }, 2.2);
      return;
    }
    const takenStations = new Set(Object.values(this.staffActors)
      .filter((other) => other !== actor && other.task)
      .map((other) => `${other.task.kind}:${other.task.stationId}`));
    const dirty = state.stations.find((s) => stationIsActive(s)
      && (Number(s.dirt) || 0) >= 35 && !takenStations.has(`clean:${s.id}`));
    if (dirty) {
      const layout = this.layoutFor(dirty);
      if (layout) {
        this.startStaffWalk(actor, layout.x + 0.15, layout.y + 1.55,
          'Bersihin Bilik...', { kind: 'clean', stationId: dirty.id }, 2.4);
        return;
      }
    }
    const station = state.stations.find((s) => stationIsActive(s)
      && !takenStations.has(`fault:${s.id}`)
      && s.faults.some((fault) => fault.type === 'dust' || fault.type === 'cable'));
    if (!station) return;
    const fault = station.faults.find((entry) => entry.type === 'dust' || entry.type === 'cable');
    const layout = this.layoutFor(station);
    if (!fault || !layout) return;
    this.startStaffWalk(actor, layout.x + 0.15, layout.y + 1.55,
      fault.type === 'dust' ? 'Bersihin Debu...' : 'Colok Kabel LAN...',
      { kind: 'fault', stationId: station.id, faultType: fault.type }, 2.2);
  }

  finishStaffTask(actor) {
    const task = actor.task;
    actor.task = null;
    if (!task) return;
    if (task.kind === 'order') {
      const station = state.stations.find((s) => s.id === task.stationId);
      if (station?.customer?.order) {
        this.fulfillOrder(station);
        actor.bubble = 'Pesanan diantar!';
        actor.bubbleTimer = 2.2;
      }
      return;
    }
    if (task.kind === 'clean') {
      const station = state.stations.find((s) => s.id === task.stationId);
      if (!station) return;
      station.dirt = 0;
      station.condition = Math.min(100, station.condition + 6);
      if (station.customer) station.customer.happiness = Math.min(100, station.customer.happiness + 6);
      actor.bubble = 'Bilik kinclong!';
      actor.bubbleTimer = 2.2;
      this.addFeed(`🧹 Operator membersihkan ${station.name}. Cooling & kondisi naik.`, 'good');
      audio.play('air');
      saveGame();
      return;
    }
    if (task.kind === 'calm') {
      const ev = task.event;
      if (ev && this.chaosEvents.includes(ev)) {
        this.bubbleRole('security', ev.type === 'thief' ? 'Maling, berhenti!' : 'Tenang, pak!');
        this.calmTroublemaker(ev, true);
      }
      return;
    }
    if (task.kind === 'power') {
      if (restorePower()) {
        this.addFeed('Operator menaikkan MCB. Listrik kembali menyala! ⚡', 'good');
        this.notify('⚡ Operator beresin MCB. Warnet terang lagi!', 'good');
        actor.bubble = 'Listrik nyala!';
        actor.bubbleTimer = 2.2;
        audio.play('post');
      }
      return;
    }
    if (task.kind === 'router') {
      if (state.router.owned && !state.router.online) {
        state.router.online = true;
        this.routerReboot = 0;
        this.routerTimer = rand(45, 80);
        this.addFeed('Operator menyalakan ulang router. WiFi lancar! 📶', 'good');
        this.notify('📶 Operator beresin Wi-Fi. Internet kembali!', 'good');
        actor.bubble = 'Wi-Fi lancar!';
        actor.bubbleTimer = 2.2;
        audio.play('post');
        saveGame();
      }
      return;
    }
    if (task.kind === 'fault') {
      const station = state.stations.find((s) => s.id === task.stationId);
      if (!station) return;
      const index = station.faults.findIndex((fault) => fault.type === task.faultType);
      if (index < 0) return;
      const [fault] = station.faults.splice(index, 1);
      station.condition = Math.min(100, station.condition + 5);
      state.repairsDone += 1;
      const spareCost = 0;
      actor.bubble = 'Beres, bos!';
      actor.bubbleTimer = 2.2;
      this.addFeed(
        `Operator membereskan ${fault.label.toLowerCase()} di ${station.name}.`,
        'good',
      );
      this.notify(`🧹 ${fault.icon} ${fault.label} di ${station.name} beres!`, 'good');
      audio.play(task.faultType === 'dust' ? 'air' : 'cable');
      saveGame();
    }
  }

  updateStatus() {
    const active = state.stations.filter(stationIsActive);
    const occupied = active.filter((s) => s.customer).length;
    const broken = active.filter((s) => s.faults.length).length;
    const orders = active.filter((s) => s.customer?.order).length;
    let text;
    if (state.powerTripped) text = '⚡ Mati lampu! Klik Box Sekring MCB di dinding untuk reset.';
    else if (!active.length) text = 'Beli meja, PC, dan router di Furnitur.';
    else if (!state.router.owned) text = 'Beli Router Wi-Fi agar pelanggan online bisa datang.';
    else if (!state.router.online) text = this.routerReboot > 0 ? 'Router reboot… sabar sebentar.' : 'WiFi putus! Klik router untuk reboot.';
    else if (broken) text = `${broken} PC bermasalah. Klik meja untuk servis.`;
    else if (orders) text = `${orders} pesanan menunggu. Klik gelembung 💬!`;
    else if (!occupied) text = 'Warnet sepi. Pelanggan akan segera datang…';
    else {
      const total = active.reduce((sum, s) => sum + (s.customer ? hourlyRate(s) : 0), 0);
      text = `Potensi pendapatan ${formatRupiah(total)}/jam`;
    }
    if (text !== this.lastStatus) {
      this.lastStatus = text;
      this.setStatus(text);
      this.statusEl?.closest('.floor-status')?.classList.toggle('is-alert',
        Boolean(state.powerTripped || broken || (state.router.owned && !state.router.online)));
    }
  }

  setStatus(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  addFeed(text, tone = '') {
    if (!this.feedEl) return;
    const item = document.createElement('div');
    item.className = `feed-item ${tone}`.trim();
    item.textContent = text;
    this.feedEl.appendChild(item);
    while (this.feedEl.children.length > 4) this.feedEl.firstElementChild?.remove();
    window.setTimeout(() => {
      item.classList.add('is-out');
      window.setTimeout(() => item.remove(), 250);
    }, 4800);
  }

  notify(text, tone = '') {
    this.callbacks.onToast?.(text, tone);
  }

  addFloater(station, text, color = '#2f8d72') {
    if (!this.visibleOnFloor(station)) return;
    const layout = this.layoutFor(station);
    if (!layout) return;
    const p = iso(layout.x, layout.y, 120);
    this.floaters.push({
      x: p.x + rand(-20, 20),
      y: p.y,
      text,
      color,
      life: 1.8,
      max: 1.8,
    });
  }

  updateParticles(dt) {
    this.particles.forEach((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      p.vx *= 0.985;
    });
    this.particles = this.particles.filter((p) => p.life > 0);
    this.floaters.forEach((f) => {
      f.life -= dt;
      f.y -= dt * 28;
    });
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.particles.length > 90) this.particles.splice(0, this.particles.length - 90);
  }

  burstSparks(station) {
    const layout = this.layoutFor(station);
    if (!layout) return;
    const p = iso(layout.x, layout.y, 52);
    const count = Math.max(3, Math.round(11 * (this.graphics?.particles || 1)));
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        type: 'spark',
        x: p.x + rand(-8, 8),
        y: p.y + rand(-26, -4),
        vx: rand(-45, 45),
        vy: rand(-85, -20),
        gravity: 150,
        life: rand(0.25, 0.6),
        max: 0.6,
        size: rand(1.5, 3.2),
        color: pick(['#ffd35c', '#ff9a5b', '#fff1a8']),
      });
    }
  }

  spawnSteam() {
    const p = iso(SNACK.x + 0.6, SNACK.y, 82);
    if (Math.random() > 0.75 * (this.graphics?.particles || 1)) return;
    this.particles.push({
      type: 'steam',
      x: p.x + rand(-15, 15),
      y: p.y + rand(-4, 4),
      vx: rand(-5, 5),
      vy: rand(-20, -12),
      life: rand(1.2, 2.2),
      max: 2.2,
      size: rand(3, 7),
      color: 'rgba(255,255,255,.72)',
    });
  }

  /* ---------------- interaction ---------------- */
  onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    this.pointer.down = true;
    this.pointer.dragging = false;
    this.pointer.startX = event.clientX;
    this.pointer.startY = event.clientY;
    this.pointer.lastX = event.clientX;
    this.pointer.lastY = event.clientY;
    try { this.canvas.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
  }

  onPointerMove(event) {
    if (this.pointer.down) {
      const dx = event.clientX - this.pointer.lastX;
      const dy = event.clientY - this.pointer.lastY;
      if (!this.pointer.dragging && Math.hypot(event.clientX - this.pointer.startX, event.clientY - this.pointer.startY) > 5) {
        this.pointer.dragging = true;
        this.canvas.style.cursor = 'grabbing';
      }
      if (this.pointer.dragging) {
        this.panBy(dx, dy);
        this.pointer.lastX = event.clientX;
        this.pointer.lastY = event.clientY;
      }
      return;
    }
    const point = this.toLogical(event);
    if (!point) return;
    const hit = this.findHit(point.x, point.y);
    this.hover = hit || null;
    this.canvas.style.cursor = hit ? 'pointer' : 'grab';
  }

  onPointerUp(event) {
    if (!this.pointer.down) return;
    const wasDrag = this.pointer.dragging;
    this.pointer.down = false;
    this.pointer.dragging = false;
    try { this.canvas.releasePointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    this.canvas.style.cursor = 'grab';
    if (wasDrag) return;
    const point = this.toLogical(event);
    if (!point) return;
    audio.init();
    const hit = this.findHit(point.x, point.y);
    if (!hit) return;
    if (hit.type === 'order') {
      this.fulfillOrder(hit.station);
    } else if (hit.type === 'router') {
      this.clickRouter();
    } else if (hit.type === 'snack') {
      this.notify(`🍜 Dapur siap! Antarkan pesanan lewat gelembung pelanggan.`, 'good');
      this.addFeed('Mie kuah hangat siap diantar.', 'warn');
      audio.play('order');
    } else if (hit.type === 'cashier') {
      (this.callbacks.onOpenWarnetOs || this.callbacks.onOpenShop)?.();
    } else if (hit.type === 'workbench') {
      this.callbacks.onOpenWorkbench?.();
    } else if (hit.type === 'fusebox') {
      this.callbacks.onPowerFuse?.();
    } else if (hit.type === 'trouble') {
      this.calmTroublemaker(hit.event);
    } else if (hit.type === 'station' || hit.type === 'alert') {
      this.callbacks.onStation?.(hit.station);
    }
  }

  onPointerLeave() {
    if (this.pointer.down) return;
    this.hover = null;
    this.canvas.style.cursor = 'grab';
  }

  toLogical(event) {
    const rect = this.canvas.getBoundingClientRect();
    const t = this.screenTransform();
    const x = (event.clientX - rect.left - t.x) / t.scale;
    const y = (event.clientY - rect.top - t.y) / t.scale;
    return { x, y };
  }

  addHit(hit) {
    this.hits.push(hit);
  }

  findHit(x, y) {
    for (const hit of this.hits) {
      if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) return hit;
    }
    return null;
  }

  fulfillOrder(station) {
    const customer = station.customer;
    if (!customer?.order) return;
    const order = customer.order;
    const bonus = order.reward + (station.customRig ? 80 : 0);
    addCash(bonus, { category: 'Pemasukan Lain', description: `Pesanan ${order.label} · ${customer.name}` });
    customer.order = null;
    customer.orderServed = true;
    customer.happiness = Math.min(100, customer.happiness + 20);
    customer.orderTimer = rand(35, 55);
    station.condition = Math.max(40, station.condition - 1);
    this.addFloater(station, `+${formatRupiah(bonus)}`, '#b87916');
    this.addFeed(`${customer.name} senang! ${order.label} ${order.icon} +${formatRupiah(bonus)}`, 'good');
    this.notify(`${order.icon} ${order.label} diantar! +${formatRupiah(bonus)}`, 'cash');
    audio.play('cash');
    saveGame();
  }

  clickRouter() {
    if (state.router.online) {
      this.notify('📶 WiFi aman. Sinyal kuat, pelanggan senang.', 'good');
      audio.play('click');
      return;
    }
    if (this.routerReboot > 0) {
      this.notify('📶 Router sedang reboot, tunggu sebentar…', '');
      return;
    }
    this.routerReboot = 3.2;
    this.addFeed('Router di-reboot. Menyambung ulang…', 'warn');
    this.notify('🔄 Router reboot 3 detik…', '');
    audio.play('ratchet');
  }

  get screenRouter() {
    return iso(6.8, 0, 127);
  }

  /* ---------------- rendering: scene shell ---------------- */
  render(now = performance.now()) {
    const { ctx } = this;
    const { dpr } = this.view;
    const { scale, x: offsetX, y: offsetY } = this.screenTransform();
    if (!ctx) return;
    this.hits = [];
    this.empty = !state.stations.some(stationIsActive);
    this.currentLight = sampleLight(state.gameTimeMinutes);
    // All full-screen layers use the same world bounds, including during pan and zoom.
    this.bounds = [-offsetX / scale - 1, -offsetY / scale - 1,
      this.view.cssW / scale + 2, this.view.cssH / scale + 2];
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    this.drawSceneBase(now);
    this.drawExterior(now);
    this.drawFoundation();
    this.drawWalls(now);
    this.drawWallDecor(now);
    this.drawFloor(now);
    this.drawRoomDecor(now);
    this.drawEntities(now);
    this.drawWalkers(now);
    this.drawTrouble(now);
    this.drawStaff(now);
    this.drawAmbient(now);
    this.drawNightOverlay(now);
    this.drawBlackout(now);
    this.drawExteriorGlow(now);
    this.drawAlertsAndOrders(now);
    this.drawHoverHint(now);

    this.hits.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }

  drawSceneBase(now) {
    const { ctx } = this;
    const light = this.currentLighting();
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, light.sky[0]);
    sky.addColorStop(0.52, light.sky[1]);
    sky.addColorStop(1, light.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(...this.bounds);

    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - light.night * 0.8);
    ctx.fillStyle = light.warm > 0.15 ? '#ffe2b8' : '#fff8df';
    for (let i = 0; i < 7; i += 1) {
      const x = 70 + i * 175;
      const sway = Math.sin(now * 0.00025 + i) * 12;
      ctx.beginPath();
      ctx.ellipse(x + sway, 50 + (i % 3) * 26, 62, 17, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.drawNightSky(light, now);
    this.drawGroundBand(light);

    if (this.floor === 2) {
      ctx.save();
      ctx.fillStyle = 'rgba(116, 88, 190, .14)';
      ctx.fillRect(...this.bounds);
      ctx.restore();
    }
  }

  drawNightSky(light, now) {
    const alpha = clamp((light.night - 0.28) / 0.5, 0, 1);
    if (alpha < 0.01) return;
    const { ctx } = this;
    ctx.save();
    const moonX = 1182; const moonY = 86;
    const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 86);
    halo.addColorStop(0, `rgba(255, 248, 214, ${0.38 * alpha})`);
    halo.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(moonX, moonY, 86, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff6d9';
    ctx.beginPath(); ctx.arc(moonX, moonY, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(232, 220, 176, .5)';
    ctx.beginPath(); ctx.arc(moonX + 9, moonY - 7, 17, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 44; i += 1) {
      const x = 26 + ((i * 157) % (VIEW_W - 52));
      const y = 14 + ((i * i * 41) % 168);
      const twinkle = 0.35 + 0.5 * Math.abs(Math.sin(now * 0.0009 + i * 1.9));
      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = i % 8 === 0 ? '#ffe9b0' : '#e6eeff';
      const size = i % 7 === 0 ? 2.4 : 1.5;
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  }

  /* Wide ground apron so the shophouse sits in a neighbourhood, not a void. */
  drawGroundBand(light) {
    const { ctx } = this;
    const horizon = 204;
    const grad = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
    grad.addColorStop(0, '#c3dda9');
    grad.addColorStop(0.45, '#d7e4ae');
    grad.addColorStop(1, '#b2d6a2');
    ctx.fillStyle = grad;
    const [left, top, width, height] = this.bounds;
    const apron = () => {
      ctx.beginPath();
      ctx.moveTo(left - VIEW_W, horizon + 16);
      ctx.lineTo(-40, horizon + 16);
      ctx.quadraticCurveTo(VIEW_W * 0.2, horizon - 10, VIEW_W * 0.44, horizon + 2);
      ctx.quadraticCurveTo(VIEW_W * 0.68, horizon + 15, VIEW_W * 0.85, horizon + 5);
      ctx.quadraticCurveTo(VIEW_W * 0.93, horizon - 2, VIEW_W + 40, horizon + 12);
      ctx.lineTo(left + width + VIEW_W, horizon + 12);
      ctx.lineTo(left + width + VIEW_W, top + height + VIEW_H);
      ctx.lineTo(left - VIEW_W, top + height + VIEW_H);
      ctx.closePath();
    };
    apron();
    ctx.fill();
    const night = light?.night || 0;
    if (night > 0.02) {
      ctx.fillStyle = `rgba(16, 24, 48, ${night * 0.34})`;
      apron();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(120, 138, 92, .16)';
    for (let i = 0; i < 30; i += 1) {
      const x = 18 + ((i * 241) % (VIEW_W - 36));
      const y = horizon + 16 + ((i * 97) % 70);
      ctx.beginPath();
      ctx.ellipse(x, y, 9 + (i % 4) * 3, 2.4, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small clumps of grass and flowers along the verge.
    for (let i = 0; i < 190; i += 1) {
      const x = (i * 347) % 2400 - 480;
      const y = horizon + 34 + ((i * 137) % 720);
      if (x < left || x > left + width || y > top + height) continue;
      ctx.fillStyle = i % 4 ? '#6fa25e55' : '#fff9c0';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 1.7, 0.65, 0, Math.PI * 2);
      ctx.ellipse(x + 6, y, 3, 1.5, -0.9, 0, Math.PI * 2);
      ctx.fill();
      if (i % 4 === 0) {
        ctx.fillStyle = '#ffa849';
        ctx.beginPath(); ctx.arc(x + 3, y - 3, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawFoundation() {
    const { ctx } = this;
    const w = this.roomWidth();
    const a = iso(0, 8), b = iso(w, 8), c = iso(w, 0);
    const lower = p => ({ x: p.x, y: p.y + 15 });
    ctx.save();
    ctx.shadowColor = '#42331c55';
    ctx.shadowBlur = this.graphics.shadows ? 20 : 0;
    ctx.shadowOffsetY = 8;
    poly(ctx, [lower(a), lower(b), lower(c), iso(0, 0)], '#836640');
    ctx.restore();
    poly(ctx, [a, b, lower(b), lower(a)], '#a96841', '#945637', 1.5);
    poly(ctx, [b, c, lower(c), lower(b)], '#cc8b55', '#945637', 1.5);
  }

  exteriorLampBases() {
    return [
      ...[5.55, 9.95, 13.55].map((x) => ({ x, y: -1.05 })),
      { x: -1.6, y: 11.2 },
      { x: 17.4, y: 9.0 },
    ].map((spot) => iso(spot.x, spot.y));
  }

  drawExterior(now) {
    const { ctx } = this;
    const p = (x, y, z = 0) => iso(x, y, z);

    ctx.save();
    this.ensureCityCache();
    if (this.cityCache) ctx.drawImage(this.cityCache, 0, 0);
    else this.drawBackdrop(now);

    // warm plaza / ground band outside the shophouse
    poly(ctx, [p(3.0, -6.6), p(15.7, -6.6), p(15.7, 0.5), p(3.0, 0.5)], '#e9dcc6', '#c9b08e', 1.5);

    // perimeter road along the acquired shophouse wing
    if (state.expansions?.side) {
      poly(ctx, [p(15.12, -6.6), p(18.6, -6.6), p(18.6, 9.0), p(15.12, 9.0)], '#6b7481', '#4c5560', 2);
      ctx.save();
      ctx.strokeStyle = '#f5e7b8';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 12]);
      const a = p(16.85, -6.2); const b = p(16.85, 8.6);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();
      poly(ctx, [p(15.0, -6.6), p(15.28, -6.6), p(15.28, 9.0), p(15.0, 9.0)], '#e3d3b8', '#c1a986', 1);
      this.drawStreetLamp(p(16.2, 2.4), now, 3);
      this.drawStreetLamp(p(16.2, -4.4), now, 4);
    }

    // isometric sidewalk
    poly(ctx, [p(4.3, -2.2), p(14.3, -2.2), p(14.3, -0.08), p(4.3, -0.08)], '#f2e7d2', '#d3bd9c', 1.5);
    ctx.save();
    poly(ctx, [p(4.3, -2.2), p(14.3, -2.2), p(14.3, -0.08), p(4.3, -0.08)], null);
    ctx.clip();
    ctx.strokeStyle = 'rgba(170, 138, 100, .18)';
    ctx.lineWidth = 1;
    for (let x = 4.5; x <= 14.3; x += 0.55) {
      const a = p(x, -2.2); const b = p(x, -0.08);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let y = -2.1; y <= -0.08; y += 0.5) {
      const a = p(4.3, y); const b = p(14.3, y);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
    // curb lip
    poly(ctx, [p(4.3, -2.2), p(14.3, -2.2), p(14.3, -2.35), p(4.3, -2.35)], '#d7c3a3', '#b9a180', 1);

    // two-lane asphalt road
    poly(ctx, [p(4.25, -2.35), p(14.35, -2.35), p(14.35, -5.25), p(4.25, -5.25)], '#6b7481', '#4c5560', 2);
    ctx.save();
    poly(ctx, [p(4.25, -2.35), p(14.35, -2.35), p(14.35, -5.25), p(4.25, -5.25)], null);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, .16)';
    ctx.lineWidth = 1.5;
    for (let x = 4.4; x < 14.4; x += 0.9) {
      const a = p(x, -2.45); const b = p(x, -5.15);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // dashed center line
    ctx.strokeStyle = '#f5e7b8';
    ctx.lineWidth = 3;
    ctx.setLineDash([13, 11]);
    const la = p(4.5, -3.8); const lb = p(14.3, -3.8);
    ctx.beginPath(); ctx.moveTo(la.x, la.y); ctx.lineTo(lb.x, lb.y); ctx.stroke();
    ctx.setLineDash([]);
    // edge lines
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 2;
    [ -2.55, -5.05 ].forEach((y) => {
      const a = p(4.5, y); const b = p(14.25, y);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    // zebra crossing
    ctx.fillStyle = 'rgba(255, 252, 238, .88)';
    for (let x = 12.55; x < 14.15; x += 0.32) {
      poly(ctx, [p(x, -2.5), p(x + 0.17, -2.5), p(x + 0.17, -5.1), p(x, -5.1)], 'rgba(255, 252, 238, .88)');
    }
    ctx.restore();

    // tiled porch in front of the glass entrance
    poly(ctx, [p(9.05, -1.85), p(11.75, -1.85), p(11.75, 0.2), p(9.05, 0.2)], '#f7ead4', '#cdb28e', 2);
    ctx.save();
    poly(ctx, [p(9.05, -1.85), p(11.75, -1.85), p(11.75, 0.2), p(9.05, 0.2)], null);
    ctx.clip();
    ctx.strokeStyle = 'rgba(176, 138, 96, .26)';
    ctx.lineWidth = 1.4;
    for (let x = 9.2; x < 11.8; x += 0.45) {
      const a = p(x, -1.85); const b = p(x, 0.2);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let y = -1.7; y < 0.2; y += 0.42) {
      const a = p(9.05, y); const b = p(11.75, y);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();

    // potted plants + welcome mat + parked motorbikes
    this.drawPottedPlant(p(9.3, -1.05), now);
    this.drawPottedPlant(p(11.5, -1.15), now);
    this.drawParkedBike(p(11.95, -1.2), now);
    this.drawParkedBike(p(12.55, -0.72), now);
    this.drawOutdoorSign(p(8.65, -1.3), now);

    // street lamps + utility poles with overhead cables
    this.exteriorLampBases().forEach((base, index) => this.drawStreetLamp(base, now, index));
    this.drawUtilityPoles(now);

    // ambient pedestrians on the sidewalk
    this.pedestrians.slice(0, this.graphics.pedestrians).forEach((ped) => this.drawPedestrian(ped, now));
    // pooled traffic
    this.vehicles.slice(0, this.graphics.traffic).forEach((vehicle) => this.drawVehicle(vehicle, now));
    // foreground greenery anchors the wider lot
    this.drawBackgroundTree(-80, 448, 1.5);
    this.drawBackgroundTree(46, 616, 1.3);
    this.drawBackgroundTree(134, 654, 1.75);
    this.drawBackgroundTree(232, 706, 0.85);
    this.drawBackgroundTree(342, 788, 1.6);
    this.drawBackgroundTree(1392, 632, 1.15);
    this.drawBackgroundTree(1460, 672, 1.6);
    this.drawBackgroundTree(1550, 455, 1.5);
    ctx.restore();
  }

  ensureCityCache() {
    if (this.cityCache) return;
    const canvas = document.createElement('canvas');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const previous = this.ctx;
    this.ctx = canvas.getContext('2d');
    this.drawBackdrop(performance.now());
    this.ctx = previous;
    this.cityCache = canvas;
  }

  drawBackdrop(now) {
    const { ctx } = this;
    // neighboring shophouse silhouettes framing the top edge
    const blocks = [
      { x: 40, y: 96, w: 150, h: 104, c: '#f3d8b7', roof: '#d8ab7d' },
      { x: 205, y: 74, w: 128, h: 126, c: '#ead9c8', roof: '#c9a585' },
      { x: 348, y: 102, w: 166, h: 96, c: '#f6e3bf', roof: '#dcb283' },
      { x: 1268, y: 86, w: 150, h: 118, c: '#f0d6b4', roof: '#d4a87b' },
    ];
    blocks.forEach((block, index) => {
      ctx.fillStyle = block.c;
      rr(ctx, block.x, block.y, block.w, block.h, 7);
      ctx.fill();
      ctx.fillStyle = block.roof;
      rr(ctx, block.x - 6, block.y - 9, block.w + 12, 15, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 249, 232, .8)';
      for (let i = 0; i < 3; i += 1) {
        rr(ctx, block.x + 16 + i * 38, block.y + 26, 20, 22, 3);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(124, 88, 56, .22)';
      rr(ctx, block.x + 14, block.y + block.h - 34, block.w - 28, 18, 3);
      ctx.fill();
      if (index % 2 === 0) this.drawBackgroundTree(block.x + block.w + 18, block.y + block.h - 6, 0.8);
    });
    // minimarket, warkop, back alley, AC units, bins, poles, perimeter road

    const minimarket = { x: 520, y: 84, w: 168, h: 112 };
    ctx.fillStyle = '#d7eef0';
    rr(ctx, minimarket.x, minimarket.y, minimarket.w, minimarket.h, 7); ctx.fill();
    ctx.fillStyle = '#79c9c2';
    rr(ctx, minimarket.x - 6, minimarket.y - 24, minimarket.w + 12, 25, 6); ctx.fill();
    ctx.fillStyle = '#2e7f75';
    ctx.font = '800 13px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MINIMARKET', minimarket.x + minimarket.w / 2, minimarket.y - 6);
    ctx.fillStyle = 'rgba(255, 252, 236, .9)';
    rr(ctx, minimarket.x + 14, minimarket.y + 32, 58, 46, 3); ctx.fill();
    rr(ctx, minimarket.x + 86, minimarket.y + 32, 58, 46, 3); ctx.fill();

    const warkop = { x: 918, y: 92, w: 142, h: 104 };
    ctx.fillStyle = '#f4dfbd';
    rr(ctx, warkop.x, warkop.y, warkop.w, warkop.h, 7); ctx.fill();
    ctx.fillStyle = '#b97943';
    rr(ctx, warkop.x - 8, warkop.y - 18, warkop.w + 16, 20, 5); ctx.fill();
    ctx.fillStyle = '#fff4d6';
    ctx.font = '800 11px "Baloo 2", sans-serif';
    ctx.fillText('WARKOP', warkop.x + warkop.w / 2, warkop.y - 3);
    ctx.fillStyle = 'rgba(99, 66, 42, .5)';
    rr(ctx, warkop.x + 16, warkop.y + 34, 46, 38, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255, 237, 190, .9)';
    rr(ctx, warkop.x + 30, warkop.y + 46, 18, 26, 2); ctx.fill();

    // narrow back alley between the shophouses
    ctx.fillStyle = 'rgba(64, 75, 85, .28)';
    rr(ctx, 1080, 76, 54, 138, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 226, .35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const y = 92 + i * 24;
      ctx.beginPath(); ctx.moveTo(1082, y); ctx.lineTo(1130, y + 4); ctx.stroke();
    }

    // wall AC units + bins + poles
    ctx.fillStyle = '#c4d5d2';
    [74, 370, 1312].forEach((x) => {
      rr(ctx, x, 210, 34, 20, 3); ctx.fill();
      ctx.fillStyle = 'rgba(70, 90, 88, .35)';
      rr(ctx, x + 5, 215, 24, 3, 1); ctx.fill();
      ctx.fillStyle = '#c4d5d2';
    });
    [232, 562, 1240].forEach((x, index) => {
      ctx.fillStyle = index % 2 ? '#6f9a86' : '#7e8d99';
      rr(ctx, x, 246, 24, 30, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, .25)';
      rr(ctx, x + 4, 251, 16, 4, 2); ctx.fill();
    });
    [118, 402, 702, 1188, 1396].forEach((x) => {
      ctx.strokeStyle = '#9a7a58'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, 286); ctx.lineTo(x, 196); ctx.stroke();
      ctx.strokeStyle = 'rgba(70, 80, 92, .45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - 12, 200); ctx.quadraticCurveTo(x, 190, x + 12, 202); ctx.stroke();
    });

    // distant trees on the left
    this.drawBackgroundTree(92, 330, 1.15);
    this.drawBackgroundTree(178, 402, 0.9);
    this.drawBackgroundTree(1340, 356, 1);
    void now;
  }

  drawBackgroundTree(x, y, scale) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(120, 92, 60, .16)';
    ctx.beginPath(); ctx.ellipse(0, 4, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a9794e';
    rr(ctx, -4, -38, 8, 42, 3); ctx.fill();
    ctx.fillStyle = '#8ecf9e';
    ctx.beginPath(); ctx.ellipse(0, -52, 32, 25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8dfb2';
    ctx.beginPath(); ctx.ellipse(-12, -60, 20, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7cc28e';
    ctx.beginPath(); ctx.ellipse(13, -44, 19, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawPottedPlant(base, now) {
    const { ctx } = this;
    const sway = Math.sin(now * 0.002 + base.x * 0.05) * 1.6;
    this.shadowAt({ x: base.x, y: base.y + 2 }, 14, 5, 0.14);
    ctx.fillStyle = '#c97b55';
    poly(ctx, [
      { x: base.x - 9, y: base.y - 4 }, { x: base.x + 9, y: base.y - 4 },
      { x: base.x + 6, y: base.y + 12 }, { x: base.x - 6, y: base.y + 12 },
    ], '#c97b55', '#a25c3c', 1.5);
    ctx.strokeStyle = '#5f9d6a'; ctx.lineWidth = 2;
    [-5, 0, 5].forEach((dx, index) => {
      ctx.beginPath();
      ctx.moveTo(base.x + dx * 0.4, base.y - 4);
      ctx.quadraticCurveTo(base.x + dx + sway, base.y - 24, base.x + dx * 1.4 + sway, base.y - 34 - index * 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#85d49a';
    [[-7, -30], [4, -36], [9, -26]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.ellipse(base.x + dx + sway, base.y + dy, 6, 4, -0.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawParkedBike(base, now) {
    const { ctx } = this;
    this.shadowAt({ x: base.x, y: base.y + 4 }, 22, 6, 0.16);
    ctx.save();
    ctx.translate(base.x, base.y);
    ctx.rotate(0.46);
    ctx.strokeStyle = '#58606b'; ctx.lineWidth = 2.4;
    [-14, 14].forEach((dx) => {
      ctx.beginPath(); ctx.arc(dx, 0, 7, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.strokeStyle = '#d16b58'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-12, -1); ctx.lineTo(-2, -13); ctx.lineTo(11, -6); ctx.stroke();
    ctx.fillStyle = '#f0d6b0';
    rr(ctx, -5, -19, 10, 6, 2); ctx.fill();
    ctx.strokeStyle = '#8f959e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(17, -13); ctx.stroke();
    ctx.restore();
    void now;
  }

  drawOutdoorSign(base, now) {
    const { ctx } = this;
    const lamp = this.lampLevel();
    const glow = lamp > 0.3 || state.powerTripped;
    this.shadowAt({ x: base.x, y: base.y + 3 }, 15, 5, 0.14);
    ctx.strokeStyle = '#b07c4c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(base.x - 8, base.y + 4); ctx.lineTo(base.x - 6, base.y - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x + 8, base.y + 4); ctx.lineTo(base.x + 6, base.y - 30); ctx.stroke();
    ctx.save();
    ctx.translate(base.x, base.y - 34);
    ctx.rotate(-0.02);
    ctx.shadowColor = glow ? 'rgba(255, 205, 120, .9)' : 'transparent';
    ctx.shadowBlur = glow ? 6 + lamp * 12 : 0;
    ctx.fillStyle = glow ? '#fff6cf' : '#fff8e6';
    ctx.strokeStyle = '#d1a16d'; ctx.lineWidth = 2;
    rr(ctx, -22, -12, 44, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d4793e';
    ctx.font = '800 9px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARNET', 0, -1);
    ctx.fillStyle = '#8a6a48';
    ctx.font = '800 7px "Nunito", sans-serif';
    ctx.fillText('OPEN 24J', 0, 8);
    ctx.restore();
    void now;
  }

  drawStreetLamp(base, now, index) {
    const { ctx } = this;
    const lampLevel = this.lampLevel();
    const glow = lampLevel > 0.2 || state.powerTripped;
    const flicker = 0.85 + Math.sin(now * 0.004 + index * 1.7) * 0.12;
    this.shadowAt({ x: base.x, y: base.y + 3 }, 16, 5, 0.18);
    // warm pooled light on the pavement
    if (this.graphics?.lightPools) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (state.powerTripped ? 0.55 : 0.16 + lampLevel * 0.38) * flicker;
      const pool = ctx.createRadialGradient(base.x + 16, base.y - 2, 3, base.x + 16, base.y - 2, 70);
      pool.addColorStop(0, 'rgba(255, 240, 176, .8)');
      pool.addColorStop(1, 'rgba(255, 236, 160, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(base.x + 16, base.y - 2, 70, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#8b929c'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 88); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x, base.y - 88); ctx.lineTo(base.x + 16, base.y - 96); ctx.stroke();
    ctx.fillStyle = glow ? '#fff0b0' : '#e4dcc6';
    ctx.strokeStyle = '#a08a66'; ctx.lineWidth = 2;
    rr(ctx, base.x + 8, base.y - 103, 20, 9, 4); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.globalAlpha = (state.powerTripped ? 0.5 : 0.12 + lampLevel * 0.36) * flicker;
    const halo = ctx.createRadialGradient(base.x + 18, base.y - 98, 2, base.x + 18, base.y - 98, 62);
    halo.addColorStop(0, '#fff6c8');
    halo.addColorStop(0.45, 'rgba(255, 238, 170, .55)');
    halo.addColorStop(1, 'rgba(255, 238, 170, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(base.x + 18, base.y - 98, 62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    void now;
  }

  drawUtilityPoles(now) {
    const { ctx } = this;
    const poles = [5.15, 8.5, 11.9].map((x) => iso(x, -0.55, 0));
    poles.forEach((base) => {
      ctx.strokeStyle = '#9a7a58'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 112); ctx.stroke();
      ctx.strokeStyle = '#7c5f42'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(base.x - 15, base.y - 104); ctx.lineTo(base.x + 15, base.y - 104); ctx.stroke();
      [-9, 0, 9].forEach((dx) => {
        ctx.fillStyle = '#d9e4e8';
        ctx.beginPath(); ctx.arc(base.x + dx, base.y - 108, 2.4, 0, Math.PI * 2); ctx.fill();
      });
    });
    ctx.strokeStyle = 'rgba(56, 62, 70, .6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < poles.length - 1; i += 1) {
      const a = poles[i]; const b = poles[i + 1];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 108);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 92, b.x, b.y - 108);
      ctx.stroke();
    }
    // cable drop into the wall fuse box
    const fuse = iso(8.45, 0, 82);
    const source = poles[1];
    ctx.beginPath();
    ctx.moveTo(source.x + 6, source.y - 108);
    ctx.quadraticCurveTo(source.x + 20, source.y - 74, fuse.x, fuse.y - 6);
    ctx.stroke();
    void now;
  }

  drawPedestrian(ped, now) {
    const { ctx } = this;
    const base = iso(ped.x, ped.y, 0);
    const bob = Math.abs(Math.sin(ped.phase)) * 1.6;
    this.shadowAt({ x: base.x, y: base.y + 3 }, 12, 4, 0.14);
    ctx.save();
    ctx.translate(base.x, base.y - bob);
    ctx.fillStyle = ped.color;
    rr(ctx, -5, -20, 10, 14, 4); ctx.fill();
    ctx.fillStyle = '#f0c9a4';
    ctx.beginPath(); ctx.arc(0, -25, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#54402f';
    ctx.beginPath(); ctx.arc(0, -27, 5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 2;
    const stride = Math.sin(ped.phase) * 4;
    ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-2 + stride, 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(2 - stride, 1); ctx.stroke();
    ctx.restore();
  }

  drawVehicle(vehicle, now) {
    const { ctx } = this;
    const laneY = vehicle.lane === 0 ? -3.0 : -4.25;
    const base = iso(vehicle.x, laneY, 0);
    const dir = vehicle.lane === 0 ? 1 : -1;
    const bob = Math.sin(now * 0.006 + vehicle.x) * 0.6;
    this.shadowAt({ x: base.x, y: base.y + 4 }, vehicle.kind === 'motor' ? 20 : 32, 8, 0.2);
    ctx.save();
    ctx.translate(base.x, base.y + bob);
    ctx.rotate(0.4636);
    ctx.scale(dir, 1);
    if (vehicle.kind === 'motor') {
      ctx.strokeStyle = '#4f5760'; ctx.lineWidth = 2.2;
      [-11, 11].forEach((dx) => { ctx.beginPath(); ctx.arc(dx, 0, 6, 0, Math.PI * 2); ctx.stroke(); });
      ctx.fillStyle = vehicle.color;
      rr(ctx, -9, -13, 20, 9, 4); ctx.fill();
      ctx.fillStyle = '#f5d8a8';
      rr(ctx, -3, -21, 9, 8, 3); ctx.fill();
    } else if (vehicle.kind === 'angkot') {
      ctx.fillStyle = vehicle.color;
      rr(ctx, -28, -24, 55, 24, 6); ctx.fill();
      ctx.fillStyle = '#eaf6f8';
      rr(ctx, -19, -21, 17, 10, 2); ctx.fill();
      rr(ctx, 1, -21, 15, 10, 2); ctx.fill();
      ctx.fillStyle = 'rgba(90, 74, 58, .35)';
      rr(ctx, -24, -8, 46, 5, 2); ctx.fill();
      ctx.fillStyle = '#3b3f46';
      [-17, 16].forEach((dx) => { ctx.beginPath(); ctx.arc(dx, 1, 4, 0, Math.PI * 2); ctx.fill(); });
    } else {
      ctx.fillStyle = vehicle.color;
      rr(ctx, -24, -20, 48, 19, 7); ctx.fill();
      ctx.fillStyle = '#dff2f6';
      rr(ctx, -16, -18, 14, 8, 2); ctx.fill();
      rr(ctx, 1, -18, 12, 8, 2); ctx.fill();
      ctx.fillStyle = '#3b3f46';
      [-14, 14].forEach((dx) => { ctx.beginPath(); ctx.arc(dx, 0, 3.6, 0, Math.PI * 2); ctx.fill(); });
    }
    ctx.fillStyle = '#fff1b8';
    rr(ctx, 22, -12, 3, 4, 1); ctx.fill();
    ctx.fillStyle = '#e8836c';
    rr(ctx, -25, -12, 3, 4, 1); ctx.fill();
    ctx.restore();
  }

  drawBlackout(now) {
    if (!state.powerTripped) return;
    const { ctx } = this;
    const p = (x, y, z = 0) => iso(x, y, z);
    const roomW = this.roomWidth();
    ctx.save();
    // interior floor + both visible walls dim to emergency blue
    poly(ctx, [p(0, 0), p(roomW, 0), p(roomW, 8), p(0, 8)], 'rgba(20, 34, 66, .62)');
    poly(ctx, [p(0, 0), p(roomW, 0), p(roomW, 0, 152), p(0, 0, 152)], 'rgba(17, 29, 58, .58)');
    poly(ctx, [p(0, 0), p(0, 8), p(0, 8, 152), p(0, 0, 152)], 'rgba(14, 25, 52, .52)');
    // weak emergency pool near the entrance
    const door = p(9.6, 2.3, 8);
    const glow = ctx.createRadialGradient(door.x, door.y, 4, door.x, door.y, 120);
    glow.addColorStop(0, 'rgba(120, 180, 255, .22)');
    glow.addColorStop(1, 'rgba(90, 140, 230, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(door.x, door.y, 120, 0, Math.PI * 2); ctx.fill();

    // highlighted fuse box (MCB panel)
    const fuse = p(8.45, 0, 82);
    const pulse = 0.6 + Math.sin(now * 0.006) * 0.4;
    ctx.save();
    ctx.translate(fuse.x, fuse.y);
    ctx.rotate(0.4636);
    ctx.strokeStyle = `rgba(255, 205, 100, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    rr(ctx, -36, -40, 72, 80, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 219, 130, .95)';
    ctx.font = '800 10px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MCB', 0, -46);
    ctx.restore();
    this.addHit({ type: 'fusebox', x: fuse.x - 40, y: fuse.y - 44, w: 80, h: 88, priority: 8 });
    ctx.restore();
  }

  drawNightOverlay(now) {
    const light = this.currentLighting();
    if (light.night < 0.01 && light.warm < 0.01) return;
    const { ctx } = this;
    if (light.night > 0.01) {
      const dusk = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      dusk.addColorStop(0, `rgba(10, 18, 44, ${light.night * 0.58})`);
      dusk.addColorStop(0.55, `rgba(18, 28, 62, ${light.night * 0.42})`);
      dusk.addColorStop(1, `rgba(40, 36, 64, ${light.night * 0.3})`);
      ctx.fillStyle = dusk;
      ctx.fillRect(...this.bounds);
    }
    if (light.warm > 0.01) {
      const glow = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.75);
      glow.addColorStop(0, `rgba(255, 146, 74, ${light.warm * 0.2})`);
      glow.addColorStop(1, 'rgba(255, 160, 90, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(...this.bounds);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (this.graphics.lightPools && light.lamp > 0.05) {
      this.exteriorLampBases().forEach((lamp) => {
        const pool = ctx.createRadialGradient(lamp.x + 16, lamp.y - 6, 3, lamp.x + 16, lamp.y - 6, 78);
        pool.addColorStop(0, `rgba(255, 226, 150, ${0.2 * light.lamp})`);
        pool.addColorStop(1, 'rgba(255, 220, 140, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath(); ctx.ellipse(lamp.x + 16, lamp.y - 6, 78, 32, 0, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
    void now;
  }

  drawExteriorGlow(now) {
    if (!this.graphics?.lightPools) return;
    const { ctx } = this;
    const lamp = this.lampLevel();
    const boost = lamp > 0.2 || state.powerTripped;
    const alpha = state.powerTripped ? 0.55 : 0.18 + lamp * 0.42;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.vehicles.forEach((vehicle) => {
      const laneY = vehicle.lane === 0 ? -3.0 : -4.25;
      const base = iso(vehicle.x, laneY, 0);
      const dir = vehicle.lane === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(base.x, base.y - 10);
      ctx.rotate(0.4636);
      ctx.scale(dir, 1);
      const cone = ctx.createLinearGradient(24, 0, 128, 0);
      cone.addColorStop(0, `rgba(255, 243, 184, ${alpha})`);
      cone.addColorStop(1, 'rgba(255, 236, 160, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(22, -3);
      ctx.lineTo(118, -30);
      ctx.lineTo(118, 26);
      ctx.lineTo(22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255, 247, 200, ${boost ? 0.9 : 0.5})`;
      rr(ctx, 21, -13, 4, 5, 1); ctx.fill();
      ctx.restore();
    });
    this.exteriorLampBases().forEach((head) => {
      const halo = ctx.createRadialGradient(head.x + 18, head.y - 98, 2, head.x + 18, head.y - 98, 58);
      halo.addColorStop(0, `rgba(255, 240, 168, ${0.16 + lamp * 0.3})`);
      halo.addColorStop(1, 'rgba(255, 235, 160, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(head.x + 18, head.y - 98, 58, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    void now;
  }

  /* ---------------- rendering: walls ---------------- */
  drawWalls(now) {
    const { ctx } = this;
    const p = (x, y, z) => iso(x, y, z);
    const wallH = 152;
    const roomW = this.roomWidth();

    const rightWall = ctx.createLinearGradient(600, 18, 1062, 399);
    rightWall.addColorStop(0, '#fff1d3');
    rightWall.addColorStop(0.65, '#ffe6c2');
    rightWall.addColorStop(1, '#f6d1a6');
    poly(ctx, [p(0, 0, 0), p(roomW, 0, 0), p(roomW, 0, wallH), p(0, 0, wallH)], rightWall, '#d8ae7c', 1.5);

    const leftWall = ctx.createLinearGradient(264, 186, 600, 336);
    leftWall.addColorStop(0, '#f7d8ac');
    leftWall.addColorStop(0.7, '#ffe4bd');
    leftWall.addColorStop(1, '#ffefd2');
    poly(ctx, [p(0, 0, 0), p(0, 8, 0), p(0, 8, wallH), p(0, 0, wallH)], leftWall, '#d8ae7c', 1.5);

    ctx.save();
    ctx.strokeStyle = 'rgba(170, 117, 70, .12)';
    ctx.lineWidth = 1;
    for (let x = 1; x < roomW; x += 1) {
      const a = p(x, 0, 0);
      const b = p(x, 0, wallH);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let y = 1; y < 8; y += 1) {
      const a = p(0, y, 0);
      const b = p(0, y, wallH);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();

    // wainscot band
    poly(ctx, [p(0, 0, 0), p(roomW, 0, 0), p(roomW, 0, 34), p(0, 0, 34)], 'rgba(197, 135, 83, .5)');
    poly(ctx, [p(0, 0, 0), p(0, 8, 0), p(0, 8, 34), p(0, 0, 34)], 'rgba(178, 116, 70, .42)');
    const trimA = p(0, 0, 35); const trimB = p(roomW, 0, 35);
    ctx.strokeStyle = '#c88f5b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(trimA.x, trimA.y); ctx.lineTo(trimB.x, trimB.y); ctx.stroke();
    const trimC = p(0, 8, 35);
    ctx.beginPath(); ctx.moveTo(trimA.x, trimA.y); ctx.lineTo(trimC.x, trimC.y); ctx.stroke();

    // corner shadow
    const corner = p(0, 0, 0);
    const cornerTop = p(0, 0, wallH);
    ctx.strokeStyle = 'rgba(135, 85, 48, .12)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(corner.x, corner.y); ctx.lineTo(cornerTop.x, cornerTop.y); ctx.stroke();
    void now;
  }

  drawWallDecor(now) {
    const { ctx } = this;
    const p = (x, y, z) => iso(x, y, z);

    // large morning window on right wall
    const wA = p(1.85, 0, 54);
    const wB = p(4.7, 0, 54);
    const wC = p(4.7, 0, 134);
    const wD = p(1.85, 0, 134);
    ctx.save();
    poly(ctx, [wA, wB, wC, wD], '#bfeef5', '#d39a63', 5);
    ctx.clip();
    const sky = ctx.createLinearGradient(675, 130, 793, 260);
    sky.addColorStop(0, '#9fe8f5');
    sky.addColorStop(0.6, '#d9f7ef');
    sky.addColorStop(1, '#ffe4ad');
    ctx.fillStyle = sky;
    ctx.fillRect(660, 110, 160, 180);
    ctx.fillStyle = 'rgba(255, 247, 189, .95)';
    ctx.beginPath(); ctx.arc(768, 167, 23, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(713, 163, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(724, 171, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(122, 192, 147, .6)';
    ctx.beginPath(); ctx.ellipse(740, 253, 62, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    poly(ctx, [wA, wB, wC, wD], null, '#cb915b', 4);
    ctx.strokeStyle = '#efcda5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(734, 138); ctx.lineTo(734, 253); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(677, 190); ctx.lineTo(795, 230); ctx.stroke();

    // small curtains
    ctx.save();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fff2d9'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(wD.x + 6, wD.y + 6); ctx.lineTo(wD.x - 5, wD.y + 50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wA.x - 6, wA.y - 2); ctx.lineTo(wA.x + 2, wA.y + 42); ctx.stroke();
    ctx.restore();

    // calendar & clock
    const clock = p(5.75, 0, 120);
    ctx.save();
    ctx.translate(clock.x, clock.y);
    ctx.rotate(0.02);
    ctx.fillStyle = '#fff9e9'; ctx.strokeStyle = '#bd8957'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5b5f58'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 4); ctx.stroke();
    ctx.fillStyle = '#d48754'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // string lights only after the neon upgrade
    if (decorVisible('neon')) {
      for (let i = 0; i < 8; i += 1) {
        const a = p(0.6 + i * 1.35, 0, 146);
        ctx.fillStyle = i % 2 ? '#ffdda1' : '#fff0c2';
        ctx.beginPath(); ctx.arc(a.x, a.y + 8, 3.3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(178, 126, 75, .45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(a.x, a.y, 3.3, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // glowing warnet sign — follows the custom name
    const signName = (state.warnetName || 'Warnet Cozy').toUpperCase().slice(0, 18);
    const neonOn = decorVisible('neon');
    const signSize = signName.length > 14 ? 13 : signName.length > 10 ? 16 : signName.length > 7 ? 19 : 22;
    const boardW = clamp(signName.length * signSize * 0.62 + 26, 86, 196);
    ctx.save();
    ctx.translate(901, 130);
    ctx.rotate(0.45);
    ctx.shadowColor = neonOn ? 'rgba(255, 159, 203, .8)' : 'rgba(140, 90, 52, .22)';
    ctx.shadowBlur = neonOn ? 22 : 6;
    ctx.fillStyle = neonOn ? '#fff4fc' : '#fff6e2';
    ctx.strokeStyle = neonOn ? '#ffb4d9' : '#d2a06e';
    ctx.lineWidth = 2.5;
    rr(ctx, -boardW / 2, -21, boardW, 40, 12);
    ctx.fill(); ctx.stroke();
    ctx.shadowColor = neonOn ? '#ff9f9f' : 'transparent';
    ctx.shadowBlur = neonOn ? 16 : 0;
    ctx.font = `800 ${signSize}px "Baloo 2", "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = neonOn ? '#ff9fca' : '#a86c43';
    ctx.fillText(signName, 0, 7);
    ctx.fillStyle = neonOn ? '#fff2ff' : '#8a5736';
    ctx.fillText(signName, 0, 6);
    ctx.restore();

    // left wall poster: open 24 jam
    const pa = p(0, 1.55, 58);
    const pb = p(0, 3.2, 58);
    const pc = p(0, 3.2, 114);
    const pd = p(0, 1.55, 114);
    poly(ctx, [pa, pb, pc, pd], '#fff5df', '#c48956', 3);
    ctx.save();
    poly(ctx, [pa, pb, pc, pd], null);
    ctx.clip();
    ctx.translate((pa.x + pc.x) / 2, (pa.y + pc.y) / 2);
    ctx.transform(1, -0.5, 0, 1, 0, 0);
    ctx.fillStyle = '#c66848';
    ctx.font = '800 13px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPEN', 0, -8);
    ctx.fillStyle = '#8a724f';
    ctx.font = '800 9px "Nunito", sans-serif';
    ctx.fillText('24 JAM', 0, 7);
    ctx.font = '15px sans-serif';
    ctx.fillText('🌙', 0, 26);
    ctx.restore();

    // little shelf on left wall
    const shelf = p(0, 4.7, 83);
    ctx.strokeStyle = '#a46d45'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(shelf.x + 8, shelf.y); ctx.lineTo(shelf.x - 62, shelf.y + 34); ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = ['#f5b46b', '#83d8c9', '#ec8b82'][i];
      rr(ctx, shelf.x - 16 - i * 20, shelf.y - 17 + i * 6, 11, 15, 3);
      ctx.fill();
    }

    if (decorVisible('ac')) {
      // wall-mounted AC unit
      const ac = p(0, 0.7, 126);
      ctx.save();
      ctx.translate(ac.x - 18, ac.y - 5);
      ctx.rotate(0.02);
      ctx.fillStyle = '#f7fbfa'; ctx.strokeStyle = '#c2ded8'; ctx.lineWidth = 3;
      rr(ctx, 0, 0, 82, 33, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d8f2ed';
      rr(ctx, 8, 8, 54, 10, 4); ctx.fill();
      ctx.fillStyle = '#66cbb9';
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(68, 10 + i * 6, 1.8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = 'rgba(150, 236, 239, .2)';
      ctx.beginPath(); ctx.ellipse(507, 237, 62, 22, 0.5, 0, Math.PI * 2); ctx.fill();
    }

    // gaming poster furniture
    if (decorVisible('poster')) {
      const ga = p(0, 5.1, 62);
      const gb = p(0, 6.5, 62);
      const gc = p(0, 6.5, 116);
      const gd = p(0, 5.1, 116);
      poly(ctx, [ga, gb, gc, gd], '#ffe1ef', '#c98db1', 3);
      ctx.save();
      poly(ctx, [ga, gb, gc, gd], null);
      ctx.clip();
      ctx.translate((ga.x + gc.x) / 2, (ga.y + gc.y) / 2);
      ctx.transform(1, -0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#7f4d7d';
      ctx.font = '800 11px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PLAY', 0, -4);
      ctx.fillStyle = '#3c8f85';
      ctx.font = '800 7px "Nunito", sans-serif';
      ctx.fillText('COZY GAMING', 0, 8);
      ctx.font = '18px sans-serif';
      ctx.fillText('🎮', 0, 28);
      ctx.restore();
    }

    // router, wall mounted only after purchase
    if (state.router.owned) this.drawRouter(now);
    this.drawFuseBox(now);
  }

  drawFuseBox(now) {
    const { ctx } = this;
    const p = iso(8.45, 0, 82);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.4636);
    ctx.shadowColor = state.powerTripped ? 'rgba(255, 196, 92, .8)' : 'transparent';
    ctx.shadowBlur = state.powerTripped ? 16 : 0;
    ctx.fillStyle = '#f6f0e3';
    ctx.strokeStyle = '#9d8464';
    ctx.lineWidth = 2.5;
    rr(ctx, -26, -30, 52, 60, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6dcc9';
    rr(ctx, -21, -25, 42, 50, 3); ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = state.powerTripped ? '#f0a08c' : '#9fd8b4';
      rr(ctx, -14 + i * 13, -19, 9, 18, 2); ctx.fill();
    }
    ctx.fillStyle = state.powerTripped ? '#d45540' : '#4fa77b';
    ctx.beginPath(); ctx.arc(0, 11, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d6247';
    ctx.font = '800 7px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MCB', 0, 24);
    ctx.restore();
    if (state.powerTripped) {
      const pulse = 0.5 + Math.sin(now * 0.007) * 0.5;
      ctx.strokeStyle = `rgba(240, 140, 90, ${0.4 + pulse * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawRouter(now) {
    const { ctx } = this;
    const p = this.screenRouter;
    const online = state.router.online;
    const reboot = this.routerReboot > 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.02);
    ctx.shadowColor = 'rgba(120, 82, 50, .25)';
    ctx.shadowBlur = this.graphics?.shadows ? 10 : 0;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = online ? '#fffaf0' : '#ffe4dc';
    ctx.strokeStyle = online ? '#d2b08a' : '#dc8574';
    ctx.lineWidth = 2.5;
    rr(ctx, -33, -20, 66, 39, 9);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = online ? '#9bd9c8' : '#e48c7c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26, 12); ctx.lineTo(27, 12); ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = online ? (i === 0 ? '#54c9a9' : '#c7dfb7') : (i === 0 ? '#e46f5d' : '#f1c1b8');
      ctx.beginPath(); ctx.arc(-23 + i * 7, 13, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = online ? '#79cdb8' : '#df8a7a';
    ctx.lineWidth = 2;
    if (online) {
      for (let i = 0; i < 3; i += 1) {
        ctx.globalAlpha = 0.75 - i * 0.18;
        ctx.beginPath();
        ctx.arc(16, 4, 8 + i * 6, -Math.PI * 0.83, -Math.PI * 0.18);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(21, 12); ctx.moveTo(21, -2); ctx.lineTo(7, 12); ctx.stroke();
    }
    ctx.fillStyle = online ? '#94714e' : '#b45747';
    ctx.font = '800 6.5px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(reboot ? 'REBOOT…' : online ? 'WARNET-WIFI' : 'NO SIGNAL', 0, -9);
    if (reboot) {
      ctx.strokeStyle = '#e0a14c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 36, -Math.PI / 2, -Math.PI / 2 + (1 - this.routerReboot / 3.2) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    this.addHit({
      type: 'router', x: p.x - 48, y: p.y - 36, w: 96, h: 76, priority: 6,
    });
    void now;
  }

  /* ---------------- rendering: floor ---------------- */
  drawFloor(now) {
    const { ctx } = this;
    const roomW = this.roomWidth();
    const corners = [iso(0, 0), iso(roomW, 0), iso(roomW, 8), iso(0, 8)];
    const floorGrad = ctx.createLinearGradient(300, 170, 760, 570);
    floorGrad.addColorStop(0, '#f9d7a2');
    floorGrad.addColorStop(1, '#efbc7d');
    poly(ctx, corners, floorGrad, '#c78a53', 3);
    ctx.save();
    poly(ctx, corners, null);
    ctx.clip();

    for (let x = 0; x < roomW; x += 1) {
      for (let y = 0; y < 8; y += 1) {
        const shade = (x + y) % 2 === 0 ? 'rgba(255, 242, 208, .16)' : 'rgba(160, 93, 45, .055)';
        poly(ctx, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], shade);
      }
    }
    ctx.strokeStyle = 'rgba(155, 97, 51, .12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= roomW; x += 1) {
      const a = iso(x, 0); const b = iso(x, 8);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let y = 0; y <= 8; y += 1) {
      const a = iso(0, y); const b = iso(roomW, y);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // warm sun patches from window
    const sun = ctx.createLinearGradient(640, 250, 790, 500);
    sun.addColorStop(0, 'rgba(255, 252, 208, .65)');
    sun.addColorStop(1, 'rgba(255, 226, 144, 0)');
    poly(ctx, [iso(2.0, 0.1), iso(5.4, 0.1), iso(7.1, 4.6), iso(3.6, 4.5)], sun);
    poly(ctx, [iso(3.2, 0.1), iso(4.5, 0.1), iso(5.6, 4.2), iso(4.2, 4.4)], 'rgba(255,255,225,.18)');
    ctx.restore();

    // floor edge highlight
    ctx.strokeStyle = 'rgba(255, 246, 219, .65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(iso(0, 0).x, iso(0, 0).y);
    ctx.lineTo(iso(roomW, 0).x, iso(roomW, 0).y);
    ctx.lineTo(iso(roomW, 8).x, iso(roomW, 8).y);
    ctx.stroke();

    // cozy rugs only after buying the carpet furniture
    if (decorVisible('rug')) {
      this.drawRug({ x: 5.55, y: 4.35 }, 2.9, 2.1, 'rgba(123, 210, 192, .28)');
      this.drawRug({ x: 2.5, y: 4.35 }, 2.9, 2.1, 'rgba(255, 176, 140, .2)');
    }
    void now;
  }

  drawRug(center, w, d, color) {
    const { ctx } = this;
    const pts = [
      iso(center.x - w / 2, center.y - d / 2),
      iso(center.x + w / 2, center.y - d / 2),
      iso(center.x + w / 2, center.y + d / 2),
      iso(center.x - w / 2, center.y + d / 2),
    ];
    poly(ctx, pts, color);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, .3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    const inner = [
      iso(center.x - w / 2 + 0.25, center.y - d / 2 + 0.25),
      iso(center.x + w / 2 - 0.25, center.y - d / 2 + 0.25),
      iso(center.x + w / 2 - 0.25, center.y + d / 2 - 0.25),
      iso(center.x - w / 2 + 0.25, center.y + d / 2 - 0.25),
    ];
    poly(ctx, inner, null, 'rgba(255,255,255,.3)', 2);
    ctx.restore();
  }

  /* ---------------- rendering helpers ---------------- */
  isoBox(x, y, w, d, h, z, colors, outline = 'rgba(110, 68, 38, .28)') {
    const { ctx } = this;
    const top = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    const near = [iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)];
    const right = [iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)];
    poly(ctx, near, colors.near, outline, 1.2);
    poly(ctx, right, colors.right, outline, 1.2);
    poly(ctx, top, colors.top, outline, 1.2);
    return { top, near, right };
  }

  shadowAt(screen, rx = 48, ry = 13, alpha = 0.15) {
    if (!this.graphics?.shadows) return;
    const { ctx } = this;
    ctx.fillStyle = `rgba(93, 56, 30, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y + 3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRoomDecor(now) {
    const { ctx } = this;
    // hanging warm lamps after neon; one bare bulb keeps an empty ruko lit
    const lamps = decorVisible('neon')
      ? [
        { x: 3.5, y: 2.1, phase: 0.1 },
        { x: 6.4, y: 2.1, phase: 1.5 },
        { x: 7.5, y: 5.6, phase: 2.7 },
      ]
      : [{ x: 5.4, y: 4.1, phase: 0, basic: true }];
    const lampGlow = this.lampLevel();
    lamps.forEach((lamp) => {
      const floor = iso(lamp.x, lamp.y, 0);
      if (this.graphics?.lightPools) {
        const light = ctx.createRadialGradient(floor.x, floor.y, 4, floor.x, floor.y, 95);
        const alpha = lamp.basic ? 0.16 + lampGlow * 0.18 : 0.22 + lampGlow * 0.22;
        light.addColorStop(0, `rgba(255, 239, 174, ${alpha})`);
        light.addColorStop(1, 'rgba(255, 239, 174, 0)');
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.ellipse(floor.x, floor.y, 100, 44, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const hang = iso(lamp.x, lamp.y, 202);
      const sway = Math.sin(now * 0.0008 + lamp.phase) * 2;
      ctx.strokeStyle = '#a0784f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hang.x, 31 + Math.abs(hang.x - ORIGIN_X) * 0.5);
      ctx.quadraticCurveTo(hang.x + sway, hang.y - 20, hang.x + sway, hang.y);
      ctx.stroke();
      ctx.fillStyle = lamp.basic ? '#fff3c7' : '#ffe9a8';
      ctx.strokeStyle = '#d5a766';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (lamp.basic) {
        ctx.arc(hang.x + sway, hang.y + 9, 7, 0, Math.PI * 2);
      } else {
        ctx.moveTo(hang.x - 18 + sway, hang.y + 11);
        ctx.quadraticCurveTo(hang.x + sway, hang.y - 16, hang.x + 18 + sway, hang.y + 11);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff6cc';
      ctx.beginPath();
      ctx.ellipse(hang.x + sway, hang.y + 12, lamp.basic ? 4 : 7, lamp.basic ? 3 : 4, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    if (decorVisible('fan')) this.drawFan(now);
    if (this.empty) this.drawDustyEmpty(now);

    // tiny dust in sunbeam
    ctx.save();
    ctx.globalAlpha = 0.4;
    const moteCount = Math.round(this.motes.length * (this.graphics?.particles ?? 1));
    this.motes.slice(0, moteCount).forEach((m) => {
      const y = m.y + Math.sin(now * 0.0003 * m.speed + m.phase) * 14;
      const x = m.x + Math.cos(now * 0.0002 + m.phase) * 9;
      ctx.fillStyle = '#fff9da';
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  drawFan(now) {
    const { ctx } = this;
    const base = iso(10.15, 6.9, 0);
    ctx.save();
    ctx.translate(base.x, base.y);
    this.shadowAt({ x: 0, y: 2 }, 24, 8, 0.14);
    ctx.strokeStyle = '#8e7358';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -58); ctx.stroke();
    ctx.fillStyle = '#e8dcc4';
    ctx.beginPath(); ctx.ellipse(0, -1, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c4ae8f'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff7e7';
    ctx.strokeStyle = '#d9c4a3';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -70, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c8efe5';
    ctx.beginPath(); ctx.arc(0, -70, 22, 0, Math.PI * 2); ctx.fill();
    const spin = now * 0.009;
    ctx.strokeStyle = '#79bdae';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const angle = spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.lineTo(Math.cos(angle) * 19, -70 + Math.sin(angle) * 19);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8a76d';
    ctx.beginPath(); ctx.arc(0, -70, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawDustyEmpty(now) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(159, 137, 111, .08)';
    ctx.fillRect(...this.bounds);
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 18; i += 1) {
      const x = 150 + ((i * 137) % 900);
      const y = 260 + ((i * 71) % 300) + Math.sin(now * 0.0004 + i) * 5;
      ctx.fillStyle = i % 3 === 0 ? '#b8a58c' : '#e3d2b7';
      ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(110, 82, 58, .07)';
    ctx.beginPath();
    ctx.ellipse(705, 490, 175, 55, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEntities(now) {
    const entities = [];
    state.stations.forEach((station) => {
      if (!station.owned || !this.visibleOnFloor(station)) return;
      const layout = this.layoutFor(station);
      if (!layout) return;
      entities.push({
        depth: layout.x + layout.y,
        draw: () => this.drawStation(station, layout, now),
      });
    });
    if (this.floor === 1) {
      entities.push({ depth: CASHIER.x + CASHIER.y, draw: () => this.drawCashier(now) });
      if (state.upgrades.snack) {
        entities.push({ depth: SNACK.x + SNACK.y, draw: () => this.drawSnackCounter(now) });
      }
      entities.push({ depth: ENTRANCE.x + ENTRANCE.y, draw: () => this.drawEntrance(now) });
      const cozy = decorVisible('rug') || decorVisible('neon') || decorVisible('ac');
      if (cozy) {
        entities.push({ depth: 0.9 + 2.1, draw: () => this.drawPlant(iso(0.9, 2.1), 1.05) });
        entities.push({ depth: 10.5 + 4.8, draw: () => this.drawPlant(iso(10.5, 4.8), 0.82) });
        entities.push({ depth: 0.8 + 7.6, draw: () => this.drawLounge(now) });
      }
      if (state.expansions?.side) {
        entities.push({ depth: 13.4 + 7.2, draw: () => this.drawWaitingSofa(now) });
      }
      entities.push({ depth: 9.1 + 6.9, draw: () => this.drawWorkbenchCorner(now) });
    } else {
      entities.push({ depth: 0.9 + 2.1, draw: () => this.drawPlant(iso(0.9, 2.1), 1.05) });
      entities.push({ depth: 10.4 + 6.6, draw: () => this.drawPlant(iso(10.4, 6.6), 0.86) });
    }
    entities.sort((a, b) => a.depth - b.depth);
    entities.forEach((entity) => entity.draw());
  }

  drawWaitingSofa(now) {
    const { ctx } = this;
    const base = iso(13.4, 7.15, 0);
    this.shadowAt({ x: base.x, y: base.y + 3 }, 58, 15, 0.16);
    this.isoBox(12.35, 6.72, 2.1, 0.85, 34, 0, {
      top: '#f0a9a4', near: '#c57976', right: '#dc918c',
    }, 'rgba(100, 59, 31, .26)');
    this.isoBox(12.35, 7.4, 2.1, 0.18, 58, 0, {
      top: '#f7bdb6', near: '#cb7f7c', right: '#e49a94',
    }, 'rgba(100, 59, 31, .22)');
    this.isoBox(12.25, 6.68, 0.2, 0.95, 48, 0, {
      top: '#f2b4ad', near: '#c67a76', right: '#db8f89',
    }, 'rgba(100, 59, 31, .2)');
    this.isoBox(14.38, 6.68, 0.2, 0.95, 48, 0, {
      top: '#f2b4ad', near: '#c67a76', right: '#db8f89',
    }, 'rgba(100, 59, 31, .2)');
    ctx.save();
    ctx.fillStyle = 'rgba(255, 249, 236, .9)';
    ctx.strokeStyle = '#ddb08a';
    ctx.lineWidth = 1.5;
    rr(ctx, base.x - 44, base.y - 82, 88, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a6048';
    ctx.font = '800 8px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOFA TUNGGU', base.x, base.y - 69);
    ctx.restore();
    void now;
  }

  drawCashier(now) {
    const { ctx } = this;
    const base = iso(CASHIER.x, CASHIER.y, 0);
    const layout = CASHIER;
    this.shadowAt(base, 84, 18, 0.16);

    // static cashier only when no Kasir is hired
    if (staffCount('kasir') === 0) {
      const headX = base.x - 4;
      const headY = base.y - 83;
      ctx.fillStyle = '#83d6c4';
      rr(ctx, headX - 13, headY + 13, 26, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#efb68f';
      ctx.beginPath(); ctx.arc(headX, headY, 12.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4b2e21';
      ctx.beginPath(); ctx.arc(headX, headY - 3, 13, Math.PI, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(headX + 11, headY + 7, 5, 9, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#74452f';
      ctx.beginPath(); ctx.arc(headX - 4, headY + 1, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(headX + 4, headY + 1, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c98263'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(headX, headY + 4, 4, 0.15, Math.PI - 0.15); ctx.stroke();
    }

    // counter body
    this.isoBox(layout.x - 1.55, layout.y - 0.55, 3.15, 1.25, 54, 0, {
      top: '#e7b87f', near: '#b8784a', right: '#c88958',
    }, 'rgba(100, 59, 31, .32)');
    // counter top
    this.isoBox(layout.x - 1.68, layout.y - 0.65, 3.4, 1.45, 8, 54, {
      top: '#f5dfb8', near: '#d9a76d', right: '#e6ba84',
    }, 'rgba(114, 68, 36, .3)');

    // front stripes + sign
    const frontY = base.y + 15;
    ctx.fillStyle = 'rgba(255, 247, 224, .2)';
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(base.x - 65 + i * 27, frontY, 12, 30);
    }
    ctx.save();
    ctx.translate(base.x, frontY + 9);
    ctx.rotate(-0.02);
    ctx.fillStyle = '#fff8e6';
    ctx.strokeStyle = '#8b5b38';
    ctx.lineWidth = 2;
    rr(ctx, -38, -10, 76, 22, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#805335';
    ctx.font = '800 10px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KASIR • SHOP', 0, 5);
    ctx.restore();

    // register / monitor
    const menu = base.y - 90;
    ctx.fillStyle = '#7a9293';
    rr(ctx, base.x + 42, menu + 12, 42, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#dff8ef';
    rr(ctx, base.x + 45, menu + 15, 36, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#6ec2b2';
    ctx.fillRect(base.x + 48, menu + 19, 21, 3);
    ctx.fillRect(base.x + 48, menu + 25, 28, 3);
    ctx.fillStyle = '#9b7350';
    ctx.fillRect(base.x + 60, menu + 40, 5, 10);

    // desk items
    ctx.fillStyle = '#f9f2dc';
    ctx.beginPath(); ctx.arc(base.x - 47, base.y - 47, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c88c5c'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#93573a';
    ctx.beginPath(); ctx.arc(base.x - 47, base.y - 48, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd168';
    ctx.beginPath(); ctx.ellipse(base.x - 22, base.y - 44, 8, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dda841'; ctx.lineWidth = 1; ctx.stroke();

    // hanging bell
    const bellSwing = Math.sin(now * 0.0015) * 2;
    ctx.fillStyle = '#eab95f';
    ctx.beginPath(); ctx.arc(base.x + 62 + bellSwing, base.y - 29, 7, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(base.x + 58 + bellSwing, base.y - 26, 8, 6);
    ctx.fillStyle = '#8c6036';
    ctx.beginPath(); ctx.arc(base.x + 62 + bellSwing, base.y - 19, 2.5, 0, Math.PI * 2); ctx.fill();

    this.addHit({
      type: 'cashier', x: base.x - 82, y: base.y - 105, w: 164, h: 150, priority: 3,
    });
  }

  drawSnackCounter(now) {
    const { ctx } = this;
    const base = iso(SNACK.x, SNACK.y, 0);
    this.shadowAt(base, 76, 17, 0.16);

    // canopy poles
    ctx.strokeStyle = '#9f6b43'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(base.x - 69, base.y - 30); ctx.lineTo(base.x - 59, base.y - 132); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x + 68, base.y - 15); ctx.lineTo(base.x + 64, base.y - 122); ctx.stroke();

    // striped awning
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(base.x - 70, base.y - 124);
    ctx.quadraticCurveTo(base.x, base.y - 150, base.x + 72, base.y - 114);
    ctx.lineTo(base.x + 72, base.y - 94);
    ctx.quadraticCurveTo(base.x, base.y - 122, base.x - 70, base.y - 102);
    ctx.closePath();
    ctx.fillStyle = '#fff3da';
    ctx.fill();
    ctx.clip();
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#f2a16e' : '#fff1d4';
      ctx.beginPath();
      ctx.moveTo(base.x - 72 + i * 22, base.y - 140);
      ctx.lineTo(base.x - 60 + i * 22, base.y - 140);
      ctx.lineTo(base.x - 50 + i * 22, base.y - 90);
      ctx.lineTo(base.x - 64 + i * 22, base.y - 90);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#c88e5c'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.x - 70, base.y - 124);
    ctx.quadraticCurveTo(base.x, base.y - 150, base.x + 72, base.y - 114);
    ctx.stroke();

    // sign
    ctx.save();
    ctx.translate(base.x + 2, base.y - 112);
    ctx.rotate(-0.02);
    ctx.fillStyle = '#7e5232';
    ctx.strokeStyle = '#f3d6a8';
    ctx.lineWidth = 3;
    rr(ctx, -57, -16, 114, 29, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff1ce';
    ctx.font = '800 12px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MIE • ES TEH • SNACK', 0, 4);
    ctx.restore();

    // counter
    this.isoBox(SNACK.x - 1.4, SNACK.y - 0.55, 2.8, 1.2, 48, 0, {
      top: '#ffe5b8', near: '#c98650', right: '#dd9e64',
    }, 'rgba(104, 62, 33, .3)');
    this.isoBox(SNACK.x - 1.53, SNACK.y - 0.65, 3.06, 1.4, 7, 48, {
      top: '#fff5df', near: '#daa568', right: '#eac088',
    }, 'rgba(114, 68, 36, .28)');

    // stove + steaming pot
    ctx.fillStyle = '#6d7473';
    rr(ctx, base.x - 29, base.y - 76, 44, 25, 5);
    ctx.fill();
    ctx.fillStyle = '#f9f4e4';
    ctx.beginPath(); ctx.ellipse(base.x - 7, base.y - 79, 21, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e5c68f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f0b552';
    ctx.beginPath(); ctx.ellipse(base.x - 7, base.y - 78, 14, 6, 0, 0, Math.PI * 2); ctx.fill();

    // cups / noodle stack
    const cupColors = ['#ff9f7f', '#7fdccb', '#ffd06f'];
    cupColors.forEach((color, i) => {
      ctx.fillStyle = color;
      rr(ctx, base.x + 28 + i * 12, base.y - 78 + (i % 2) * 5, 9, 16, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(122, 76, 36, .3)'; ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.fillStyle = '#fff4d9';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(base.x + 32, base.y - 57 + i * 4, 16, 5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e1c49f'; ctx.lineWidth = 1; ctx.stroke();
    }

    // kettle
    ctx.fillStyle = '#a9dbd0';
    rr(ctx, base.x + 41, base.y - 100, 24, 20, 8);
    ctx.fill();
    ctx.strokeStyle = '#74b4a7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(base.x + 53, base.y - 103, 8, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x + 63, base.y - 94); ctx.lineTo(base.x + 70, base.y - 99); ctx.stroke();

    // little counter cat
    ctx.fillStyle = '#f3c98c';
    ctx.beginPath(); ctx.arc(base.x - 52, base.y - 60, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(base.x - 60, base.y - 65); ctx.lineTo(base.x - 58, base.y - 74); ctx.lineTo(base.x - 53, base.y - 67); ctx.fill();
    ctx.beginPath(); ctx.moveTo(base.x - 45, base.y - 65); ctx.lineTo(base.x - 43, base.y - 74); ctx.lineTo(base.x - 51, base.y - 68); ctx.fill();
    ctx.fillStyle = '#5f4530';
    ctx.beginPath(); ctx.arc(base.x - 55, base.y - 61, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(base.x - 49, base.y - 61, 1, 0, Math.PI * 2); ctx.fill();
    void now;

    this.addHit({
      type: 'snack', x: base.x - 83, y: base.y - 150, w: 166, h: 155, priority: 3,
    });
  }

  drawEntrance(now) {
    const { ctx } = this;
    const base = iso(ENTRANCE.x, ENTRANCE.y, 0);
    // welcome mat
    poly(ctx, [
      iso(ENTRANCE.x - 0.85, ENTRANCE.y - 0.6),
      iso(ENTRANCE.x + 0.55, ENTRANCE.y - 0.6),
      iso(ENTRANCE.x + 0.85, ENTRANCE.y + 0.5),
      iso(ENTRANCE.x - 0.55, ENTRANCE.y + 0.5),
    ], '#86d6c6', '#5faf9f', 2);
    ctx.save();
    ctx.translate(base.x - 2, base.y - 16);
    ctx.rotate(0.46);
    ctx.fillStyle = '#276f63';
    ctx.font = '800 8px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MASUK', 0, 0);
    ctx.restore();

    // door frame
    const doorX = base.x + 28;
    const doorBase = base.y - 18;
    ctx.fillStyle = '#e2ad74';
    ctx.strokeStyle = '#a56c41';
    ctx.lineWidth = 2;
    rr(ctx, doorX - 58, doorBase - 128, 96, 12, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5d39c';
    rr(ctx, doorX - 54, doorBase - 118, 88, 106, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 208, .55)';
    ctx.fillRect(doorX - 45, doorBase - 112, 70, 90);
    poly(ctx, [
      { x: doorX - 44, y: doorBase - 98 },
      { x: doorX + 24, y: doorBase - 108 },
      { x: doorX + 24, y: doorBase - 38 },
      { x: doorX - 44, y: doorBase - 24 },
    ], 'rgba(158, 224, 228, .35)');
    ctx.fillStyle = '#b67a47';
    rr(ctx, doorX - 44, doorBase - 114, 5, 100, 2); ctx.fill();
    ctx.fillStyle = '#c48a54';
    ctx.beginPath(); ctx.arc(doorX + 19, doorBase - 60, 3, 0, Math.PI * 2); ctx.fill();

    // open sign
    const sway = Math.sin(now * 0.0012) * 0.06;
    ctx.save();
    ctx.translate(doorX + 54, doorBase - 103);
    ctx.rotate(sway);
    ctx.strokeStyle = '#9d6b43'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 13); ctx.stroke();
    ctx.fillStyle = '#fff3d4'; ctx.strokeStyle = '#d6a56f'; ctx.lineWidth = 2;
    rr(ctx, -24, 13, 48, 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bf7048';
    ctx.font = '800 9px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPEN', 0, 28);
    ctx.restore();
  }

  drawPlant(base, scale = 1) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(base.x, base.y - 4);
    ctx.scale(scale, scale);
    this.shadowAt({ x: 0, y: 4 }, 23, 8, 0.14);
    ctx.fillStyle = '#d39261';
    ctx.beginPath();
    ctx.moveTo(-16, -26);
    ctx.lineTo(16, -26);
    ctx.lineTo(11, 0);
    ctx.quadraticCurveTo(0, 4, -11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a86d43'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7fc4a0';
    const leaves = [
      [-13, -43, -0.65], [10, -47, 0.6], [-4, -59, -0.05], [20, -34, 0.9], [-20, -31, -1],
      [2, -42, 0.3], [19, -56, 0.55], [-24, -53, -0.5],
    ];
    leaves.forEach(([x, y, angle], i) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 ? '#65b58f' : '#8cd6b0';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.strokeStyle = '#5b9f7c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -27); ctx.quadraticCurveTo(-4, -42, -4, -57); ctx.stroke();
    ctx.restore();
  }

  drawLounge(now) {
    const { ctx } = this;
    const base = iso(0.8, 7.6, 0);
    poly(ctx, [iso(0.2, 6.9), iso(1.8, 6.9), iso(2.0, 8.0), iso(0.4, 8.0)], 'rgba(255, 197, 151, .24)');
    ctx.save();
    ctx.translate(base.x, base.y);
    this.shadowAt({ x: 0, y: 6 }, 35, 11, 0.16);
    ctx.fillStyle = '#f5b69b';
    ctx.strokeStyle = '#c98369';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-8, -11, 28, 22, -0.22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd0b5';
    ctx.beginPath();
    ctx.ellipse(-5, -17, 17, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // sleeping cat
    const breathe = Math.sin(now * 0.002) * 1.1;
    ctx.fillStyle = '#f6d7a2';
    ctx.beginPath(); ctx.ellipse(8, -5 + breathe, 14, 8, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-3, -8 + breathe, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -13 + breathe); ctx.lineTo(-7, -19 + breathe); ctx.lineTo(-3, -14 + breathe); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1, -13 + breathe); ctx.lineTo(3, -19 + breathe); ctx.lineTo(5, -13 + breathe); ctx.fill();
    ctx.strokeStyle = '#cb9a63'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(-4, -7 + breathe, 2.2, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }

  /* ---------------- rendering: workbench corner ---------------- */
  drawWorkbenchCorner(now) {
    const { ctx } = this;
    const base = iso(9.3, 6.8, 0);
    this.shadowAt(base, 66, 15, 0.14);
    this.isoBox(8.55, 6.25, 1.5, 1.1, 52, 0, {
      top: '#e9bd89', near: '#a96f43', right: '#c38551',
    }, 'rgba(104,63,33,.3)');
    this.isoBox(8.45, 6.15, 1.7, 1.3, 7, 52, {
      top: '#f5dfba', near: '#d3a06b', right: '#e5b782',
    }, 'rgba(114,68,36,.28)');
    // pegboard
    ctx.fillStyle = 'rgba(255, 249, 231, .86)';
    ctx.strokeStyle = '#c99968';
    ctx.lineWidth = 2;
    rr(ctx, base.x - 63, base.y - 118, 88, 53, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b18a63';
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        ctx.beginPath();
        ctx.arc(base.x - 51 + col * 16, base.y - 104 + row * 18, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // loose tools on the top
    ctx.strokeStyle = '#7f8e88'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(base.x - 31, base.y - 60); ctx.lineTo(base.x - 9, base.y - 49); ctx.stroke();
    ctx.fillStyle = '#ef9c6f';
    rr(ctx, base.x - 43, base.y - 65, 16, 7, 3); ctx.fill();
    ctx.fillStyle = '#8fd9cc';
    rr(ctx, base.x + 6, base.y - 58, 18, 8, 3); ctx.fill();
    // empty monitor stand
    ctx.fillStyle = '#b0c3bf';
    rr(ctx, base.x - 12, base.y - 48, 37, 22, 4); ctx.fill();
    ctx.fillStyle = '#dff4ed';
    rr(ctx, base.x - 9, base.y - 45, 31, 15, 2); ctx.fill();
    const blink = Math.sin(now * 0.002) > 0.4;
    ctx.fillStyle = blink ? '#7ad7c5' : '#b6d9d1';
    ctx.beginPath(); ctx.arc(base.x + 28, base.y - 40, 2.4, 0, Math.PI * 2); ctx.fill();
    // label
    ctx.save();
    ctx.translate(base.x - 20, base.y + 11);
    ctx.rotate(-0.03);
    ctx.fillStyle = '#fff7e4';
    ctx.strokeStyle = '#c99a6d';
    ctx.lineWidth = 1.6;
    rr(ctx, -45, -10, 90, 20, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7e5738';
    ctx.font = '800 8px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEJA RAKIT', 0, 4);
    ctx.restore();

    this.addHit({
      type: 'workbench', x: base.x - 95, y: base.y - 130, w: 190, h: 155, priority: 2,
    });
  }

  /* ---------------- rendering: booths & characters ---------------- */
  drawStation(station, layout, now) {
    const { ctx } = this;
    const base = iso(layout.x, layout.y, 0);
    const vip = station.tier === 'vip';
    const custom = station.customRig;
    const woodTop = vip ? '#f4ddbc' : '#ecc08a';
    const woodNear = vip ? '#c69765' : '#bc7c4c';
    const woodRight = vip ? '#e0b17f' : '#d6955f';
    const deskTop = 52;

    this.shadowAt(base, 74, 15, 0.13);
    if (!station.hasPC) {
      this.drawEmptyBooth(station, layout, base, now);
      return;
    }
    if (custom) {
      const glow = ctx.createRadialGradient(base.x, base.y - 18, 2, base.x, base.y - 18, 62);
      glow.addColorStop(0, 'rgba(255, 158, 203, .15)');
      glow.addColorStop(1, 'rgba(255, 158, 203, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.ellipse(base.x, base.y - 18, 64, 32, 0, 0, Math.PI * 2); ctx.fill();
    }

    // legs
    const legColor = { top: '#d39a60', near: '#a96b3f', right: '#bd7c4a' };
    [
      [layout.x - 1.22, layout.y - 0.4], [layout.x + 1.18, layout.y - 0.4],
      [layout.x - 1.22, layout.y + 0.5], [layout.x + 1.18, layout.y + 0.5],
    ].forEach(([x, y]) => this.isoBox(x, y, 0.13, 0.13, deskTop, 0, legColor, 'rgba(104,63,33,.2)'));

    // under-desk tower
    const towerX = base.x + 41;
    const towerTop = base.y - deskTop + 3;
    const towerW = 26;
    const towerH = 53;
    const rgbPhase = (now * 0.002 + layout.x) % (Math.PI * 2);
    ctx.fillStyle = custom ? '#4f6c6e' : '#6d8585';
    rr(ctx, towerX - towerW / 2, towerTop, towerW, towerH, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(53, 76, 72, .5)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = custom ? '#78a7a1' : '#93aeab';
    rr(ctx, towerX - towerW / 2 + 3, towerTop + 4, towerW - 6, towerH - 8, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(towerX - 7, towerTop + 5); ctx.lineTo(towerX - 7, towerTop + towerH - 5); ctx.stroke();
    // fans / glow
    for (let i = 0; i < 2; i += 1) {
      const fanY = towerTop + 16 + i * 18;
      const fanR = custom ? 6.5 : 5.2;
      ctx.fillStyle = custom ? `hsl(${(rgbPhase * 57 + i * 80) % 360} 75% 64% / .35)` : 'rgba(95, 173, 164, .35)';
      ctx.beginPath(); ctx.arc(towerX, fanY, fanR + 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = custom ? '#ffd9ec' : '#b7d5cd'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(towerX, fanY, fanR, 0, Math.PI * 2); ctx.stroke();
      const spin = now * 0.006 + i;
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      for (let b = 0; b < 3; b += 1) {
        const angle = spin + (b * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(towerX, fanY);
        ctx.lineTo(towerX + Math.cos(angle) * fanR, fanY + Math.sin(angle) * fanR);
        ctx.stroke();
      }
    }
    if (custom) {
      const strip = ctx.createLinearGradient(towerX - 10, 0, towerX + 10, 0);
      strip.addColorStop(0, '#ff9fc6');
      strip.addColorStop(0.5, '#9ff0de');
      strip.addColorStop(1, '#ffd27f');
      ctx.fillStyle = strip;
      ctx.fillRect(towerX - towerW / 2 + 4, towerTop + 4, 2.5, towerH - 8);
    }

    // desk top
    this.isoBox(layout.x - 1.35, layout.y - 0.58, 2.7, 1.16, 8, deskTop, {
      top: woodTop, near: woodNear, right: woodRight,
    }, 'rgba(104, 63, 35, .3)');
    // desk front accent
    const edge = iso(layout.x - 1.35, layout.y + 0.58, deskTop + 2);
    ctx.strokeStyle = vip ? '#fff0d2' : '#f7d5a4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(edge.x - 28, edge.y + 2);
    ctx.lineTo(edge.x + 30, edge.y + 16);
    ctx.stroke();

    // cable to wall / floor
    ctx.strokeStyle = 'rgba(82, 67, 55, .38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(base.x + 10, base.y - 24);
    ctx.bezierCurveTo(base.x + 18, base.y + 2, base.x + 5, base.y + 8, base.x - 2, base.y + 14);
    ctx.stroke();

    // dirt & dust buildup from busy sessions
    const dirt = Number(station.dirt) || 0;
    if (dirt >= 35) {
      const alpha = clamp((dirt - 25) / 100, 0.08, 0.42);
      ctx.save();
      ctx.fillStyle = `rgba(116, 86, 52, ${alpha})`;
      ctx.beginPath(); ctx.ellipse(base.x - 18, base.y - 62, 15, 5, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(base.x + 22, base.y - 57, 9, 3.5, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(120, 130, 122, ${alpha + 0.12})`;
      ctx.beginPath(); ctx.arc(base.x + 36, base.y - 48, 7, 0, Math.PI * 2); ctx.fill();
      const label = '🧹 KOTOR';
      ctx.font = '800 7px "Nunito", sans-serif';
      const w = ctx.measureText(label).width + 12;
      const bx = clamp(base.x - w / 2, 4, VIEW_W - w - 4);
      const by = base.y - (station.customer || station.faults.length ? 65 : 138);
      ctx.fillStyle = 'rgba(255, 244, 224, .95)';
      ctx.strokeStyle = '#c98a4b';
      ctx.lineWidth = 1.4;
      rr(ctx, bx, by, w, 15, 7);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9a6128';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + w / 2, by + 10.5);
      ctx.restore();
    }

    // monitor
    const mw = vip ? 78 : 66;
    const mh = vip ? 45 : 40;
    const mx = base.x - 4;
    const mTop = base.y - deskTop - 58;
    const screenFault = station.faults[0];
    ctx.save();
    ctx.shadowColor = custom ? 'rgba(255, 153, 190, .5)' : 'rgba(81, 181, 173, .3)';
    ctx.shadowBlur = this.graphics?.shadows ? 13 : 0;
    ctx.fillStyle = '#f7ead4';
    ctx.strokeStyle = vip ? '#b58a5b' : '#9b6f49';
    ctx.lineWidth = 2;
    rr(ctx, mx - mw / 2, mTop, mw, mh, 5);
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;

    // panel
    const innerX = mx - mw / 2 + 4;
    const innerY = mTop + 4;
    const innerW = mw - 8;
    const innerH = mh - 9;
    ctx.save();
    rr(ctx, innerX, innerY, innerW, innerH, 3);
    ctx.clip();
    if (screenFault) {
      if (screenFault.type === 'bsod' || screenFault.type === 'ram' || screenFault.type === 'psu') {
        ctx.fillStyle = '#4b91d7';
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.fillStyle = '#e8f6ff';
        ctx.font = '800 15px "Baloo 2", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(':((', innerX + 7, innerY + 20);
        ctx.font = '700 5.5px "Nunito", sans-serif';
        ctx.fillText('WARNETOS mendeteksi masalah', innerX + 7, innerY + 30);
      } else if (screenFault.type === 'dust' || screenFault.type === 'paste') {
        const heat = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
        heat.addColorStop(0, '#ffd58b');
        heat.addColorStop(1, '#fa8c5e');
        ctx.fillStyle = heat;
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.font = '800 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🥵', innerX + innerW / 2, innerY + 19);
        ctx.font = '800 6px "Nunito", sans-serif';
        ctx.fillText('TERLALU PANAS', innerX + innerW / 2, innerY + 29);
      } else {
        ctx.fillStyle = '#fff0d2';
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.fillStyle = '#b47b49';
        ctx.font = '800 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔌', innerX + innerW / 2, innerY + 22);
        ctx.font = '800 6px "Nunito", sans-serif';
        ctx.fillText('LAN TERPUTUS', innerX + innerW / 2, innerY + 32);
      }
    } else {
      const sky = ctx.createLinearGradient(innerX, innerY, innerX, innerY + innerH);
      const hue = vip ? '#f6b8d8' : '#a9e9de';
      sky.addColorStop(0, vip ? '#99d9e5' : '#a7e7dc');
      sky.addColorStop(0.6, hue);
      sky.addColorStop(1, '#ffe1b2');
      ctx.fillStyle = sky;
      ctx.fillRect(innerX, innerY, innerW, innerH);
      ctx.fillStyle = 'rgba(255, 248, 194, .9)';
      ctx.beginPath(); ctx.arc(innerX + innerW * 0.72, innerY + 12, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = vip ? 'rgba(169, 100, 133, .4)' : 'rgba(82, 152, 137, .38)';
      ctx.beginPath();
      ctx.moveTo(innerX, innerY + innerH);
      ctx.quadraticCurveTo(innerX + innerW * 0.35, innerY + innerH * 0.48, innerX + innerW * 0.65, innerY + innerH);
      ctx.fill();
      ctx.fillStyle = 'rgba(73, 119, 112, .5)';
      ctx.beginPath();
      ctx.moveTo(innerX + innerW * 0.4, innerY + innerH);
      ctx.quadraticCurveTo(innerX + innerW * 0.75, innerY + innerH * 0.35, innerX + innerW, innerY + innerH);
      ctx.fill();
      // Recording frame for videos, scrolling chat for live broadcasts.
      const type = station.customer?.type;
      if (type === 'youtuber' || type === 'streamer') {
        ctx.fillStyle = type === 'youtuber' ? '#273650' : '#38295a';
        ctx.fillRect(innerX, innerY, innerW, innerH);
        ctx.fillStyle = customerProfile(station.customer).color;
        rr(ctx, innerX + 2, innerY + 2, 23, 10, 3); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 7px "Nunito", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(type === 'streamer' ? 'LIVE' : 'REC', innerX + 14, innerY + 9.5);
        if (type === 'streamer') {
          for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i % 2 ? '#cc9bfb' : '#89ebcf';
            ctx.fillRect(innerX + innerW - 16, innerY + 4 + i * 5, 7 + ((i + Math.floor(now / 900)) % 3) * 3, 2);
          }
        } else {
          ctx.strokeStyle = '#cedaea';
          ctx.lineWidth = 1;
          ctx.strokeRect(innerX + 5, innerY + 5, innerW - 10, innerH - 10);
        }
      }
      // tiny game avatar
      if (station.customer) {
        const t = now * 0.001;
        const avX = innerX + innerW / 2;
        const avY = innerY + innerH - 11 + Math.sin(t * 2.4) * 0.8;
        ctx.fillStyle = station.customer.shirt;
        rr(ctx, avX - 3.5, avY - 7, 7, 8, 2.5); ctx.fill();
        ctx.fillStyle = station.customer.skin;
        ctx.beginPath(); ctx.arc(avX, avY - 10, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = station.customer.hair || '#2c211b';
        const avStyle = station.customer.hairStyle || 'short';
        if (avStyle === 'bun') {
          ctx.beginPath(); ctx.arc(avX, avY - 13.4, 1.7, 0, Math.PI * 2); ctx.fill();
        } else if (avStyle === 'ponytail') {
          ctx.beginPath(); ctx.ellipse(avX + 3.2, avY - 10.4, 1.3, 3, 0.2, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(avX, avY - 11.2, 3.4, Math.PI, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        rr(ctx, innerX + 5, innerY + innerH - 16, 17, 2, 1); ctx.fill();
        rr(ctx, innerX + 5, innerY + innerH - 12, 11, 2, 1); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.font = '700 6px "Nunito", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('silahkan duduk', innerX + innerW / 2, innerY + innerH / 2 + 2);
        const blink = Math.sin(now * 0.0018) > 0 ? 1 : 0.2;
        ctx.globalAlpha = blink;
        ctx.fillRect(innerX + innerW / 2 - 7, innerY + innerH / 2 + 8, 14, 1.5);
        ctx.globalAlpha = 1;
      }
      // reflection
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.moveTo(innerX + innerW * 0.58, innerY);
      ctx.lineTo(innerX + innerW, innerY);
      ctx.lineTo(innerX + innerW, innerY + innerH);
      ctx.lineTo(innerX + innerW * 0.39, innerY + innerH);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // monitor chin + stand
    ctx.fillStyle = '#f7ead4';
    rr(ctx, mx - 9, mTop + mh - 3, 18, 4, 2);
    ctx.fill();
    ctx.fillStyle = '#aa7b51';
    ctx.fillRect(mx - 2, mTop + mh + 1, 4, 8);
    ctx.beginPath();
    ctx.ellipse(mx, mTop + mh + 9, 11, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (custom) {
      ctx.fillStyle = `hsl(${(rgbPhase * 57) % 360} 80% 70%)`;
      ctx.fillRect(mx - mw / 2 + 4, mTop + mh - 1.5, mw - 8, 1.5);
    }
    ctx.restore();

    // keyboard + mouse
    const keyX = base.x - 31;
    const keyY = base.y - 60;
    ctx.fillStyle = 'rgba(97, 61, 38, .14)';
    rr(ctx, keyX - 25, keyY + 2, 55, 11, 4); ctx.fill();
    ctx.fillStyle = '#fff8e7';
    rr(ctx, keyX - 24, keyY - 1, 52, 10, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(140, 96, 55, .4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(148, 107, 67, .32)';
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        ctx.fillRect(keyX - 20 + col * 5, keyY + 1 + row * 4, 3, 1.5);
      }
    }
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath(); ctx.ellipse(base.x + 32, base.y - 56, 5, 7, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140, 96, 55, .35)'; ctx.stroke();

    // little desk decorations
    ctx.fillStyle = '#9fe2d3';
    rr(ctx, base.x + 48, base.y - 51, 9, 12, 2); ctx.fill();
    ctx.strokeStyle = '#6eb9a9'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = '#8b6343'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(base.x + 53, base.y - 51); ctx.lineTo(base.x + 53, base.y - 60); ctx.stroke();
    ctx.fillStyle = '#c98f6b';
    ctx.beginPath(); ctx.arc(base.x - 52, base.y - 54, 4.5, 0, Math.PI * 2); ctx.fill();

    // tier plaque → floating pill status badge
    ctx.save();
    const badgeLabel = vip ? '★ VIP' : station.id.toUpperCase().replace('S', 'PC ');
    ctx.font = '800 7.5px "Baloo 2", sans-serif';
    const badgeW = Math.max(34, ctx.measureText(badgeLabel).width + 24);
    const badgeH = 17;
    const badgeX = base.x + (vip ? 40 : 37) - badgeW / 2;
    const badgeY = base.y - 51 + Math.sin(now * 0.0028 + layout.x) * 1.6;
    ctx.shadowColor = vip ? 'rgba(190, 110, 150, .3)' : 'rgba(120, 170, 158, .28)';
    ctx.shadowBlur = this.graphics?.shadows ? 8 : 0;
    ctx.fillStyle = vip ? 'rgba(255, 233, 244, .97)' : 'rgba(233, 252, 246, .97)';
    ctx.strokeStyle = vip ? '#dc9cbd' : '#9ed4c7';
    ctx.lineWidth = 1.4;
    rr(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    const live = Boolean(station.customer);
    ctx.fillStyle = live ? (vip ? '#e087b0' : '#5cbfa6') : 'rgba(150, 140, 126, .55)';
    ctx.beginPath(); ctx.arc(badgeX + 8, badgeY + badgeH / 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = vip ? '#8c4567' : '#427a6d';
    ctx.textAlign = 'center';
    ctx.fillText(badgeLabel, badgeX + badgeW / 2 + 3, badgeY + 11.5);
    ctx.restore();

    // chair + customer
    const chair = iso(layout.x + 0.15, layout.y + 0.88, 0);
    this.drawChair(station, chair, now);
    if (station.customer && station.customer.walk >= 1) {
      this.drawSeatedCustomer(chair, station.customer, now, station);
    } else if (!station.customer) {
      const pulse = 0.55 + Math.sin(now * 0.002 + layout.x) * 0.2;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#8b6a4d';
      ctx.font = '700 7px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('kosong', chair.x, chair.y + 18);
      ctx.globalAlpha = 1;
    }

    this.addHit({
      type: 'station',
      station,
      x: base.x - 70,
      y: base.y - 120,
      w: 140,
      h: 145,
      priority: 1,
    });
  }

  drawEmptyBooth(station, layout, base, now) {
    const { ctx } = this;
    const vip = station.tier === 'vip';
    const legColor = { top: '#d39a60', near: '#a96b3f', right: '#bd7c4a' };
    [
      [layout.x - 1.22, layout.y - 0.4], [layout.x + 1.18, layout.y - 0.4],
      [layout.x - 1.22, layout.y + 0.5], [layout.x + 1.18, layout.y + 0.5],
    ].forEach(([x, y]) => this.isoBox(x, y, 0.13, 0.13, 52, 0, legColor, 'rgba(104,63,33,.2)'));
    this.isoBox(layout.x - 1.35, layout.y - 0.58, 2.7, 1.16, 8, 52, {
      top: vip ? '#f4ddbc' : '#ecc08a',
      near: vip ? '#c69765' : '#bc7c4c',
      right: vip ? '#e0b17f' : '#d6955f',
    }, 'rgba(104, 63, 35, .3)');

    // empty desktop outline + sign
    ctx.save();
    ctx.strokeStyle = 'rgba(119, 84, 54, .28)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.3;
    rr(ctx, base.x - 45, base.y - 78, 74, 26, 4);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = '#d3ad80';
    ctx.lineWidth = 1.5;
    rr(ctx, base.x - 57, base.y - 100, 96, 22, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#936e4c';
    ctx.font = '800 8px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PC BELUM DIPASANG', base.x - 9, base.y - 86);

    const chair = iso(layout.x + 0.15, layout.y + 0.88, 0);
    this.drawChair(station, chair, now);
    const pulse = 0.55 + Math.sin(now * 0.002 + layout.x) * 0.2;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#8b6a4d';
    ctx.font = '700 7px "Nunito", sans-serif';
    ctx.fillText('kosong', chair.x, chair.y + 18);
    ctx.globalAlpha = 1;

    this.addHit({
      type: 'station',
      station,
      x: base.x - 70,
      y: base.y - 120,
      w: 140,
      h: 145,
      priority: 1,
    });
  }

  drawChair(station, chair, now) {
    const { ctx } = this;
    const gaming = decorVisible('chairs');
    const vip = station.tier === 'vip';
    const seatColor = gaming ? (vip ? '#f3a9c3' : '#8adccb') : '#c98a56';
    const backColor = gaming ? (vip ? '#df88a6' : '#63c4b3') : '#b17648';

    ctx.save();
    ctx.translate(chair.x, chair.y);
    this.shadowAt({ x: 0, y: 5 }, 24, 7, 0.13);
    if (gaming) {
      // star base
      ctx.strokeStyle = '#7d6b58'; ctx.lineWidth = 2.2;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2 + 0.35;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(Math.cos(angle) * 19, -2 + Math.sin(angle) * 7);
        ctx.stroke();
        ctx.fillStyle = '#8f7f6b';
        ctx.beginPath(); ctx.arc(Math.cos(angle) * 19, -2 + Math.sin(angle) * 7, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#d7cabc';
      ctx.fillRect(-2, -26, 4, 24);
      // backrest
      ctx.fillStyle = backColor;
      ctx.strokeStyle = 'rgba(117, 60, 55, .35)';
      ctx.lineWidth = 1.6;
      rr(ctx, -19, -72, 38, 51, 12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      rr(ctx, -14, -67, 7, 35, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(0, -28); ctx.stroke();
      // headrest pillow
      ctx.fillStyle = vip ? '#ffd6e5' : '#c9f4e9';
      rr(ctx, -9, -79, 18, 10, 5); ctx.fill();
      // seat
      ctx.fillStyle = seatColor;
      rr(ctx, -20, -26, 40, 13, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(117,60,55,.25)'; ctx.lineWidth = 1.4; ctx.stroke();
      const shift = Math.sin(now * 0.003 + station.rate) * 0.4;
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      rr(ctx, -15, -23 + shift, 12, 3, 1.5); ctx.fill();
    } else {
      ctx.strokeStyle = '#9b6b42'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-9, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(9, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(-2, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(2, -20); ctx.stroke();
      ctx.fillStyle = '#d59b63'; ctx.strokeStyle = '#a36b3f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, -22, 21, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1c994';
      ctx.beginPath(); ctx.ellipse(-2, -24, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawSeatedCustomer(chair, customer, now, station) {
    const { ctx } = this;
    const rowdy = this.rowdyFor(station.id);
    const shake = rowdy ? Math.sin(now * 0.055) * 3.4 : 0;
    const x = chair.x + 4 + shake;
    const y = chair.y - 27;
    const bob = Math.sin(now * 0.004 + chair.x * 0.1) * 1.2;
    const type = Math.sin(now * 0.007 + chair.x) * 1.2;
    ctx.save();
    // body
    ctx.fillStyle = customer.shirt;
    ctx.strokeStyle = 'rgba(95, 58, 38, .25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 2 + bob);
    ctx.quadraticCurveTo(x - 16, y - 25 + bob, x - 8, y - 31 + bob);
    ctx.lineTo(x + 8, y - 31 + bob);
    ctx.quadraticCurveTo(x + 16, y - 25 + bob, x + 13, y - 2 + bob);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    rr(ctx, x - 7, y - 27 + bob, 4, 20, 2); ctx.fill();

    // arms typing
    ctx.strokeStyle = customer.skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 23 + bob);
    ctx.quadraticCurveTo(x - 17, y - 32 + bob, x - 20, y - 44 + bob + type);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 23 + bob);
    ctx.quadraticCurveTo(x + 17, y - 34 + bob, x + 24, y - 42 + bob - type);
    ctx.stroke();

    // neck + head
    ctx.fillStyle = customer.skin;
    ctx.fillRect(x - 4, y - 38 + bob, 8, 8);
    ctx.beginPath(); ctx.arc(x, y - 45 + bob, 13.5, 0, Math.PI * 2); ctx.fill();
    // hair (back view, varied by hairstyle)
    const style = customer.hairStyle || (customer.gender === 'female' ? 'ponytail' : 'short');
    ctx.fillStyle = customer.hair;
    ctx.beginPath();
    ctx.arc(x, y - 47 + bob, 13.8, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    if (style === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(x + 3, y - 30 + bob, 5, 13, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.ellipse(x + 2, y - 33 + bob, 2, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'bun') {
      ctx.beginPath(); ctx.arc(x, y - 59 + bob, 7, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'bob') {
      ctx.beginPath();
      ctx.ellipse(x + 12, y - 42 + bob, 5, 11, 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 12, y - 42 + bob, 5, 11, -0.12, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'long') {
      ctx.beginPath();
      ctx.ellipse(x + 9, y - 33 + bob, 6, 15, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 9, y - 33 + bob, 6, 15, -0.1, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'spiky') {
      for (let s = 0; s < 4; s += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 9 + s * 6, y - 55 + bob);
        ctx.lineTo(x - 6 + s * 6, y - 63 + bob);
        ctx.lineTo(x - 3 + s * 6, y - 55 + bob);
        ctx.closePath(); ctx.fill();
      }
    } else if (style === 'cap') {
      ctx.fillStyle = '#e58d6c';
      ctx.beginPath();
      ctx.arc(x, y - 49 + bob, 13.4, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
      ctx.fillRect(x - 12, y - 51 + bob, 24, 4);
    } else {
      ctx.beginPath();
      ctx.ellipse(x + 8, y - 38 + bob, 6, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // accessory: headset band, glasses temple, or none
    const accessory = customer.accessory || 'headset';
    if (accessory === 'headset') {
      ctx.strokeStyle = '#718a8a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 48 + bob, 15, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#5b7778';
      ctx.beginPath(); ctx.ellipse(x - 14, y - 43 + bob, 3.5, 5, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 14, y - 43 + bob, 3.5, 5, 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (accessory === 'glasses') {
      ctx.strokeStyle = '#4b5560'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x - 5, y - 45 + bob, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 5, y - 45 + bob, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 1.6, y - 45 + bob); ctx.lineTo(x + 1.6, y - 45 + bob); ctx.stroke();
    }
    // happy/tense indicators
    if (customer.happiness < 55) {
      ctx.fillStyle = 'rgba(255, 242, 212, .92)';
      ctx.beginPath(); ctx.arc(x + 17, y - 66 + bob, 8, 0, Math.PI * 2); ctx.fill();
      ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(customer.happiness < 30 ? '😖' : '😕', x + 17, y - 62 + bob);
    }
    ctx.restore();
  }

  /* ---------------- rendering: walkers ---------------- */
  drawWalkers(now) {
    const { ctx } = this;
    state.stations.forEach((station) => {
      if (!stationIsActive(station) || !this.visibleOnFloor(station)) return;
      const customer = station.customer;
      if (!customer || customer.walk >= 1) return;
      const layout = this.layoutFor(station);
      if (!layout) return;
      const door = iso(ENTRANCE.x - 0.05, ENTRANCE.y + 0.4, 0);
      const outside = iso(11.75, -1.2, 0);
      const end = iso(layout.x + 0.16, layout.y + 1.35, 0);
      const t = customer.walk;
      let x;
      let y;
      if (t < 0.28) {
        const f = t / 0.28;
        const ease = f * f * (3 - 2 * f);
        x = outside.x + (door.x - outside.x) * ease;
        y = outside.y + (door.y - outside.y) * ease;
      } else {
        const f = (t - 0.28) / 0.72;
        const ease = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
        x = door.x + (end.x - door.x) * ease + Math.sin(ease * Math.PI) * 24;
        y = door.y + (end.y - door.y) * ease;
      }
      this.drawStandingCustomer(x, y, customer, now, t);
    });
  }

  drawStandingCustomer(x, y, customer, now, t) {
    const { ctx } = this;
    const step = Math.sin(now * 0.014 + t * 10);
    const bob = Math.abs(step) * 1.5;
    ctx.save();
    ctx.globalAlpha = clamp(t * 4, 0.2, 1);
    this.shadowAt({ x, y: y + 3 }, 16, 5, 0.12);
    ctx.strokeStyle = '#5f4b3b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 3, y - 18); ctx.lineTo(x - 5 - step * 3, y - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 3, y - 18); ctx.lineTo(x + 5 + step * 3, y - 1); ctx.stroke();
    ctx.fillStyle = customer.shirt;
    ctx.strokeStyle = 'rgba(80, 50, 35, .25)'; ctx.lineWidth = 1.3;
    rr(ctx, x - 10, y - 41 + bob, 20, 25, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = customer.skin;
    ctx.beginPath(); ctx.arc(x, y - 49 + bob, 10, 0, Math.PI * 2); ctx.fill();
    const standingStyle = customer.hairStyle || (customer.gender === 'female' ? 'ponytail' : 'short');
    ctx.fillStyle = customer.hair;
    ctx.beginPath(); ctx.arc(x, y - 51 + bob, 10.5, Math.PI, Math.PI * 2); ctx.fill();
    if (standingStyle === 'ponytail') {
      ctx.beginPath(); ctx.ellipse(x + 4, y - 42 + bob, 3.4, 8, 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (standingStyle === 'bun') {
      ctx.beginPath(); ctx.arc(x, y - 59 + bob, 4.6, 0, Math.PI * 2); ctx.fill();
    } else if (standingStyle === 'bob' || standingStyle === 'long') {
      ctx.beginPath(); ctx.ellipse(x + 8, y - 46 + bob, 3.4, 8, 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - 8, y - 46 + bob, 3.4, 8, -0.12, 0, Math.PI * 2); ctx.fill();
    } else if (standingStyle === 'spiky') {
      for (let s = 0; s < 3; s += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 6 + s * 6, y - 57 + bob);
        ctx.lineTo(x - 3 + s * 6, y - 63 + bob);
        ctx.lineTo(x + s * 6, y - 57 + bob);
        ctx.closePath(); ctx.fill();
      }
    } else if (standingStyle === 'cap') {
      ctx.fillStyle = '#e58d6c';
      ctx.beginPath(); ctx.arc(x, y - 51 + bob, 10.4, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
      ctx.fillRect(x - 9, y - 53 + bob, 18, 3);
    } else {
      ctx.beginPath(); ctx.ellipse(x - 8, y - 44 + bob, 4, 6, -0.2, 0, Math.PI * 2); ctx.fill();
    }
    if (customer.accessory === 'headset') {
      ctx.strokeStyle = '#718a8a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y - 49 + bob, 11.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    ctx.fillStyle = customer.skin;
    ctx.beginPath(); ctx.arc(x - 10, y - 30 + bob, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10, y - 30 + bob, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ---------------- rendering: staff ---------------- */
  drawStaff(now) {
    this.syncStaffActors();
    Object.values(this.staffActors).forEach((actor) => {
      this.drawStaffActor(actor, now);
    });
  }

  drawStaffActor(actor, now) {
    const { ctx } = this;
    const base = iso(actor.x, actor.y, 0);
    const moving = actor.phase === 'to' || actor.phase === 'back';
    const working = actor.phase === 'working';
    const step = moving ? Math.sin(now * 0.016) : Math.sin(now * 0.003);
    const bob = moving ? Math.abs(step) * 1.6 : Math.sin(now * 0.002) * 0.7;
    const role = actor.role;
    const roleStyle = {
      kasir: { label: 'KASIR', accent: '#2f8d72', shirt: '#8ee4d2', apron: '#3f9d8d', hair: '#3f2a1d' },
      operator: { label: 'OPERATOR', accent: '#3b6fa8', shirt: '#9cc4ec', apron: '#4d7fba', hair: '#2e2b28' },
      security: { label: 'SECURITY', accent: '#b3452f', shirt: '#5b6b8c', apron: '#2f3a55', hair: '#2b2622' },
    }[role] || { label: 'STAFF', accent: '#3f9d8d', shirt: '#8ee4d2', apron: '#3f9d8d', hair: '#3f2a1d' };
    const skin = '#efb68f';

    this.shadowAt({ x: base.x, y: base.y + 3 }, 16, 5, 0.13);
    ctx.save();
    ctx.strokeStyle = '#5f4b3b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base.x - 3, base.y - 18 + bob); ctx.lineTo(base.x - 5 - step * 3, base.y - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x + 3, base.y - 18 + bob); ctx.lineTo(base.x + 5 + step * 3, base.y - 1); ctx.stroke();

    // body + apron
    ctx.fillStyle = roleStyle.shirt;
    ctx.strokeStyle = 'rgba(80, 50, 35, .25)'; ctx.lineWidth = 1.3;
    rr(ctx, base.x - 10, base.y - 41 + bob, 20, 25, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = roleStyle.apron;
    rr(ctx, base.x - 7, base.y - 34 + bob, 14, 17, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.38)';
    rr(ctx, base.x - 4, base.y - 32 + bob, 8, 3, 1.5); ctx.fill();

    // arms (busy when working)
    ctx.strokeStyle = skin; ctx.lineWidth = 4;
    const armLift = working ? 8 + Math.sin(now * 0.012) * 2 : 0;
    ctx.beginPath(); ctx.moveTo(base.x - 8, base.y - 35 + bob); ctx.lineTo(base.x - 13, base.y - 23 + bob - armLift); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(base.x + 8, base.y - 35 + bob); ctx.lineTo(base.x + 13, base.y - 23 + bob - armLift); ctx.stroke();

    // head
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(base.x, base.y - 49 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = roleStyle.hair;
    ctx.beginPath(); ctx.arc(base.x, base.y - 51 + bob, 10.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(base.x - 8, base.y - 44 + bob, 4, 6, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#74452f';
    ctx.beginPath(); ctx.arc(base.x - 3.5, base.y - 48 + bob, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(base.x + 3.5, base.y - 48 + bob, 1.2, 0, Math.PI * 2); ctx.fill();
    if (role === 'operator' || role === 'security') {
      const capColor = role === 'security' ? '#2f3a55' : '#5d89c2';
      ctx.fillStyle = capColor;
      rr(ctx, base.x - 11, base.y - 57 + bob, 22, 6, 3); ctx.fill();
      ctx.fillStyle = role === 'security' ? '#1f273b' : '#3f6d9f';
      rr(ctx, base.x - 6, base.y - 59 + bob, 12, 4, 2); ctx.fill();
      if (role === 'security') {
        ctx.fillStyle = '#ffe7a1';
        ctx.beginPath(); ctx.arc(base.x, base.y - 58 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // Group idle staff so their nameplates don't cover each other.
    const idle = actor.phase === 'idle';
    const group = idle ? Object.values(this.staffActors).filter(a => a.role === role && a.phase === 'idle') : [actor];
    if (group[0] !== actor && !actor.bubble) return;
    const label = group.length > 1 ? `${roleStyle.label} ×${group.length}` : roleStyle.label;
    ctx.save();
    ctx.font = '800 8px "Nunito", sans-serif';
    const badgeW = Math.max(28, ctx.measureText(label).width + 14);
    const badgeX = base.x - badgeW / 2;
    const badgeY = base.y - 70 - bob;
    ctx.fillStyle = roleStyle.accent;
    rr(ctx, badgeX, badgeY, badgeW, 13, 6.5);
    ctx.fill();
    ctx.fillStyle = '#fffdf3';
    ctx.textAlign = 'center';
    ctx.fillText(label, base.x, badgeY + 9.5);
    ctx.restore();

    if (actor.bubble && actor.bubbleTimer > 0) {
      ctx.save();
      ctx.font = '800 9px "Nunito", sans-serif';
      const text = actor.bubble;
      const w = ctx.measureText(text).width + 18;
      const bx = clamp(base.x - w / 2, 8, VIEW_W - w - 8);
      const by = base.y - 92 - bob;
      ctx.shadowColor = 'rgba(140, 90, 52, .22)';
      ctx.shadowBlur = this.graphics?.shadows ? 9 : 0;
      ctx.fillStyle = '#fffdf3';
      ctx.strokeStyle = roleStyle.accent;
      ctx.lineWidth = 1.8;
      rr(ctx, bx, by, w, 20, 9);
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fffdf3';
      ctx.beginPath();
      ctx.moveTo(base.x - 5, by + 19);
      ctx.lineTo(base.x, by + 28);
      ctx.lineTo(base.x + 5, by + 19);
      ctx.fill();
      ctx.fillStyle = '#6f4c34';
      ctx.textAlign = 'center';
      ctx.fillText(text, bx + w / 2, by + 14);
      ctx.restore();
    }
  }

  /* ---------------- rendering: alerts & orders ---------------- */
  drawAlertsAndOrders(now) {
    const { ctx } = this;
    state.stations.forEach((station) => {
      if (!stationIsActive(station) || !this.visibleOnFloor(station)) return;
      const layout = this.layoutFor(station);
      if (!layout) return;
      const base = iso(layout.x, layout.y, 0);
      const bob = Math.sin(now * 0.004 + layout.x * 1.7) * 2.5;
      const fault = station.faults[0];
      const customer = station.customer;
      const seated = customer && customer.walk >= 1 && customer.duration;
      if (fault && !seated) {
        const bx = clamp(base.x, 120, VIEW_W - 120);
        const by = base.y - 148 + bob;
        ctx.save();
        ctx.shadowColor = 'rgba(221, 100, 74, .28)';
        ctx.shadowBlur = this.graphics?.shadows ? 13 : 0;
        ctx.fillStyle = '#fff8e8';
        ctx.strokeStyle = '#e38c75';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(bx, by, 22, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#e46f57';
        ctx.beginPath(); ctx.arc(bx + 17, by - 16, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 9px "Nunito", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', bx + 17, by - 13);
        ctx.font = '17px sans-serif';
        ctx.fillText(fault.icon, bx, by + 6);
        ctx.fillStyle = '#fff8e8';
        ctx.strokeStyle = '#e38c75';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 6, by + 19);
        ctx.lineTo(bx + 2, by + 31);
        ctx.lineTo(bx + 8, by + 18);
        ctx.fill(); ctx.stroke();
        ctx.restore();
        this.addHit({
          type: 'alert', station, x: bx - 30, y: by - 30, w: 60, h: 68, priority: 8,
        });
      }
      if (seated) {
        const remain = Math.max(0, customer.duration - customer.elapsed);
        const ratio = clamp(remain / customer.duration, 0, 1);
        const mins = Math.floor(remain / 60);
        const secs = Math.floor(remain % 60);
        const label = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        const profile = customerProfile(customer);
        const width = station.expansion === 'side' ? 88 : 108;
        const bx = base.x - width / 2;
        const by = base.y - 146 + bob * 0.4;
        ctx.save();
        ctx.shadowColor = '#53271636';
        ctx.shadowBlur = this.graphics.shadows ? 6 : 0;
        ctx.fillStyle = profile.color;
        ctx.strokeStyle = fault ? '#ff8160' : '#fffaf0';
        ctx.lineWidth = fault ? 2.5 : 1.6;
        rr(ctx, bx, by, width, 24, 9);
        ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = '800 11px "Nunito", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(profile.label, bx + 7, by + 14, width - 48);
        if (fault) {
          ctx.fillStyle = '#fff4dd';
          rr(ctx, bx + width - 35, by + 2, 30, 14, 5); ctx.fill();
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#b1301f';
          ctx.fillText(`${fault.icon} !`, bx + width - 32, by + 13);
        } else {
          ctx.textAlign = 'right';
          ctx.fillText(label, bx + width - 7, by + 14, 31);
        }
        ctx.fillStyle = '#ffffff45';
        rr(ctx, bx + 7, by + 17, width - 14, 3, 1.5); ctx.fill();
        ctx.fillStyle = ratio < 0.22 ? '#ffcc76' : '#fff';
        rr(ctx, bx + 7, by + 17, (width - 14) * ratio, 3, 1.5); ctx.fill();
        ctx.restore();
        // Session labels take precedence over nearby scenery.
        this.addHit({ type: fault ? 'alert' : 'station', station, x: bx, y: by, w: width, h: 24, priority: 7 });
      }
      if (customer?.order) {
        const order = customer.order;
        const bx = base.x + 36;
        const by = base.y - 110 + bob;
        const patience = clamp(order.patience / order.maxPatience, 0, 1);
        ctx.save();
        ctx.fillStyle = '#fffaf0';
        ctx.strokeStyle = '#df9849';
        ctx.lineWidth = 2;
        rr(ctx, bx, by, 38, 40, 12); ctx.fill(); ctx.stroke();
        ctx.font = '19px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(order.icon, bx + 19, by + 24);
        ctx.fillStyle = '#eedcc1';
        rr(ctx, bx + 6, by + 30, 26, 4, 2); ctx.fill();
        ctx.fillStyle = patience > 0.5 ? '#47a582' : patience > 0.25 ? '#e39430' : '#d75240';
        rr(ctx, bx + 6, by + 30, 26 * patience, 4, 2); ctx.fill();
        ctx.restore();
        this.addHit({ type: 'order', station, x: bx, y: by, w: 38, h: 40, priority: 9 });
      }
    });

    if (this.floor === 1 && state.router.owned && !state.router.online) {
      const p = this.screenRouter;
      const label = this.routerReboot > 0 ? 'REBOOT…' : 'KLIK REBOOT';
      ctx.save();
      ctx.font = '800 8px "Nunito", sans-serif';
      const w = ctx.measureText(label).width + 18;
      ctx.fillStyle = this.routerReboot > 0 ? '#fff0c8' : '#ffe3db';
      ctx.strokeStyle = this.routerReboot > 0 ? '#e2b875' : '#dd8b77';
      ctx.lineWidth = 1.5;
      rr(ctx, p.x - w / 2, p.y - 50, w, 18, 8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = this.routerReboot > 0 ? '#986c32' : '#a85544';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - 38);
      ctx.restore();
    }
  }

  /* ---------------- rendering: particles, hover ---------------- */
  drawAmbient(now) {
    const { ctx } = this;
    ctx.save();
    this.particles.forEach((p) => {
      const alpha = clamp(p.life / p.max, 0, 1);
      if (p.type === 'steam') {
        ctx.globalAlpha = alpha * 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.3 - alpha * 0.3), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 0.03, p.y + p.vy * 0.03);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;

    this.floaters.forEach((f) => {
      const alpha = clamp(f.life / f.max, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255, 253, 242, .85)';
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.restore();
  }

  drawHoverHint(now) {
    if (!this.hover) return;
    const { ctx } = this;
    const hit = this.hover;
    const order = hit.station?.customer?.order;
    const labels = {
      station: hit.station?.faults?.length ? '🔧 Servis PC' : '🖱️ Cek Meja',
      alert: '🔧 Servis PC',
      order: order ? `Antar ${order.label} · +${formatRupiah(order.reward)}` : 'Pesanan selesai',
      router: state.router.online ? '📶 WiFi Aman' : '🔄 Reboot Router',
      cashier: '🖥️ Buka WarnetOS',
      snack: '🍳 Dapur Mini',
      workbench: '🔧 Buka Meja Rakit',
    };
    const label = labels[hit.type] || 'Klik';
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 252, 228, .9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -now * 0.02;
    rr(ctx, hit.x - 3, hit.y - 3, hit.w + 6, hit.h + 6, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '800 9px "Nunito", sans-serif';
    const tw = ctx.measureText(label).width + 18;
    const tx = clamp(hit.x + hit.w / 2 - tw / 2, 8, VIEW_W - tw - 8);
    const ty = clamp(hit.y - 24, 8, VIEW_H - 26);
    ctx.fillStyle = '#fff9e8';
    ctx.strokeStyle = '#ddba8a';
    ctx.lineWidth = 1.5;
    rr(ctx, tx, ty, tw, 20, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7b5638';
    ctx.textAlign = 'center';
    ctx.fillText(label, tx + tw / 2, ty + 14);
    ctx.restore();
  }
}

export function createWarnet(canvas, callbacks) {
  return new Warnet2D(canvas, callbacks);
}
