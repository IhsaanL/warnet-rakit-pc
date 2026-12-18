/* Wiring: warnet floor, job picker, furniture, shop, station panel, 3D bench, title screen. */
import {
  state, saveGame, resetGame, formatRupiah, addCash, spendCash, hourlyRate,
  repairStation, upgradeCondition, installCustomRig, installCaseFan,
  buyShopItem, ensureBuildOrders, completeBuildOrder, acceptBuildOrder,
  cancelActiveOrder, advanceGameClock, nextDay, skipToMorning, SHOP_ITEMS, FURNITURE_ITEMS, ROOM_UPGRADES, STAFF_TYPES,
  buyFurnitureItem, installBoothPC, stationIsActive, hasSavedGame, comfortRating,
  setStationTier, toggleStationRig, toggleDecor, hireStaff, fireStaff, dailyWages, staffCount,
  demandFactor, priceFairness, decorVisible, currentWatts, nextPowerStep, restorePower,
  GRAPHICS, getGraphicsQuality, setGraphicsQuality, startTournament, tournamentUnlocked,
  TOURNAMENT, HARDWARE_ITEMS, buyHardwarePart, stationHardware, roomTemperature,
  financeSummary, buildPartsCost, buildLaborCost, gameClockLabel, formatGameClock,
  weekdayName, trafficInfo, timeOfDay, projectedDailyCost,
  getGameMode, switchGameMode, getSaveKey, customerProfile,
} from './state.js';
import { createWarnet } from './warnet2d.js';
import { createWorkbench } from './workbench3d.js';
import { createPowerMinigame, createLanMinigame } from './minigames.js';
import { audio } from './audio.js';
import { configureBuild, cook, showGuide, activity } from './activities.js';
import { setupLanguage, en } from './language.js';
import { readCheckpoint, writeCheckpoint, restoreCheckpoint } from './state.js';

setupLanguage();
document.querySelectorAll('[data-guide]').forEach(button => button.onclick = showGuide);

const $ = (id) => document.getElementById(id);
const dom = {
  floorView: $('floor-view'),
  workbenchView: $('workbench-view'),
  workbenchWrap: $('workbench-canvas-wrap'),
  warnetCanvas: $('warnet-canvas'),
  stationPanel: $('station-panel'),
  panelTitle: $('panel-title'),
  panelBody: $('panel-body'),
  panelActions: $('panel-actions'),
  gameTools: document.querySelector('.game-tools'),
  hudCash: $('hud-cash'),
  hudReputation: $('hud-reputation'),
  hudCustomers: $('hud-customers'),
  hudClockWrap: $('hud-clock-wrap'),
  hudClockIcon: $('hud-clock-icon'),
  hudDate: $('hud-date'),
  hudTime: $('hud-time'),
  temp: $('room-temp'),
  occupancy: $('occupancy'),
  timeChip: $('time-chip'),
  btnTimeSpeed: $('btn-time-speed'),
  hudPower: $('hud-power'),
  hudPowerWrap: $('hud-power-wrap'),
  btnFloorMode: $('btn-floor-mode'),
  btnOpenWorkbench: $('btn-open-workbench'),
  btnShop: $('btn-shop'),
  btnFurniture: $('btn-furniture'),
  btnManage: $('btn-manage'),
  btnStaff: $('btn-staff'),
  btnGraphics: $('btn-graphics'),
  graphicsLabel: $('graphics-label'),
  floorSwitch: $('floor-switch'),
  btnFloor1: $('btn-floor-1'),
  btnFloor2: $('btn-floor-2'),
  btnTournament: $('btn-tournament'),
  tournamentBanner: $('tournament-banner'),
  tournamentText: $('tournament-text'),
  tournamentFill: $('tournament-fill'),
  btnSound: $('btn-sound'),
  btnHelp: $('btn-help'),
  btnCallCustomer: $('btn-call-customer'),
  btnCleanAll: $('btn-clean-all'),
  btnCloseDay: $('btn-close-day'),
  btnSkipNight: $('btn-skip-night'),
  btnGameMode: $('btn-game-mode'),
  btnTitleCareer: $('btn-title-career'),
  btnTitleSandbox: $('btn-title-sandbox'),
  titleModeNote: $('title-mode-note'),
  btnSaveExport: $('btn-save-export'),
  btnSaveImport: $('btn-save-import'),
  saveImportFile: $('save-import-file'),
  jobsModal: $('jobs-modal'),
  jobsRepairList: $('jobs-repair-list'),
  jobsBuildList: $('jobs-build-list'),
  shopModal: $('shop-modal'),
  shopGrid: $('shop-grid'),
  shopNote: $('shop-note'),
  warnetOsModal: $('warnetos-modal'),
  warnetOsBody: $('warnetos-body'),
  warnetOsNote: $('warnetos-note'),
  warnetOsClock: $('warnetos-clock'),
  furnitureModal: $('furniture-modal'),
  furnitureGrid: $('furniture-grid'),
  furnitureNote: $('furniture-note'),
  manageModal: $('manage-modal'),
  manageName: $('manage-name'),
  manageBooths: $('manage-booths'),
  manageDecor: $('manage-decor'),
  manageDemand: $('manage-demand'),
  staffModal: $('staff-modal'),
  staffGrid: $('staff-grid'),
  staffNote: $('staff-note'),
  helpModal: $('help-modal'),
  changelogModal: $('changelog-modal'),
  offlineModal: $('offline-modal'),
  offlineSub: $('offline-sub'),
  offlineBody: $('offline-body'),
  btnChangelog: $('btn-changelog'),
  btnChangelogClose: $('btn-changelog-close'),
  btnOfflineClose: $('btn-offline-close'),
  btnOfflineOk: $('btn-offline-ok'),
  titleScreen: $('title-screen'),
  loadingBar: $('loading-bar'),
  loadingPercent: $('loading-percent'),
  loadingStatus: $('loading-status'),
  btnNewGame: $('btn-new-game'),
  btnContinue: $('btn-continue-save'),
  toastStack: $('toast-stack'),
  btnHideUi: $('btn-hide-ui'),
  btnPost: $('wb-post'),
  btnBenchmark: $('wb-benchmark'),
  btnExit: $('wb-exit'),
};

let mode = 'floor';
let warnet = null;
let workbench = null;
let workbenchJob = null;
let warnetOsTab = 'billing';
let closeJobTimer = 0;
let selectedStationId = null;
let currentFloor = 1;
let timeSpeed = 1;
let lastCostWarnDay = 0;
let hudClock = 0;
let saveClock = 0;
let lastFrame = performance.now();
let started = false;
let loadingDone = false;
let uiHidden = false;

/* ---------------- toast + hud ---------------- */
function toast(text, tone = '') {
  if (!dom.toastStack) return;
  const item = document.createElement('div');
  item.className = `toast ${tone}`.trim();
  item.textContent = text;
  dom.toastStack.appendChild(item);
  while (dom.toastStack.children.length > 4) dom.toastStack.firstElementChild?.remove();
  window.setTimeout(() => {
    item.classList.add('is-out');
    window.setTimeout(() => item.remove(), 260);
  }, 3600);
}

function refreshTimeSpeedUi() {
  if (!dom.btnTimeSpeed) return;
  const paused = mode === 'workbench';
  dom.btnTimeSpeed.textContent = paused ? '⏸' : `${timeSpeed}x`;
  dom.btnTimeSpeed.classList.toggle('is-fast', !paused && timeSpeed > 1);
  dom.btnTimeSpeed.disabled = paused;
  dom.btnTimeSpeed.title = paused
    ? 'Waktu berhenti selama di Meja Rakit.'
    : timeSpeed === 1 ? 'Waktu 1x — klik atau tekan T untuk 2x.' : 'Waktu 2x — klik atau tekan T untuk 1x.';
  dom.btnTimeSpeed.setAttribute('aria-label', paused ? 'Waktu dijeda di Meja Rakit' : `Kecepatan waktu ${timeSpeed}x`);
  dom.btnTimeSpeed.setAttribute('aria-pressed', String(!paused && timeSpeed === 2));
}

function toggleTimeSpeed() {
  if (mode === 'workbench') return;
  timeSpeed = timeSpeed === 1 ? 2 : 1;
  refreshTimeSpeedUi();
  audio.play('click');
}

/* ---------------- game mode + night skip ---------------- */
function refreshModeUi() {
  const sandbox = getGameMode() === 'sandbox';
  document.body.classList.toggle('mode-sandbox', sandbox);
  if (dom.btnGameMode) {
    dom.btnGameMode.textContent = sandbox ? 'Sandbox' : 'Karir';
    dom.btnGameMode.classList.toggle('is-sandbox', sandbox);
    dom.btnGameMode.title = sandbox
      ? 'Mode Sandbox: kas Rp 999.999.999, semua upgrade terbuka. Klik untuk pindah ke Karir.'
      : 'Mode Karir: progres normal. Klik untuk pindah ke Sandbox.';
    dom.btnGameMode.setAttribute('aria-label', `Mode ${sandbox ? 'Sandbox' : 'Karir'}. Klik untuk ganti mode.`);
  }
  dom.btnTitleCareer?.classList.toggle('is-active', !sandbox);
  dom.btnTitleSandbox?.classList.toggle('is-active', sandbox);
  dom.btnTitleCareer?.setAttribute('aria-pressed', String(!sandbox));
  dom.btnTitleSandbox?.setAttribute('aria-pressed', String(sandbox));
  if (dom.titleModeNote) {
    dom.titleModeNote.textContent = sandbox
      ? 'Sandbox: kas melimpah, semua part & upgrade terbuka. Save terpisah dari Karir.'
      : 'Karir: mulai dari ruko kosong dan bangun warnet dari nol. Save terpisah dari Sandbox.';
  }
  if (dom.btnContinue) {
    dom.btnContinue.textContent = sandbox ? 'Lanjutkan Sandbox' : 'Lanjutkan Karir';
    dom.btnContinue.disabled = !loadingDone || !hasSavedGame();
  }
}

function refreshSkipNightUi() {
  if (!dom.btnSkipNight) return;
  const minutes = Number(state.gameTimeMinutes) || 0;
  const customers = state.stations.some((station) => stationIsActive(station) && station.customer);
  const trouble = Boolean(warnet?.hasTrouble?.());
  let reason = '';
  if (mode === 'workbench') reason = 'Keluar dari Meja Rakit dulu.';
  else if (minutes < 18 * 60) reason = 'Skip malam tersedia mulai pukul 18:00.';
  else if (customers) reason = 'Masih ada pelanggan bermain.';
  else if (trouble) reason = 'Selesaikan maling atau pelanggan rusuh dulu.';
  dom.btnSkipNight.disabled = Boolean(reason);
  dom.btnSkipNight.title = reason || 'Lewati malam: tutup buku 00:00 lalu buka 07:00.';
}

function skipNight() {
  if (!started || mode !== 'floor') {
    toast('Skip malam hanya bisa dari lantai warnet.', 'bad');
    return;
  }
  const minutes = Number(state.gameTimeMinutes) || 0;
  if (minutes < 18 * 60) {
    toast('🌇 Skip malam baru bisa setelah pukul 18:00.', 'bad');
    audio.play('error');
    return;
  }
  if (state.stations.some((station) => stationIsActive(station) && station.customer)) {
    toast('🧑‍🤝‍🧑 Masih ada pelanggan bermain. Tunggu sesi selesai.', 'bad');
    audio.play('error');
    return;
  }
  if (warnet?.hasTrouble?.()) {
    toast('🚨 Selesaikan maling atau pelanggan rusuh dulu.', 'bad');
    audio.play('error');
    return;
  }
  if (warnet) {
    warnet.chaosEvents = [];
    warnet.setStatus?.('Pagi baru. Warnet siap dibuka.');
  }
  const report = skipToMorning();
  lastCostWarnDay = state.day;
  showDayRecap(report.summary);
  refreshHud();
  saveGame();
  audio.play('bell');
  toast(`🌅 Malam dilewati. Hari ${report.day} • ${report.dayName} dibuka 07:00.`, '');
}

function changeGameMode(next) {
  const result = switchGameMode(next);
  if (!result.changed) return;
  lastCostWarnDay = 0;
  if (warnet) {
    warnet.chaosEvents = [];
    warnet.spawnTimer = 2.5;
  }
  resetRuntime('');
  refreshModeUi();
  refreshHud();
  audio.play('bell');
  toast(result.mode === 'sandbox'
    ? '🧪 Mode Sandbox aktif. Kas melimpah, semua part & upgrade terbuka.'
    : '🎮 Mode Karir aktif. Save Karir kamu aman dan terpisah.', '');
  if (result.mode === 'career') showOfflineReport();
}

function showDayRecap(summary) {
  if (!summary) return;
  let stack = document.getElementById('day-recap-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'day-recap-stack';
    stack.className = 'day-recap-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const other = Math.max(0, summary.expense - summary.electricity);
  const card = document.createElement('section');
  card.className = 'day-recap';
  card.setAttribute('role', 'status');
  const netTone = summary.net >= 0 ? 'in' : 'out';
  const prev = (state.dayReports || []).find((report) => report.day === summary.day - 1);
  const delta = prev ? summary.net - prev.net : null;
  card.innerHTML = `
    <header class="day-recap-head">
      <strong>📊 Laporan Tutup Hari</strong>
      <button class="btn btn-icon day-recap-close" type="button" aria-label="Tutup laporan">✕</button>
    </header>
    <p class="day-recap-sub">Hari ${summary.day} • ${summary.dayName}</p>
    <div class="day-recap-row"><span>Pemasukan</span><strong class="in">+${formatRupiah(summary.income)}</strong></div>
    <div class="day-recap-row"><span>Listrik</span><strong class="out">-${formatRupiah(summary.electricity)}</strong></div>
    <div class="day-recap-row"><span>Biaya lain</span><strong class="out">-${formatRupiah(other)}</strong></div>
    <div class="day-recap-row day-recap-net"><span>Laba bersih</span><strong class="${netTone}">${summary.net >= 0 ? '+' : '-'}${formatRupiah(Math.abs(summary.net))}</strong></div>
    ${delta === null ? '' : `
    <div class="day-recap-row day-recap-delta"><span>vs hari lalu</span><strong class="${delta >= 0 ? 'in' : 'out'}">${delta >= 0 ? '▲' : '▼'} ${formatRupiah(Math.abs(delta))}</strong></div>`}
    <p class="day-recap-foot">Tersimpan di WarnetOS · Keuangan.</p>`;
  const remove = () => {
    card.classList.add('is-out');
    window.setTimeout(() => card.remove(), 260);
  };
  card.querySelector('.day-recap-close')?.addEventListener('click', remove);
  stack.appendChild(card);
  while (stack.children.length > 2) stack.firstElementChild?.remove();
  window.setTimeout(() => { if (card.isConnected) remove(); }, 16000);
}

function maybeWarnClosing() {
  if (!started || mode !== 'floor') return;
  if (state.gameTimeMinutes < 23 * 60 + 45 || lastCostWarnDay === state.day) return;
  lastCostWarnDay = state.day;
  toast(`⏰ 15 menit lagi tutup hari. Perkiraan listrik + gaji ${formatRupiah(projectedDailyCost())}.`, 'cash');
}

function closeShopEarly() {
  if (mode === 'workbench') {
    toast('Keluar dari Meja Rakit dulu untuk menutup warung.', 'bad');
    return;
  }
  if (!started) return;
  if (state.stations.some((station) => stationIsActive(station) && station.customer)) {
    toast('🧑‍🤝‍🧑 Masih ada pelanggan bermain. Tutup warung setelah sesi selesai.', 'bad');
    audio.play('error');
    return;
  }
  const report = nextDay();
  lastCostWarnDay = state.day;
  showDayRecap(report.summary);
  if (!dom.warnetOsModal.hidden) renderWarnetOs(`Hari ${state.day} dimulai.`);
  refreshHud();
  saveGame();
  audio.play('bell');
  toast(`🌙 Warung ditutup. Hari ${report.day} • ${report.dayName} dimulai.`, '');
}

function refreshHud() {
  if (dom.hudCash) dom.hudCash.textContent = formatRupiah(state.cash);
  if (dom.hudReputation) dom.hudReputation.textContent = state.reputation.toFixed(1);
  if (dom.hudCustomers) dom.hudCustomers.textContent = String(state.customersServed);
  const compactClock = window.matchMedia('(max-width: 700px)').matches;
  if (dom.hudDate) {
    dom.hudDate.textContent = compactClock
      ? `H${state.day} • ${weekdayName().slice(0, 3)}`
      : `Hari ${state.day} • ${weekdayName()}`;
  }
  if (dom.hudTime) dom.hudTime.textContent = formatGameClock();
  const phase = timeOfDay();
  const rhythm = trafficInfo();
  if (dom.hudClockIcon) dom.hudClockIcon.textContent = phase.icon;
  if (dom.hudClockWrap) {
    dom.hudClockWrap.classList.toggle('is-night', phase.label === 'Malam');
    dom.hudClockWrap.classList.toggle('is-dusk', phase.label === 'Sore');
    dom.hudClockWrap.title = `${gameClockLabel()} · ${phase.label} · ${rhythm.label}. Estimasi listrik + gaji tutup hari ${formatRupiah(projectedDailyCost())}.`;
  }
  if (dom.timeChip) {
    dom.timeChip.textContent = `${phase.label} · ${rhythm.label}`;
    dom.timeChip.className = `time-chip is-${rhythm.tone}`;
  }
  dom.temp.textContent = `${roomTemperature().toFixed(1)}°C`;
  const booths = state.stations.filter(stationIsActive);
  dom.occupancy.textContent = `${booths.filter(s => s.customer).length}/${booths.length} terisi`;
  const watts = currentWatts();
  if (dom.hudPower) dom.hudPower.textContent = `${watts}/${state.maxPowerWatts}W`;
  if (dom.hudPowerWrap) {
    dom.hudPowerWrap.classList.toggle('is-over', !state.powerTripped && watts > state.maxPowerWatts);
    dom.hudPowerWrap.classList.toggle('is-off', state.powerTripped);
    dom.hudPowerWrap.title = state.powerTripped
      ? 'Mati lampu — reset MCB di dinding'
      : `Beban listrik ${watts}W dari ${state.maxPowerWatts}W`;
  }
  refreshTournamentUi();
  refreshFloorSwitch();
  refreshTimeSpeedUi();
  refreshSkipNightUi();
}

function refreshSound() {
  if (!dom.btnSound) return;
  dom.btnSound.querySelector('use').setAttribute('href', audio.enabled ? './icons.svg#sound' : './icons.svg#mute');
  dom.btnSound.setAttribute('aria-label', audio.enabled ? 'Matikan suara' : 'Nyalakan suara');
  dom.btnSound.setAttribute('aria-pressed', String(audio.enabled));
  dom.btnSound.title = audio.enabled ? 'Suara aktif' : 'Suara mati';
}

/* ---------------- graphics / floor / tournament ---------------- */
const QUALITY_ORDER = ['low', 'medium', 'high'];

function refreshGraphicsUi() {
  const quality = getGraphicsQuality();
  const label = GRAPHICS[quality].label;
  if (dom.graphicsLabel) dom.graphicsLabel.textContent = label;
  if (dom.btnGraphics) {
    dom.btnGraphics.title = `Kualitas grafik: ${label}. Klik untuk ganti Low / Med / High.`;
    dom.btnGraphics.setAttribute('aria-label', `Kualitas grafik ${label}`);
  }
}

function cycleGraphics() {
  const current = getGraphicsQuality();
  const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(current) + 1) % QUALITY_ORDER.length];
  setGraphicsQuality(next);
  warnet?.applyGraphics();
  refreshGraphicsUi();
  audio.play('click');
  toast(`🎛️ Grafik ${GRAPHICS[next].label}. ${next === 'low' ? 'Ringan untuk HP.' : next === 'high' ? 'Bayangan & partikel penuh.' : 'Seimbang.'}`, '');
}

function refreshFloorSwitch() {
  const unlocked = Boolean(state.expansions?.floor2);
  if (dom.floorSwitch) dom.floorSwitch.hidden = !unlocked;
  if (!unlocked) currentFloor = 1;
  dom.btnFloor1?.classList.toggle('is-active', currentFloor === 1);
  dom.btnFloor2?.classList.toggle('is-active', currentFloor === 2);
  if (dom.btnFloor1) dom.btnFloor1.setAttribute('aria-pressed', String(currentFloor === 1));
  if (dom.btnFloor2) dom.btnFloor2.setAttribute('aria-pressed', String(currentFloor === 2));
}

function switchFloor(floor) {
  if (floor === 2 && !state.expansions?.floor2) {
    toast('🏗️ Bangun Lantai 2 dulu di Furnitur & Ruko.', 'bad');
    return;
  }
  if (currentFloor === floor) return;
  currentFloor = floor;
  warnet?.setFloor(floor);
  selectedStationId = null;
  if (dom.stationPanel) dom.stationPanel.hidden = true;
  refreshFloorSwitch();
  refreshHud();
  toast(floor === 2 ? '👑 Lantai 2 · VIP Esports.' : '🏡 Lantai 1 · bilik reguler & VIP.', '');
}

function refreshTournamentUi() {
  const active = Boolean(state.tournament?.active);
  if (dom.btnTournament) {
    const unlocked = tournamentUnlocked();
    const icon = dom.btnTournament.querySelector('use');
    const href = unlocked ? './icons.svg#cup' : './icons.svg#lock';
    if (icon.getAttribute('href') !== href) icon.setAttribute('href', href);
    dom.btnTournament.title = active
      ? 'Turnamen sedang berlangsung.'
      : unlocked ? 'Mulai turnamen 60 detik untuk semua bilik.' : 'Butuh ekspansi ruko untuk membuka turnamen.';
    dom.btnTournament.classList.toggle('is-active', active);
  }
  if (dom.tournamentBanner) dom.tournamentBanner.hidden = !active;
  if (!active) return;
  const remaining = Math.max(0, state.tournament.remaining);
  if (dom.tournamentText) dom.tournamentText.textContent = `🏆 Turnamen · ${Math.ceil(remaining)}s`;
  if (dom.tournamentFill) {
    dom.tournamentFill.style.width = `${Math.max(0, Math.min(100, (remaining / (TOURNAMENT.duration || 60)) * 100))}%`;
  }
}

function startTournamentEvent() {
  const result = startTournament();
  toast(result.message, result.ok ? 'good' : 'bad');
  if (!result.ok) {
    audio.play('error');
    refreshTournamentUi();
    return;
  }
  audio.play('bell');
  refreshTournamentUi();
  refreshHud();
}

/* ---------------- modals ---------------- */
function closeModals() {
  [dom.jobsModal, dom.shopModal, dom.warnetOsModal, dom.furnitureModal, dom.manageModal, dom.staffModal, dom.helpModal, dom.changelogModal, dom.offlineModal].forEach((modal) => {
    if (modal) modal.hidden = true;
  });
}

function openModal(modal) {
  closeModals();
  if (dom.stationPanel) dom.stationPanel.hidden = true;
  if (modal) modal.hidden = false;
}

function openChangelog() {
  openModal(dom.changelogModal);
  audio.play('click');
}

function showOfflineReport() {
  const report = state.offlineReport;
  if (!report || !dom.offlineModal || getGameMode() !== 'career') return;
  if (dom.offlineSub) {
    dom.offlineSub.textContent = report.capped
      ? `Kamu pergi ${report.awayLabel}. Akumulasi dibatasi maksimal 4 jam (${report.creditedLabel}).`
      : `Kamu pergi ${report.awayLabel}. Warnet tetap berjalan pasif.`;
  }
  if (dom.offlineBody) {
    dom.offlineBody.innerHTML = `
      ${report.capped ? '<p class="offline-capped">⏳ Waktu offline lebih dari 4 jam — pendapatan dihitung hanya untuk 4 jam pertama.</p>' : ''}
      <div class="offline-stats">
        <div><span>Durasi pergi</span><strong>${report.awayLabel}</strong></div>
        <div><span>Waktu dihitung</span><strong>${report.creditedLabel}</strong></div>
        <div><span>PC aktif</span><strong>${report.activePcs}</strong></div>
        <div><span>Efisiensi</span><strong>${report.operatorEfficiencyPct}%</strong></div>
      </div>
      <div class="offline-rows">
        <div class="offline-row"><span>Pemasukan pasif (20%${report.kasirBoostPct > 0 ? ` + Kasir ${report.kasirBoostPct}%` : ''})</span><strong class="in">+${formatRupiah(report.revenue)}</strong></div>
        <div class="offline-row"><span>Listrik</span><strong class="out">-${formatRupiah(report.expenses.electricity)}</strong></div>
        <div class="offline-row"><span>Gaji karyawan</span><strong class="out">-${formatRupiah(report.expenses.wages)}</strong></div>
        <div class="offline-row offline-net"><span>Laba bersih</span><strong class="in">+${formatRupiah(report.net)}</strong></div>
      </div>
      ${report.net > 0
        ? `<p class="offline-foot">Laba bersih sudah ditambahkan ke kas dan tercatat di WarnetOS · Keuangan.</p>`
        : `<p class="offline-foot">Tidak ada laba bersih positif (biaya menutup pemasukan). Kas tidak berkurang.</p>`}
      <p class="offline-foot muted">Tanpa penalti maling, pelanggan rusuh, atau tagihan mendadak saat offline.</p>`;
  }
  openModal(dom.offlineModal);
  state.offlineReport = null;
  saveGame();
  audio.play('cash');
}

function openJobs() {
  if (mode === 'workbench') return;
  ensureBuildOrders();
  renderJobs();
  openModal(dom.jobsModal);
}

function openShop() {
  renderShop();
  openModal(dom.shopModal);
}

function openWarnetOs(tab = 'billing') {
  warnetOsTab = ['billing', 'shop', 'security', 'keuangan'].includes(tab) ? tab : 'billing';
  renderWarnetOs();
  openModal(dom.warnetOsModal);
}

function renderWarnetOs(message = '') {
  if (!dom.warnetOsBody) return;
  document.querySelectorAll('[data-warnetos-tab]').forEach((button) => {
    const active = button.dataset.warnetosTab === warnetOsTab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  if (dom.warnetOsClock) dom.warnetOsClock.textContent = `${gameClockLabel()} · ${formatRupiah(state.cash)}`;
  if (dom.warnetOsNote) dom.warnetOsNote.textContent = message;

  if (warnetOsTab === 'billing') {
    const sessions = state.stations.filter((station) => stationIsActive(station) && station.customer);
    const total = sessions.reduce((sum, station) => {
      const hours = Math.max(station.minutes / 60, 1 / 60);
      return sum + hourlyRate(station) * hours;
    }, 0);
    dom.warnetOsBody.innerHTML = `
      <section class="warnetos-summary">
        <div><span>Sesi aktif</span><strong>${sessions.length}</strong></div>
        <div><span>Tagihan berjalan</span><strong>${formatRupiah(total)}</strong></div>
        <div><span>Tarif Reguler</span><strong>${formatRupiah(hourlyRate({ tier: 'standard' }))}/jam</strong></div>
        <div><span>Tarif VIP</span><strong>${formatRupiah(hourlyRate({ tier: 'vip' }))}/jam</strong></div>
      </section>
      <section class="warnetos-list">
        ${sessions.length ? sessions.map((station) => {
          const minutes = Math.floor(station.minutes);
          const due = hourlyRate(station) * Math.max(station.minutes / 60, 1 / 60);
          const hw = stationHardware(station);
          return `
            <article class="warnetos-row">
              <div class="warnetos-row-main">
                <strong>${station.name}${station.tier === 'vip' ? ' • VIP' : ''}</strong>
                <span>${customerProfile(station.customer).label} · ${station.customer.name} · ${Math.floor(minutes / 60)}j ${minutes % 60}m · ${formatRupiah(hourlyRate(station))}/jam</span>
              </div>
              <div class="warnetos-row-side">
                <strong>${formatRupiah(due)}</strong>
                <span>${hw.label} · ${hw.performanceScore} perf</span>
              </div>
            </article>`;
        }).join('') : '<p class="job-empty">Belum ada pelanggan yang sedang bermain. Sesi kasir akan muncul di sini.</p>'}
      </section>`;
    return;
  }

  if (warnetOsTab === 'shop') {
    dom.warnetOsBody.innerHTML = `
      <p class="warnetos-hint">Stok sparepart untuk servis dan pesanan rakit. Pembelian langsung masuk inventaris.</p>
      <div class="warnetos-shop">
        ${HARDWARE_ITEMS.map((part) => {
          const stock = state.inventory[part.id] || 0;
          return `
            <article class="warnetos-part">
              <div class="warnetos-part-head"><span class="pill ${part.tier === 'high' ? 'cyan' : part.tier === 'mid' ? 'good' : ''}">${part.cat}</span><strong>${part.name}</strong></div>
              <p>${part.stats}</p>
              <div class="shop-meta">
                <span class="shop-price">${formatRupiah(part.price)}</span>
                <span class="warnetos-stock">Stok ${stock}</span>
                <button class="btn btn-mint" type="button" data-buy-part="${part.id}">Beli</button>
              </div>
            </article>`;
        }).join('')}
      </div>`;
    return;
  }

  if (warnetOsTab === 'keuangan') {
    const summary = financeSummary();
    const forecast = projectedDailyCost();
    const income = Object.entries(summary.incomeByCategory);
    const expense = Object.entries(summary.expenseByCategory);
    const reports = summary.dayReports || [];
    const week = reports.reduce((acc, report) => ({
      income: acc.income + report.income,
      expense: acc.expense + report.expense,
      net: acc.net + report.net,
      best: !acc.best || report.net > acc.best.net ? report : acc.best,
    }), { income: 0, expense: 0, net: 0, best: null });
    const maxValue = Math.max(1, ...income.map(([, value]) => value), ...expense.map(([, value]) => value));
    const barRow = ([label, value], tone) => `
      <div class="finance-bar-row">
        <span>${label}</span>
        <div class="finance-track"><i class="${tone}" style="width:${Math.max(value > 0 ? 3 : 0, Math.round((value / maxValue) * 100))}%"></i></div>
        <strong class="${tone}">${formatRupiah(value)}</strong>
      </div>`;
    const summaryBlock = (title, data) => `
      <section class="finance-block">
        <h3>${title}</h3>
        <div class="finance-stats">
          <div><span>Pemasukan</span><strong class="in">+${formatRupiah(data.income)}</strong></div>
          <div><span>Pengeluaran</span><strong class="out">-${formatRupiah(data.expense)}</strong></div>
          <div><span>Laba Bersih</span><strong class="${data.net >= 0 ? 'in' : 'out'}">${data.net >= 0 ? '+' : '-'}${formatRupiah(Math.abs(data.net))}</strong></div>
        </div>
      </section>`;
    dom.warnetOsBody.innerHTML = `
      <section class="finance-summary">
        ${summaryBlock(`📅 ${summary.clockLabel}`, { income: summary.dayIncome, expense: summary.dayExpense, net: summary.dayNet })}
        ${summaryBlock('📊 Total Sesi', { income: summary.totalIncome, expense: summary.totalExpense, net: summary.totalNet })}
      </section>
      <section class="finance-forecast">
        <span>⏰ Estimasi tutup hari</span>
        <small>Listrik + gaji karyawan</small>
        <strong class="out">-${formatRupiah(forecast)}</strong>
      </section>
      <section class="finance-bars">
        <div class="finance-bar-col">
          <h3>📈 Sumber Pemasukan</h3>
          ${income.map((entry) => barRow(entry, 'in')).join('')}
        </div>
        <div class="finance-bar-col">
          <h3>📉 Pengeluaran</h3>
          ${expense.map((entry) => barRow(entry, 'out')).join('')}
        </div>
      </section>
      <section class="finance-history">
        <h3>📆 Laporan 7 Hari</h3>
        ${reports.length ? `
        <div class="day-report-week">
          <div><span>Total masuk</span><strong class="in">+${formatRupiah(week.income)}</strong></div>
          <div><span>Total keluar</span><strong class="out">-${formatRupiah(week.expense)}</strong></div>
          <div><span>Net ${reports.length} hari</span><strong class="${week.net >= 0 ? 'in' : 'out'}">${week.net >= 0 ? '+' : '-'}${formatRupiah(Math.abs(week.net))}</strong></div>
          <small>🏅 Terbaik: Hari ${week.best.day} • ${week.best.net >= 0 ? '+' : '-'}${formatRupiah(Math.abs(week.best.net))}</small>
        </div>` : ''}
        <div class="day-report-list">
          ${reports.length ? reports.map((report) => {
            const positive = report.net >= 0;
            return `
              <article class="day-report-row" title="Listrik ${formatRupiah(report.electricity)} · Gaji ${formatRupiah(report.wages)}">
                <div class="day-report-main">
                  <strong>Hari ${report.day} • ${report.dayName}</strong>
                  <span>Masuk +${formatRupiah(report.income)} · Keluar -${formatRupiah(report.expense)}</span>
                </div>
                <strong class="day-report-net ${positive ? 'in' : 'out'}">${positive ? '+' : '-'}${formatRupiah(Math.abs(report.net))}</strong>
              </article>`;
          }).join('') : '<p class="job-empty">Belum ada laporan. Tutup hari pertama untuk mulai mencatat.</p>'}
        </div>
      </section>
      <section class="finance-history">
        <h3>🧾 Riwayat Terbaru</h3>
        <div class="ledger-list">
          ${summary.ledger.length ? summary.ledger.map((entry) => {
            const positive = entry.amount > 0;
            const time = entry.time || new Date(entry.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            return `
              <article class="ledger-row">
                <div class="ledger-main">
                  <strong>${entry.description}</strong>
                  <span>Hari ${entry.day} · ${time} · ${entry.category}</span>
                </div>
                <strong class="ledger-amount ${positive ? 'in' : 'out'}">${positive ? '+' : '-'}${formatRupiah(Math.abs(entry.amount))}</strong>
              </article>`;
          }).join('') : '<p class="job-empty">Belum ada transaksi. Selesaikan billing, beli sparepart, atau tagih servis.</p>'}
        </div>
      </section>`;
    return;
  }

  const watts = currentWatts();
  const temp = roomTemperature();
  const overload = watts / Math.max(1, state.maxPowerWatts);
  const alerts = Array.isArray(state.alerts) ? state.alerts.slice(0, 8) : [];
  const rows = [
    { label: 'Beban listrik', value: `${watts}W / ${state.maxPowerWatts}W`, tone: overload > 0.9 ? 'bad' : 'good' },
    { label: 'Suhu ruangan', value: `${temp}°C`, tone: temp > 31 ? 'bad' : temp > 28 ? 'warn' : 'good' },
    { label: 'PSU aktif', value: state.stations.filter(stationIsActive).map((station) => `${station.name}: ${stationHardware(station).psuCapacity}W`).join(' · ') || 'Belum ada PC', tone: 'neutral' },
    { label: 'Pelanggaran', value: `${alerts.filter((alert) => alert.tone === 'bad').length} laporan`, tone: alerts.some((alert) => alert.tone === 'bad') ? 'bad' : 'good' },
  ];
  dom.warnetOsBody.innerHTML = `
    <section class="warnetos-security-grid">
      ${rows.map((row) => `<div class="security-stat ${row.tone}"><span>${row.label}</span><strong>${row.value}</strong></div>`).join('')}
    </section>
    <section class="warnetos-log">
      <h3>📋 Log keamanan &amp; daya</h3>
      ${alerts.length ? alerts.map((alert) => `
        <p class="log-line ${alert.tone}"><span>${new Date(alert.at || Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>${alert.text}</p>
      `).join('') : '<p class="job-empty">Belum ada insiden. AC adem, PSU stabil, pelanggan santai.</p>'}
    </section>`;
}

function openFurniture() {
  renderFurniture();
  openModal(dom.furnitureModal);
}

function openManage() {
  renderManage();
  openModal(dom.manageModal);
}

function openStaff() {
  renderStaff();
  openModal(dom.staffModal);
}

function openHelp() {
  openModal(dom.helpModal);
  dom.helpModal.querySelector('.modal-card').scrollTop = 0;
  renderCheckpoints();
}

function renderCheckpoints(message = '') {
  const sandbox = getGameMode() === 'sandbox';
  $('save-heading').textContent = '💾 ' + (en ? 'Manual saves' : 'Simpan Progres') +
    ' · ' + (sandbox ? 'Sandbox' : en ? 'Career' : 'Karir');
  $('save-description').textContent = en
    ? 'Saved in this browser on this site. Restoring a slot keeps the previous game in Undo. Bench steps are excluded.'
    : 'Tersimpan di browser dan situs ini. Saat dipulihkan, progres sebelumnya masuk ke slot Urungkan. Langkah di meja rakit tidak ikut tersimpan.';
  const list = $('save-slots');
  list.replaceChildren();
  $('save-result').textContent = message;
  try {
    for (const slot of [1, 2, 3, 'undo']) {
      const saved = readCheckpoint(slot);
      const undo = slot === 'undo';
      if (undo && !saved) continue;
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = undo ? (en ? 'Undo' : 'Urungkan') : 'Slot ' + slot;
      const detail = document.createElement('small');
      detail.textContent = saved
        ? (en ? 'Day ' : 'Hari ') + saved.day + ' · ' + formatRupiah(saved.cash) + ' · ' +
          new Date(saved.savedAt).toLocaleString(en ? 'en-GB' : 'id-ID', {dateStyle:'short', timeStyle:'short'})
        : en ? 'Empty' : 'Kosong';
      label.append(detail);
      row.append(label);
      if (!undo) {
        const save = document.createElement('button');
        save.className = 'btn btn-mint';
        save.dataset.saveSlot = slot;
        save.textContent = en ? 'Save' : 'Simpan';
        row.append(save);
      }
      const restore = document.createElement('button');
      restore.className = 'btn btn-wood';
      restore.dataset.restoreSlot = slot;
      restore.textContent = en ? 'Restore' : 'Pulihkan';
      restore.disabled = !saved;
      row.append(restore);
      list.append(row);
    }
  } catch {
    $('save-result').textContent = en ? 'Cannot read saves.' : 'Slot tidak bisa dibaca.';
  }
}

dom.helpModal.querySelector('[data-language]').addEventListener('click', () => renderCheckpoints());
$('save-slots').addEventListener('click', event => {
  const { saveSlot, restoreSlot } = event.target.dataset;
  try {
    if (saveSlot) {
      const slot = Number(saveSlot);
      if (readCheckpoint(slot) && !confirm(en ? 'Overwrite slot ' + slot + '?' : 'Timpa slot ' + slot + '?')) return;
      writeCheckpoint(slot);
      renderCheckpoints(en ? 'Game saved.' : 'Progres tersimpan.');
    } else if (restoreSlot) {
      if (!confirm(en ? 'Restore this game and return to the title screen?' : 'Pulihkan progres ini dan kembali ke layar awal?')) return;
      restoreCheckpoint(restoreSlot === 'undo' ? 'undo' : Number(restoreSlot));
      window.location.reload();
    }
  } catch {
    $('save-result').textContent = en ? 'Save failed. Check browser storage.' : 'Gagal menyimpan. Periksa penyimpanan browser.';
  }
});

/* ---------------- tactile repair minigames ---------------- */
let lanStationId = null;

const powerGame = createPowerMinigame({
  onSuccess: () => {
    if (!restorePower()) return;
    audio.play('post');
    toast('⚡ MCB dikunci di 220V. Listrik warnet menyala lagi!', 'good');
    saveGame();
    refreshHud();
  },
});

const lanGame = createLanMinigame({
  onSuccess: () => {
    const stationId = lanStationId;
    lanStationId = null;
    if (!stationId) return;
    const info = repairStation(stationId, 'cable');
    if (!info) return;
    addCash(info.fee, { category: 'Jasa Servis PC', description: `Crimp LAN · ${info.station.name}` });
    state.reputation = Math.min(5, state.reputation + 0.02);
    saveGame();
    refreshHud();
    audio.play('cash');
    toast(`🔌 Kabel LAN ${info.station.name} tersambung! +${formatRupiah(info.fee)}`, 'cash');
    const station = state.stations.find((entry) => entry.id === stationId);
    if (station && selectedStationId === stationId && !dom.stationPanel.hidden) renderStationPanel(station);
  },
  onClose: () => { lanStationId = null; },
});

function openPowerPanel() {
  if (!state.powerTripped) {
    toast('⚡ Listrik normal. MCB tidak perlu direset.', 'good');
    return;
  }
  powerGame.open();
}

function openLanFor(station) {
  if (!station?.faults?.some((fault) => fault.type === 'cable')) {
    renderStationPanel(station);
    return;
  }
  lanStationId = station.id;
  dom.stationPanel.hidden = true;
  lanGame.open();
}

/* ---------------- jobs ---------------- */
function renderJobs() {
  const broken = state.stations.filter((station) => stationIsActive(station) && station.faults.length);
  if (dom.jobsRepairList) {
    dom.jobsRepairList.innerHTML = broken.length
      ? broken.map((station) => {
        const fee = station.faults.reduce((sum, fault) => sum + fault.fee, 0);
        const faults = station.faults.map((fault) => `${fault.icon} ${fault.label}`).join(' · ');
        return `
          <button class="job-option" type="button" data-repair-id="${station.id}">
            <span class="job-emoji">🛠️</span>
            <span>
              <strong>${station.name} · ${station.tier === 'vip' ? 'VIP' : 'Reguler'}</strong>
              <small>${faults}</small>
              <small>Biaya servis ${formatRupiah(fee)} · kondisi ${Math.round(station.condition)}%</small>
            </span>
          </button>`;
      }).join('')
      : '<p class="job-empty">Belum ada PC rusak. Servis pelanggan akan muncul di sini.</p>';
  }

  const orders = state.buildOrders || [];
  if (dom.jobsBuildList) {
    dom.jobsBuildList.innerHTML = orders.length
      ? orders.map((order) => `
          <button class="job-option" type="button" data-build-id="${order.id}">
            <span class="job-emoji">${order.emoji}</span>
            <span>
              <strong>${order.title}</strong>
              <small>${order.customer} · target ${order.target} · budget Rp ${order.budget} juta</small>
              <small>Upah ${formatRupiah(buildLaborCost(order))} · sparepart ${formatRupiah(buildPartsCost(order))} · reputasi +${order.rep.toFixed(2)}</small>
            </span>
          </button>`).join('')
      : '<p class="job-empty">Belum ada pesanan. Kembali lagi nanti.</p>';
  }
}

function startRepair(stationId) {
  const station = state.stations.find((entry) => entry.id === stationId);
  if (!station || !stationIsActive(station) || !station.faults.length) {
    toast('PC itu sudah sehat.', 'bad');
    return;
  }
  openWorkbench({ mode: 'repair', station });
}

function startBuild(orderId, config) {
  const order = acceptBuildOrder(orderId, config);
  if (!order) {
    toast('Pesanan tidak tersedia.', 'bad');
    return;
  }
  openWorkbench({ mode: 'build', order });
}

/* ---------------- station panel ---------------- */
function addPanelAction(label, cls, handler, disabled = false) {
  if (!dom.panelActions) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `btn ${cls}`;
  button.textContent = label;
  button.disabled = disabled;
  button.addEventListener('click', handler);
  dom.panelActions.appendChild(button);
  return button;
}

function renderStationPanel(station, refreshBodyOnly = false) {
  if (!station) return;
  selectedStationId = station.id;
  const customer = station.customer;
  const faults = station.faults || [];
  const rate = hourlyRate(station);
  const condition = Math.round(station.condition);
  if (dom.panelTitle) dom.panelTitle.textContent = `${station.name} ${station.tier === 'vip' ? '· VIP' : ''}`;

  if (!station.owned) {
    if (dom.panelBody) {
      dom.panelBody.innerHTML = '<p>Bilik ini belum punya meja. Buka <strong>Toko Furnitur &amp; Ruko</strong> untuk membelinya.</p>';
    }
    if (dom.panelActions) {
      dom.panelActions.replaceChildren();
      addPanelAction('🪑 Buka Toko Furnitur', 'btn-wood', openFurniture);
      addPanelAction('Tutup Panel', 'btn-soft', () => { dom.stationPanel.hidden = true; });
    }
    if (dom.stationPanel) dom.stationPanel.hidden = false;
    return;
  }

  if (!station.hasPC) {
    if (dom.panelBody) {
      dom.panelBody.innerHTML = `
        <div class="pill-row">
          <span class="pill good">Meja &amp; kursi siap</span>
          <span class="pill">PC belum dipasang</span>
        </div>
        <p>Bilik ini sudah punya meja dan kursi, tetapi belum ada PC. Pasang PC agar pelanggan bisa duduk dan membayar.</p>
        <p class="panel-note">Harga PC bilik ${formatRupiah(station.pcPrice || 900000)}. Setelah terpasang, bilik ini langsung aktif.</p>`;
    }
    if (dom.panelActions) {
      dom.panelActions.replaceChildren();
      addPanelAction(`🖥️ Pasang PC · ${formatRupiah(station.pcPrice || 900000)}`, 'btn-orange', () => {
        const result = installBoothPC(station.id);
        toast(result.message, result.ok ? 'good' : 'bad');
        if (result.ok) {
          audio.play('post');
          refreshHud();
          renderFurniture();
          renderJobs();
          renderStationPanel(station);
        }
      });
      addPanelAction('Tutup Panel', 'btn-soft', () => { dom.stationPanel.hidden = true; });
    }
    if (dom.stationPanel) dom.stationPanel.hidden = false;
    return;
  }

  const pills = [
    `<span class="pill cyan">${formatRupiah(rate)}/jam</span>`,
    `<span class="pill ${condition > 65 ? 'good' : 'bad'}">Kondisi ${condition}%</span>`,
    station.customRig ? '<span class="pill good">Rig Custom</span>' : '',
    station.caseFan ? '<span class="pill cyan">Fan Cozy</span>' : '',
    `<span class="pill ${customer ? 'good' : ''}">${customer ? 'Terisi' : 'Kosong'}</span>`,
  ].filter(Boolean).join('');

  let body = `<div class="pill-row">${pills}</div>`;
  if (customer) {
    const profile = customerProfile(customer);
    const happiness = Math.max(0, Math.round(customer.happiness * 10) / 10);
    body += `
      <div class="customer-line">
        <span class="avatar-dot" style="background:${profile.color}1a">${profile.icon}</span>
        <div>
          <strong>${customer.name} · <span style="color:${profile.color}">${profile.label}</span></strong><br />
          <span>Bahagia ${happiness}% · ${Math.floor(station.minutes)} menit bermain</span>
        </div>
      </div>
      <div class="happiness-track"><div class="happiness-fill" style="width:${happiness}%"></div></div>
      <p>${customer.type === 'loyal' ? 'Kunjungan ke-' + customer.visits + ' · ' : ''}${profile.hint}</p>`;
    if (customer.order) {
      const patience = Math.max(0, Math.round((customer.order.patience / customer.order.maxPatience) * 100));
      body += `<p>${customer.order.icon} <strong>${customer.order.label}</strong> · ${formatRupiah(customer.order.reward)} · sabar ${patience}%</p>`;
    }
  } else {
    body += '<p>Booth kosong dan siap menerima pelanggan berikutnya.</p>';
  }

  if (faults.length) {
    body += '<p><strong>Kerusakan:</strong></p><div class="pill-row">'
      + faults.map((fault) => `<span class="pill bad">${fault.icon} ${fault.label}</span>`).join('')
      + '</div>';
    const fee = faults.reduce((sum, fault) => sum + fault.fee, 0);
    body += `<p class="panel-note">Biaya servis ${formatRupiah(fee)}. Bawa PC ke meja rakit untuk memperbaikinya.</p>`;
  } else if (!customer) {
    body += '<p class="panel-note">Bersih dan siap dipakai. Upgrade kondisi biar pelanggan makin betah.</p>';
  }
  if (dom.panelBody) dom.panelBody.innerHTML = body;
  if (dom.panelActions) {
    // Keep action buttons focused while session time and happiness change.
    const actionKey = [station.id, condition < 100, ...faults.map(f => f.type)].join('/');
    if (refreshBodyOnly && dom.panelActions.dataset.key === actionKey) return;
    dom.panelActions.dataset.key = actionKey;
    dom.panelActions.replaceChildren();

    if (faults.length) {
      if (faults.some((fault) => fault.type === 'cable')) {
        addPanelAction('🔌 Crimp Kabel LAN', 'btn-mint', () => openLanFor(station));
      }
      addPanelAction('🛠️ Servis di Meja Rakit', 'btn-orange', () => {
        dom.stationPanel.hidden = true;
        startRepair(station.id);
      });
    } else {
      if (condition < 100) {
        addPanelAction('✨ Poles & Tune-up · Rp 650', 'btn-mint', () => {
          if (!spendCash(650, { category: 'Pengeluaran Lain', description: `Tune-up ${station.name}` })) {
            toast('Uang belum cukup untuk tune-up.', 'bad');
            return;
          }
          upgradeCondition(station.id);
          audio.play('ratchet');
          toast(`${station.name} lebih sehat!`, 'good');
          saveGame();
          refreshHud();
          renderStationPanel(station);
        });
      }
      if (!station.caseFan && (state.inventory.caseFan || 0) > 0) {
        addPanelAction('🌀 Pasang Fan RGB Cozy', 'btn-wood', () => {
          if (installCaseFan(station.id)) {
            audio.play('cable');
            toast(`Fan cozy terpasang di ${station.name}.`, 'good');
            refreshHud();
            renderStationPanel(station);
          }
        });
      }
      if (station.tier === 'vip' && !station.customRig && state.inventory.customRig > 0) {
        addPanelAction('🖥️ Pasang Rig Custom VIP', 'btn-orange', () => {
          if (installCustomRig(station.id)) {
            audio.play('post');
            toast(`${station.name} kini pakai rig custom! Tarif 2x.`, 'good');
            refreshHud();
            renderStationPanel(station);
          }
        });
      }
    }
    addPanelAction('Tutup Panel', 'btn-soft', () => { dom.stationPanel.hidden = true; });
  }
  if (dom.stationPanel) dom.stationPanel.hidden = false;
}

/* ---------------- component shop ---------------- */
function renderShop() {
  if (!dom.shopGrid) return;
  dom.shopGrid.innerHTML = SHOP_ITEMS.map((item) => {
    const owned = !item.repeat && Boolean(state.upgrades[item.id]);
    const stock = item.repeat ? (state.inventory[item.id] || 0) : 0;
    const stockText = item.repeat && stock > 0 ? ` · stok ${stock}` : '';
    return `
      <article class="shop-item">
        <h3><span aria-hidden="true">${item.emoji}</span> ${item.name}</h3>
        <p>${item.desc}${stockText}</p>
        <div class="shop-meta">
          <span class="shop-price">${formatRupiah(item.price)}</span>
          <button class="btn ${item.repeat ? 'btn-mint' : 'btn-wood'}" type="button"
            data-buy="${item.id}" ${owned ? 'disabled' : ''}>${owned ? 'Terpasang' : 'Beli'}</button>
        </div>
      </article>`;
  }).join('');
}

function buyItem(itemId) {
  const result = buyShopItem(itemId);
  if (dom.shopNote) dom.shopNote.textContent = result.message;
  toast(result.message, result.ok ? 'good' : 'bad');
  if (result.ok) {
    audio.play('cash');
    refreshHud();
    renderShop();
  }
}

/* ---------------- furniture shop ---------------- */
function renderFurniture(message = '') {
  if (!dom.furnitureGrid) return;
  dom.furnitureGrid.innerHTML = FURNITURE_ITEMS.map((item) => {
    let owned = false;
    let action = 'Beli';
    let price = item.price;
    let disabled = false;
    let dataset = `data-buy-furniture="${item.id}"`;
    let tone = 'btn-wood';
    let badge = item.kind === 'booth' ? 'Bilik' : 'Ruko';
    const expansionLocked = item.kind !== 'room' && Boolean(item.expansion && !state.expansions?.[item.expansion]);
    const sideMissing = item.kind !== 'room' && item.expansion === 'floor2' && !state.expansions?.side;

    if (expansionLocked) {
      owned = false;
      action = sideMissing ? 'Butuh Ruko' : 'Terkunci';
      price = 0;
      disabled = true;
      tone = 'btn-soft';
      badge = 'Ekspansi';
    } else if (item.kind === 'booth') {
      const station = state.stations.find((entry) => entry.id === item.stationId);
      if (station?.hasPC) {
        owned = true;
        action = 'PC Aktif';
        disabled = true;
        price = 0;
        tone = 'btn-mint';
        badge = station.tier === 'vip' ? 'Bilik VIP' : 'Bilik Reguler';
      } else if (station?.owned) {
        action = 'Pasang PC';
        price = station.pcPrice || 900000;
        dataset = `data-install-pc="${station.id}"`;
        tone = 'btn-mint';
      }
    } else if (item.special === 'expansion') {
      const blockedBySide = item.expansion === 'floor2' && !state.expansions?.side;
      owned = Boolean(state.expansions?.[item.expansion]);
      badge = 'Ekspansi';
      action = owned ? 'Selesai' : blockedBySide ? 'Butuh Ruko' : 'Bangun';
      disabled = owned || blockedBySide;
      tone = owned ? 'btn-mint' : 'btn-orange';
      if (owned) price = 0;
    } else if (item.special === 'router') {
      owned = state.router.owned;
      action = owned ? 'Terpasang' : 'Beli';
      disabled = owned;
      if (owned) { price = 0; tone = 'btn-mint'; }
    } else if (item.special === 'power') {
      const next = nextPowerStep();
      badge = 'PLN';
      if (next) {
        price = next.price;
        action = `Upgrade ${next.watts}W`;
        tone = 'btn-orange';
      } else {
        owned = true;
        action = 'Daya Maksimal';
        disabled = true;
        price = 0;
        tone = 'btn-mint';
      }
    } else {
      owned = Boolean(state.upgrades[item.upgrade || item.id]);
      action = owned ? 'Terpasang' : 'Beli';
      disabled = owned;
      if (owned) { price = 0; tone = 'btn-mint'; }
    }

    const meta = owned && price === 0
      ? '<span class="shop-price is-owned">Siap dipakai</span>'
      : `<span class="shop-price">${formatRupiah(price)}</span>`;
    return `
      <article class="shop-item ${owned ? 'is-owned' : ''}">
        <span class="furniture-badge">${badge}</span>
        <h3><span aria-hidden="true">${item.emoji}</span> ${item.name}</h3>
        <p>${item.desc}</p>
        <div class="shop-meta">
          ${meta}
          <button class="btn ${tone}" type="button" ${dataset} ${disabled ? 'disabled' : ''}>${action}</button>
        </div>
      </article>`;
  }).join('');

  const activeBooths = state.stations.filter(stationIsActive).length;
  const comfort = comfortRating().toFixed(2);
  if (dom.furnitureNote) {
    dom.furnitureNote.textContent = message || `Kenyamanan ${comfort}× · ${activeBooths} bilik aktif · ${state.router.owned ? 'Wi-Fi siap' : 'Wi-Fi belum ada'} · Beban ${currentWatts()}W/${state.maxPowerWatts}W`;
  }
}

function buyFurniture(itemId) {
  const result = buyFurnitureItem(itemId);
  toast(result.message, result.ok ? 'good' : 'bad');
  if (result.ok) {
    audio.play('cash');
    refreshHud();
    refreshFloorSwitch();
    renderFurniture(result.message);
    if (selectedStationId) {
      const station = state.stations.find((entry) => entry.id === selectedStationId);
      if (station && !dom.stationPanel.hidden) renderStationPanel(station);
    }
  } else {
    renderFurniture(result.message);
  }
}

function installPC(stationId) {
  const result = installBoothPC(stationId);
  toast(result.message, result.ok ? 'good' : 'bad');
  if (result.ok) {
    audio.play('post');
    refreshHud();
    renderFurniture(result.message);
    renderJobs();
  } else {
    renderFurniture(result.message);
  }
}

/* ---------------- management + staff ---------------- */
const PRICE_LABELS = {
  reguler: 'PC Reguler', vip: 'PC VIP', mie: 'Mie Instan', teh: 'Es Teh',
};

function priceOutput(key) {
  const value = formatRupiah(state.pricing[key]);
  return key === 'mie' || key === 'teh' ? `${value}/${key === 'mie' ? 'porsi' : 'gelas'}` : `${value}/jam`;
}

function updateManagePriceOutputs() {
  Object.keys(PRICE_LABELS).forEach((key) => {
    const input = $(`price-${key}`);
    const output = $(`out-price-${key}`);
    if (input) input.value = String(state.pricing[key]);
    if (output) output.textContent = priceOutput(key);
  });
}

function updateManageDemand() {
  if (!dom.manageDemand) return;
  const factor = demandFactor();
  dom.manageDemand.textContent = `Permintaan ${factor.toFixed(2)}×`;
  dom.manageDemand.className = `pill ${factor >= 1 ? 'good' : factor >= 0.7 ? 'cyan' : 'bad'}`;
  dom.manageDemand.title = factor >= 1
    ? 'Harga bersahabat: pelanggan datang lebih cepat.'
    : 'Harga terlalu mahal: pelanggan datang lebih lambat.';
}

function renderManageBooths() {
  if (!dom.manageBooths) return;
  dom.manageBooths.innerHTML = state.stations.map((station) => {
    const locked = !station.owned;
    const vip = station.tier === 'vip';
    const fair = priceFairness(station);
    return `
      <article class="manage-booth ${locked ? 'is-locked' : ''}">
        <div class="manage-booth-top">
          <strong>${station.name}</strong>
          <span class="pill ${station.hasPC ? 'good' : ''}">${locked ? 'Belum dibeli' : station.hasPC ? 'PC aktif' : 'Meja siap'}</span>
        </div>
        <div class="manage-booth-actions">
          <button class="btn btn-chip ${vip ? '' : 'is-active'}" type="button" data-booth="${station.id}" data-tier="standard" ${locked ? 'disabled' : ''}>Reguler</button>
          <button class="btn btn-chip ${vip ? 'is-active' : ''}" type="button" data-booth="${station.id}" data-tier="vip" ${locked ? 'disabled' : ''}>VIP</button>
          <button class="btn btn-chip ${station.customRig ? 'is-active' : ''}" type="button" data-rig="${station.id}" ${station.hasPC ? '' : 'disabled'}>${station.customRig ? 'Rig Custom ✓' : 'Pasang Rig'}</button>
        </div>
        <small>${station.hasPC
          ? `${formatRupiah(hourlyRate(station))}/jam · harga ${fair >= 0.8 ? 'wajar' : 'kemahalan'}`
          : 'Pasang PC dulu di panel bilik.'}</small>
      </article>`;
  }).join('');
}

function renderManageDecor() {
  if (!dom.manageDecor) return;
  const decor = ROOM_UPGRADES.filter((item) => ['ac', 'fan', 'rug', 'poster', 'neon', 'chairs'].includes(item.id));
  dom.manageDecor.innerHTML = decor.map((item) => {
    const owned = Boolean(state.upgrades[item.id]);
    const visible = decorVisible(item.id);
    return `
      <button class="decor-chip ${visible ? 'is-on' : ''}" type="button" data-decor="${item.id}" ${owned ? '' : 'disabled'}>
        <span aria-hidden="true">${item.emoji}</span>
        <strong>${item.name}</strong>
        <small>${owned ? (visible ? 'Tampil' : 'Disembunyikan') : 'Belum dibeli'}</small>
      </button>`;
  }).join('');
}

function renderManage() {
  if (dom.manageName) dom.manageName.value = state.warnetName || 'Warnet Cozy';
  updateManagePriceOutputs();
  updateManageDemand();
  renderManageBooths();
  renderManageDecor();
}

function renderStaff() {
  if (!dom.staffGrid) return;
  dom.staffGrid.innerHTML = STAFF_TYPES.map((type) => {
    const count = staffCount(type.id);
    const hired = count > 0;
    return `
      <article class="staff-item ${hired ? 'is-hired' : ''}">
        <span class="staff-emoji" aria-hidden="true">${type.emoji}</span>
        <div class="staff-copy">
          <h3>${type.name} <span class="staff-count">${count} bekerja</span></h3>
          <p>${type.desc}</p>
          <div class="staff-meta">
            <span>Rekrut ${formatRupiah(type.fee)}</span>
            <span>Gaji ${formatRupiah(type.wage)}/hari/orang</span>
            ${hired ? `<span>Total ${formatRupiah(count * type.wage)}/hari</span>` : ''}
          </div>
        </div>
        <div class="staff-actions">
          <button class="btn btn-mint" type="button" data-staff-hire="${type.id}">+ Rekrut</button>
          <button class="btn btn-soft" type="button" data-staff-fire="${type.id}" ${hired ? '' : 'disabled'}>−</button>
        </div>
      </article>`;
  }).join('');
  const wages = dailyWages();
  const total = STAFF_TYPES.reduce((sum, type) => sum + staffCount(type.id), 0);
  if (dom.staffNote) {
    dom.staffNote.textContent = wages
      ? `${total} karyawan aktif. Total gaji ${formatRupiah(wages)} dipotong otomatis saat hari berganti.`
      : 'Belum ada karyawan. Pilih peran sesuai kebutuhan.';
  }
}

function refreshSelectedStation() {
  if (!selectedStationId) return;
  const station = state.stations.find((entry) => entry.id === selectedStationId);
  if (station && dom.stationPanel && !dom.stationPanel.hidden) renderStationPanel(station);
}

function applyManageResult(result) {
  toast(result.message, result.ok ? 'good' : 'bad');
  if (!result.ok) return;
  audio.play('click');
  refreshHud();
  renderManage();
  renderFurniture();
  refreshSelectedStation();
}

function applyStaffResult(result) {
  toast(result.message, result.ok ? 'good' : 'bad');
  if (!result.ok) return;
  audio.play('cash');
  refreshHud();
  renderStaff();
}


function openWorkbench(job) {
  if (mode === 'workbench' || !job) return;
  closeModals();
  if (dom.stationPanel) dom.stationPanel.hidden = true;
  mode = 'workbench';
  workbenchJob = job;
  dom.floorView.hidden = true;
  dom.workbenchView.hidden = false;
  $('wb-exit').before(dom.gameTools);
  dom.btnFloorMode.classList.remove('is-active');
  dom.btnOpenWorkbench.classList.add('is-active');
  dom.btnOpenWorkbench.disabled = true;
  dom.workbenchWrap.replaceChildren();
  refreshTimeSpeedUi();
  document.querySelectorAll('.tool-btn').forEach((button) => button.classList.remove('is-active'));

  requestAnimationFrame(() => {
    if (mode !== 'workbench') return;
    try {
      workbench = createWorkbench(dom.workbenchWrap, { onComplete: handleJobComplete });
      workbench.startJob(job);
    } catch (error) {
      console.error('Meja rakit gagal dimuat.', error);
      toast('WebGL tidak tersedia. Coba browser lain.', 'bad');
      closeWorkbench(true);
    }
  });
}

function handleJobComplete(result) {
  if (!result) return;
  if (result.mode === 'repair' && !result.diagHealthy) {
    toast('Diagnostic Monitor belum SYSTEM HEALTHY. Repair belum bisa ditagih.', 'bad');
    return;
  }
  if (result.mode === 'repair') {
    const info = repairStation(result.stationId);
    if (info) {
      addCash(info.fee, { category: 'Jasa Servis PC', description: `Servis ${info.station.name}` });
      state.reputation = Math.min(5, state.reputation + 0.035);
      saveGame();
      refreshHud();
      toast(`⚡ ${info.station.name} pulih! +${formatRupiah(info.fee)}`, 'cash');
      audio.play('cash');
    }
  } else if (result.mode === 'build') {
    const done = completeBuildOrder(result.orderId, result.quality);
    if (done) {
      refreshHud();
      toast(`📦 ${done.order.title} selesai! +${formatRupiah(done.payout)}`, 'cash');
      audio.play('cash');
    }
  }
  window.clearTimeout(closeJobTimer);
  closeJobTimer = window.setTimeout(() => {
    if (mode === 'workbench') closeWorkbench(true);
  }, 1900);
}

function closeWorkbench(silent = false) {
  if (mode !== 'workbench') return;
  window.clearTimeout(closeJobTimer);
  closeJobTimer = 0;
  const wasBuilding = workbenchJob?.mode === 'build' && state.activeOrderId;
  try {
    workbench?.dispose();
  } catch (error) {
    console.warn('Gagal membuang meja 3D.', error);
  }
  workbench = null;
  workbenchJob = null;
  if (state.activeOrderId) cancelActiveOrder();
  if (wasBuilding && !silent) toast('Pesanan rakitan dibatalkan.', 'bad');

  mode = 'floor';
  dom.workbenchView.hidden = true;
  dom.floorView.hidden = false;
  dom.warnetCanvas.after(dom.gameTools);
  dom.workbenchWrap.replaceChildren();
  dom.btnOpenWorkbench.classList.remove('is-active');
  dom.btnOpenWorkbench.disabled = false;
  dom.btnFloorMode.classList.add('is-active');
  lastFrame = performance.now();
  refreshTimeSpeedUi();
  refreshHud();
  saveGame();
}

/* ---------------- floor actions ---------------- */
function callCustomer() {
  const active = state.stations.filter(stationIsActive);
  if (!state.router.owned) {
    toast('📶 Beli Router Wi-Fi dulu di Toko Furnitur agar pelanggan online datang.', 'bad');
    return;
  }
  if (!active.length) {
    toast('🪑 Belum ada bilik aktif. Beli meja & kursi, lalu pasang PC pertama.', 'bad');
    return;
  }
  const before = active.filter((station) => station.customer).length;
  if (warnet) {
    warnet.spawnTimer = 0;
    warnet.updateSpawn(0);
  }
  const after = active.filter((station) => station.customer).length;
  if (after > before) {
    audio.play('bell');
    toast('📣 Pelanggan baru masuk. Sambut dengan hangat!', 'good');
  } else {
    toast('Semua bilik aktif penuh atau rusak. Servis dulu, ya.', 'bad');
  }
  refreshHud();
}

function cleanLight() {
  let cleaned = 0;
  state.stations.forEach((station) => {
    if (!stationIsActive(station)) return;
    const before = station.faults.length;
    station.faults = station.faults.filter((fault) => fault.type !== 'dust');
    if (station.faults.length < before) {
      cleaned += 1;
      station.condition = Math.min(100, station.condition + 4);
    }
  });
  if (!cleaned) {
    toast('Tidak ada debu yang perlu dibersihkan.', '');
    return;
  }
  audio.play('air');
  toast(`🧹 ${cleaned} PC bebas debu. Bersih-bersih ringan selesai!`, 'good');
  saveGame();
  refreshHud();
  if (selectedStationId) {
    const station = state.stations.find((entry) => entry.id === selectedStationId);
    if (station && !dom.stationPanel.hidden) renderStationPanel(station);
  }
  if (!dom.jobsModal.hidden) renderJobs();
}

/* ---------------- title / loading ---------------- */
function setLoading(percent, status) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  if (dom.loadingBar) dom.loadingBar.style.width = `${value}%`;
  if (dom.loadingPercent) dom.loadingPercent.textContent = `${value}%`;
  if (dom.loadingStatus && status) dom.loadingStatus.textContent = status;
}

function finishLoading() {
  if (loadingDone) return;
  loadingDone = true;
  setLoading(100, 'Ruko siap dibuka.');
  if (dom.btnNewGame) dom.btnNewGame.disabled = false;
  if (dom.btnContinue) dom.btnContinue.disabled = !hasSavedGame();
  refreshModeUi();
  dom.titleScreen?.classList.add('is-ready');
}

function startLoading() {
  // A still view of the coast behind the title, with the simulation paused.
  warnet?.render();
  const began = performance.now();
  const statuses = [
    [0, 'Menyiapkan ruko kosong…'],
    [24, 'Menata meja kasir & meja rakit…'],
    [48, 'Memanaskan lampu cozy…'],
    [72, 'Memeriksa save & harga furniture…'],
    [92, 'Menyiapkan audio…'],
  ];
  const tick = (now) => {
    const t = Math.min(1, (now - began) / 1500);
    const eased = 1 - Math.pow(1 - t, 3);
    const percent = Math.round(eased * 100);
    let status = statuses[0][1];
    statuses.forEach(([threshold, text]) => { if (percent >= threshold) status = text; });
    setLoading(percent, status);
    if (t < 1) requestAnimationFrame(tick);
    else finishLoading();
  };
  setLoading(0, statuses[0][1]);
  requestAnimationFrame(tick);
}

function resetRuntime(message) {
  if (mode === 'workbench') closeWorkbench(true);
  selectedStationId = null;
  currentFloor = 1;
  timeSpeed = 1;
  lastCostWarnDay = 0;
  powerGame.close();
  lanGame.close();
  closeModals();
  if (dom.stationPanel) dom.stationPanel.hidden = true;
  warnet?.setFloor(1);
  refreshGraphicsUi();
  refreshFloorSwitch();
  refreshTournamentUi();
  const feed = $('event-feed');
  if (feed) feed.replaceChildren();
  if (warnet) {
    warnet.spawnTimer = 2.5;
    warnet.chaosTimer = 22;
    warnet.routerTimer = 55;
    warnet.routerReboot = 0;
    warnet.surgeTimer = 120;
    warnet.overloadTimer = 0;
    warnet.particles = [];
    warnet.floaters = [];
    warnet.lastStatus = '';
    warnet.setStatus(message || 'Ruko kosong. Beli meja, PC pertama, dan router Wi-Fi.');
  }
  refreshHud();
  renderJobs();
  renderShop();
  renderFurniture();
  renderManage();
  renderStaff();
  refreshSound();
}

function hideTitle() {
  if (!dom.titleScreen) return;
  dom.titleScreen.classList.add('is-leaving');
  window.setTimeout(() => {
    if (dom.titleScreen) dom.titleScreen.hidden = true;
  }, 420);
}

function enterGame(reset) {
  if (!loadingDone) return;
  audio.init();
  if (reset) {
    resetGame();
    ensureBuildOrders();
    resetRuntime('Ruko kosong. Beli meja, PC pertama, dan router Wi-Fi.');
    toast(getGameMode() === 'sandbox'
      ? '🧪 Sandbox siap. Kas Rp 999.999.999, semua part & upgrade terbuka!'
      : '🏚️ Ruko kosong siap. Mulai dari Rp 15.000.000!', 'cash');
  } else {
    resetRuntime('');
    toast(`💾 Save dimuat. ${gameClockLabel()} · ${formatRupiah(state.cash)}.`, 'cash');
  }
  started = true;
  audio.startMusic();
  lastFrame = performance.now();
  hideTitle();
  audio.play('bell');
  maybeWarnClosing();
  if (!reset) showOfflineReport();
}

/* ---------------- hide UI ---------------- */
function toggleUi(force) {
  uiHidden = typeof force === 'boolean' ? force : !uiHidden;
  document.body.classList.toggle('ui-hidden', uiHidden);
  if (dom.btnHideUi) {
    dom.btnHideUi.setAttribute('aria-pressed', String(uiHidden));
    dom.btnHideUi.setAttribute('aria-label', uiHidden ? 'Tampilkan UI' : 'Sembunyikan UI');
    dom.btnHideUi.title = uiHidden ? 'Tampilkan UI (H)' : 'Sembunyikan UI (H)';
  }
  audio.play('click');
}

/* ---------------- events ---------------- */
dom.btnFloorMode?.addEventListener('click', () => {
  if (mode === 'workbench') {
    closeWorkbench();
    return;
  }
  dom.stationPanel.hidden = true;
  closeModals();
});

dom.btnOpenWorkbench?.addEventListener('click', openJobs);
dom.occupancy.addEventListener('click', () => openWarnetOs('billing'));
$('zoom-in').addEventListener('click', () => warnet.zoomBy(1.2));
$('zoom-out').addEventListener('click', () => warnet.zoomBy(1 / 1.2));
$('zoom-reset').addEventListener('click', () => warnet.resetCamera());
dom.btnTimeSpeed?.addEventListener('click', toggleTimeSpeed);
dom.btnShop?.addEventListener('click', openShop);
dom.btnFurniture?.addEventListener('click', openFurniture);
dom.btnManage?.addEventListener('click', openManage);
$('music-toggle').checked = audio.music;
$('music-toggle').addEventListener('change', event => audio.setMusic(event.target.checked));
$('return-menu').addEventListener('click', () => {
  if (mode === 'workbench' && !confirm(en ? 'Leave the bench? Assembly steps will reset.' : 'Keluar dari meja? Langkah perakitan akan diulang.')) return;
  if (!saveGame()) return toast(en ? 'Save failed.' : 'Gagal menyimpan progres.', 'bad');
  window.location.reload();
});
dom.btnStaff?.addEventListener('click', openStaff);
dom.btnGraphics?.addEventListener('click', cycleGraphics);
dom.btnFloor1?.addEventListener('click', () => switchFloor(1));
dom.btnFloor2?.addEventListener('click', () => switchFloor(2));
dom.btnTournament?.addEventListener('click', startTournamentEvent);
dom.btnHelp?.addEventListener('click', openHelp);
dom.btnChangelog?.addEventListener('click', openChangelog);
dom.btnChangelogClose?.addEventListener('click', () => { dom.changelogModal.hidden = true; });
dom.btnOfflineClose?.addEventListener('click', () => { dom.offlineModal.hidden = true; });
dom.btnOfflineOk?.addEventListener('click', () => { dom.offlineModal.hidden = true; });
dom.changelogModal?.addEventListener('click', (event) => {
  if (event.target === dom.changelogModal) dom.changelogModal.hidden = true;
});
dom.offlineModal?.addEventListener('click', (event) => {
  if (event.target === dom.offlineModal) dom.offlineModal.hidden = true;
});
dom.btnSound?.addEventListener('click', () => {
  audio.init();
  const enabled = audio.toggle();
  refreshSound();
  toast(enabled ? 'Suara aktif.' : 'Suara dimatikan.', '');
});
dom.btnCallCustomer?.addEventListener('click', callCustomer);
dom.btnCleanAll?.addEventListener('click', cleanLight);
dom.btnCloseDay?.addEventListener('click', closeShopEarly);
dom.btnSkipNight?.addEventListener('click', skipNight);
dom.btnGameMode?.addEventListener('click', () => {
  if (!started) return;
  changeGameMode(getGameMode() === 'sandbox' ? 'career' : 'sandbox');
});
dom.btnTitleCareer?.addEventListener('click', () => {
  if (getGameMode() === 'career') return;
  changeGameMode('career');
});
dom.btnTitleSandbox?.addEventListener('click', () => {
  if (getGameMode() === 'sandbox') return;
  changeGameMode('sandbox');
});
dom.btnNewGame?.addEventListener('click', () => enterGame(true));
dom.btnContinue?.addEventListener('click', () => enterGame(false));
dom.btnHideUi?.addEventListener('click', toggleUi);
window.addEventListener('resize', () => {
  refreshHud();
  refreshTimeSpeedUi();
  if (!started) warnet?.render();
});

$('btn-panel-close')?.addEventListener('click', () => { dom.stationPanel.hidden = true; });
$('btn-jobs-close')?.addEventListener('click', () => { dom.jobsModal.hidden = true; });
$('btn-shop-close')?.addEventListener('click', () => { dom.shopModal.hidden = true; });
$('btn-warnetos-close')?.addEventListener('click', () => { dom.warnetOsModal.hidden = true; });
$('btn-furniture-close')?.addEventListener('click', () => { dom.furnitureModal.hidden = true; });
$('btn-manage-close')?.addEventListener('click', () => { dom.manageModal.hidden = true; });
$('btn-staff-close')?.addEventListener('click', () => { dom.staffModal.hidden = true; });
$('btn-help-close')?.addEventListener('click', () => { dom.helpModal.hidden = true; });

dom.jobsModal?.addEventListener('click', (event) => {
  if (event.target === dom.jobsModal) {
    dom.jobsModal.hidden = true;
    return;
  }
  const repair = event.target.closest('[data-repair-id]');
  if (repair) {
    dom.jobsModal.hidden = true;
    startRepair(repair.dataset.repairId);
    return;
  }
  const build = event.target.closest('[data-build-id]');
  if (build) {
    dom.jobsModal.hidden = true;
    const order = state.buildOrders.find(o => o.id === build.dataset.buildId);
    if (order) configureBuild(order, config => startBuild(order.id, config));
  }
});

dom.shopModal?.addEventListener('click', (event) => {
  if (event.target === dom.shopModal) {
    dom.shopModal.hidden = true;
    return;
  }
  const buy = event.target.closest('[data-buy]');
  if (buy && !buy.disabled) buyItem(buy.dataset.buy);
});

dom.warnetOsModal?.addEventListener('click', (event) => {
  if (event.target === dom.warnetOsModal) {
    dom.warnetOsModal.hidden = true;
    return;
  }
  const tab = event.target.closest('[data-warnetos-tab]');
  if (tab) {
    warnetOsTab = tab.dataset.warnetosTab;
    renderWarnetOs();
    return;
  }
  const part = event.target.closest('[data-buy-part]');
  if (part && !part.disabled) {
    const result = buyHardwarePart(part.dataset.buyPart);
    toast(result.message, result.ok ? 'good' : 'bad');
    if (result.ok) {
      audio.play('cash');
      refreshHud();
      renderWarnetOs(result.message);
    } else {
      renderWarnetOs(result.message);
    }
  }
});

dom.furnitureModal?.addEventListener('click', (event) => {
  if (event.target === dom.furnitureModal) {
    dom.furnitureModal.hidden = true;
    return;
  }
  const buy = event.target.closest('[data-buy-furniture]');
  if (buy && !buy.disabled) {
    buyFurniture(buy.dataset.buyFurniture);
    return;
  }
  const install = event.target.closest('[data-install-pc]');
  if (install && !install.disabled) installPC(install.dataset.installPc);
});

dom.manageModal?.addEventListener('click', (event) => {
  if (event.target === dom.manageModal) {
    dom.manageModal.hidden = true;
    return;
  }
  const tier = event.target.closest('[data-booth][data-tier]');
  if (tier && !tier.disabled) {
    applyManageResult(setStationTier(tier.dataset.booth, tier.dataset.tier));
    return;
  }
  const rig = event.target.closest('[data-rig]');
  if (rig && !rig.disabled) {
    applyManageResult(toggleStationRig(rig.dataset.rig));
    return;
  }
  const decor = event.target.closest('[data-decor]');
  if (decor && !decor.disabled) {
    applyManageResult(toggleDecor(decor.dataset.decor));
  }
});

dom.manageModal?.addEventListener('input', (event) => {
  if (event.target === dom.manageName) {
    state.warnetName = event.target.value.slice(0, 18);
    saveGame();
    return;
  }
  const key = event.target.dataset?.price;
  if (!key || !PRICE_LABELS[key]) return;
  state.pricing[key] = Number(event.target.value);
  updateManagePriceOutputs();
  updateManageDemand();
  renderManageBooths();
  saveGame();
});

dom.staffModal?.addEventListener('click', (event) => {
  if (event.target === dom.staffModal) {
    dom.staffModal.hidden = true;
    return;
  }
  const hire = event.target.closest('[data-staff-hire]');
  if (hire && !hire.disabled) {
    applyStaffResult(hireStaff(hire.dataset.staffHire));
    return;
  }
  const fire = event.target.closest('[data-staff-fire]');
  if (fire && !fire.disabled) {
    applyStaffResult(fireStaff(fire.dataset.staffFire));
  }
});

dom.helpModal?.addEventListener('click', (event) => {
  if (event.target === dom.helpModal) dom.helpModal.hidden = true;
});

dom.btnSaveExport?.addEventListener('click', () => {
  saveGame();
  const raw = localStorage.getItem(getSaveKey());
  if (!raw) {
    toast('Belum ada save untuk dibackup.', 'bad');
    return;
  }
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `warnet-${getGameMode()}-hari-${state.day}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('💾 Backup save diunduh.', 'good');
});

dom.btnSaveImport?.addEventListener('click', () => dom.saveImportFile?.click());

dom.saveImportFile?.addEventListener('change', async () => {
  const file = dom.saveImportFile.files?.[0];
  dom.saveImportFile.value = '';
  if (!file) return;
  try {
    const save = JSON.parse(await file.text());
    if (!save || typeof save !== 'object' || save.version !== 3 || !Array.isArray(save.stations) || typeof save.cash !== 'number' || !Number.isFinite(Number(save.day))) {
      throw new Error('format');
    }
    if (!window.confirm('Muat backup? Progres warnet saat ini akan diganti.')) return;
    writeCheckpoint('undo');
    localStorage.setItem(getSaveKey(), JSON.stringify(save));
    window.location.reload();
  } catch {
    toast('File backup tidak valid.', 'bad');
  }
});

$('btn-reset')?.addEventListener('click', () => {
  const confirmed = window.confirm('Mulai ulang dari ruko kosong? Semua uang, furniture, dan progres akan hilang.');
  if (!confirmed) return;
  resetGame();
  ensureBuildOrders();
  resetRuntime('Ruko kosong. Beli meja, PC pertama, dan router Wi-Fi.');
  toast('Ruko baru siap dibuka. Selamat datang kembali!', 'good');
  audio.play('bell');
});

document.querySelectorAll('.tool-btn').forEach((button) => {
  button.addEventListener('click', () => {
    if (!workbench) return;
    document.querySelectorAll('.tool-btn').forEach((entry) => entry.classList.remove('is-active'));
    button.classList.add('is-active');
    workbench.setTool(button.dataset.tool);
  });
});

dom.btnPost?.addEventListener('click', () => workbench?.runPost());
dom.btnBenchmark?.addEventListener('click', () => workbench?.runBenchmark());
dom.btnExit?.addEventListener('click', () => closeWorkbench());

const panKeys = new Set();
window.addEventListener('keydown', (event) => {
  if (activity.open) return;
  const typing = event.target?.tagName === 'INPUT' || event.target?.tagName === 'TEXTAREA' || event.target?.isContentEditable;
  if (!started || typing || event.ctrlKey || event.metaKey || event.altKey) return;
  const modalOpen = [dom.jobsModal, dom.shopModal, dom.warnetOsModal, dom.furnitureModal, dom.manageModal, dom.staffModal, dom.helpModal, dom.changelogModal, dom.offlineModal]
    .some((modal) => modal && !modal.hidden);
  if (event.key === 'h' || event.key === 'H') {
    if (modalOpen) return;
    event.preventDefault();
    toggleUi();
    return;
  }
  if (event.key === 't' || event.key === 'T') {
    if (modalOpen || mode !== 'floor') return;
    event.preventDefault();
    toggleTimeSpeed();
    return;
  }
  if (!modalOpen && mode === 'floor' && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
    panKeys.add(event.code);
    return;
  }
  if (event.key !== 'Escape') return;
  if (powerGame.isOpen()) { powerGame.close(true); return; }
  if (lanGame.isOpen()) { lanGame.close(true); return; }
  if (!dom.jobsModal.hidden) { dom.jobsModal.hidden = true; return; }
  if (!dom.shopModal.hidden) { dom.shopModal.hidden = true; return; }
  if (!dom.warnetOsModal.hidden) { dom.warnetOsModal.hidden = true; return; }
  if (!dom.furnitureModal.hidden) { dom.furnitureModal.hidden = true; return; }
  if (!dom.manageModal.hidden) { dom.manageModal.hidden = true; return; }
  if (!dom.staffModal.hidden) { dom.staffModal.hidden = true; return; }
  if (!dom.helpModal.hidden) { dom.helpModal.hidden = true; return; }
  if (!dom.changelogModal.hidden) { dom.changelogModal.hidden = true; return; }
  if (!dom.offlineModal.hidden) { dom.offlineModal.hidden = true; return; }
  if (!dom.stationPanel.hidden) dom.stationPanel.hidden = true;
});
window.addEventListener('keyup', (event) => { panKeys.delete(event.code); });
window.addEventListener('blur', () => { panKeys.clear(); });

/* ---------------- boot ---------------- */
ensureBuildOrders();
refreshHud();
refreshSound();
refreshGraphicsUi();
refreshFloorSwitch();
refreshTournamentUi();
if (dom.warnetCanvas) {
  warnet = createWarnet(dom.warnetCanvas, {
    onCook: station => cook(station, perfect => warnet.fulfillOrder(station, perfect)),
    onToast: toast,
    onStation: (station) => {
      if (mode !== 'floor') return;
      if (station?.faults?.some((fault) => fault.type === 'cable')) {
        openLanFor(station);
        return;
      }
      renderStationPanel(station);
    },
    onOpenShop: openShop,
    onOpenWarnetOs: () => openWarnetOs('billing'),
    onPowerFuse: openPowerPanel,
    onOpenWorkbench: openJobs,
  });
}
if (new URLSearchParams(location.search).has('debug')) {
  window.__warnet = warnet;
  Object.defineProperty(window, '__warnetBench', { get: () => workbench });
}
renderJobs();
renderShop();
renderFurniture();
renderManage();
renderStaff();
refreshModeUi();
startLoading();

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (started && mode === 'floor' && warnet && !activity.open) {
    if (panKeys.size) {
      const panStep = 460 * dt;
      let dx = 0;
      let dy = 0;
      if (panKeys.has('KeyA')) dx += panStep;
      if (panKeys.has('KeyD')) dx -= panStep;
      if (panKeys.has('KeyW')) dy += panStep;
      if (panKeys.has('KeyS')) dy -= panStep;
      if (dx || dy) warnet.panBy(dx, dy);
    }
    const speed = timeSpeed;
    warnet.update(dt * speed);
    warnet.render(now);
    const report = advanceGameClock(dt, speed);
    if (report) {
      lastCostWarnDay = state.day;
      showDayRecap(report.summary);
      if (!dom.warnetOsModal.hidden) renderWarnetOs(`Hari ${state.day} dimulai.`);
      refreshHud();
      saveGame();
    }
    maybeWarnClosing();
  }
  if (started) {
    hudClock += dt;
    if (hudClock >= 0.3) {
      hudClock = 0;
      refreshHud();
      if (!dom.stationPanel.hidden) {
        const station = state.stations.find(s => s.id === selectedStationId);
        if (stationIsActive(station)) renderStationPanel(station, true);
      }
    }
    saveClock += dt;
    if (saveClock >= 6) {
      saveClock = 0;
      saveGame();
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
