import test from 'node:test';
import assert from 'node:assert/strict';

const saves = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => saves.get(key) ?? null,
  setItem: (key, value) => saves.set(key, value),
} });
const {
  state, defaultState, makeCustomer, customerProfile, seatCustomer, settleCustomer,
  saveGame, getSaveKey,
} = await import('../src/state.js');
const { Warnet2D } = await import('../src/warnet2d.js');

function setup() {
  Object.assign(state, defaultState('career'));
  Object.assign(state.router, { owned: true, online: true });
  return Object.assign(state.stations[0], { owned: true, hasPC: true, condition: 100 });
}

test('langganan kembali dengan tampilan dan bilik favorit serta mendapat bonus saat puas', async t => {
  const station = setup();
  const random = t.mock.method(Math, 'random', () => .5);
  const visitor = makeCustomer();
  seatCustomer(station, visitor);
  station.income = 10000;
  const base = settleCustomer(station, 90);
  const loaded = await import('../src/state.js?loyal');
  assert.equal(loaded.state.returningGuests[0].name, visitor.name);
  random.mock.mockImplementation(() => .91);
  const next = makeCustomer();
  assert.equal(next.type, 'loyal');
  assert.equal(next.name, visitor.name);
  assert.equal(next.hairStyle, visitor.hairStyle);
  assert.equal(next.favorite, station.id);
  assert.equal(next.visits, 2);
  seatCustomer(station, next);
  assert.notEqual(makeCustomer().type, 'loyal');
  station.income = 10000;
  assert.equal(settleCustomer(station, 90), base + 1500);
});

test('pelajar punya sesi lebih pendek daripada pro player', t => {
  setup();
  const random = t.mock.method(Math, 'random', () => .5);
  random.mock.mockImplementationOnce(() => .65);
  const student = makeCustomer();
  random.mock.mockImplementationOnce(() => .75);
  const pro = makeCustomer();
  assert.equal(student.type, 'student');
  assert.equal(pro.type, 'esports');
  assert.ok(student.duration < pro.duration);
});

test('tipe, durasi, dan atribut pelanggan ditentukan saat datang', t => {
  setup();
  const random = t.mock.method(Math, 'random', () => 0.5);
  const regular = makeCustomer();
  random.mock.mockImplementationOnce(() => 0.1);
  const video = makeCustomer();
  random.mock.mockImplementationOnce(() => 0.3);
  const live = makeCustomer();
  assert.equal(regular.type, 'regular');
  assert.equal(video.type, 'youtuber');
  assert.equal(live.type, 'streamer');
  assert.equal(video.duration, Math.round(regular.duration * 1.15));
  assert.equal(live.duration, Math.round(regular.duration * 1.35));
  assert.notEqual(video.shirt, live.shirt);
});

test('YouTuber memilih VIP, lalu memakai bilik reguler jika VIP penuh', t => {
  const regular = setup();
  const vip = Object.assign(state.stations.find(s => s.tier === 'vip'), { owned: true, hasPC: true });
  const game = Object.assign(Object.create(Warnet2D.prototype), { spawnTimer: 0 });
  t.mock.method(Math, 'random', () => 0.1);
  game.updateSpawn(0);
  assert.equal(vip.customer.type, 'youtuber');
  game.spawnTimer = 0;
  game.updateSpawn(0);
  assert.equal(regular.customer.type, 'youtuber');
});

test('kerusakan lebih berdampak pada YouTuber dan Wi-Fi pada streamer', () => {
  function loss(type, online) {
    const station = setup();
    const customer = seatCustomer(station, { ...makeCustomer(), type, walk: 1 });
    state.router.online = online;
    if (online) station.faults.push({ type: 'ram' });
    Warnet2D.prototype.updateBooths(1);
    return 100 - customer.happiness;
  }
  assert.ok(loss('youtuber', true) > loss('regular', true));
  assert.ok(loss('streamer', false) > loss('regular', false));
  assert.equal(loss('youtuber', false), loss('regular', false));
  assert.equal(loss('streamer', true), loss('regular', true));
});

function finish(type, satisfaction, income = 10000, reputation = 3) {
  const station = setup();
  state.reputation = reputation;
  seatCustomer(station, { ...makeCustomer(), type });
  station.income = income;
  const cash = state.cash;
  const tip = settleCustomer(station, satisfaction);
  assert.equal(state.cash, cash + tip);
  assert.equal(station.customer, null);
  return { tip, reputation: state.reputation };
}

test('bonus hanya untuk sesi berbayar di atas 80%, reputasi maksimal 5', () => {
  const regular = finish('regular', 90);
  assert.equal(finish('streamer', 90).tip, regular.tip + 2000);
  assert.ok(Math.abs(finish('youtuber', 90).reputation - regular.reputation - 0.08) < 1e-9);
  assert.equal(finish('youtuber', 100, 10000, 4.99).reputation, 5);
  assert.deepEqual(finish('streamer', 80), finish('regular', 80));
  assert.deepEqual(finish('youtuber', 80), finish('regular', 80));
  assert.deepEqual(finish('youtuber', 100, 0), finish('regular', 100, 0));
});

test('save mempertahankan tipe dan sesi lama tetap reguler', async () => {
  const station = setup();
  seatCustomer(station, { ...makeCustomer(), type: 'streamer' });
  const loaded = await import('../src/state.js?saved');
  assert.equal(loaded.state.stations[0].customer.type, 'streamer');
  delete station.customer.type;
  saveGame();
  assert.ok(saves.has(getSaveKey()));
  const legacy = await import('../src/state.js?legacy');
  assert.equal(customerProfile(legacy.state.stations[0].customer).label, 'Reguler');
  assert.equal(customerProfile({type:'unknown'}).label, 'Reguler');
});
