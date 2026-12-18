import test from 'node:test';
import assert from 'node:assert/strict';

const saves = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => saves.get(key) ?? null,
  setItem: (key, value) => saves.set(key, value),
} });
const { state, defaultState, BUILD_CATS, buildError, orderHardware, buildPayoutFor,
  acceptBuildOrder, completeBuildOrder, hireStaff, dailyWages, saveGame } = await import('../src/state.js');
const { Warnet2D } = await import('../src/warnet2d.js');

test('Frost mendukung DDR4 dan casing RGB baru untuk pesanan gaming', () => {
  const order = defaultState('career').buildOrders[1];
  const config = Object.fromEntries(BUILD_CATS.map(cat => [cat, 'frost']));
  for (const Case of ['blade', 'reef']) {
    const draft = { ...order, config: { ...config, Case } };
    assert.equal(buildError(draft), '');
    assert.equal(orderHardware(draft).psuCapacity, 700);
    assert.equal(orderHardware(draft).wattage, 214);
    draft.config.RAM = 'high';
    assert.match(buildError(draft), /DDR4/);
  }
  assert.match(buildError({ ...order, config: { ...config, Case: 'cedar' } }), /RGB/);
});

test('rakitan standar sesuai anggaran, pilihan campuran memengaruhi spesifikasi dan tagihan', () => {
  Object.assign(state, defaultState('career'));
  for (const order of state.buildOrders) {
    const config = Object.fromEntries(BUILD_CATS.map(cat => [cat, order.tier]));
    assert.equal(buildError({ ...order, config }), '');
  }
  const order = state.buildOrders[0];
  const config = Object.fromEntries(BUILD_CATS.map(cat => [cat, 'budget']));
  assert.equal(acceptBuildOrder(order.id, { ...config, GPU: 'high' }), null);
  assert.equal(acceptBuildOrder(order.id, { ...config, RAM: 'mid', Case: 'high' }), order);
  assert.match(orderHardware(order).parts.ram.name, /32GB/);
  const payout = buildPayoutFor(order);
  assert.equal(payout, 5580000);
  assert.equal(completeBuildOrder(order.id).payout, payout);
  assert.equal(completeBuildOrder(order.id), null);
});

test('teknisi tersimpan, digaji, dan memperbaiki PC satu kali', async () => {
  Object.assign(state, defaultState('career'));
  state.cash = 2000000;
  assert.ok(hireStaff('teknisi').ok);
  assert.equal(dailyWages(), 110000);
  saveGame();
  const loaded = await import('../src/state.js?technician');
  assert.equal(loaded.state.staff.teknisi, 1);
  const station = Object.assign(state.stations[0], { owned:true, hasPC:true, faults:[{type:'psu', fee:240000}] });
  const actor = { role: 'teknisi', home: { x: 0, y: 0 } };
  const floor = Object.assign(Object.create(Warnet2D.prototype), { staffActors: { actor }, notify() {} });
  floor.assignStaffTask(actor);
  assert.equal(actor.task.work, 12);
  floor.finishStaffTask(actor);
  floor.finishStaffTask(actor);
  assert.equal(station.faults.length, 0);
  assert.equal(state.repairsDone, 1);
});

test('bonus minigame hanya dibayar sekali, kasir tetap menerima harga normal', async t => {
  const { audio } = await import('../src/audio.js');
  t.mock.method(audio, 'play', () => {});
  Object.assign(state, defaultState('career'));
  const floor = Object.assign(Object.create(Warnet2D.prototype), {
    addFloater() {}, addFeed() {}, notify() {},
  });
  const station = state.stations[0];
  for (const perfect of [false, true]) {
    const before = state.cash;
    station.customer = { name: 'Sari', happiness: 60, order: { reward: 4000, label: 'Es Teh' } };
    floor.fulfillOrder(station, perfect);
    floor.fulfillOrder(station, perfect);
    assert.equal(state.cash - before, perfect ? 5000 : 4000);
    assert.equal(station.customer.order, null);
  }
});

test('zoom dua jari tidak memicu klik ketika kedua jari dilepas', () => {
  const floor = Object.assign(Object.create(Warnet2D.prototype), {
    touches: new Map(), canvas: {}, pointer: {}, camera: { zoom: 1 }, clampCamera() {},
  });
  const point = (pointerId, clientX) => ({pointerType:'touch', pointerId, clientX, clientY:20});
  floor.onPointerDown(point(1, 50));
  floor.onPointerDown(point(2, 150));
  floor.onPointerMove(point(2, 250));
  assert.equal(floor.camera.zoom, 2);
  floor.onPointerMove(point(2, 150));
  assert.equal(floor.camera.zoom, 1);
  floor.onPointerUp(point(1, 50));
  floor.onPointerUp(point(2, 150));
  assert.equal(floor.touches.size, 0);
});

test('slot manual terpisah per mode, tahan autosave, dan bisa diurungkan', async () => {
  const game = await import('../src/state.js?slots');
  game.state.cash = 1000000;
  game.writeCheckpoint(1);
  game.state.cash = 123456;
  game.saveGame();
  game.switchGameMode('sandbox');
  assert.equal(game.readCheckpoint(1), null);
  game.switchGameMode('career');
  assert.equal(game.readCheckpoint(1).cash, 1000000);
  game.restoreCheckpoint(1);
  const restored = await import('../src/state.js?restored');
  assert.equal(restored.state.cash, 1000000);
  assert.equal(restored.readCheckpoint('undo').cash, 123456);
  restored.restoreCheckpoint('undo');
  const undone = await import('../src/state.js?undone');
  assert.equal(undone.state.cash, 123456);
  assert.equal(undone.readCheckpoint('undo').cash, 1000000);
});
