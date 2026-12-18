/* On-demand, sunlit 3D PC build & repair bench. Disposes all WebGL resources on exit. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { audio } from './audio.js';
import { GRAPHICS, getGraphicsQuality, HARDWARE, orderHardware, orderHardwareTier, stationHardwareTier, isSoftwareFaultType, buildLaborCost } from './state.js';

const PALETTE = {
  shell: 0xcfe6dc,
  shellDark: 0x9fbfb5,
  cream: 0xfff0d5,
  creamDark: 0xe7cfab,
  wood: 0xd39b6b,
  woodDark: 0x9e6843,
  pcb: 0x477f76,
  pcbLight: 0x6da49a,
  gold: 0xe6b96e,
  mint: 0x7edbc8,
  pink: 0xf4a8bc,
  orange: 0xf5b56d,
  rubber: 0x596b65,
  metal: 0xb8cac6,
  white: 0xfffbf1,
  red: 0xe17a66,
};

/* Realistic PC hardware palette: powder-coated steel, PCB, copper, dark plastic. */
const HW = {
  caseShell: 0x2f3438,
  caseAccent: 0x8b949b,
  caseInner: 0x16191b,
  steel: 0x9aa3a9,
  steelDark: 0x4a5157,
  brushed: 0xb4bcc1,
  black: 0x171a1c,
  softBlack: 0x24282c,
  gunmetal: 0x343a3f,
  pcbGreen: 0x1d3a2d,
  pcbBlack: 0x191d1f,
  slot: 0x22262a,
  copper: 0xb87333,
  gold: 0xc9a227,
  fanBlade: 0x1d2124,
  fanFrame: 0x2a2e32,
  rubber: 0x202426,
};

const CASE_ORIGIN = { x: 0.24, y: 0.9, z: -0.03 };
const MOBO = {
  x: CASE_ORIGIN.x,
  y: CASE_ORIGIN.y + 0.45,
  z: CASE_ORIGIN.z - 0.31,
};
const INSTALL = {
  cpu: new THREE.Vector3(CASE_ORIGIN.x + 0.02, 1.465, CASE_ORIGIN.z - 0.27),
  ram: new THREE.Vector3(CASE_ORIGIN.x + 0.17, 1.38, CASE_ORIGIN.z - 0.24),
  cooler: new THREE.Vector3(CASE_ORIGIN.x + 0.02, 1.468, CASE_ORIGIN.z - 0.21),
  gpu: new THREE.Vector3(CASE_ORIGIN.x - 0.01, 1.22, CASE_ORIGIN.z - 0.18),
  psu: new THREE.Vector3(CASE_ORIGIN.x, 1.015, CASE_ORIGIN.z - 0.05),
  cable: new THREE.Vector3(CASE_ORIGIN.x - 0.21, 1.31, CASE_ORIGIN.z - 0.35),
};
const TRAY = {
  cpu: new THREE.Vector3(-1.12, 0.94, 0.56),
  ram: new THREE.Vector3(-0.92, 1.02, 0.66),
  cooler: new THREE.Vector3(-1.34, 1.05, 0.93),
  gpu: new THREE.Vector3(-0.58, 0.955, 0.86),
  psu: new THREE.Vector3(-1.24, 0.985, 1.17),
};
const TOOL_NAMES = { air: 'Compressed Air', paste: 'Thermal Paste', screw: 'Obeng', cable: 'Kabel', power: 'Tes Daya' };
const SOFTWARE_TASKS = {
  driver: {
    icon: '🧩', title: 'Driver Manager', action: 'Pindai & pasang',
    desc: 'Deteksi driver GPU, chipset, dan audio yang hilang atau korup lalu pasang ulang.',
  },
  malware: {
    icon: '🦠', title: 'Malware & Virus Scanner', action: 'Scan & karantina',
    desc: 'Pindai file terinfeksi yang membebani disk, CPU, dan jaringan warnet.',
  },
  boot: {
    icon: '💠', title: 'Boot & OS Repair', action: 'Perbaiki boot',
    desc: 'Pulihkan boot record korup dan blue-screen system error sebelum POST.',
  },
  bloat: {
    icon: '🧹', title: 'Startup & Junk Cleaner', action: 'Bersihkan startup',
    desc: 'Matikan bloatware dan startup berat agar idle CPU serta suhu turun.',
  },
};
const PART_LABELS = {
  cpu: 'CPU',
  cooler: 'CPU Cooler',
  ram: 'RAM',
  gpu: 'GPU / VGA',
  psu: 'Power Supply (PSU)',
  cable: 'Kabel',
  dust: 'Debu Kipas',
};

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
/* Under-damped spring: overshoots slightly then settles. Frame-rate independent. */
const springOut = (t, stiffness = 9, damping = 5) => 1 - Math.exp(-damping * t) * Math.cos(stiffness * t);
const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));
const formatRp = (value) => `Rp ${Math.round(value).toLocaleString('id-ID')}`;

export class Workbench3D {
  constructor(container, callbacks = {}) {
    if (!container) throw new Error('Workbench container missing.');
    this.container = container;
    this.callbacks = callbacks;
    this.quality = getGraphicsQuality();
    this.graphics = GRAPHICS[this.quality];
    this.mode = 'idle';
    this.job = null;
    this.steps = [];
    this.stepIndex = 0;
    this.currentTool = null;
    this.disposed = false;
    this.completed = false;
    this.postPassed = false;
    this.busy = false;
    this.postClock = 0;
    this.stress = null;
    this.tweens = [];
    this.fanRotors = [];
    this.pickables = [];
    this.interactableParts = [];
    this.hoveredPart = null;
    this.hoveredMaterials = [];
    this.stepHighlight = [];
    this.highlightMaterials = new Set();
    this.badgeAnchor = null;
    this.guideLine = null;
    this.cameraTween = null;
    this.dragLocked = false;
    this.pickTimer = null;
    this.benchPercent = 0;
    this.keys = {};
    this.mistakes = 0;
    this.dustClean = 0;
    this.dustDragging = false;
    this.toastTimer = null;
    this.dom = {
      title: document.getElementById('wb-title'),
      job: document.getElementById('wb-job'),
      tasks: document.getElementById('wb-task-list'),
      progressBar: document.getElementById('wb-progress-bar'),
      progressText: document.getElementById('wb-progress-text'),
      hint: document.getElementById('wb-hint'),
      post: document.getElementById('wb-post'),
      benchmark: document.getElementById('wb-benchmark'),
      benchWrap: document.getElementById('wb-bench-wrap'),
      benchBar: document.getElementById('wb-bench-bar'),
      benchScore: document.getElementById('wb-bench-score'),
      benchLabel: document.getElementById('wb-bench-label'),
      result: document.getElementById('wb-result'),
      dustWrap: document.getElementById('wb-dust-wrap'),
      dustBar: document.getElementById('wb-dust-bar'),
      dustScore: document.getElementById('wb-dust-score'),
      toast: document.getElementById('wb-toast'),
      tooltip: document.getElementById('wb-part-tooltip'),
      stepBadge: document.getElementById('wb-step-badge'),
      spec: document.getElementById('wb-spec'),
      diag: document.getElementById('wb-diag'),
      diagStatus: document.getElementById('wb-diag-status'),
      diag12v: document.getElementById('wb-diag-12v'),
      diag5v: document.getElementById('wb-diag-5v'),
      diag33v: document.getElementById('wb-diag-33v'),
      diagIdle: document.getElementById('wb-diag-idle'),
      diagLoad: document.getElementById('wb-diag-load'),
      diagRun: document.getElementById('wb-diag-run'),
      diagComplete: document.getElementById('wb-diag-complete'),
      diagNote: document.getElementById('wb-diag-note'),
      techos: document.getElementById('wb-techos'),
      techosList: document.getElementById('wb-techos-list'),
      techosNote: document.getElementById('wb-techos-note'),
    };
    this.softwareTasks = [];
    this.softwareJob = null;
    this.softwareUiClock = 0;
    this.monitorLogs = [];
    this.monitorLogClock = 0;
    this.monitorBootIndex = 0;
    this.monitorDiagIndex = 0;
    this.telemetryClock = 0;
    this.tempHistory = [];
    this.monitorFocused = false;
    this.bootLogs = [
      'BIOS v2.7 · memory training 3200MHz',
      'CPU microcode load · 8 core online',
      'GPU VBIOS handshake · PCIe x16',
      'Storage SMART check · boot sector',
      'POST OK · handing off to TechOS',
    ];
    this.diagLogs = [
      '+12V rail sampling under idle load',
      'CPU package power ramp · 100%',
      'GPU stress load · fans 92%',
      'Thermal probe settling · check paste',
      'PSU transient response within spec',
    ];
    this.stressLogs = [
      'Stress 10s · CPU + GPU full load',
      'Temperature curve stable · FPS 144',
      'PSU wattage headroom verified',
    ];
    this.clock = new THREE.Clock();
    this.pointer = {
      down: false, dragged: false, hitPart: false, monitorHit: false, startX: 0, startY: 0, x: 0, y: 0,
    };
    this.initRenderer();
    this.initScene();
    this.initCameraControls();
    this.buildEnvironment();
    this.buildCase();
    this.buildParts();
    this.makeToolProps();
    this.buildMonitor();
    this.refreshInteractables();
    this.setupControls();
    this.resize();
    this.setScreen('idle');
    this.startLoop();
  }

  /* ---------------- three.js boot ---------------- */
  initRenderer() {
    const graphics = this.graphics || GRAPHICS.medium;
    this.renderer = new THREE.WebGLRenderer({
      antialias: Boolean(graphics.aa),
      alpha: false,
      powerPreference: 'high-performance',
    });
    const ratio = graphics.dpr === 'native' ? (window.devicePixelRatio || 1) : graphics.dpr;
    this.renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, ratio)));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = Boolean(graphics.webglShadows);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label', 'Meja kerja 3D. Drag untuk memutar kamera, scroll untuk zoom.');
    this.container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5e9d4);
    this.scene.fog = new THREE.Fog(0xf5e9d4, 7.5, 14);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);
    this.camera.position.set(1.15, 1.95, 2.75);

    const hemi = new THREE.HemisphereLight(0xe4fbff, 0xffd4a6, 1.55);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe2ba, 2.5);
    sun.position.set(3.2, 5.4, 4.2);
    sun.castShadow = Boolean(this.graphics?.webglShadows);
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -3.2;
    sun.shadow.camera.right = 3.2;
    sun.shadow.camera.top = 3.4;
    sun.shadow.camera.bottom = -1.5;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 12;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.015;
    this.scene.add(sun);

    const windowGlow = new THREE.PointLight(0xffe1ad, 7, 5.5, 2);
    windowGlow.position.set(-0.6, 2.6, -1.4);
    this.scene.add(windowGlow);

    const rim = new THREE.DirectionalLight(0xb7f5ea, 0.7);
    rim.position.set(-4, 2.5, -3);
    this.scene.add(rim);

    this.root = new THREE.Group();
    this.scene.add(this.root);
  }

  initCameraControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 0.8;
    this.controls.rotateSpeed = 0.8;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 14;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.target.set(0.22, 1.28, -0.12);
    this.controls.update();
    this.xray = false;
    this.diag = {
      phase: 'idle', elapsed: 0, duration: 2.4, healthy: false,
      values: null, status: 'NO POWER', note: '', tick: 0,
    };
    this.diagHealthy = false;
  }

  /* Ghost the case shell + GPU so hidden slots are inspectable without leaving the view. */
  toggleXray() {
    this.xray = !this.xray;
    if (!this.xrayGhosts) {
      const roots = [];
      if (this.caseGroup) {
        this.caseGroup.children.forEach((child) => {
          if (child !== this.moboGroup) roots.push(child);
        });
      }
      if (this.parts?.gpu) roots.push(this.parts.gpu);
      const seen = new Set();
      this.xrayGhosts = [];
      roots.forEach((root) => {
        root.traverse?.((child) => {
          if (!child.isMesh && !child.isSprite) return;
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach((material) => {
            if (!material || seen.has(material)) return;
            seen.add(material);
            this.xrayGhosts.push({
              material,
              transparent: material.transparent,
              opacity: material.opacity ?? 1,
              depthWrite: material.depthWrite,
            });
          });
        });
      });
    }
    this.xrayGhosts.forEach(({ material, transparent, opacity, depthWrite }) => {
      if (this.xray) {
        material.transparent = true;
        material.opacity = Math.min(opacity, 0.16);
        material.depthWrite = false;
      } else {
        material.transparent = transparent;
        material.opacity = opacity;
        material.depthWrite = depthWrite;
      }
      material.needsUpdate = true;
    });
    const button = document.getElementById('wb-xray');
    if (button) {
      button.classList.toggle('is-active', this.xray);
      button.setAttribute('aria-pressed', String(this.xray));
    }
    audio.play('click');
    return this.xray;
  }

  hardwareProfile() {
    if (this.job?.order?.config) return orderHardware(this.job.order);
    return HARDWARE[this.hardwareTier] || HARDWARE.mid;
  }

  renderSpec() {
    if (!this.dom.spec) return;
    const hw = this.hardwareProfile();
    const parts = hw.parts;
    this.dom.spec.innerHTML = `
      <div class="spec-head"><strong>${hw.label}</strong><span>Perf ${hw.performanceScore}</span></div>
      <dl>
        <div><dt>CPU</dt><dd>${parts.cpu.name}</dd></div>
        <div><dt>GPU</dt><dd>${parts.gpu.name}</dd></div>
        <div><dt>RAM</dt><dd>${parts.ram.name}</dd></div>
        <div><dt>PSU</dt><dd>${parts.psu.name}</dd></div>
        <div><dt>Cooler</dt><dd>${parts.cooler.name}</dd></div>
      </dl>
      <p>⚡ ${hw.wattage}W · 🌡️ ${hw.heatOutput}W heat · PSU ${hw.psuCapacity}W</p>`;
  }

  applyHardwareTier(tier) {
    const nextTier = ['budget', 'mid', 'high'].includes(tier) ? tier : 'mid';
    const c = this.job?.order?.config || {};
    const cpu = this.cpuVariants?.[c.CPU || nextTier];
    if (cpu) {
      Object.values(this.cpuVariants).forEach((variant) => { variant.visible = variant === cpu; });
    }
    const gpu = this.gpuVariants?.[c.GPU || nextTier] || this.gpuVariants?.mid;
    if (gpu) {
      Object.values(this.gpuVariants).forEach((variant) => { variant.visible = variant === gpu; });
      this.gpuFans = [];
      gpu.traverse((child) => { if (child.userData?.rotor) this.gpuFans.push(child); });
      if (gpu.userData.powerPort) this.gpuPowerPort = gpu.userData.powerPort;
    }
    const ram = this.ramVariants?.[c.RAM || nextTier] || this.ramVariants?.mid;
    if (ram) {
      Object.values(this.ramVariants).forEach((variant) => { variant.visible = variant === ram; });
      this.ramSticks = ram.children.slice();
    }
    const psu = this.psuVariants?.[c.PSU || nextTier] || this.psuVariants?.mid;
    if (psu) {
      Object.values(this.psuVariants).forEach((variant) => { variant.visible = variant === psu; });
      this.psuPorts = psu.userData.ports;
      if (psu.userData.led) this.psuLed = psu.userData.led;
      if (psu.userData.fan) this.psuFan = psu.userData.fan;
    }
    const cooling = c.Cooler || nextTier;
    if (this.coolerStock) this.coolerStock.visible = cooling === 'budget';
    if (this.coolerTower) this.coolerTower.visible = cooling === 'mid';
    if (this.coolerFrost) this.coolerFrost.visible = cooling === 'frost';
    if (this.coolerAIO) this.coolerAIO.visible = cooling === 'high';
    this.coolerType = cooling === 'high' ? 'aio' : cooling === 'budget' ? 'stock' : 'tower';
    this.hardwareTier = nextTier;
    const style = c.Case || nextTier;
    this.caseRgbOn = ['high', 'blade', 'reef'].includes(style);
    for (const [key, group] of Object.entries(this.shellStyles)) group.visible = key === style;
    this.shellPaint.color.set({budget: 0xe5c5a0, mid: 0x354358, high: 0xe7f2ff, cedar: 0x393635, blade: 0x212637, reef: 0xeaffff}[style]);
    this.railPaint.color.set({budget: 0x895538, mid: 0x60caba, high: 0xc3a8fe, cedar: 0xd09052, blade: 0x48436a, reef: 0x94d4df}[style]);
    if (this.caseStrip) this.caseStrip.visible = this.caseRgbOn;
    if (this.caseUnderLight) this.caseUnderLight.intensity = this.caseRgbOn ? 0.8 : 0;
    this.renderSpec();
  }

  /* Repair faults still present, based on which repair steps are done. */
  diagRemainingFaults() {
    const station = this.job?.station;
    if (!station || this.completed) return [];
    const stepOf = { dust: 'fix-dust', paste: 'fix-paste', ram: 'fix-ram', cable: 'fix-cable', psu: 'fix-psu' };
    const done = (action) => {
      const index = this.steps.findIndex((step) => step.action === action);
      return index !== -1 && index < this.stepIndex;
    };
    return station.faults.filter((fault) => {
      if (isSoftwareFaultType(fault.type)) return false;
      if (fault.type === 'bsod') return !(done('fix-ram') && done('fix-cable'));
      const action = stepOf[fault.type];
      return action ? !done(action) : true;
    }).map((fault) => fault.type);
  }

  diagCompute() {
    const hw = this.hardwareProfile();
    const faults = this.mode === 'repair' ? this.diagRemainingFaults() : [];
    const psuFault = faults.includes('psu');
    const otherFaults = faults.filter((type) => type !== 'psu');
    const station = this.job?.station;
    const condition = this.mode === 'repair' ? clampNum(station?.condition ?? 100, 0, 100) : 100;
    const repaired = this.mode === 'repair' && this.postPassed && !psuFault && otherFaults.length === 0;
    const ratedFactor = clampNum(0.4 + condition * 0.006, 0.4, 1);
    // A freshly serviced PSU is bench-tested at its rated capacity; never lock a low-condition booth out of payment.
    const capacityFactor = repaired ? Math.max(ratedFactor, 0.92) : ratedFactor;
    const capacity = Math.round(hw.psuCapacity * capacityFactor);
    const loadW = Math.round(hw.wattage * 1.32); // stress-test transient
    const loadRatio = loadW / Math.max(1, capacity);
    const powered = !psuFault;
    const sag = Math.max(0, loadRatio - 0.85);
    const drop = clampNum(sag * 2.6 + (otherFaults.includes('ram') ? 0.28 : 0), 0, 2.4);
    const v12 = powered ? 12 - drop : 0;
    const v5 = powered ? 5 - drop * 0.32 : 0;
    const v33 = powered ? 3.3 - drop * 0.18 : 0;
    const unstable = powered && (!this.postPassed || otherFaults.length > 0 || loadRatio > 0.95);
    const status = !powered ? 'NO POWER' : unstable ? 'BOOT LOOP / INSTABLE' : 'SYSTEM HEALTHY';
    const penalty = otherFaults.length * 2.4
      + (faults.includes('dust') ? 6 : 0)
      + (faults.includes('paste') ? 5 : 0);
    const idle = powered
      ? Math.round((27 + hw.parts.cpu.heat * 0.06 + hw.parts.gpu.heat * 0.025 - hw.parts.cooler.perf * 0.1 + penalty) * 10) / 10
      : 0;
    const load = powered
      ? Math.round((idle + 7 + hw.parts.gpu.heat * 0.07 + hw.parts.cpu.heat * 0.03 - hw.parts.cooler.perf * 0.06 + penalty * 0.8) * 10) / 10
      : 0;
    const note = !powered
      ? 'PSU tidak memberi daya. Ganti PSU bermasalah dulu, lalu ulangi POST.'
      : !this.postPassed
        ? 'Rail menyala, tapi POST belum lulus. Jalankan POST Test lalu ulangi diagnostic.'
        : status === 'BOOT LOOP / INSTABLE'
          ? 'Rail turun saat beban. Selesaikan sisa kerusakan atau pasang PSU yang lebih kuat.'
          : 'Rail stabil di bawah beban. Suhu aman. Servis siap ditagih.';
    return {
      status, note, v12, v5, v33, idle, load, loadW, capacity,
      ratio: Math.round(loadRatio * 100), healthy: status === 'SYSTEM HEALTHY',
    };
  }

  updateDiagReadouts() {
    const values = this.diag.values;
    if (!values) return;
    const jitter = (span) => (Math.random() - 0.5) * span;
    const powered = values.v12 > 0;
    const set = (element, text) => { if (element) element.textContent = text; };
    set(this.dom.diag12v, powered ? `${(values.v12 + jitter(0.05)).toFixed(2)} V` : '0.00 V');
    set(this.dom.diag5v, powered ? `${(values.v5 + jitter(0.02)).toFixed(2)} V` : '0.00 V');
    set(this.dom.diag33v, powered ? `${(values.v33 + jitter(0.015)).toFixed(2)} V` : '0.00 V');
    set(this.dom.diagIdle, powered ? `${(values.idle + jitter(0.3)).toFixed(1)}°C` : '—');
    set(this.dom.diagLoad, powered ? `${(values.load + jitter(0.5)).toFixed(1)}°C` : '—');
  }

  updateDiagUI() {
    if (!this.dom.diag) return;
    const show = this.mode === 'repair';
    this.dom.diag.hidden = !show;
    if (!show) return;
    const running = this.diag.phase === 'running';
    const status = this.diag.status;
    if (this.dom.diagStatus) {
      this.dom.diagStatus.textContent = running ? 'POST…' : status;
      this.dom.diagStatus.className = `diag-status ${status === 'SYSTEM HEALTHY' ? 'good' : 'bad'}`;
    }
    if (this.dom.diagNote) this.dom.diagNote.textContent = this.diag.note || 'Jalankan POST + stress test untuk membaca rail dan suhu.';
    if (this.dom.diagRun) {
      this.dom.diagRun.disabled = this.completed || running || this.busy || this.testingPost;
      this.dom.diagRun.textContent = status === 'SYSTEM HEALTHY' ? '🔁 Ulangi Stress Test' : '⚡ Power On / Run Stress Test';
    }
    if (this.dom.diagComplete) this.dom.diagComplete.disabled = this.completed || !this.diagHealthy || !this.softwareReady();
  }

  runDiagnostic() {
    if (this.mode !== 'repair' || this.completed || this.diag.phase === 'running' || this.busy) return;
    this.diag.phase = 'running';
    this.diag.elapsed = 0;
    this.diag.tick = 0;
    this.diag.healthy = false;
    this.diagHealthy = false;
    this.diag.values = null;
    this.diag.status = 'BOOT LOOP / INSTABLE';
    this.diag.note = 'Menyalakan PSU, membaca rail +12V / +5V / +3.3V, lalu membebani CPU + GPU…';
    this.tempHistory = [];
    this.monitorLogs = [];
    this.monitorLogClock = 0;
    this.monitorBootIndex = 0;
    this.monitorDiagIndex = 0;
    this.pushMonitorLog('Diagnostic start · PSU power-on');
    this.dom.diag12v.textContent = '…';
    this.dom.diag5v.textContent = '…';
    this.dom.diag33v.textContent = '…';
    this.dom.diagIdle.textContent = '…';
    this.dom.diagLoad.textContent = '…';
    this.setFanSpeed(4.4);
    this.caseLed.material.color.set(0xffc15c);
    this.psuLed.material.color.set(0xffc15c);
    this.drawDiagScreen();
    this.updateUI();
    audio.play('post');
  }

  finishDiagnostic() {
    this.diag.phase = 'result';
    this.diag.values = this.diagCompute();
    this.diag.status = this.diag.values.status;
    this.diag.note = this.diag.values.note;
    this.diag.healthy = this.diag.values.healthy;
    this.diagHealthy = this.diag.values.healthy && this.postPassed;
    const healthy = this.diag.values.healthy;
    this.setFanSpeed(healthy ? 3.1 : 1.2);
    this.caseLed.material.color.set(healthy ? 0x7fe0c2 : 0xe17a66);
    this.psuLed.material.color.set(healthy ? 0x69d7ba : 0xe17a66);
    if (healthy) audio.play('post'); else audio.play('error');
    this.updateDiagReadouts();
    this.drawDiagScreen();
    this.updateUI();
    this.refreshStepVisual();
  }

  completeRepair() {
    if (this.mode !== 'repair' || this.completed) return;
    if (!this.postPassed) {
      this.showToast('Complete Repair terkunci: POST Test belum lulus.', 'bad');
      audio.play('error');
      return;
    }
    if (!this.diagHealthy) {
      this.showToast('Complete Repair terkunci: diagnostic belum SYSTEM HEALTHY.', 'bad');
      audio.play('error');
      return;
    }
    if (!this.softwareReady()) {
      this.showToast('Complete Repair terkunci: selesaikan semua tugas di TechOS Utility.', 'bad');
      audio.play('error');
      return;
    }
    this.completed = true;
    this.stepIndex = this.steps.length;
    this.benchPercent = 100;
    this.setFanSpeed(3.2);
    this.setScreen('success', 'SYSTEM HEALTHY ✓\n+12V stabil\n+5V stabil\n+3.3V stabil\n\nServis selesai!');
    this.updateUI();
    this.refreshStepVisual();
    this.showToast('Servis selesai! Diagnostic lulus, PC siap kembali ke booth.', 'good');
    audio.play('cash');
    this.callbacks.onComplete?.({
      mode: 'repair',
      stationId: this.job.station.id,
      stationName: this.job.station.name,
      diagHealthy: true,
    });
  }

  monitorFaults() {
    const faults = this.mode === 'repair' ? this.diagRemainingFaults() : [];
    const pasteMissing = this.mode === 'repair'
      ? faults.includes('paste')
      : this.steps.some((step, index) => step.action === 'paste-new' && index >= this.stepIndex);
    const coolerMissing = this.mode === 'build'
      && !(this.parts?.cooler && this.parts.cooler.position.distanceTo(INSTALL.cooler) < 0.08);
    const psuMissing = this.mode === 'build'
      && !(this.parts?.psu && this.parts.psu.position.distanceTo(INSTALL.psu) < 0.08);
    return { faults, pasteMissing, coolerMissing, psuMissing, psuFault: faults.includes('psu') };
  }

  monitorFatal() {
    const testing = this.testingPost || this.diag.phase === 'running' || Boolean(this.stress);
    if (!testing) return '';
    const state = this.monitorFaults();
    if (state.psuMissing) return 'PSU_NOT_INSTALLED';
    if (state.coolerMissing) return 'CPU_COOLER_MISSING';
    if (state.pasteMissing) return 'THERMAL_PASTE_MISSING';
    const hw = this.hardwareProfile();
    const condition = this.job?.station?.condition ?? 100;
    const rated = clampNum(0.4 + condition * 0.006, 0.4, 1);
    const capacityFactor = this.mode === 'repair' && this.postPassed && state.faults.length === 0
      ? Math.max(rated, 0.92) : rated;
    const capacity = Math.round(hw.psuCapacity * capacityFactor);
    const loadW = Math.round(hw.wattage * 1.32);
    if (loadW > capacity) return 'PSU_WATTAGE_EXCEEDED';
    return '';
  }

  telemetryValues() {
    if (this.diag.values) return this.diag.values;
    const hw = this.hardwareProfile();
    const state = this.monitorFaults();
    const powered = !state.psuFault && !state.psuMissing;
    const loadW = Math.round(hw.wattage * (this.stress || this.diag.phase === 'running' ? 1.32 : 1));
    const condition = this.job?.station?.condition ?? 100;
    const capacityFactor = this.mode === 'repair'
      ? (this.postPassed && state.faults.length === 0
        ? Math.max(clampNum(0.4 + condition * 0.006, 0.4, 1), 0.92)
        : clampNum(0.4 + condition * 0.006, 0.4, 1))
      : 1;
    const capacity = Math.round(hw.psuCapacity * capacityFactor);
    const loadRatio = loadW / Math.max(1, capacity);
    const sag = Math.max(0, loadRatio - 0.85);
    const drop = clampNum(sag * 2.6, 0, 2.4);
    const penalty = (state.pasteMissing ? 7 : 0) + (state.coolerMissing ? 10 : 0);
    const idle = powered
      ? Math.round((27 + hw.parts.cpu.heat * 0.06 + hw.parts.gpu.heat * 0.025 - hw.parts.cooler.perf * 0.1 + penalty) * 10) / 10
      : 0;
    const load = powered ? Math.round((idle + 7 + hw.parts.gpu.heat * 0.07 + penalty * 1.2) * 10) / 10 : 0;
    return {
      v12: powered ? 12 - drop : 0,
      v5: powered ? 5 - drop * 0.32 : 0,
      v33: powered ? 3.3 - drop * 0.18 : 0,
      idle,
      load,
      loadW,
      capacity,
      ratio: Math.round(loadRatio * 100),
      healthy: false,
    };
  }

  pushMonitorLog(text) {
    const stamp = new Date().toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.monitorLogs.push(`${stamp} ${text}`);
    if (this.monitorLogs.length > 8) this.monitorLogs.splice(0, this.monitorLogs.length - 8);
  }

  monitorStatus(values) {
    if (this.testingPost) return 'POST TEST';
    if (this.diag.phase === 'running' || this.stress) return 'STRESS TEST';
    if (this.diag.values) return this.diag.status;
    if (!values.v12) return 'NO POWER';
    return this.postPassed ? 'POST OK' : 'IDLE';
  }

  drawMonitorTelemetry() {
    if (!this.screenCanvas) return;
    const fatal = this.monitorFatal();
    if (fatal) {
      this.drawBsod(fatal);
      return;
    }
    const ctx = this.screenCanvas.getContext('2d');
    const w = this.screenCanvas.width;
    const h = this.screenCanvas.height;
    const values = this.telemetryValues();
    const status = this.monitorStatus(values);
    if (values.load > 0 || values.idle > 0) {
      this.tempHistory.push(values.load);
      if (this.tempHistory.length > 64) this.tempHistory.shift();
    }
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#07110f');
    grad.addColorStop(1, '#0b201c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(110, 231, 212, .08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.fillStyle = '#6ee7d4';
    ctx.font = '800 14px "Nunito", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WARNET • LIVE BENCH MONITOR', 22, 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(110, 231, 212, .55)';
    ctx.fillText('TECHOS / PSU / THERMAL', w - 22, 28);
    ctx.textAlign = 'left';
    ctx.font = '800 28px "Baloo 2", "Nunito", sans-serif';
    ctx.fillStyle = status === 'POST OK' ? '#6ee7a8' : status === 'NO POWER' ? '#ff8a72' : '#ffc15c';
    ctx.fillText(status, 22, 62);

    const nominal = [12, 5, 3.3];
    const vals = [values.v12, values.v5, values.v33];
    const labels = ['+12V', '+5V', '+3.3V'];
    for (let i = 0; i < 3; i += 1) {
      const y = 96 + i * 34;
      ctx.fillStyle = '#d7fff5';
      ctx.font = '800 13px "Nunito", sans-serif';
      ctx.fillText(labels[i], 22, y + 4);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      ctx.fillRect(78, y - 7, 170, 14);
      const ratio = nominal[i] ? clampNum((values.v12 > 0 ? vals[i] / nominal[i] : 0), 0, 1.05) : 0;
      ctx.fillStyle = values.v12 > 0 ? (ratio > 0.94 ? '#6ee7d4' : '#ffc15c') : '#ff8a72';
      ctx.fillRect(78, y - 7, Math.max(2, 170 * ratio), 14);
      ctx.fillStyle = '#d7fff5';
      ctx.font = '800 12px "Nunito", sans-serif';
      ctx.fillText(values.v12 > 0 ? `${vals[i].toFixed(2)} V` : '0.00 V', 258, y + 4);
    }

    const loadRatio = clampNum(values.loadW / Math.max(1, values.capacity), 0, 1.2);
    ctx.fillStyle = '#9bc9c0';
    ctx.font = '700 12px "Nunito", sans-serif';
    ctx.fillText('PSU LOAD', 22, 222);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.fillRect(78, 210, 170, 14);
    ctx.fillStyle = loadRatio > 0.95 ? '#ff8a72' : loadRatio > 0.8 ? '#ffc15c' : '#6ee7d4';
    ctx.fillRect(78, 210, Math.max(2, 170 * Math.min(1, loadRatio)), 14);
    ctx.fillStyle = '#d7fff5';
    ctx.font = '800 12px "Nunito", sans-serif';
    ctx.fillText(`${values.loadW}W / ${values.capacity}W · ${values.ratio}%`, 258, 222);

    // live temperature curve
    ctx.fillStyle = '#9bc9c0';
    ctx.font = '700 12px "Nunito", sans-serif';
    ctx.fillText('TEMP °C', 22, 254);
    ctx.strokeStyle = 'rgba(110, 231, 212, .2)';
    ctx.strokeRect(22, 262, 280, 82);
    const history = this.tempHistory;
    if (history.length > 1) {
      const min = Math.min(...history, 25) - 2;
      const max = Math.max(...history, 60) + 2;
      ctx.strokeStyle = values.load > 80 ? '#ff8a72' : '#6ee7d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      history.forEach((temp, index) => {
        const x = 22 + (index / 63) * 280;
        const y = 262 + 82 - ((temp - min) / Math.max(1, max - min)) * 82;
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(110, 231, 212, .8)';
    ctx.font = '700 11px "Nunito", sans-serif';
    ctx.fillText(`IDLE ${values.idle.toFixed(1)}°C · LOAD ${values.load.toFixed(1)}°C`, 22, 360);

    // live POST / stress logs
    const logX = 326;
    ctx.fillStyle = '#8ff2df';
    ctx.font = '800 12px "Nunito", sans-serif';
    ctx.fillText('EVENT LOG', logX, 96);
    ctx.font = '700 10.5px "Nunito", sans-serif';
    const logs = this.monitorLogs.length ? this.monitorLogs : ['Menunggu POST / stress test…'];
    logs.slice(-8).forEach((line, index) => {
      ctx.fillStyle = index === logs.length - 1 ? '#d7fff5' : 'rgba(155, 201, 192, .72)';
      ctx.fillText(line.length > 45 ? `${line.slice(0, 45)}…` : line, logX, 118 + index * 21);
    });

    const warning = this.monitorFaults();
    if (warning.pasteMissing || warning.coolerMissing || warning.psuFault) {
      ctx.fillStyle = '#ff9b85';
      ctx.font = '800 11px "Nunito", sans-serif';
      ctx.fillText(warning.psuFault ? '⚠ PSU FAULT — rail offline'
        : warning.coolerMissing ? '⚠ COOLER MISSING — thermal runaway'
          : '⚠ THERMAL PASTE MISSING — temp rising', 22, 390);
    } else {
      ctx.fillStyle = 'rgba(110, 231, 212, .45)';
      ctx.font = '700 10.5px "Nunito", sans-serif';
      ctx.fillText('Klik layar monitor untuk fokus kamera / buka TechOS Utility.', 22, 390);
    }
    this.screenTexture.needsUpdate = true;
    this.monitorMode = 'telemetry';
  }

  drawBsod(reason) {
    if (!this.screenCanvas) return;
    const ctx = this.screenCanvas.getContext('2d');
    const w = this.screenCanvas.width;
    const h = this.screenCanvas.height;
    ctx.fillStyle = '#0b3c8c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '800 52px "Nunito", sans-serif';
    ctx.fillText(':(', 34, 96);
    ctx.font = '700 20px "Nunito", sans-serif';
    ctx.fillText('WARNET TECHOS ran into a problem.', 34, 146);
    ctx.font = '500 14px "Nunito", sans-serif';
    ctx.fillText('The PC was shut down to prevent damage to the hardware.', 34, 178);
    const hints = {
      PSU_NOT_INSTALLED: 'Pemasangan belum selesai: PSU belum terpasang.',
      CPU_COOLER_MISSING: 'Pasang CPU cooler sebelum menjalankan stress test.',
      THERMAL_PASTE_MISSING: 'Oleskan thermal paste ke CPU sebelum uji beban.',
      PSU_WATTAGE_EXCEEDED: 'PSU tidak sanggup menanggung wattage beban puncak.',
    };
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '700 12px "Nunito", sans-serif';
    ctx.fillText('What failed:', 34, 220);
    ctx.fillText(reason, 34, 240);
    ctx.fillText(hints[reason] || 'Periksa kembali komponen dan ulangi POST.', 34, 266);
    ctx.font = '500 12px "Nunito", sans-serif';
    ctx.fillText('STOP CODE: 0x0000BEEF · TECHOS_THERMAL_OR_POWER', 34, 314);
    ctx.fillText('Klik monitor untuk fokus kamera. Perbaiki komponen lalu ulangi.', 34, 352);
    this.screenTexture.needsUpdate = true;
    this.monitorMode = 'bsod';
  }

  drawDiagScreen() {
    this.drawMonitorTelemetry();
  }

  setCameraPreset(name) {
    const presets = {
      tray: { pos: [-1.05, 2.64, 1.55], target: [-1.05, 1, .86] },
      front: { pos: [0.28, 1.78, 2.72], target: [0.24, 1.32, -0.14] },
      back: { pos: [2.6, 1.5, -0.05], target: [0.16, 1.02, -0.12] },
      top: { pos: [0.24, 4.15, 0.82], target: [0.24, 1.18, 0] },
      reset: { pos: [1.15, 1.95, 2.75], target: [0.22, 1.28, -0.12] },
    };
    const preset = presets[name] || presets.reset;
    this.flyCamera(
      new THREE.Vector3(...preset.pos),
      new THREE.Vector3(...preset.target),
      0.72,
    );
  }

  flyCamera(position, target, duration = 0.7) {
    if (!this.controls) return;
    this.cameraTween = {
      elapsed: 0,
      duration: Math.max(0.05, duration),
      fromPosition: this.camera.position.clone(),
      toPosition: position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
    };
    this.controls.enabled = false;
  }

  focusPart(part) {
    if (!part || !this.controls) return;
    const box = new THREE.Box3().setFromObject(part);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const direction = this.camera.position.clone().sub(this.controls.target);
    if (direction.lengthSq() < 0.0001) direction.set(0.4, 0.35, 1);
    direction.normalize();
    const distance = clampNum(.65 + size * 1.8, .75, 3);
    const toPosition = center.clone().addScaledVector(direction, distance);
    this.flyCamera(toPosition, center, 0.58);
    audio.play('click');
  }

  focusMonitor() {
    if (!this.monitorScreen || !this.controls) return;
    const box = new THREE.Box3().setFromObject(this.monitorScreen);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const direction = this.camera.position.clone().sub(this.controls.target);
    if (direction.lengthSq() < 0.0001) direction.set(0.35, 0.18, 1);
    direction.normalize();
    this.flyCamera(center.clone().addScaledVector(direction, 1.15), center, 0.68);
    this.monitorFocused = true;
    audio.play('click');
  }

  updateCameraTween(dt) {
    if (!this.cameraTween || !this.controls) return;
    const tween = this.cameraTween;
    tween.elapsed += dt;
    const t = clampNum(tween.elapsed / tween.duration, 0, 1);
    const eased = springOut(t, 8, 6);
    this.camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    if (t >= 1) {
      this.cameraTween = null;
      this.controls.enabled = !this.dragLocked;
    }
  }

  /* ---------------- small builders ---------------- */
  mat(color, options = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: options.roughness ?? 0.62,
      metalness: options.metalness ?? 0.08,
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 1,
      side: options.side ?? THREE.FrontSide,
      depthWrite: options.depthWrite ?? true,
    });
  }

  rounded(parent, w, h, d, x, y, z, material, radius = 0.02, segments = 2) {
    const geo = new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 2.05, h / 2.05, d / 2.05));
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  cylinder(parent, radiusTop, radiusBottom, height, x, y, z, material, segments = 20) {
    const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  tagGroup(group, key) {
    group.userData.workbenchKey = key;
    return group;
  }

  makeFan(size = 0.12, color = HW.fanFrame) {
    const group = new THREE.Group();
    const frame = new THREE.Group();
    group.add(frame);
    const housing = this.rounded(frame, size, size, 0.022, 0, 0, 0, this.mat(color, { roughness: 0.52, metalness: 0.18 }), 0.024, 3);
    housing.castShadow = true;
    const ringGeo = new THREE.TorusGeometry(size * 0.39, size * 0.032, 8, 28);
    const ring = new THREE.Mesh(ringGeo, this.mat(HW.steelDark, { roughness: 0.35, metalness: 0.45 }));
    ring.position.z = 0.013;
    frame.add(ring);

    const rotor = new THREE.Group();
    rotor.position.z = 0.02;
    const bladeMat = this.mat(HW.fanBlade, { roughness: 0.58, metalness: 0.08 });
    for (let i = 0; i < 6; i += 1) {
      const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), bladeMat);
      blade.scale.set(size * .19, size * .069, .006);
      blade.position.x = Math.cos((i / 6) * Math.PI * 2) * size * 0.2;
      blade.position.y = Math.sin((i / 6) * Math.PI * 2) * size * 0.2;
      blade.rotation.z = (i / 6) * Math.PI * 2 + .46;
      blade.rotation.x = .32;
      rotor.add(blade);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.11, size * 0.11, 0.015, 16), this.mat(HW.steel, { metalness: 0.55, roughness: 0.3 }));
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.007;
    rotor.add(hub);
    frame.add(rotor);
    group.userData.rotor = rotor;
    group.userData.speed = 0;
    this.fanRotors.push(group);
    return group;
  }

  addPickable(object, key) {
    object.userData.workbenchKey = key;
    object.userData.partRoot = object;
    this.pickables.push(object);
    return object;
  }

  refreshInteractables() {
    this.interactableParts = [];
    this.pickables.forEach((group) => {
      group.traverse((child) => {
        child.userData.partRoot = group;
        if (child.isPoints) {
          this.interactableParts.push(child);
          return;
        }
        if (!child.isMesh) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        const helperOnly = materials.length > 0 && materials.every((material) => (
          material && material.transparent && (material.opacity ?? 1) <= 0.01
        ));
        if (!helperOnly) this.interactableParts.push(child);
      });
    });
  }

  resolvePartRoot(object) {
    let node = object;
    while (node && !node.userData?.partRoot) node = node.parent;
    return node?.userData.partRoot || null;
  }

  setHover(part, clientX = 0, clientY = 0) {
    const tooltip = this.dom.tooltip;
    if (part === this.hoveredPart) {
      if (tooltip && part) {
        tooltip.style.left = `${clientX}px`;
        tooltip.style.top = `${clientY}px`;
      }
      return;
    }
    this.clearHover();
    if (!part) {
      if (this.canvas) this.canvas.style.cursor = 'grab';
      return;
    }
    this.hoveredPart = part;
    const seen = new Set();
    part.traverse((child) => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => {
        if (!material?.emissive || seen.has(material) || this.highlightMaterials.has(material)) return;
        seen.add(material);
        this.hoveredMaterials.push({
          material,
          emissive: material.emissive.getHex(),
          intensity: material.emissiveIntensity ?? 1,
        });
        material.emissive.setHex(0xffb45e);
        material.emissiveIntensity = 0.55;
      });
    });
    if (this.canvas) this.canvas.style.cursor = 'pointer';
    if (tooltip) {
      tooltip.textContent = PART_LABELS[part.userData.workbenchKey] || 'Komponen';
      tooltip.hidden = false;
      tooltip.style.left = `${clientX}px`;
      tooltip.style.top = `${clientY}px`;
    }
  }

  clearHover() {
    this.hoveredMaterials.forEach(({ material, emissive, intensity }) => {
      material.emissive.setHex(emissive);
      material.emissiveIntensity = intensity;
    });
    this.hoveredMaterials = [];
    this.hoveredPart = null;
    if (this.canvas) this.canvas.style.cursor = 'grab';
    if (this.dom.tooltip) this.dom.tooltip.hidden = true;
  }

  /* ---------------- environment ---------------- */
  buildEnvironment() {
    const floorMat = this.mat(0xe8d2b1, { roughness: 0.92 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    this.root.add(floor);

    // sunny wall + window
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), this.mat(0xf7e8cd, { roughness: 0.95 }));
    wall.position.set(0, 2.2, -2.9);
    wall.receiveShadow = true;
    this.root.add(wall);

    const wainscot = this.rounded(this.root, 8.9, 0.58, 0.06, 0, 0.3, -2.85, this.mat(PALETTE.wood, { roughness: 0.8 }), 0.02, 2);
    wainscot.receiveShadow = true;

    const windowTex = this.makeWindowTexture();
    const windowMat = new THREE.MeshBasicMaterial({ map: windowTex, toneMapped: false });
    const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 1.6), windowMat);
    windowPane.position.set(-0.15, 2.25, -2.86);
    this.root.add(windowPane);
    const frameMat = this.mat(PALETTE.wood, { roughness: 0.75 });
    this.rounded(this.root, 3.25, 0.09, 0.1, -0.15, 3.08, -2.82, frameMat, 0.03, 2);
    this.rounded(this.root, 3.25, 0.09, 0.1, -0.15, 1.42, -2.82, frameMat, 0.03, 2);
    this.rounded(this.root, 0.09, 1.7, 0.1, -1.7, 2.25, -2.82, frameMat, 0.03, 2);
    this.rounded(this.root, 0.09, 1.7, 0.1, 1.4, 2.25, -2.82, frameMat, 0.03, 2);
    this.rounded(this.root, 0.055, 1.6, 0.08, -0.15, 2.25, -2.82, frameMat, 0.02, 2);

    // wooden workbench
    const tableMat = this.mat(PALETTE.wood, { roughness: 0.78 });
    this.rounded(this.root, 4.3, 0.14, 2.45, 0, 0.835, 0.08, tableMat, 0.045, 3);
    const edgeMat = this.mat(PALETTE.woodDark, { roughness: 0.8 });
    this.rounded(this.root, 4.1, 0.1, 0.1, 0, 0.79, 1.25, edgeMat, 0.02, 2);
    const legMat = this.mat(0xae7950, { roughness: 0.8 });
    [[-1.85, -0.88], [1.85, -0.88], [-1.85, 1.04], [1.85, 1.04]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), legMat);
      leg.position.set(x, 0.39, z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this.root.add(leg);
    });

    // anti-static mat
    this.rounded(this.root, 2.36, 0.016, 1.34, 0.02, 0.913, 0.06, this.mat(0xc2e4da, { roughness: 0.9 }), 0.04, 2);
    this.rounded(this.root, 2.1, 0.012, 1.1, 0.02, 0.923, 0.04, this.mat(0xd4eee7, { roughness: 0.9 }), 0.03, 2);
    // mat dashed accent
    const dashMat = this.mat(0x8fcfc0, { roughness: 0.8 });
    for (let i = -5; i <= 5; i += 1) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.003, 0.015), dashMat);
      dash.position.set(0.02 + i * 0.18, 0.93, 0.58);
      dash.rotation.y = 0.02;
      this.root.add(dash);
    }

    // decorative window plant, mug, tools
    this.makeTablePlant(new THREE.Vector3(1.42, 0.92, 0.73));
    this.makeCoffeeMug(new THREE.Vector3(-1.62, 0.95, 0.12));
    this.makeToolProps();
  }

  makeWindowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, '#7ddcf2');
    sky.addColorStop(0.48, '#b7f0ee');
    sky.addColorStop(1, '#ffe0a7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 540);
    ctx.fillStyle = 'rgba(255, 247, 184, .95)';
    ctx.beginPath(); ctx.arc(735, 145, 77, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    [[225, 150, 85, 25], [270, 164, 58, 18], [472, 112, 62, 20], [835, 210, 95, 23]].forEach(([x, y, w, h]) => {
      ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#9ad7af';
    ctx.beginPath();
    ctx.moveTo(0, 390);
    ctx.quadraticCurveTo(185, 260, 370, 360);
    ctx.quadraticCurveTo(580, 250, 760, 365);
    ctx.quadraticCurveTo(920, 300, 1024, 365);
    ctx.lineTo(1024, 540);
    ctx.lineTo(0, 540);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#75bf9c';
    ctx.beginPath();
    ctx.moveTo(0, 450);
    ctx.quadraticCurveTo(240, 355, 470, 440);
    ctx.quadraticCurveTo(700, 360, 1024, 440);
    ctx.lineTo(1024, 540);
    ctx.lineTo(0, 540);
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  makeTablePlant(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const potMat = this.mat(0xf0a67f, { roughness: 0.8 });
    const pot = this.cylinder(group, 0.12, 0.085, 0.2, 0, 0.1, 0, potMat, 18);
    pot.castShadow = true;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), this.mat(0x7b5a42, { roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.202;
    group.add(soil);
    const leafMat = this.mat(0x7fc4a0, { roughness: 0.72 });
    for (let i = 0; i < 7; i += 1) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 9, 7), leafMat);
      const angle = (i / 7) * Math.PI * 2;
      leaf.scale.set(0.7, 1.45, 0.45);
      leaf.position.set(Math.cos(angle) * 0.075, 0.28 + (i % 2) * 0.06, Math.sin(angle) * 0.075);
      leaf.rotation.z = Math.cos(angle) * 0.55;
      leaf.castShadow = true;
      group.add(leaf);
    }
    this.root.add(group);
    this.plant = group;
  }

  makeCoffeeMug(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const mugMat = this.mat(0xb9e8df, { roughness: 0.4 });
    const mug = this.cylinder(group, 0.065, 0.055, 0.11, 0, 0.055, 0, mugMat, 20);
    mug.castShadow = true;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 18), mugMat);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(-0.07, 0.06, 0);
    group.add(handle);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.054, 18), this.mat(0x7c4b2e, { roughness: 0.8 }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.112;
    group.add(coffee);
    this.root.add(group);
    this.mug = group;
  }

  makeToolProps() {
    const toolGroup = new THREE.Group();
    this.root.add(toolGroup);
    // screwdriver
    const handle = this.cylinder(toolGroup, 0.018, 0.023, 0.16, 1.03, 0.955, 1.17, this.mat(0xf0a676, { roughness: 0.35 }), 12);
    handle.rotation.z = Math.PI / 2;
    const shaft = this.cylinder(toolGroup, 0.006, 0.006, 0.16, 1.18, 0.955, 1.17, this.mat(PALETTE.metal, { metalness: 0.7, roughness: 0.25 }), 8);
    shaft.rotation.z = Math.PI / 2;
    // thermal paste syringe
    const tube = this.cylinder(toolGroup, 0.025, 0.025, 0.13, 0.65, 0.97, 1.17, this.mat(0x9fd9d0, { roughness: 0.4 }), 14);
    tube.rotation.z = Math.PI / 2;
    const cap = this.cylinder(toolGroup, 0.014, 0.014, 0.035, 0.72, 0.97, 1.17, this.mat(0x5f7f78, { roughness: 0.4 }), 10);
    cap.rotation.z = Math.PI / 2;
    // compressed air can
    const can = this.cylinder(toolGroup, 0.048, 0.05, 0.23, 1.46, 1.035, 0.18, this.mat(0xe2f3ee, { roughness: 0.4, metalness: 0.18 }), 18);
    can.castShadow = true;
    const nozzle = this.cylinder(toolGroup, 0.012, 0.018, 0.055, 1.46, 1.18, 0.18, this.mat(0xe4846e, { roughness: 0.4 }), 10);
    const straw = this.cylinder(toolGroup, 0.004, 0.004, 0.12, 1.5, 1.2, 0.18, this.mat(0xf7f0e0, { roughness: 0.4 }), 6);
    straw.rotation.z = -0.7;
    this.toolProps = {
      screw: { items: [handle, shaft], home: [] },
      paste: { items: [tube, cap], home: [] },
      air: { items: [can, nozzle, straw], home: [] },
    };
    Object.values(this.toolProps).forEach((prop) => {
      prop.home = prop.items.map((item) => item.position.clone());
    });
    // notebook + pencil
    this.rounded(toolGroup, 0.3, 0.017, 0.22, -0.28, 0.932, 1.11, this.mat(0xfff3d7, { roughness: 0.8 }), 0.012, 2);
    const pencil = this.cylinder(toolGroup, 0.006, 0.006, 0.19, -0.26, 0.947, 1.08, this.mat(PALETTE.orange, { roughness: 0.5 }), 6);
    pencil.rotation.z = Math.PI / 2;
    // small parts tray (used by build mode)
    this.rounded(toolGroup, 1.46, 0.035, 0.92, -0.98, 0.93, 0.83, this.mat(0xf3d6aa, { roughness: 0.82 }), 0.045, 2);
    this.rounded(toolGroup, 1.34, 0.018, 0.8, -0.98, 0.95, 0.83, this.mat(0xffefd2, { roughness: 0.9 }), 0.025, 2);
    this.trayGroup = toolGroup;
  }

  /* ---------------- case ---------------- */
  buildCase() {
    const g = new THREE.Group();
    g.position.set(CASE_ORIGIN.x, CASE_ORIGIN.y, CASE_ORIGIN.z);
    this.root.add(g);
    this.caseGroup = g;
    const shell = this.mat(HW.caseShell, { roughness: 0.48, metalness: 0.38 });
    const inner = this.mat(HW.caseInner, { roughness: 0.78 });
    const accent = this.mat(HW.caseAccent, { roughness: 0.34, metalness: 0.55 });
    const trim = this.mat(HW.softBlack, { roughness: 0.7, metalness: 0.15 });

    this.shellPaint = shell;
    this.railPaint = accent;
    const classic = new THREE.Group(), airflow = new THREE.Group(), aurora = new THREE.Group();
    const cedar = new THREE.Group(), blade = new THREE.Group(), reef = new THREE.Group();
    this.shellStyles = { budget: classic, mid: airflow, high: aurora, cedar, blade, reef };
    g.add(...Object.values(this.shellStyles));
    // The service side faces +Z. Keep the intake features to the right of the sockets.
    const wood = this.mat(0xe3a062, { roughness: .75 });
    this.rounded(cedar, .105, .8, .81, .367, .4, 0, trim, .04, 3);
    for (let i = 0; i < 13; i++) {
      this.rounded(cedar, .032, .68, .032, .426, .42, -.36+i*.06, wood, .008, 2);
    }
    for (const y of [.05,.771]) this.rounded(cedar,.78,.065,.07,.047,y,.38,wood,.025,3);
    this.rounded(cedar,.14,.73,.052,.371,.407,.393,wood,.016,2);
    for (let i=0;i<4;i++) this.rounded(cedar,.014,.59,.01,.33+i*.027,.42,.42,trim,.004,1);

    const neon = color => new THREE.MeshBasicMaterial({color, toneMapped:false});
    this.rounded(blade,.154,.83,.78,.394,.414,0,shell,.025,2).rotation.z = .105;
    for (const side of [-1,1]) {
      const panel = this.rounded(blade,.18,.446,.055,.407,.417+side*.2,.39,accent,.015,2);
      panel.rotation.z = side*.32;
      const strip = this.rounded(blade,.016,.432,.014,.35,.417+side*.2,.426,
        neon(side === 1 ? 0xec68ff : 0x46f5ff),.006,2);
      strip.rotation.z = side*.32;
    }
    for (let i=0;i<8;i++) this.rounded(blade,.04,.04,.6,.35+i*.011,.738-i*.084,0,trim,.01,1);
    this.rounded(blade,.63,.055,.16,0,.818,-.18,shell,.02,2).rotation.z=.075;

    // Panoramic side chamber with a glass return and three illuminated intake fans.
    for (const y of [.028,.783]) this.rounded(reef,.96,.055,.83,.144,y,0,shell,.018,2);
    this.rounded(reef,.29,.73,.04,.47,.403,-.376,shell,.012,2);
    const glass = new THREE.MeshStandardMaterial({color:0x9ceaff, transparent:true, opacity:.16,
      roughness:.14, depthWrite:false, side:THREE.DoubleSide});
    this.rounded(reef,.012,.738,.795,.61,.406,0,glass,.003,1);
    this.rounded(reef,.29,.738,.012,.47,.406,.394,glass,.003,1);
    for (const [i,color] of [0x56ebff,0xc595ff,0xff8fab].entries()) {
      const fan = this.makeFan(.223,0xbdd9eb);
      fan.position.set(.47,.174+i*.231,.22);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.091,.008,8,36),neon(color));
      ring.position.z = .035;
      fan.add(ring);
      reef.add(fan);
    }
    // Separate outer panels leave the service opening and all sockets accessible.
    for (let i = 0; i < 9; i++) {
      this.rounded(classic, .027, .61, .045, -.354, .4, -.3+i*.073, accent, .009, 2);
    }
    this.rounded(classic, .24, .065, .035, -.13, .724, .397, shell, .009, 2);
    for (const x of [-.24,.24]) {
      this.rounded(airflow, .065, .08, .54, x, .805, -.07, shell, .025, 2);
      this.rounded(airflow, .034, .23, .046, x, .14, .403, accent, .009, 2).rotation.z = Math.sign(x)*-.55;
    }
    for (const [i, color] of [0x65ffec, 0xa987ff, 0xff89bd].entries()) {
      const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
      const fan = this.makeFan(.226, 0xe8efff);
      fan.rotation.x = -Math.PI/2;
      fan.position.set(0, .809, -.26 + i*.243);
      aurora.add(fan);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.09,.008,8,36), glow);
      rim.position.z = .03;
      fan.add(rim);
      this.rounded(aurora, .19, .013, .015, (i-1)*.196, .76, .399, glow, .005, 2);
    }
    for (const x of [-.31,.31]) {
      this.rounded(aurora, .067, .86, .071, x, .426, .36, shell, .025, 3);
      this.rounded(aurora, .014, .76, .012, x, .435, .397, glowForRail(), .005, 2);
    }
    function glowForRail() {
      return new THREE.MeshBasicMaterial({ color: 0x7affec, toneMapped: false });
    }
    // feet
    [[-0.25, -0.3], [0.25, -0.3], [-0.25, 0.3], [0.25, 0.3]].forEach(([x, z]) => {
      this.cylinder(g, 0.035, 0.045, 0.025, x, -0.035, z, this.mat(HW.rubber, { roughness: 0.9 }), 10);
    });
    // base + back + left + top rails
    this.rounded(g, 0.66, 0.045, 0.8, 0, 0.02, 0, shell, 0.025, 2);
    this.rounded(g, 0.66, 0.76, 0.035, 0, 0.4, -0.39, shell, 0.02, 2);
    this.rounded(g, 0.035, 0.76, 0.8, -0.32, 0.4, 0, shell, 0.02, 2);
    this.rounded(g, 0.66, 0.035, 0.38, 0, 0.77, -0.2, shell, 0.02, 2);
    this.rounded(g, 0.66, 0.035, 0.06, 0, 0.77, 0.36, shell, 0.02, 2);
    // front pillars and rails
    this.rounded(g, 0.045, 0.78, 0.045, -0.31, 0.4, 0.36, accent, 0.015, 2);
    this.rounded(g, 0.045, 0.78, 0.045, 0.31, 0.4, 0.36, accent, 0.015, 2);
    this.rounded(g, 0.62, 0.055, 0.06, 0, 0.045, 0.36, trim, 0.02, 2);
    this.rounded(g, 0.66, 0.035, 0.06, 0, 0.67, 0.36, shell, 0.015, 2);

    // interior back panel light liner
    this.rounded(g, 0.56, 0.62, 0.012, 0, 0.41, -0.365, inner, 0.015, 2);
    // left side subtle emboss/vent
    for (let i = 0; i < 5; i += 1) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.26), this.mat(HW.gunmetal, { roughness: 0.72 }));
      slot.position.set(-0.342, 0.23 + i * 0.055, 0.0);
      g.add(slot);
    }
    // top vents
    for (let i = 0; i < 7; i += 1) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.008, 0.022), this.mat(0x101214, { roughness: 0.8 }));
      vent.position.set(0, 0.79, -0.33 + i * 0.045);
      g.add(vent);
    }
    // power button + tiny LEDs
    this.powerButton = this.cylinder(g, 0.025, 0.025, 0.015, 0.24, 0.785, 0.31, this.mat(HW.steel, { roughness: 0.35, metalness: 0.6 }), 16);
    this.powerButton.rotation.x = Math.PI / 2;
    this.addPickable(this.powerButton, 'cable');
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x9ce8cb, toneMapped: false });
    this.caseLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), ledMat);
    this.caseLed.position.set(0.16, 0.704, 0.365);
    g.add(this.caseLed);
    // decorative front trim
    this.rounded(g, 0.55, 0.04, 0.05, 0, 0.74, 0.365, trim, 0.015, 2);
    // RGB underglow strip: high-end tier only
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x5f9dff, toneMapped: false, transparent: true, opacity: 0.75 });
    this.caseStrip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.012), glowMat);
    this.caseStrip.position.set(0, 0.035, 0.395);
    this.caseStrip.visible = false;
    g.add(this.caseStrip);
    const underLight = new THREE.PointLight(0x5f9dff, 0.8, 1.0, 2);
    underLight.position.set(0, -0.03, 0.32);
    underLight.intensity = 0;
    g.add(underLight);
    this.caseUnderLight = underLight;

    // rubber cable grommets (right / top / bottom openings)
    const rubber = this.mat(HW.rubber, { roughness: 0.88 });
    [['grommetRight', 0.21, 0.32], ['grommetTop', -0.2, 0.51], ['grommetBottom', -0.2, 0.38]]
      .forEach(([key, x, y]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.009, 7, 18), rubber);
        ring.position.set(x, y, -0.368);
        g.add(ring);
        this[key] = ring;
        this.addPickable(ring, 'cable');
      });

    // rear exhaust fan
    const rearFan = this.makeFan(0.17, HW.fanFrame);
    rearFan.position.set(0.0, 0.58, -0.373);
    rearFan.rotation.y = Math.PI;
    g.add(rearFan);
    this.rearFan = rearFan;

    this.buildMotherboard(g);
  }

  buildMotherboard(caseGroup) {
    const mobo = new THREE.Group();
    mobo.position.set(MOBO.x - CASE_ORIGIN.x, MOBO.y - CASE_ORIGIN.y, MOBO.z - CASE_ORIGIN.z);
    caseGroup.add(mobo);
    this.moboGroup = mobo;
    const boardMat = this.mat(HW.pcbGreen, { roughness: 0.72, metalness: 0.06 });
    this.rounded(mobo, 0.54, 0.56, 0.022, 0, 0, 0, boardMat, 0.015, 2);
    // gold traces
    const traceMat = new THREE.MeshBasicMaterial({ color: 0x8f7b45, toneMapped: false });
    for (let i = 0; i < 7; i += 1) {
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.012 + (i % 3) * 0.05, 0.003, 0.002), traceMat);
      trace.position.set(-0.2 + i * 0.05, -0.17 + (i % 2) * 0.025, 0.013);
      mobo.add(trace);
    }
    for (let i = 0; i < 5; i += 1) {
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.09, 0.002), traceMat);
      trace.position.set(0.18 + i * 0.012, -0.06, 0.013);
      mobo.add(trace);
    }
    // CPU socket hardware
    const socketMat = this.mat(0x24272a, { roughness: 0.34, metalness: 0.55 });
    this.socketPlate = this.rounded(mobo, 0.14, 0.14, 0.025, 0.02, 0.115, 0.025, socketMat, 0.008, 2);
    this.socketInner = this.rounded(mobo, 0.12, 0.12, 0.014, 0.02, 0.115, 0.045, this.mat(0xaab2b6, { roughness: 0.3, metalness: 0.7 }), 0.005, 2);
    // retention latch
    const pivot = new THREE.Group();
    pivot.position.set(-0.06, 0.115, 0.05);
    const latchMat = this.mat(HW.steel, { metalness: 0.7, roughness: 0.24 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.012), latchMat);
    bar.position.x = 0.09;
    pivot.add(bar);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), latchMat);
    handle.position.set(0, -0.02, 0);
    pivot.add(handle);
    mobo.add(pivot);
    this.cpuLatch = pivot;
    // VRM heatsinks: brushed aluminium
    this.rounded(mobo, 0.16, 0.035, 0.025, -0.17, 0.2, 0.025, this.mat(HW.brushed, { roughness: 0.3, metalness: 0.65 }), 0.008, 2);
    this.rounded(mobo, 0.035, 0.12, 0.026, 0.18, 0.18, 0.025, this.mat(HW.brushed, { roughness: 0.3, metalness: 0.65 }), 0.008, 2);
    // RAM slots
    const slotMat = this.mat(HW.slot, { roughness: 0.58, metalness: 0.2 });
    this.ramSlotMeshes = [];
    for (let i = 0; i < 2; i += 1) {
      const slotX = 0.17 + i * 0.038;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.25, 0.018), slotMat);
      slot.position.set(slotX, 0.02, 0.055);
      mobo.add(slot);
      this.ramSlotMeshes.push(slot);
      const clipTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.018), this.mat(0x141618, { roughness: 0.55 }));
      clipTop.position.set(slotX, 0.15, 0.055);
      mobo.add(clipTop);
      const clipBottom = clipTop.clone();
      clipBottom.position.y = -0.11;
      mobo.add(clipBottom);
    }
    // PCIe slots. Top slot y matches the GPU install height so the card seats flush.
    for (let i = 0; i < 2; i += 1) {
      const pcie = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.018, 0.02), slotMat);
      pcie.position.set(-0.01, -0.13 - i * 0.07, 0.06);
      mobo.add(pcie);
      if (i === 0) this.pcieSlot = pcie;
    }
    // ATX 24-pin header (right side)
    this.mobo24Pin = this.rounded(mobo, 0.03, 0.13, 0.032, 0.245, 0.02, 0.032, socketMat, 0.006, 2);
    this.addPickable(this.mobo24Pin, 'cable');
    // 8-pin EPS CPU header (top-left corner)
    this.cpu8Pin = this.rounded(mobo, 0.1, 0.032, 0.032, -0.18, 0.245, 0.032, socketMat, 0.006, 2);
    this.addPickable(this.cpu8Pin, 'cable');
    // front panel pin block (bottom edge)
    this.frontPanelPins = this.rounded(mobo, 0.09, 0.022, 0.03, -0.16, -0.255, 0.032,
      this.mat(0x141618, { roughness: 0.5 }), 0.004, 1);
    this.addPickable(this.frontPanelPins, 'cable');
    // chipset heat sink
    this.rounded(mobo, 0.15, 0.12, 0.025, -0.16, -0.16, 0.03, this.mat(HW.gunmetal, { roughness: 0.4, metalness: 0.5 }), 0.012, 2);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.004), new THREE.MeshBasicMaterial({ color: 0xc8ced2 }));
    emblem.position.set(-0.16, -0.16, 0.045);
    mobo.add(emblem);
    // capacitors along top
    for (let i = 0; i < 5; i += 1) {
      const cap = this.cylinder(mobo, 0.014, 0.014, 0.03, -0.23 + i * 0.055, -0.05, 0.025, this.mat(0x171a1c, { roughness: 0.45, metalness: 0.3 }), 8);
      cap.rotation.x = Math.PI / 2;
    }
    // IO shield
    this.rounded(mobo, 0.035, 0.16, 0.04, -0.26, 0.07, 0.03, this.mat(HW.brushed, { roughness: 0.35, metalness: 0.65 }), 0.006, 2);
    // M.2 NVMe with finned heatsink
    this.rounded(mobo, 0.16, 0.045, 0.008, -0.1, -0.27, 0.018, this.mat(0x101214, { roughness: 0.6 }), 0.003, 1);
    const m2Heatsink = this.rounded(mobo, 0.15, 0.052, 0.022, -0.1, -0.27, 0.034,
      this.mat(HW.brushed, { roughness: 0.3, metalness: 0.62 }), 0.006, 2);
    m2Heatsink.castShadow = true;
    for (let i = 0; i < 6; i += 1) {
      this.rounded(mobo, 0.012, 0.038, 0.026, -0.16 + i * 0.024, -0.27, 0.035,
        this.mat(HW.steelDark, { roughness: 0.35, metalness: 0.55 }), 0.002, 1);
    }
    const m2Glow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x4d7a6a, toneMapped: false }));
    m2Glow.position.set(-0.1, -0.298, 0.048);
    mobo.add(m2Glow);
    // standoffs
    for (let i = 0; i < 4; i += 1) {
      this.cylinder(caseGroup, 0.012, 0.012, 0.018, (i % 2 ? 0.2 : -0.2), 0.36 + (i > 1 ? 0.26 : 0), -0.34, this.mat(HW.steel, { metalness: 0.55, roughness: 0.35 }), 8).rotation.x = Math.PI / 2;
    }
    // paste patch on installed CPU socket (for repair)
    const pasteGeo = new THREE.CircleGeometry(0.032, 18);
    this.pastePatch = new THREE.Mesh(pasteGeo, this.mat(0x8d8577, { roughness: 0.94 }));
    this.pastePatch.position.set(0.02, 0.115, 0.058);
    this.pastePatch.visible = false;
    mobo.add(this.pastePatch);
    this.pastePatchLocal = new THREE.Vector3(0.02, 0.115, 0.058);
  }

  /* ---------------- hardware ---------------- */
  buildParts() {
    this.parts = {};
    this.parts.cpu = this.buildCpu();
    this.parts.cooler = this.buildCooler();
    this.parts.ram = this.buildRam();
    this.parts.gpu = this.buildGpu();
    this.parts.psu = this.buildPsu();
    this.parts.cables = this.buildCables();
    this.parts.looseCable = this.buildLooseCable();
    this.parts.dust = this.buildDust();
    this.applyHardwareTier('mid');
  }

  buildCpu() {
    const group = new THREE.Group();
    group.position.copy(TRAY.cpu);
    group.rotation.x = -0.18;
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'cpu');
    this.cpuVariants = {};

    const buildVariant = (tier) => {
      const v = new THREE.Group();
      group.add(v);
      const high = tier === 'high';
      const mid = tier === 'mid';
      const w = high ? 0.092 : mid ? 0.082 : 0.078;
      const h = high ? 0.074 : mid ? 0.082 : 0.076;
      const pcb = this.rounded(v, w, h, 0.014, 0, 0, 0,
        this.mat(high ? HW.pcbBlack : HW.pcbGreen, { roughness: 0.68, metalness: 0.08 }), 0.004, 1);
      pcb.castShadow = true;
      // Bare green PCB edges with a gold contact ring.
      const ring = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.88, 0.003),
        this.mat(HW.gold, { metalness: 0.7, roughness: 0.3 }));
      ring.position.z = 0.008;
      v.add(ring);
      const ihsW = high ? 0.066 : mid ? 0.062 : 0.052;
      const ihsH = high ? 0.05 : mid ? 0.058 : 0.046;
      this.rounded(v, ihsW, ihsH, 0.012, 0, 0, 0.014,
        this.mat(high ? 0x9ba1a5 : mid ? 0xb7bcc0 : 0xc3c7ca, { metalness: 0.72, roughness: 0.28 }), 0.003, 2);
      // IHS top plate, with tier-specific shape cues.
      this.rounded(v, ihsW * 0.82, ihsH * 0.86, 0.003, 0, 0, 0.022,
        this.mat(high ? 0xc3c8cb : 0xd8dcde, { metalness: 0.68, roughness: 0.24 }), 0.002, 2);
      if (high) {
        // Alder Lake style notched corners.
        [-1, 1].forEach((sx) => {
          const notch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.002), this.mat(HW.pcbBlack, { roughness: 0.6 }));
          notch.position.set(sx * ihsW * 0.35, ihsH * 0.48, 0.024);
          v.add(notch);
        });
      }
      if (mid) {
        // AM4 style rectangular heat spreader with a tiny gold triangle.
        const tri = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.006, 3), this.mat(HW.gold, { metalness: 0.7, roughness: 0.3 }));
        tri.rotation.x = Math.PI / 2;
        tri.position.set(-ihsW * 0.3, -ihsH * 0.3, 0.025);
        v.add(tri);
      }
      // Laser-etched spec marks.
      for (let i = 0; i < 3; i += 1) {
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.012 + (i % 2) * 0.014, 0.0022, 0.0015),
          new THREE.MeshBasicMaterial({ color: high ? 0x7f878c : 0x6e7478 }));
        mark.position.set(-0.008, -0.012 + i * 0.008, 0.025);
        v.add(mark);
      }
      v.userData.tier = tier;
      return v;
    };

    this.cpuVariants.budget = buildVariant('budget');
    this.cpuVariants.mid = buildVariant('mid');
    this.cpuVariants.high = buildVariant('high');
    const frost = this.cpuVariants.frost = buildVariant('frost');
    for (const x of [-.03,.03]) {
      this.rounded(frost,.011,.055,.012,x,0,.017,this.mat(0x9adfff),.003,2);
    }
    Object.values(this.cpuVariants).forEach((v) => { v.visible = false; });
    this.cpuVariants.mid.visible = true;
    return group;
  }

  buildCooler() {
    const group = new THREE.Group();
    group.position.copy(TRAY.cooler);
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'cooler');

    // 1) Budget: round low-profile stock cooler with radial extruded fins + circular fan.
    const stock = new THREE.Group();
    group.add(stock);
    this.coolerStock = stock;
    const stockMetal = this.mat(HW.steel, { metalness: 0.55, roughness: 0.38 });
    const stockBase = this.cylinder(stock, 0.11, 0.11, 0.02, 0, 0.012, 0, stockMetal, 28);
    stockBase.castShadow = true;
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.048, 0.062), stockMetal);
      fin.position.set(Math.cos(a) * 0.074, 0.046, Math.sin(a) * 0.074);
      fin.rotation.y = -a;
      fin.castShadow = true;
      stock.add(fin);
    }
    const stockShroudMat = this.mat(HW.softBlack, { roughness: 0.55, metalness: 0.16 });
    const stockRing = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.013, 10, 30), stockShroudMat);
    stockRing.rotation.x = Math.PI / 2;
    stockRing.position.y = 0.077;
    stock.add(stockRing);
    const stockHub = this.cylinder(stock, 0.03, 0.03, 0.016, 0, 0.081, 0, stockShroudMat, 16);
    stockHub.castShadow = true;
    this.cylinder(stock, 0.018, 0.024, 0.06, 0, 0.05, 0, stockMetal, 12);
    const stockFan = new THREE.Group();
    const stockRotor = new THREE.Group();
    stockRotor.rotation.x = -Math.PI / 2;
    stockRotor.position.y = 0.081;
    const stockBladeMat = this.mat(HW.fanBlade, { roughness: 0.58, metalness: 0.08 });
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.004), stockBladeMat);
      blade.position.set(Math.cos(a) * 0.043, Math.sin(a) * 0.043, 0.006);
      blade.rotation.z = a;
      stockRotor.add(blade);
    }
    const stockFanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 14), stockMetal);
    stockFanHub.rotation.x = Math.PI / 2;
    stockFanHub.position.z = 0.006;
    stockRotor.add(stockFanHub);
    stockFan.add(stockRotor);
    stockFan.userData.rotor = stockRotor;
    stockFan.userData.speed = 0;
    stock.add(stockFan);
    this.coolerStockFan = stockFan;
    this.fanRotors.push(stockFan);
    stock.visible = false;

    // 2) Mid: tall finned tower heatsink with dual copper heatpipes + 120mm side fan.
    const tower = new THREE.Group();
    group.add(tower);
    this.coolerTower = tower;
    const towerBaseMat = this.mat(HW.steel, { metalness: 0.62, roughness: 0.3 });
    this.rounded(tower, 0.17, 0.025, 0.12, 0, 0.01, 0, towerBaseMat, 0.008, 2);
    const pipeMat = this.mat(HW.copper, { metalness: 0.72, roughness: 0.24 });
    [-0.042, 0.042].forEach((x) => {
      const pipe = this.cylinder(tower, 0.012, 0.012, 0.245, x, 0.145, -0.01, pipeMat, 10);
      pipe.castShadow = true;
    });
    const finMat = this.mat(HW.brushed, { metalness: 0.55, roughness: 0.32 });
    for (let i = 0; i < 17; i += 1) {
      this.rounded(tower, 0.25, 0.008, 0.16, 0, 0.055 + i * 0.013, 0, finMat, 0.0025, 1);
    }
    const towerShroud = this.mat(HW.softBlack, { roughness: 0.6, metalness: 0.18 });
    // Top cap sits flush on the top fin stack.
    this.rounded(tower, 0.27, 0.018, 0.17, 0, 0.276, 0, towerShroud, 0.006, 2);
    // Fan frame back touches the front face of the fin stack (z = 0.08).
    const towerFan = this.makeFan(0.17, HW.fanFrame);
    towerFan.position.set(0, 0.16, 0.091);
    tower.add(towerFan);
    this.coolerTowerFan = towerFan;
    const frost = this.coolerFrost = new THREE.Group();
    group.add(frost);
    const ice = this.mat(0xe1f5ff, {metalness:.36});
    this.rounded(frost,.22,.043,.16,0,.02,0,towerBaseMat,.008,2);
    for (const x of [-.072,.072]) {
      this.cylinder(frost,.014,.014,.24,x,.13,0,pipeMat,10);
      for (let i=0;i<10;i++) this.rounded(frost,.127,.012,.14,x,.065+.02*i,0,ice,.004,1);
      const fan = this.makeFan(.124,0x8dd9ef);
      fan.position.set(x,.164,.083);
      frost.add(fan);
    }

    // 3) High: AIO with pump block flush on CPU, curved sleeved tubes, top radiator + 3 fans.
    const aio = new THREE.Group();
    group.add(aio);
    this.coolerAIO = aio;
    const pumpMat = this.mat(HW.softBlack, { roughness: 0.48, metalness: 0.24 });
    const pump = this.cylinder(aio, 0.065, 0.065, 0.06, 0, 0, -0.018, pumpMat, 24);
    pump.rotation.x = Math.PI / 2;
    pump.castShadow = true;
    const pumpFace = this.cylinder(aio, 0.048, 0.048, 0.01, 0, 0, 0.014, this.mat(0x1b1e21, { roughness: 0.3, emissive: 0x5b3a8c, emissiveIntensity: 0.45 }), 24);
    pumpFace.rotation.x = Math.PI / 2;
    const pumpRing = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.006, 8, 32), new THREE.MeshBasicMaterial({ color: 0xb98cff, toneMapped: false }));
    pumpRing.position.set(0, 0, 0.02);
    aio.add(pumpRing);
    this.aioPump = pumpRing;
    // 360mm radiator mounted in the case roof.
    const radiatorMat = this.mat(HW.gunmetal, { roughness: 0.42, metalness: 0.42 });
    this.rounded(aio, 0.56, 0.045, 0.14, 0, 0.29, -0.03, radiatorMat, 0.012, 2);
    for (let i = 0; i < 13; i += 1) {
      this.rounded(aio, 0.006, 0.03, 0.012, -0.24 + i * 0.04, 0.29, 0.041,
        this.mat(HW.steelDark, { roughness: 0.45, metalness: 0.42 }), 0.0015, 1);
    }
    for (let i = 0; i < 3; i += 1) {
      const fin = this.makeFan(0.12, HW.fanFrame);
      fin.rotation.x = Math.PI / 2;
      fin.position.set(-0.18 + i * 0.18, 0.322, -0.03);
      aio.add(fin);
    }
    // Black sleeved soft tubes: start inside pump housing, end inside radiator.
    const tubeMat = this.mat(0x16191b, { roughness: 0.72, metalness: 0.08 });
    for (let i = 0; i < 2; i += 1) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.036 + i * 0.072, 0.046, -0.006),
        new THREE.Vector3(-0.11 + i * 0.062, 0.125, 0.05),
        new THREE.Vector3(-0.17 + i * 0.075, 0.225, 0.02),
        new THREE.Vector3(-0.2 + i * 0.045, 0.285, -0.02),
      ], false, 'catmullrom', 0.4);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.016, 7, false), tubeMat);
      tube.castShadow = true;
      aio.add(tube);
    }
    aio.visible = false;
    return group;
  }

  buildRam() {
    const group = new THREE.Group();
    group.position.copy(TRAY.ram);
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'ram');
    this.ramSticks = [];
    this.ramVariants = {};

    const buildKit = (tier) => {
      const kit = new THREE.Group();
      group.add(kit);
      for (let i = 0; i < 2; i += 1) {
        const stick = new THREE.Group();
        stick.position.x = i * 0.038;
        const bare = tier === 'budget';
        const pcbMat = this.mat(bare ? 0x2c6b4c : HW.pcbBlack, { roughness: bare ? 0.7 : 0.6, metalness: 0.06 });
        const pcb = this.rounded(stick, 0.012, 0.225, 0.038, 0, 0, 0, pcbMat, 0.003, 1);
        pcb.castShadow = true;

        if (bare) {
          // Bare flat green PCB: exposed memory ICs and no heatspreader.
          const chipMat = this.mat(0x14171a, { roughness: 0.52, metalness: 0.08 });
          for (let c = 0; c < 4; c += 1) {
            [-1, 1].forEach((side) => {
              const chip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.004), chipMat);
              chip.position.set(0, -0.06 + c * 0.042, side * 0.020);
              stick.add(chip);
            });
          }
          const spd = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.014, 0.003), this.mat(0xd7d2c2, { roughness: 0.8 }));
          spd.position.set(0, 0.078, 0.020);
          stick.add(spd);
        } else if (tier === 'frost') {
          this.rounded(stick,.028,.192,.042,0,.008,0,this.mat(0xd9efff),.004,2);
          for (let k=0;k<6;k++) {
            this.rounded(stick,.03,.015,.014,0,-.057+k*.028,.023,this.mat(0x328fb7),.003,1);
          }
        } else if (tier === 'mid') {
          // Angled brushed-aluminium heatsink with chevron ridges and slanted cap.
          const heatMat = this.mat(HW.brushed, { roughness: 0.3, metalness: 0.62 });
          const heat = this.rounded(stick, 0.026, 0.165, 0.044, 0, 0.02, 0.004, heatMat, 0.004, 2);
          heat.castShadow = true;
          const cap = this.rounded(stick, 0.03, 0.024, 0.046, 0, 0.106, 0.003, heatMat, 0.004, 2);
          cap.rotation.z = 0.32;
          cap.castShadow = true;
          for (let row = 0; row < 3; row += 1) {
            const y = 0.06 - row * 0.036;
            [-1, 1].forEach((side) => {
              const rib = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.005, 0.006),
                this.mat(HW.steelDark, { metalness: 0.6, roughness: 0.32 }));
              rib.position.set(side * 0.006, y, 0.027);
              rib.rotation.z = -side * 0.55;
              stick.add(rib);
            });
          }
        } else {
          // Tall finned gunmetal heatsink + glowing RGB diffuser and top light bar.
          const coreMat = this.mat(HW.gunmetal, { roughness: 0.38, metalness: 0.5 });
          const core = this.rounded(stick, 0.028, 0.21, 0.044, 0, 0, 0, coreMat, 0.004, 2);
          core.castShadow = true;
          const finMat = this.mat(HW.steelDark, { roughness: 0.32, metalness: 0.62 });
          for (let f = 0; f < 11; f += 1) {
            const fin = this.rounded(stick, 0.036, 0.008, 0.058, 0, -0.095 + f * 0.019, 0, finMat, 0.002, 1);
            fin.castShadow = true;
          }
          const glowColor = i % 2 ? 0xb98cff : 0x6ee7d4;
          const glowMat = new THREE.MeshBasicMaterial({ color: glowColor, toneMapped: false });
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.058), glowMat);
          topBar.position.set(0, 0.111, 0);
          stick.add(topBar);
          const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.006), glowMat);
          diffuser.position.set(0, 0, 0.031);
          stick.add(diffuser);
        }

        const gold = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.04), this.mat(HW.gold, { metalness: 0.7, roughness: 0.25 }));
        gold.position.set(0, -0.126, 0.004);
        stick.add(gold);
        const tab = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.048), this.mat(HW.black, { roughness: 0.55 }));
        tab.position.set(0, 0.11, 0.004);
        stick.add(tab);
        kit.add(stick);
      }
      kit.userData.tier = tier;
      return kit;
    };

    this.ramVariants.budget = buildKit('budget');
    this.ramVariants.mid = buildKit('mid');
    this.ramVariants.high = buildKit('high');
    this.ramVariants.frost = buildKit('frost');
    this.ramVariants.budget.visible = false;
    this.ramVariants.high.visible = false;
    // keep the fix-ram animation targeting the visible kit's sticks
    this.ramSticks = this.ramVariants.mid.children.slice();
    return group;
  }

  buildGpu() {
    const group = new THREE.Group();
    group.position.copy(TRAY.gpu);
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'gpu');
    this.gpuVariants = {};
    this.gpuFans = [];

    const portMat = this.mat(0x3d4744, { roughness: 0.55, metalness: 0.2 });
    const buildVariant = (tier, length, fanCount) => {
      const v = new THREE.Group();
      group.add(v);
      const shroudColor = tier === 'frost' ? 0xf3fbff : tier === 'high' ? 0x1c2023 : tier === 'mid' ? 0x262a2e : 0x33383c;
      this.rounded(v, length, 0.05, 0.24, 0, 0, 0, this.mat(shroudColor, { roughness: 0.5, metalness: 0.32 }), 0.014, 2);
      this.rounded(v, length - 0.02, 0.032, 0.215, 0, 0.034, 0.004, this.mat(HW.gunmetal, { roughness: 0.56, metalness: 0.24 }), 0.012, 2);
      // tier accents: budget = flat, mid = twin fins, high = angular RGB fins
      if (tier !== 'budget') {
        [-length / 2 + 0.04, length / 2 - 0.04].forEach((x, i) => {
          const fin = this.rounded(v, 0.05, 0.055, 0.19, x, 0.012, 0.015,
            this.mat(tier === 'high' ? HW.brushed : 0x6b747a, { roughness: 0.34, metalness: 0.55 }), 0.006, 2);
          fin.rotation.z = tier === 'high' ? (i ? -0.22 : 0.22) : 0;
        });
      }
      this.rounded(v, length + 0.02, 0.016, 0.25, 0, -0.031, 0.002, this.mat(tier === 'high' ? 0x202529 : 0x181b1e, { roughness: 0.56, metalness: 0.46 }), 0.012, 2);
      if (tier === 'high') {
        // Ventilated backplate: dark cutout slots across the exposed underside.
        const ventMat = new THREE.MeshBasicMaterial({ color: 0x07090a });
        for (let i = 0; i < 7; i += 1) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.003, 0.15), ventMat);
          vent.position.set(-length / 2 + 0.1 + i * 0.06, -0.0395, 0.002);
          v.add(vent);
        }
      }
      const spacing = length / (fanCount + 0.4);
      const startX = -((fanCount - 1) * spacing) / 2;
      for (let i = 0; i < fanCount; i += 1) {
        const fan = this.makeFan(fanCount === 1 ? 0.15 : fanCount === 2 ? 0.13 : 0.125, HW.fanFrame);
        fan.rotation.x = -Math.PI / 2;
        fan.position.set(startX + i * spacing, 0.054, 0.012);
        if (tier === 'frost') {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(.058,.006,8,8),this.mat(0x73d8ff));
          rim.position.z = .033;
          fan.add(rim);
        }
        v.add(fan);
        this.gpuFans.push(fan);
      }
      if (tier === 'high') {
        const rgbMat = new THREE.MeshBasicMaterial({ color: 0xb98cff, toneMapped: false });
        const rgb = new THREE.Mesh(new THREE.BoxGeometry(length - 0.1, 0.008, 0.006), rgbMat);
        rgb.position.set(0, 0.038, 0.119);
        v.add(rgb);
        this.gpuRgb = rgb;
        // Subtle glowing RGB edge along the bottom lip of the shroud.
        const rgbEdge = new THREE.Mesh(new THREE.BoxGeometry(length - 0.02, 0.005, 0.005), rgbMat.clone());
        rgbEdge.position.set(0, -0.019, 0.126);
        v.add(rgbEdge);
        this.gpuRgbEdge = rgbEdge;
      }
      const bracketX = -length / 2 - 0.012;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.012), this.mat(HW.steel, { metalness: 0.62, roughness: 0.3 }));
      bracket.position.set(bracketX, -0.055, 0.02);
      v.add(bracket);
      // display ports sit flush on the bracket face, not floating under the shroud
      for (let i = 0; i < 4; i += 1) {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.02), portMat);
        port.position.set(bracketX - 0.013, -0.095 + i * 0.024, 0.02);
        v.add(port);
      }
      // top-mounted PCIe power connector, follows the card length
      const powerPort = this.rounded(v, 0.07, 0.032, 0.03, length * 0.3, 0.02, 0.088,
        this.mat(0x3f5a54, { roughness: 0.45 }), 0.006, 2);
      this.addPickable(powerPort, 'cable');
      v.userData.powerPort = powerPort;
      v.userData.tier = tier;
      return v;
    };

    this.gpuVariants.budget = buildVariant('budget', 0.32, 1);
    this.gpuVariants.mid = buildVariant('mid', 0.44, 2);
    this.gpuVariants.high = buildVariant('high', 0.54, 3);
    this.gpuVariants.frost = buildVariant('frost', .39, 2);
    this.gpuPowerPort = this.gpuVariants.mid.userData.powerPort;
    return group;
  }

  buildPsu() {
    const group = new THREE.Group();
    group.position.copy(TRAY.psu);
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'psu');
    this.psuVariants = {};
    this.psuPorts = [];
    this.psuFans = [];

    const buildVariant = ({ tier, modular, capacity, cert }) => {
      const v = new THREE.Group();
      group.add(v);
      const high = tier === 'high';
      const bodyColor = tier === 'frost' ? 0xe5f6ff : high ? 0x22262a : tier === 'mid' ? 0x2b3033 : 0x7a8287;
      if (tier === 'frost') {
        for (const x of [-.124,.124]) {
          for (let i=0;i<5;i++) this.rounded(v,.054,.009,.013,x,.082,-.08+i*.04,this.mat(0x308eb5),.003,1);
        }
      }
      const grilleColor = high ? 0x0f1113 : 0x1a1d20;
      // Budget is plain matte steel; premium units use a darker coated finish.
      this.rounded(v, 0.35, 0.16, 0.27, 0, 0, 0,
        modular
          ? this.mat(bodyColor, { roughness: 0.42, metalness: 0.42 })
          : this.mat(bodyColor, { roughness: 0.88, metalness: 0.18 }), 0.018, 2);
      this.rounded(v, 0.33, 0.12, 0.24, 0, 0.017, 0.005,
        this.mat(grilleColor, { roughness: 0.62, metalness: 0.24 }), 0.016, 2);
      // wire fan grille with a visible dark fan behind it
      const grill = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 26),
        this.mat(HW.steelDark, { metalness: 0.55, roughness: 0.4 }));
      grill.rotation.x = Math.PI / 2.1;
      grill.position.y = 0.083;
      v.add(grill);
      for (let i = 0; i < 4; i += 1) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.003, 0.003),
          this.mat(HW.steelDark, { metalness: 0.55, roughness: 0.4 }));
        bar.position.set(0, 0.084, 0);
        bar.rotation.y = (i / 4) * Math.PI;
        v.add(bar);
      }
      const fan = this.makeFan(0.11, HW.fanFrame);
      fan.rotation.x = -Math.PI / 2;
      fan.position.y = 0.075;
      v.add(fan);
      this.psuFans.push(fan);
      this.psuFan = fan;
      const ports = [];
      if (modular) {
        // labeled modular port array with recessed sockets flush on the front face
        const label = this.makeTextSprite('MODULAR', '#f2c94c', '#15181a');
        label.scale.set(0.11, 0.028, 1);
        label.position.set(-0.09, 0.045, 0.139);
        v.add(label);
        const bezelMat = this.mat(0x3a4045, { roughness: 0.5, metalness: 0.35 });
        const cavityMat = this.mat(HW.black, { roughness: 0.7, metalness: 0.12 });
        for (let i = 0; i < 6; i += 1) {
          const px = -0.13 + i * 0.052;
          const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.056, 0.008), bezelMat);
          bezel.position.set(px, -0.015, 0.135);
          v.add(bezel);
          // Socket cavity sits slightly deeper than the bezel so it reads recessed.
          const port = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.043, 0.01), cavityMat);
          port.position.set(px, -0.015, 0.132);
          port.castShadow = true;
          v.add(port);
          ports.push(port);
          const decal = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.002),
            new THREE.MeshBasicMaterial({ color: i < 2 ? 0xd8b24a : i < 4 ? 0x9aa3a9 : 0x6f787e }));
          decal.position.set(px, -0.048, 0.137);
          v.add(decal);
        }
        // Braided black cable bundles running from the first two sockets under the housing.
        const braidMat = this.mat(0x141719, { roughness: 0.92, metalness: 0.05 });
        [-0.13, -0.078].forEach((px) => {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(px, -0.015, 0.132),
            new THREE.Vector3(px, -0.015, 0.168),
            new THREE.Vector3(px, -0.05, 0.176),
            new THREE.Vector3(px, -0.078, 0.15),
            new THREE.Vector3(px, -0.08, 0.07),
            new THREE.Vector3(px, -0.08, -0.06),
          ], false, 'catmullrom', 0.35);
          const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.014, 7, false), braidMat);
          cable.castShadow = true;
          v.add(cable);
        });
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.01, 0.004),
          new THREE.MeshBasicMaterial({ color: high ? 0xc9a227 : 0x6f787e }));
        accent.position.set(0, 0.062, 0.139);
        v.add(accent);
      } else {
        // Non-modular: captive black cable bundle exits the steel box.
        for (let i = 0; i < 6; i += 1) {
          const exit = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.012),
            this.mat(HW.black, { roughness: 0.85 }));
          exit.position.set(-0.13 + i * 0.052, -0.015, 0.14);
          v.add(exit);
          ports.push(exit);
        }
        for (let i = 0; i < 3; i += 1) {
          const cable = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14, Math.PI * 1.2),
            this.mat(0x1b1e20, { roughness: 0.9 }));
          cable.position.set(-0.1 + i * 0.045, -0.03, 0.145);
          cable.rotation.y = Math.PI / 2;
          v.add(cable);
        }
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshBasicMaterial({ color: 0x74dbc1 }));
      led.position.set(0.145, 0.03, 0.14);
      v.add(led);
      this.psuLed = led;
      v.userData.led = led;
      // Yellow/black certification sticker, the universal PSU spec plate.
      const labelMat = this.makeTextSprite(`${cert} ${capacity}W`, '#15181a', '#f2c94c');
      labelMat.scale.set(0.21, 0.05, 1);
      labelMat.position.set(0.03, -0.075, 0.139);
      v.add(labelMat);
      const sticker = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.06, 0.002),
        this.mat(0xe9c44f, { roughness: 0.8 }));
      sticker.position.set(0.03, -0.075, 0.138);
      v.add(sticker);
      v.userData.modular = modular;
      v.userData.ports = ports;
      v.userData.tier = tier;
      v.userData.fan = fan;
      return v;
    };

    this.psuVariants.budget = buildVariant({ tier: 'budget', modular: false, capacity: 450, cert: '80+ BRONZE' });
    this.psuVariants.mid = buildVariant({ tier: 'mid', modular: true, capacity: 650, cert: '80+ BRONZE' });
    this.psuVariants.high = buildVariant({ tier: 'high', modular: true, capacity: 750, cert: '80+ GOLD' });
    this.psuVariants.frost = buildVariant({ tier:'frost', modular:true, capacity:700, cert:'80+ GOLD' });
    this.psuPorts = this.psuVariants.mid.userData.ports;
    Object.values(this.psuVariants).forEach((variant) => {
      variant.userData.ports.forEach((port, i) => { if (i < 3) this.addPickable(port, 'cable'); });
    });
    return group;
  }

  makeTextSprite(text, color = '#6b4c34', bg = '#fff5dd') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = color;
    ctx.font = '800 52px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    return new THREE.Sprite(material);
  }

  buildCables() {
    const group = new THREE.Group();
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'cable');
    const psu = INSTALL.psu;
    const worldOf = (object) => {
      const point = new THREE.Vector3();
      object.updateWorldMatrix(true, false);
      object.getWorldPosition(point);
      return point;
    };
    const portWorld = (index) => new THREE.Vector3(
      psu.x - 0.13 + index * 0.052,
      psu.y - 0.015,
      psu.z + 0.14,
    );
    const rearZ = CASE_ORIGIN.z - 0.43;
    const frontZ = MOBO.z + 0.055;
    /* Orthogonal waypoints: port, behind the tray, through the grommet, then to the socket. */
    const boardRoute = (port, grommet, dest) => {
      const g = worldOf(grommet);
      const d = worldOf(dest);
      const laneX = psu.x + 0.23;
      return [
        port,
        new THREE.Vector3(port.x, port.y + 0.07, port.z),
        new THREE.Vector3(laneX, port.y + 0.07, port.z),
        new THREE.Vector3(laneX, port.y + 0.07, rearZ),
        new THREE.Vector3(laneX, g.y, rearZ),
        new THREE.Vector3(g.x, g.y, rearZ),
        new THREE.Vector3(g.x, g.y, g.z + 0.014),
        new THREE.Vector3(g.x, g.y, frontZ),
        new THREE.Vector3(g.x, d.y, frontZ),
        new THREE.Vector3(d.x, d.y, frontZ),
        new THREE.Vector3(d.x, d.y, d.z + 0.02),
      ];
    };
    /* PCIe cable runs behind the tray then over the top of the GPU card. */
    const gpuRoute = (port, grommet) => {
      const g = worldOf(grommet);
      const d = new THREE.Vector3(
        INSTALL.gpu.x + 0.16,
        INSTALL.gpu.y + 0.02,
        INSTALL.gpu.z + 0.088,
      );
      const laneX = psu.x + 0.23;
      return [
        port,
        new THREE.Vector3(port.x, port.y + 0.07, port.z),
        new THREE.Vector3(laneX, port.y + 0.07, port.z),
        new THREE.Vector3(laneX, port.y + 0.07, rearZ),
        new THREE.Vector3(laneX, g.y, rearZ),
        new THREE.Vector3(g.x, g.y, rearZ),
        new THREE.Vector3(g.x, g.y, g.z + 0.014),
        new THREE.Vector3(g.x, 1.33, frontZ),
        new THREE.Vector3(d.x, 1.33, frontZ),
        new THREE.Vector3(d.x, 1.33, d.z),
        d,
      ];
    };
    const cableDefs = {
      atx24: {
        color: 0x171a1c, radius: 0.012,
        points: boardRoute(portWorld(0), this.grommetRight, this.mobo24Pin),
      },
      cpu8: {
        color: 0x1b1e20, radius: 0.009,
        points: boardRoute(portWorld(1), this.grommetTop, this.cpu8Pin),
      },
      pcie8: {
        color: 0x202427, radius: 0.009,
        points: gpuRoute(portWorld(2), this.grommetBottom),
      },
      front: {
        color: 0x121416, radius: 0.008,
        points: (() => {
          const start = worldOf(this.powerButton);
          const d = worldOf(this.frontPanelPins);
          const laneX = psu.x + 0.25;
          return [
            start,
            new THREE.Vector3(start.x, start.y - 0.12, start.z),
            new THREE.Vector3(start.x, 0.99, start.z),
            new THREE.Vector3(laneX, 0.99, start.z),
            new THREE.Vector3(laneX, 0.99, rearZ),
            new THREE.Vector3(d.x, 0.99, rearZ),
            new THREE.Vector3(d.x, 0.99, frontZ),
            new THREE.Vector3(d.x, d.y, frontZ),
            new THREE.Vector3(d.x, d.y, d.z + 0.02),
          ];
        })(),
      },
    };
    this.cableGroups = {};
    Object.entries(cableDefs).forEach(([key, def]) => {
      const cable = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3(def.points, false, 'catmullrom', 0.06);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, def.radius, 6, false),
        this.mat(def.color, { roughness: 0.76 }),
      );
      tube.castShadow = true;
      cable.add(tube);
      group.add(cable);
      this.cableGroups[key] = cable;
    });
    return group;
  }

  buildLooseCable() {
    const group = new THREE.Group();
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'cable');
    const start = new THREE.Vector3(CASE_ORIGIN.x + 0.14, 1.04, CASE_ORIGIN.z + 0.1);
    const curve = new THREE.CatmullRomCurve3([
      start,
      new THREE.Vector3(start.x + 0.14, 1.01, start.z + 0.18),
      new THREE.Vector3(start.x + 0.08, 0.95, start.z + 0.32),
      new THREE.Vector3(start.x - 0.03, 0.945, start.z + 0.4),
    ], false, 'catmullrom', 0.45);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.012, 7, false), this.mat(0x171a1c, { roughness: 0.8 }));
    tube.castShadow = true;
    group.add(tube);
    const plug = this.rounded(group, 0.09, 0.045, 0.035, start.x - 0.04, 0.95, start.z + 0.43, this.mat(HW.black, { roughness: 0.5 }), 0.008, 2);
    plug.rotation.y = 0.3;
    const exposed = this.rounded(group, 0.05, 0.018, 0.02, start.x - 0.008, 0.948, start.z + 0.42, this.mat(HW.gold, { metalness: 0.7, roughness: 0.25 }), 0.004, 1);
    exposed.rotation.y = 0.3;
    return group;
  }

  buildDust() {
    const group = new THREE.Group();
    group.position.set(INSTALL.cooler.x, INSTALL.cooler.y + 0.13, INSTALL.cooler.z + 0.01);
    group.visible = false;
    this.root.add(group);
    this.addPickable(group, 'dust');
    const count = Math.max(24, Math.round(240 * (this.graphics?.particles ?? 1)));
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const gpuCluster = i >= count / 2;
      positions[i * 3] = (Math.random() - 0.5) * (gpuCluster ? 0.34 : 0.3);
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.28 - (gpuCluster ? 0.24 : 0);
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xd8c6aa, size: 0.012, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, material);
    group.add(points);
    this.dustPoints = points;

    // fatter, softer puffs that read as volumetric dust
    const puffCount = Math.max(8, Math.round(70 * (this.graphics?.particles ?? 1)));
    const puffPos = new Float32Array(puffCount * 3);
    for (let i = 0; i < puffCount; i += 1) {
      const gpuCluster = i >= puffCount / 2;
      puffPos[i * 3] = (Math.random() - 0.5) * (gpuCluster ? 0.4 : 0.34);
      puffPos[i * 3 + 1] = (Math.random() - 0.5) * 0.3 - (gpuCluster ? 0.24 : 0);
      puffPos[i * 3 + 2] = (Math.random() - 0.5) * 0.24;
    }
    const puffGeo = new THREE.BufferGeometry();
    puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
    const puffMat = new THREE.PointsMaterial({
      color: 0xe5d7bd, size: 0.05, transparent: true, opacity: 0.26, depthWrite: false, sizeAttenuation: true,
    });
    const puff = new THREE.Points(puffGeo, puffMat);
    group.add(puff);
    this.dustPuff = puff;

    const clickMesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    group.add(clickMesh);
    const gpuHit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    gpuHit.position.set(0, -0.24, 0);
    group.add(gpuHit);
    this.dustClick = clickMesh;
    return group;
  }

  /* ---------------- bench monitor ---------------- */
  buildMonitor() {
    const group = new THREE.Group();
    group.position.set(-0.98, 0.92, -0.32);
    group.rotation.y = 0.31;
    this.root.add(group);
    const standMat = this.mat(PALETTE.cream, { roughness: 0.52 });
    this.rounded(group, 0.3, 0.025, 0.2, 0, 0.012, 0, standMat, 0.02, 2);
    const neck = this.cylinder(group, 0.025, 0.03, 0.2, 0, 0.12, -0.03, standMat, 12);
    neck.castShadow = true;
    this.rounded(group, 0.58, 0.37, 0.035, 0, 0.35, 0, this.mat(0xe0cfb3, { roughness: 0.45 }), 0.04, 2);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.screenCanvas = canvas;
    this.screenTexture = texture;
    const screenMat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.31), screenMat);
    screen.position.set(0, 0.35, 0.02);
    group.add(screen);
    this.monitorScreen = screen;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7edbc8 }));
    led.position.set(0.24, 0.19, 0.021);
    group.add(led);
    this.monitorLed = led;
    this.monitor = group;
  }

  setScreen(mode, detail = '') {
    if (!this.screenCanvas) return;
    const ctx = this.screenCanvas.getContext('2d');
    const w = 640;
    const h = 400;
    const palettes = {
      idle: ['#effcf6', '#bde9df', '#3c7a6e', 'SIAP RAKIT'],
      boot: ['#fff8e4', '#ffe0ab', '#8d6428', 'MEMERIKSA HARDWARE…'],
      success: ['#e8fbef', '#a5e7c1', '#2b7653', 'BOOT SUKSES! ✓'],
      fail: ['#fff0ea', '#ffc0ae', '#a04c3a', 'PERIKSA LAGI'],
      stress: ['#eef8ff', '#a8d8f2', '#2f6482', 'STRESS TEST'],
      repair: ['#fff7e0', '#f4d392', '#8a632d', 'MODE SERVIS'],
    };
    const [bgA, bgB, ink, title] = palettes[mode] || palettes.idle;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgA);
    grad.addColorStop(1, bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath();
    ctx.arc(520, 70, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.font = '800 17px "Nunito", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WARNET • COZY BENCH', 28, 38);
    ctx.fillStyle = ink;
    ctx.font = '800 31px "Baloo 2", "Nunito", sans-serif';
    ctx.fillText(title, 28, 90);
    ctx.font = '700 15px "Nunito", sans-serif';
    ctx.fillStyle = 'rgba(61, 76, 68, .8)';
    const lines = detail ? detail.split('\n') : ['Tempat servis PC paling hangat di kota.', 'Pilih alat, lalu klik komponen yang menyala.'];
    lines.slice(0, 6).forEach((line, i) => ctx.fillText(line, 28, 140 + i * 26));
    ctx.strokeStyle = 'rgba(77, 123, 108, .3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    // little progress/status blocks
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(28 + i * 22, h - 52, 13, 13);
    }
    ctx.fillStyle = mode === 'success' ? '#58bd90' : 'rgba(93, 146, 130, .6)';
    ctx.fillRect(28, h - 52, Math.min(8, 8) * 22 - 9, 13);
    ctx.fillStyle = 'rgba(84, 109, 96, .5)';
    ctx.font = '700 12px "Nunito", sans-serif';
    ctx.fillText(mode === 'stress' ? '10 detik uji beban' : 'Meja rakit 3D • WARNET & RAKIT PC', 28, h - 18);
    this.screenTexture.needsUpdate = true;
    this.monitorMode = mode;
  }

  /* ---------------- jobs & tasks ---------------- */
  startJob(job) {
    if (!job || this.disposed) return;
    this.mode = job.mode;
    this.job = job;
    this.currentTool = null;
    this.stepIndex = 0;
    this.completed = false;
    this.postPassed = false;
    this.busy = false;
    this.postClock = 0;
    this.testingPost = false;
    this.stress = null;
    this.benchPercent = 0;
    this.mistakes = 0;
    this.dustClean = 0;
    this.dustDragging = false;
    this.diag = {
      phase: 'idle', elapsed: 0, duration: 2.4, healthy: false,
      values: null, status: 'NO POWER', note: '', tick: 0,
    };
    this.diagHealthy = false;
    if (this.dom.dustWrap) this.dom.dustWrap.hidden = true;
    this.tweens = [];
    this.dom.toast?.classList.remove('show');
    this.closeTechOS();
    const softwareTypes = job.mode === 'repair'
      ? [...new Set(job.station.faults.filter((fault) => isSoftwareFaultType(fault.type)).map((fault) => fault.type))]
      : [];
    // Full TechOS toolkit on every software job; only the fault-matched utilities gate completion.
    this.softwareTasks = softwareTypes.length
      ? Object.entries(SOFTWARE_TASKS).map(([type, def]) => ({
        type, ...def, required: softwareTypes.includes(type), done: false, busy: false, progress: 0,
      }))
      : [];
    this.softwareJob = null;
    this.softwareUiClock = 0;
    this.monitorLogs = [];
    this.monitorLogClock = 0;
    this.monitorBootIndex = 0;
    this.monitorDiagIndex = 0;
    this.telemetryClock = 0;
    this.tempHistory = [];
    this.monitorFocused = false;
    this.steps = job.mode === 'repair' ? this.makeRepairSteps(job.station) : this.makeBuildSteps(job.order);
    if (!this.steps.length) {
      this.showToast('Tidak ada pekerjaan.', 'bad');
      return;
    }
    const tier = job.mode === 'repair'
      ? stationHardwareTier(job.station)
      : orderHardwareTier(job.order);
    this.applyHardwareTier(tier);
    const psuStep = this.steps.find((step) => step.action === 'install-psu');
    if (psuStep) {
      psuStep.label = 'Pasang PSU ' + this.hardwareProfile().parts.psu.name;
    }
    if (job.mode === 'repair') this.setupRepair(job.station);
    else this.setupBuild(job.order);
    this.applyHeader();
    this.renderTasks();
    this.updateUI();
    this.refreshStepVisual();
    this.clock.getDelta();
    audio.play('click');
  }

  makeRepairSteps(station) {
    const faults = station.faults.map((fault) => fault.type);
    const types = new Set(faults);
    if (types.has('bsod')) {
      types.add('ram');
      types.add('cable');
    }
    this.faultTypes = types;
    const defs = {
      dust: { key: 'dust', tool: 'air', action: 'fix-dust', label: 'Bersihkan debu heatsink & fan GPU', hint: 'Pilih Compressed Air, tahan & geser nozzle di awan debu sampai 100%.' },
      paste: { key: 'cpu', tool: 'paste', action: 'fix-paste', label: 'Ganti thermal paste kering', hint: 'Pilih Thermal Paste, lalu klik CPU yang terbuka.' },
      ram: { key: 'ram', tool: null, action: 'fix-ram', label: 'Duduk-kan RAM sampai clip klik', hint: 'Klik pasangan RAM yang miring untuk snap kembali.' },
      cable: { key: 'cable', tool: 'cable', action: 'fix-cable', label: 'Sambung kabel yang longgar', hint: 'Pilih Kabel, lalu klik konektor longgar di samping PSU.' },
      psu: { key: 'psu', tool: 'screw', action: 'fix-psu', label: 'Ganti PSU bermasalah', hint: 'Pilih Obeng, lalu klik PSU di bawah casing.' },
    };
    const order = ['dust', 'paste', 'ram', 'cable', 'psu'];
    const steps = [];
    order.forEach((type) => {
      if (types.has(type) && defs[type]) steps.push({ ...defs[type], type });
    });
    if (this.softwareTasks.length) {
      const required = this.softwareTasks.filter((task) => task.required).length;
      steps.push({
        key: 'monitor', tool: null, action: 'software', type: 'software',
        label: `TechOS Utility · ${required} tugas software wajib`,
        hint: 'Klik monitor 3D di kiri meja untuk membuka TechOS Utility, lalu jalankan semua utilitas wajib.',
      });
    }
    if (!steps.length && !this.softwareTasks.length) steps.push({ ...defs.dust, type: 'dust' });
    steps.push({
      key: 'post', tool: 'power', action: 'post', label: 'Jalankan POST test', hint: 'Pilih Tes Daya, lalu tekan tombol POST Test untuk cek boot.', type: 'post',
    });
    return steps;
  }

  makeBuildSteps(order) {
    this.faultTypes = new Set();
    return [
      { key: 'cpu', tool: null, action: 'install-cpu', label: 'Pasang CPU ke socket', hint: 'Klik chip CPU di baki. Latch akan mengunci otomatis.' },
      { key: 'cpu', tool: 'paste', action: 'paste-new', label: 'Oleskan thermal paste', hint: 'Pilih Thermal Paste, lalu klik CPU di socket.' },
      { key: 'cooler', tool: 'screw', action: 'install-cooler', label: 'Pasang CPU cooler', hint: 'Pilih Obeng, lalu klik cooler di baki.' },
      { key: 'ram', tool: null, action: 'install-ram', label: 'Pasang 2× RAM', hint: 'Klik RAM di baki sampai clip mengunci.' },
      { key: 'gpu', tool: 'screw', action: 'install-gpu', label: 'Pasang kartu grafis', hint: 'Pilih Obeng, lalu klik GPU di baki.' },
      { key: 'psu', tool: 'screw', action: 'install-psu', label: 'Pasang PSU modular', hint: 'Pilih Obeng, lalu klik PSU di baki.' },
      { key: 'cable', cable: 'atx24', tool: 'cable', action: 'install-cable', label: 'Kabel 24-Pin ATX', hint: '1/4 Kabel 24-Pin: Klik Port PSU → Grommet Kanan → Soket Motherboard.' },
      { key: 'cable', cable: 'cpu8', tool: 'cable', action: 'install-cable', label: 'Kabel 8-Pin CPU', hint: '2/4 Kabel 8-Pin CPU: Klik Port PSU → Grommet Atas → Pojok Kiri Atas Motherboard.' },
      { key: 'cable', cable: 'pcie8', tool: 'cable', action: 'install-cable', label: 'Kabel PCIe 8-Pin', hint: '3/4 Kabel PCIe: Klik Port PSU → Grommet Bawah → Port Atas GPU.' },
      { key: 'cable', cable: 'front', tool: 'cable', action: 'install-cable', label: 'Kabel Front Panel', hint: '4/4 Front Panel: Klik Tombol Power Casing → Pin Bawah Motherboard.' },
      { key: 'post', tool: 'power', action: 'post', label: `POST + stress test 10 detik`, hint: 'Pilih Tes Daya, lalu POST Test dan Stress 10s.' },
    ];
  }

  softwareReady() {
    return this.softwareTasks.filter((task) => task.required).every((task) => task.done);
  }

  renderTechOS() {
    if (!this.dom.techosList) return;
    this.dom.techosList.innerHTML = this.softwareTasks.map((task) => {
      const running = this.softwareJob?.task === task;
      const status = task.done ? '✓ Selesai' : running ? `${Math.round(task.progress)}%` : task.action;
      return `
        <article class="techos-task ${task.done ? 'is-done' : ''} ${running ? 'is-running' : ''} ${task.required ? '' : 'is-optional'}">
          <div class="techos-copy">
            <strong>${task.icon} ${task.title}${task.required ? '' : ' <em>opsional</em>'}</strong>
            <span>${task.desc}</span>
            ${running ? `<div class="techos-progress"><i style="width:${Math.round(task.progress)}%"></i></div>` : ''}
          </div>
          <button class="btn ${task.done ? 'btn-soft' : 'btn-mint'}" type="button" data-techos-task="${task.type}" ${task.done || running || this.softwareJob ? 'disabled' : ''}>${status}</button>
        </article>`;
    }).join('');
  }

  openTechOS() {
    if (!this.softwareTasks.length) {
      this.showToast('Monitor fokus. Job ini tidak butuh perbaikan software.', '');
      return;
    }
    this.renderTechOS();
    if (this.dom.techos) this.dom.techos.hidden = false;
    if (this.dom.techosNote) {
      this.dom.techosNote.textContent = this.softwareReady()
        ? 'Semua tugas software wajib selesai. Lanjutkan POST dan diagnostic hardware.'
        : 'Jalankan semua utilitas wajib. Complete Repair terkunci sampai TechOS bersih.';
    }
    audio.play('click');
  }

  closeTechOS() {
    if (this.dom.techos) this.dom.techos.hidden = true;
  }

  runSoftwareTask(type) {
    if (this.softwareJob || this.completed) return;
    const task = this.softwareTasks.find((entry) => entry.type === type);
    if (!task || task.done) return;
    task.busy = true;
    task.progress = 0;
    this.softwareJob = { task, elapsed: 0, duration: 1.4 };
    this.renderTechOS();
    if (this.dom.techosNote) this.dom.techosNote.textContent = `${task.title} berjalan…`;
    audio.play('click');
  }

  updateSoftwareJob(dt) {
    const job = this.softwareJob;
    if (!job) return;
    job.elapsed += dt;
    job.task.progress = clampNum((job.elapsed / job.duration) * 100, 0, 100);
    this.softwareUiClock += dt;
    if (this.softwareUiClock >= 0.12) {
      this.softwareUiClock = 0;
      this.renderTechOS();
      if (this.dom.techosNote) this.dom.techosNote.textContent = `${job.task.title} · ${Math.round(job.task.progress)}%`;
    }
    if (job.task.progress < 100) return;
    job.task.done = true;
    job.task.busy = false;
    job.task.progress = 100;
    this.softwareJob = null;
    this.renderTechOS();
    audio.play('post');
    if (this.softwareReady()) {
      if (this.dom.techosNote) this.dom.techosNote.textContent = 'TechOS bersih. Software wajib siap diverifikasi lewat POST.';
      this.showToast('Semua tugas software selesai. Lanjutkan POST & diagnostic.', 'good');
      this.maybeSkipSoftwareStep();
    } else if (this.dom.techosNote) {
      this.dom.techosNote.textContent = 'Satu tugas selesai. Jalankan utilitas berikutnya.';
    }
  }

  maybeSkipSoftwareStep() {
    let advanced = false;
    while (this.steps[this.stepIndex]?.action === 'software' && this.softwareReady()) {
      this.stepIndex += 1;
      advanced = true;
    }
    if (!advanced) return;
    this.updateUI();
    this.refreshStepVisual();
  }

  setupBuild(order) {
    this.trayGroup.visible = true;
    const part = this.parts;
    part.cpu.visible = true;
    part.cpu.position.copy(TRAY.cpu);
    part.cpu.rotation.set(-Math.PI / 2, 0, 0);
    part.cooler.visible = true;
    part.cooler.position.copy(TRAY.cooler);
    part.cooler.scale.setScalar(0.6);
    part.ram.visible = true;
    part.ram.position.copy(TRAY.ram);
    part.ram.rotation.set(-Math.PI / 2, 0, -.24);
    this.ramSticks.forEach((stick) => {
      stick.position.y = 0;
      stick.rotation.z = 0;
    });
    part.gpu.visible = true;
    part.gpu.position.copy(TRAY.gpu);
    part.gpu.rotation.set(0, 0.08, 0);
    part.psu.visible = true;
    part.psu.position.copy(TRAY.psu);
    part.psu.rotation.set(0, 0, 0);
    part.cables.visible = true;
    Object.values(this.cableGroups || {}).forEach((cable) => { cable.visible = false; });
    part.looseCable.visible = false;
    part.dust.visible = false;
    this.pastePatch.visible = false;
    this.cpuLatch.rotation.z = -Math.PI / 2;
    this.latchOpen = true;
    this.setFanSpeed(0);
    this.caseLed.material.color.set(0xd9c8a9);
    this.caseStrip.material.color.set(0xffb0d3);
    this.psuLed.material.color.set(0x9a8d75);
    this.setScreen('idle', `Order: ${order.title}\nBudget: Rp ${order.budget} juta\nTarget: ${order.target}\n\nRakit rapi, lalu uji beban.`);
  }

  setupRepair(station) {
    this.trayGroup.visible = true;
    const types = this.faultTypes;
    const part = this.parts;
    part.cpu.visible = true;
    part.cpu.position.copy(INSTALL.cpu);
    part.cpu.rotation.set(0, 0, 0);
    part.cooler.visible = true;
    part.cooler.position.copy(INSTALL.cooler);
    part.cooler.scale.setScalar(0.6);
    part.cooler.rotation.set(0, 0, 0);
    if (types.has('paste')) {
      part.cooler.position.y += 0.22;
      part.cooler.position.z += 0.08;
    }
    part.ram.visible = true;
    part.ram.position.copy(INSTALL.ram);
    part.ram.rotation.set(0, 0, 0);
    this.ramSticks.forEach((stick) => {
      stick.position.y = 0;
      stick.rotation.z = 0;
    });
    if (types.has('ram')) {
      this.ramSticks[1].position.y = 0.045;
      this.ramSticks[1].rotation.z = 0.18;
    }
    part.gpu.visible = true;
    part.gpu.position.copy(INSTALL.gpu);
    part.gpu.rotation.set(0, 0, 0);
    part.psu.visible = true;
    part.psu.position.copy(INSTALL.psu);
    part.psu.rotation.set(0, 0, 0);
    part.cables.visible = !types.has('cable');
    Object.values(this.cableGroups || {}).forEach((cable) => { cable.visible = part.cables.visible; });
    part.looseCable.visible = types.has('cable');
    part.dust.visible = types.has('dust');
    if (part.dust.visible) {
      this.dustClean = 0;
      if (this.dustPoints.material) {
        this.dustPoints.material.opacity = 0.85;
        this.dustPoints.visible = true;
      }
      if (this.dustPuff?.material) {
        this.dustPuff.material.opacity = 0.26;
        this.dustPuff.visible = true;
      }
      part.dust.scale.setScalar(1);
    }
    this.pastePatch.visible = types.has('paste');
    if (this.pastePatch.visible) this.pastePatch.material.color.set(0xcabda4);
    this.cpuLatch.rotation.z = 0;
    this.latchOpen = false;
    const powered = !types.has('psu');
    this.setFanSpeed(powered ? 3.2 : 0);
    this.caseLed.material.color.set(powered ? 0x7fe0c2 : 0xe17a66);
    this.caseStrip.material.color.set(powered ? 0xffb0d3 : 0xe17a66);
    this.psuLed.material.color.set(powered ? 0x69d7ba : 0xe17a66);
    this.underLightOn = powered;
    this.caseUnderLight.intensity = powered ? 2.2 : 0.3;
    this.setScreen('repair', `Servis: ${station.name}\nMasalah: ${station.faults.map((f) => f.label).join(', ')}\n\nIkuti langkah, lalu POST.`);
  }

  applyHeader() {
    if (!this.dom.title) return;
    if (this.mode === 'repair') {
      const station = this.job.station;
      this.dom.title.textContent = `Servis • ${station.name}`;
      const faultText = station.faults.map((fault) => `${fault.icon} ${fault.label}`).join(' · ');
      this.dom.job.textContent = `${faultText || 'Pemeriksaan menyeluruh'} — diagnosa, perbaiki, lalu uji POST.`;
    } else {
      const order = this.job.order;
      this.dom.title.textContent = `Rakit PC • ${order.title}`;
      this.dom.job.textContent = `${order.customer} · target ${order.target} · budget Rp ${order.budget} juta · upah ${formatRp(buildLaborCost(order))}.`;
    }
    if (this.dom.result) this.dom.result.textContent = '';
  }

  renderTasks() {
    if (!this.dom.tasks) return;
    const list = this.dom.tasks;
    list.replaceChildren();
    this.steps.forEach((step, index) => {
      const li = document.createElement('li');
      const done = index < this.stepIndex || this.completed;
      const active = index === this.stepIndex && !this.completed;
      li.classList.toggle('is-done', done);
      li.classList.toggle('is-active', active);
      const tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = done ? '✓' : String(index + 1);
      const text = document.createElement('span');
      text.textContent = step.label;
      li.append(tick, text);
      list.appendChild(li);
    });
  }

  updateUI() {
    if (!this.dom.tasks) return;
    this.renderTasks();
    const total = this.steps.length;
    const completedSteps = this.completed ? total : Math.min(this.stepIndex, total);
    const percent = total ? Math.round((completedSteps / total) * 100) : 0;
    if (this.dom.progressBar) this.dom.progressBar.style.width = `${percent}%`;
    if (this.dom.progressText) this.dom.progressText.textContent = `${percent}%`;
    const step = this.steps[this.stepIndex];
    const isPostStep = step?.action === 'post';
    const stressRunning = Boolean(this.stress);
    if (this.dom.post) {
      this.dom.post.disabled = this.completed || this.busy || this.testingPost || Boolean(this.stress)
        || !isPostStep || this.postPassed || this.currentTool !== 'power';
    }
    if (this.dom.benchmark) {
      this.dom.benchmark.disabled = this.mode !== 'build' || this.completed || this.busy
        || stressRunning || !this.postPassed;
    }
    if (this.dom.benchWrap) this.dom.benchWrap.hidden = !stressRunning && !this.benchPercent;
    if (this.dom.benchBar) this.dom.benchBar.style.width = `${this.benchPercent}%`;
    if (this.dom.benchScore) this.dom.benchScore.textContent = `${Math.round(this.benchPercent)}%`;
    if (this.dom.benchLabel) this.dom.benchLabel.textContent = stressRunning ? 'Uji beban CPU + GPU…' : 'Stress test 10 detik';
    const dustStep = step?.action === 'fix-dust' && !this.completed;
    if (this.dom.dustWrap) this.dom.dustWrap.hidden = !dustStep;
    if (dustStep) {
      if (this.dom.dustBar) this.dom.dustBar.style.width = `${Math.round(this.dustClean)}%`;
      if (this.dom.dustScore) this.dom.dustScore.textContent = `${Math.round(this.dustClean)}%`;
    }
    if (this.dom.result) {
      if (this.completed) {
        this.dom.result.textContent = this.mode === 'repair'
          ? '✅ POST sukses. PC kembali ke booth!'
          : '✅ Stress test stabil. Pesanan selesai!';
        this.dom.result.style.color = '#2f8064';
      } else if (this.postPassed && this.mode === 'repair') {
        this.dom.result.textContent = '✅ POST sukses. Jalankan Diagnostic Monitor sampai SYSTEM HEALTHY.';
        this.dom.result.style.color = '#2f8064';
      } else if (this.postPassed) {
        this.dom.result.textContent = '✅ POST sukses. Lanjutkan stress test 10 detik.';
        this.dom.result.style.color = '#2f8064';
      } else if (this.stepIndex >= this.steps.length - 1) {
        this.dom.result.textContent = 'Rakitan lengkap. Jalankan POST Test.';
        this.dom.result.style.color = '#8b6a42';
      } else {
        this.dom.result.textContent = '';
      }
    }
    if (this.dom.hint) {
      let hint;
      if (this.completed) hint = 'Pekerjaan selesai. Kamu bisa kembali ke lantai warnet.';
      else if (this.stress) hint = 'Stress test berjalan. Kipas berputar kencang…';
      else if (this.testingPost) hint = 'POST sedang memeriksa CPU, RAM, GPU, dan PSU…';
      else if (this.busy) hint = 'Menyelesaikan langkah…';
      else if (this.postPassed && this.mode === 'build') hint = 'POST OK! Klik tombol Stress 10s untuk menyelesaikan pesanan.';
      else if (this.postPassed && this.mode === 'repair') hint = 'POST OK! Klik Power On / Run Stress Test sampai diagnostic SYSTEM HEALTHY, lalu Complete Repair.';
      else if (step?.action === 'software') hint = 'Klik monitor 3D di kiri meja untuk membuka TechOS Utility dan bereskan semua tugas software.';
      else if (isPostStep && this.currentTool !== 'power') hint = 'Pilih Tes Daya dulu, lalu tekan tombol POST Test.';
      else if (isPostStep) hint = 'Tes Daya siap. Klik tombol POST Test.';
      else if (!step) hint = 'Pilih pekerjaan.';
      else if (step.tool && this.currentTool !== step.tool) hint = `Pilih ${TOOL_NAMES[step.tool]} dulu, lalu klik komponen yang ditandai.`;
      else hint = step.hint;
      this.dom.hint.textContent = hint;
    }
    this.updateDiagUI();
  }

  setTool(tool) {
    this.currentTool = tool;
    if (this.dom.hint) {
      const step = this.steps[this.stepIndex];
      if (step?.action === 'post') {
        this.dom.hint.textContent = tool === 'power'
          ? 'Tes Daya siap. Klik tombol POST Test.'
          : `Pilih Tes Daya dulu untuk menyalakan PC.`;
      } else if (step?.tool && tool !== step.tool) this.dom.hint.textContent = `Alat ini belum cocok. Yang dibutuhkan: ${TOOL_NAMES[step.tool]}.`;
      else if (step) this.dom.hint.textContent = step.hint;
    }
    this.updateUI();
    audio.play('click');
  }

  advanceDust(event) {
    const step = this.steps[this.stepIndex];
    if (!step || step.action !== 'fix-dust' || this.completed) {
      this.dustDragging = false;
      return;
    }
    const hit = this.raycastAt(event, 'dust');
    if (!hit || hit.key !== 'dust') {
      this.dustLastX = event.clientX;
      this.dustLastY = event.clientY;
      return;
    }
    const dist = Math.hypot(event.clientX - (this.dustLastX || event.clientX), event.clientY - (this.dustLastY || event.clientY));
    this.dustLastX = event.clientX;
    this.dustLastY = event.clientY;
    if (dist < 1) return;
    this.dustClean = Math.min(100, this.dustClean + dist * 0.32 + 0.4);
    const remain = 1 - this.dustClean / 100;
    if (this.dustPoints?.material) this.dustPoints.material.opacity = 0.85 * remain;
    if (this.dustPuff?.material) {
      this.dustPuff.material.opacity = 0.26 * remain;
      this.dustPuff.scale.setScalar(0.72 + remain * 0.55);
    }
    if (this.parts?.dust) this.parts.dust.scale.setScalar(0.75 + remain * 0.25);
    this.setFanSpeed(1.2 + 4.2 * (this.dustClean / 100));
    if (this.dom.dustBar) this.dom.dustBar.style.width = `${Math.round(this.dustClean)}%`;
    if (this.dom.dustScore) this.dom.dustScore.textContent = `${Math.round(this.dustClean)}%`;
    if (this.dustClean >= 100) this.finishDustStep();
  }

  finishDustStep() {
    const step = this.steps[this.stepIndex];
    if (!step || step.action !== 'fix-dust' || this.completed) return;
    this.dustDragging = false;
    this.dustClean = 100;
    if (this.parts?.dust) this.parts.dust.visible = false;
    if (this.dom.dustWrap) this.dom.dustWrap.hidden = true;
    this.setFanSpeed(4.2);
    this.caseLed.material.color.set(0x7fe0c2);
    this.stepIndex += 1;
    this.updateUI();
    this.refreshStepVisual();
    audio.play('post');
    this.showToast('Bersih! Debu heatsink & fan GPU hilang.', 'good');
    if (this.stepIndex >= this.steps.length - 1 && this.dom.result) {
      this.dom.result.textContent = 'Rakitan lengkap. Jalankan POST Test.';
    }
  }

  completeCurrentStep() {
    const step = this.steps[this.stepIndex];
    if (!step || this.completed) return;
    if (step.action === 'post') return;
    if (step.tool && this.currentTool !== step.tool) {
      this.mistakes += 1;
      this.showToast(`Pilih ${TOOL_NAMES[step.tool]} dulu.`, 'bad');
      audio.play('error');
      return;
    }
    if (step.action === 'fix-dust') {
      if (this.dom.dustWrap) this.dom.dustWrap.hidden = false;
      this.showToast('Tahan & geser Compressed Air di awan debu sampai 100%.', '');
      return;
    }
    this.busy = true;
    this.updateUI();
    const done = () => {
      if (this.disposed) return;
      this.busy = false;
      this.stepIndex += 1;
      this.updateUI();
      this.refreshStepVisual();
      if (this.stepIndex >= this.steps.length - 1 && this.dom.result) {
        this.dom.result.textContent = 'Rakitan lengkap. Jalankan POST Test.';
      }
    };
    switch (step.action) {
      case 'install-cpu':
        audio.play('ratchet');
        this.animatePart(this.parts.cpu, INSTALL.cpu, new THREE.Euler(0, 0, 0), 0.72, () => {
          this.closeLatch();
        }, 'y');
        this.addTween(0.8, () => {}, done);
        break;
      case 'fix-dust':
        audio.play('air');
        this.addTween(0.55, (t) => {
          if (this.dustPoints?.material) this.dustPoints.material.opacity = 0.85 * (1 - t);
          this.parts.dust.scale.setScalar(1 - t * 0.3);
          this.setFanSpeed(4.2 * t + 1.2);
        }, () => {
          this.parts.dust.visible = false;
          this.setFanSpeed(4.2);
          this.caseLed.material.color.set(0x7fe0c2);
          done();
        });
        break;
      case 'dark':
        done();
        break;
      case 'fix-paste': {
        audio.play('click');
        this.animateTool('paste', INSTALL.cpu);
        this.animatePart(this.parts.cooler, TRAY.cooler, new THREE.Euler(0, 0, 0), 0.4, () => {
          this.pastePatch.visible = true;
          this.pastePatch.material.color.set(0xe8dcc3);
          this.pastePatch.scale.setScalar(0.4);
          this.addTween(0.45, (t) => {
            this.pastePatch.scale.setScalar(0.4 + t * 0.6);
          }, () => {
            this.animatePart(this.parts.cooler, INSTALL.cooler, new THREE.Euler(0, 0, 0), 0.55, done, 'y');
          });
        }, 'y');
        break;
      }
      case 'paste-new':
        audio.play('click');
        this.animateTool('paste', INSTALL.cpu);
        this.pastePatch.visible = true;
        this.pastePatch.material.color.set(0xe8dcc3);
        this.addTween(0.6, (t) => {
          this.pastePatch.scale.setScalar(0.5 + t * 0.5);
        }, done);
        break;
      case 'fix-ram':
        audio.play('cable');
        this.addTween(0.45, (t) => {
          this.ramSticks[1].position.y = 0.045 * (1 - t);
          this.ramSticks[1].rotation.z = 0.18 * (1 - t);
        }, done);
        break;
      case 'install-ram':
        audio.play('cable');
        this.animatePart(this.parts.ram, INSTALL.ram, new THREE.Euler(0, 0, 0), 0.55, done, 'y');
        break;
      case 'install-cooler':
        audio.play('ratchet');
        this.animateTool('screw', INSTALL.cooler);
        this.animatePart(this.parts.cooler, INSTALL.cooler, new THREE.Euler(0, 0, 0), 0.6, () => {
          this.parts.cooler.scale.setScalar(0.6);
          done();
        }, 'y');
        break;
      case 'install-gpu':
        audio.play('ratchet');
        this.animateTool('screw', INSTALL.gpu);
        this.animatePart(this.parts.gpu, INSTALL.gpu, new THREE.Euler(0, 0, 0), 0.6, done, 'z');
        break;
      case 'install-psu':
        audio.play('ratchet');
        this.animateTool('screw', INSTALL.psu);
        this.animatePart(this.parts.psu, INSTALL.psu, new THREE.Euler(0, 0, 0), 0.55, done, 'y');
        break;
      case 'fix-cable':
        audio.play('cable');
        this.parts.looseCable.visible = false;
        this.parts.cables.visible = true;
        Object.values(this.cableGroups || {}).forEach((cable) => { cable.visible = true; });
        this.addTween(0.4, (t) => {
          this.parts.cables.scale.setScalar(0.98 + t * 0.02);
        }, done);
        break;
      case 'install-cable': {
        audio.play('cable');
        this.parts.cables.visible = true;
        const cable = this.cableGroups?.[step.cable];
        if (cable) cable.visible = true;
        this.addTween(0.3, () => {}, done);
        break;
      }
      case 'fix-psu':
        audio.play('spark');
        this.psuLed.material.color.set(0x69d7ba);
        this.caseLed.material.color.set(0x7fe0c2);
        this.setFanSpeed(2.6);
        this.caseUnderLight.intensity = 2.0;
        this.animateTool('screw', INSTALL.psu);
        this.animatePart(this.parts.psu, TRAY.psu, new THREE.Euler(0, 0, 0), 0.4, () => {
          this.animatePart(this.parts.psu, INSTALL.psu, new THREE.Euler(0, 0, 0), 0.55, done, 'y');
        }, 'y');
        break;
      default:
        done();
        break;
    }
  }

  closeLatch() {
    if (!this.cpuLatch) return;
    const start = this.cpuLatch.rotation.z;
    this.addTween(0.42, (t) => {
      this.cpuLatch.rotation.z = start * (1 - springOut(t, 10, 6));
    });
  }

  animatePart(object, position, rotation, duration, onDone, axis = 'y') {    const from = object.position.clone();
    const fromRot = object.rotation.clone();
    const axisVector = axis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : axis === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const approach = position.clone().addScaledVector(axisVector, axis === 'z' ? 0.16 : 0.1);
    this.addTween(duration, (t) => {
      const k = Math.max(0, springOut(t, 11, 6));
      if (k < 0.62) {
        const f = easeOut(k / 0.62);
        object.position.lerpVectors(from, approach, f);
      } else {
        object.position.lerpVectors(approach, position, clampNum((k - 0.62) / 0.38, 0, 1.06));
      }
      object.rotation.x = fromRot.x + (rotation.x - fromRot.x) * k;
      object.rotation.y = fromRot.y + (rotation.y - fromRot.y) * k;
      object.rotation.z = fromRot.z + (rotation.z - fromRot.z) * k;
    }, onDone);
  }

  /* Tool picks up from the desk, arcs to the work point, then returns. */
  animateTool(tool, target, duration = 0.55) {
    const prop = this.toolProps?.[tool];
    if (!prop || !target) return;
    const origin = prop.home[0];
    const delta = new THREE.Vector3(target.x - origin.x, target.y - origin.y, target.z - origin.z);
    this.addTween(duration, (t) => {
      const pulse = Math.pow(Math.sin(Math.PI * clampNum(t, 0, 1)), 0.7);
      prop.items.forEach((item, index) => {
        item.position.copy(prop.home[index]).addScaledVector(delta, pulse * 0.92);
        item.position.y += 0.12 * pulse;
      });
    });
  }

  runPost() {
    const step = this.steps[this.stepIndex];
    if (!step || step.action !== 'post' || this.busy || this.testingPost || this.completed || this.postPassed) return;
    if (this.currentTool !== 'power') {
      this.showToast('Pilih Tes Daya dulu sebelum POST.', 'bad');
      audio.play('error');
      return;
    }
    this.busy = true;
    this.testingPost = true;
    this.postClock = 1.55;
    this.monitorLogs = [];
    this.monitorLogClock = 0;
    this.monitorBootIndex = 0;
    this.tempHistory = [];
    this.pushMonitorLog('POST start · BIOS handshake');
    this.setScreen('boot', 'Memeriksa memori…\nMemeriksa CPU…\nMemeriksa GPU…\nMenyala…');
    this.drawMonitorTelemetry();
    audio.play('post');
    this.updateUI();
  }

  finishPost() {
    this.testingPost = false;
    this.busy = false;
    this.postPassed = true;
    this.setFanSpeed(3.4);
    this.psuLed.material.color.set(0x69d7ba);
    this.caseLed.material.color.set(0x7fe0c2);
    this.caseUnderLight.intensity = 2.2;
    this.setScreen('success', 'CPU  : OK\nRAM  : 2× OK\nGPU  : OK\nPSU  : stabil\n\nPOST sukses!');
    audio.play('post');
    if (this.mode === 'repair') {
      this.diag.status = 'NO POWER';
      this.diag.note = 'POST lulus. Jalankan Diagnostic Monitor untuk membaca rail saat idle dan beban.';
      this.diag.phase = 'idle';
      this.diagHealthy = false;
      this.updateUI();
      this.refreshStepVisual();
      this.showToast('POST sukses. Jalankan Diagnostic Monitor sampai SYSTEM HEALTHY.', 'good');
      return;
    }
    this.showToast('POST sukses. Sekarang jalankan stress test 10 detik!', 'good');
    this.updateUI();
    this.refreshStepVisual();
  }

  runBenchmark() {
    if (this.mode !== 'build' || !this.postPassed || this.busy || this.stress || this.completed) return;
    this.stress = { elapsed: 0, duration: 10 };
    this.benchPercent = 0;
    this.busy = true;
    this.setFanSpeed(7);
    this.monitorLogs = [];
    this.monitorLogClock = 0;
    this.tempHistory = [];
    this.monitorDiagIndex = 0;
    this.pushMonitorLog('Stress test start · 10 second burn-in');
    this.setScreen('stress', 'Uji beban CPU + GPU\n10 detik\n\nJangan sentuh kabel…');
    this.drawMonitorTelemetry();
    this.showToast('Stress test dimulai. Tahan 10 detik!', '');
    this.updateUI();
    audio.play('ratchet');
  }

  finishBuild() {
    if (this.completed) return;
    this.stress = null;
    this.busy = false;
    this.completed = true;
    this.stepIndex = this.steps.length;
    this.benchPercent = 100;
    this.setFanSpeed(2.8);
    this.setScreen('success', 'STRESS TEST 100%\nSuhu stabil 61°C\nFPS 144 rata-rata\n\nRakitan lulus!');
    this.updateUI();
    this.refreshStepVisual();
    this.showToast('Stress test selesai. Pesanan lulus!', 'good');
    audio.play('post');
    const quality = clampNum(1 - this.mistakes * 0.02, 0.7, 1);
    this.callbacks.onComplete?.({
      mode: 'build',
      orderId: this.job.order.id,
      quality,
    });
  }

  setFanSpeed(speed) {
    this.fanRotors.forEach((fan, index) => {
      fan.userData.spinSpeed = speed * (0.8 + (index % 3) * 0.1);
    });
  }

  /* ---------------- feedback ---------------- */
  showToast(text, tone = '') {
    if (!this.dom.toast) return;
    this.dom.toast.textContent = text;
    this.dom.toast.classList.toggle('bad', tone === 'bad');
    this.dom.toast.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      if (!this.disposed) this.dom.toast.classList.remove('show');
    }, 2600);
  }

  /* ---------------- step highlight, badge, cable guide ---------------- */
  worldPoint(object) {
    const point = new THREE.Vector3();
    object.updateWorldMatrix(true, false);
    object.getWorldPosition(point);
    return point;
  }

  stepVisual(step) {
    const p = this.parts;
    const make = (badge, meshes, anchor = meshes.find(Boolean)) => ({
      badge,
      meshes: meshes.filter((mesh) => mesh && mesh.visible !== false),
      anchor,
    });
    switch (step.action) {
      case 'install-cpu':
        return make('Soket CPU Motherboard', [p.cpu, this.socketPlate, this.socketInner], this.socketPlate);
      case 'paste-new':
      case 'fix-paste':
        return make('Permukaan CPU & Soket', [p.cpu, this.pastePatch], p.cpu);
      case 'install-cooler':
        return make('Bracket & Soket Cooler', [p.cooler, this.socketPlate], p.cooler);
      case 'install-ram':
      case 'fix-ram':
        return make('Slot RAM Motherboard', [p.ram, ...(this.ramSlotMeshes || [])], p.ram);
      case 'install-gpu':
        return make('Slot PCIe x16', [p.gpu, this.pcieSlot], p.gpu);
      case 'install-psu':
      case 'fix-psu':
        return make('Bracket & Port PSU', [p.psu, ...(this.psuPorts || [])], p.psu);
      case 'fix-dust':
        return make('Kipas Heatsink Berdebu', [p.cooler, p.dust], p.cooler);
      case 'fix-cable':
        return make('Port PSU & Kabel Longgar', [p.looseCable, this.psuPorts?.[0]], p.looseCable);
      case 'install-cable':
        return this.cableVisual(step.cable);
      default:
        return null;
    }
  }

  cableVisual(kind) {
    const configs = {
      atx24: {
        badge: 'Soket 24-Pin Motherboard',
        source: this.psuPorts?.[0], grommet: this.grommetRight, dest: this.mobo24Pin,
      },
      cpu8: {
        badge: 'Header 8-Pin CPU',
        source: this.psuPorts?.[1], grommet: this.grommetTop, dest: this.cpu8Pin,
      },
      pcie8: {
        badge: 'Port Power GPU',
        source: this.psuPorts?.[2], grommet: this.grommetBottom, dest: this.gpuPowerPort,
      },
      front: {
        badge: 'Pin Front Panel Motherboard',
        source: this.powerButton, grommet: null, dest: this.frontPanelPins,
      },
    };
    const config = configs[kind];
    if (!config) return null;
    const meshes = [config.source, config.grommet, config.dest].filter(Boolean);
    if (!meshes.length) return null;
    return {
      badge: config.badge,
      meshes,
      anchor: config.dest || config.source,
      route: meshes.map((mesh) => this.worldPoint(mesh)),
    };
  }

  applyStepHighlight(meshes = []) {
    const seen = new Set();
    meshes.forEach((root) => {
      root?.traverse?.((child) => {
        if (!child.isMesh) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          if (!material?.emissive || seen.has(material)) return;
          seen.add(material);
          this.stepHighlight.push({
            material,
            emissive: material.emissive.getHex(),
            intensity: material.emissiveIntensity ?? 1,
          });
          material.emissive.setHex(0xff9d3c);
          material.emissiveIntensity = 0.9;
        });
      });
    });
    this.highlightMaterials = seen;
  }

  clearStepHighlight() {
    this.stepHighlight.forEach(({ material, emissive, intensity }) => {
      material.emissive.setHex(emissive);
      material.emissiveIntensity = intensity;
    });
    this.stepHighlight = [];
    this.highlightMaterials = new Set();
    this.badgeAnchor = null;
    if (this.dom.stepBadge) {
      this.dom.stepBadge.hidden = true;
      this.dom.stepBadge.style.opacity = '0';
    }
    if (this.guideLine) this.guideLine.visible = false;
  }

  refreshStepVisual() {
    this.clearStepHighlight();
    const step = this.steps[this.stepIndex];
    if (!step || this.completed || step.action === 'post') return;
    if (step.action === 'software') {
      const badge = this.dom.stepBadge;
      if (badge) {
        badge.textContent = 'TechOS Utility · klik layar monitor';
        badge.hidden = false;
        badge.style.opacity = '1';
      }
      this.badgeAnchor = this.monitorScreen || null;
      return;
    }
    const visual = this.stepVisual(step);
    if (!visual) return;
    this.applyStepHighlight(visual.meshes);
    this.badgeAnchor = visual.anchor;
    const badge = this.dom.stepBadge;
    if (badge) {
      badge.textContent = visual.badge;
      badge.hidden = false;
      badge.style.opacity = '1';
    }
    if (visual.route) this.showCableGuide(visual.route);
    this.updateStepBadge();
  }

  showCableGuide(points) {
    if (!this.root || !points || points.length < 2) return;
    if (!this.guideLine) {
      const material = new THREE.LineDashedMaterial({
        color: 0xffb45e,
        dashSize: 0.03,
        gapSize: 0.022,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      });
      const line = new THREE.Line(new THREE.BufferGeometry(), material);
      line.renderOrder = 30;
      line.frustumCulled = false;
      this.root.add(line);
      this.guideLine = line;
    }
    this.guideLine.geometry.dispose();
    this.guideLine.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.guideLine.computeLineDistances();
    this.guideLine.visible = true;
  }

  updateStepBadge() {
    const badge = this.dom.stepBadge;
    if (!badge || badge.hidden || !this.badgeAnchor || !this.camera) return;
    const box = new THREE.Box3().setFromObject(this.badgeAnchor);
    if (box.isEmpty()) return;
    const point = box.getCenter(new THREE.Vector3());
    point.y = box.max.y + 0.03;
    const projected = point.project(this.camera);
    if (projected.z > 1 || projected.z < -1) {
      badge.style.opacity = '0';
      return;
    }
    const rect = this.container.getBoundingClientRect();
    const x = (projected.x * 0.5 + 0.5) * rect.width;
    const y = (-projected.y * 0.5 + 0.5) * rect.height;
    badge.style.left = `${Math.round(clampNum(x, 78, rect.width - 78))}px`;
    badge.style.top = `${Math.round(Math.max(42, y))}px`;
    badge.style.opacity = '1';
  }

  /* ---------------- input, loop, disposal ---------------- */
  setupControls() {
    this.bindEvents = [];
    const bind = (target, type, fn, options) => {
      target.addEventListener(type, fn, options);
      this.bindEvents.push({ target, type, fn, options });
    };
    const canvas = this.canvas;
    const hoverAt = (event) => this.interactableParts.length ? this.raycastAt(event) : null;
    const releaseLock = () => {
      this.dragLocked = false;
      if (this.controls && !this.cameraTween) this.controls.enabled = true;
    };

    bind(canvas, 'pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      this.pointer.down = true;
      this.pointer.dragged = false;
      this.pointer.startX = event.clientX;
      this.pointer.startY = event.clientY;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.monitorHit = this.monitorHitAt(event);
      const hit = hoverAt(event);
      this.pointer.hitPart = Boolean(hit);
      if (hit && hit.key === 'dust' && this.steps[this.stepIndex]?.action === 'fix-dust' && this.currentTool === 'air') {
        this.dustDragging = true;
        this.dustLastX = event.clientX;
        this.dustLastY = event.clientY;
        audio.play('air');
      }
      if (hit) {
        // Component drag / click must never orbit the camera.
        this.dragLocked = true;
        if (this.controls) this.controls.enabled = false;
        this.setHover(hit.object, event.clientX, event.clientY);
        event.stopImmediatePropagation();
      }
      try { canvas.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    }, { capture: true });

    bind(canvas, 'pointermove', (event) => {
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      if (this.pointer.down) {
        if (Math.hypot(event.clientX - this.pointer.startX, event.clientY - this.pointer.startY) > 4) {
          this.pointer.dragged = true;
        }
        if (this.dustDragging) this.advanceDust(event);
        return;
      }
      const hit = hoverAt(event);
      this.setHover(hit?.object || null, event.clientX, event.clientY);
    });

    bind(canvas, 'pointerup', (event) => {
      if (!this.pointer.down) return;
      this.pointer.down = false;
      const wasDust = this.dustDragging;
      this.dustDragging = false;
      try { canvas.releasePointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
      const shouldPick = this.pointer.hitPart && !this.pointer.dragged && !wasDust;
      const shouldFocusMonitor = this.pointer.monitorHit && !this.pointer.dragged && !wasDust;
      this.pointer.hitPart = false;
      this.pointer.monitorHit = false;
      releaseLock();
      if (shouldFocusMonitor) {
        this.focusMonitor();
        if (this.softwareTasks.length) this.openTechOS();
      }
      if (shouldPick) {
        // Short delay lets a double-click focus the camera without also firing the pick twice.
        const point = { clientX: event.clientX, clientY: event.clientY };
        window.clearTimeout(this.pickTimer);
        this.pickTimer = window.setTimeout(() => {
          this.pickTimer = null;
          if (!this.disposed) this.handlePick(point);
        }, 210);
      }
    });

    bind(canvas, 'pointercancel', () => {
      this.pointer.down = false;
      this.pointer.hitPart = false;
      this.pointer.monitorHit = false;
      this.dustDragging = false;
      releaseLock();
    });
    bind(canvas, 'pointerleave', () => {
      if (!this.pointer.down) this.setHover(null);
    });
    bind(canvas, 'dblclick', (event) => {
      window.clearTimeout(this.pickTimer);
      this.pickTimer = null;
      if (this.monitorHitAt(event)) {
        this.focusMonitor();
        return;
      }
      const hit = hoverAt(event);
      if (hit) this.focusPart(hit.object);
    });
    bind(canvas, 'contextmenu', (event) => event.preventDefault());
    bind(window, 'resize', () => this.resize());
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }

    const presetButtons = {
      'wb-cam-tray': 'tray',
      'wb-cam-front': 'front',
      'wb-cam-back': 'back',
      'wb-cam-top': 'top',
      'wb-cam-reset': 'reset',
    };
    Object.entries(presetButtons).forEach(([id, preset]) => {
      const button = document.getElementById(id);
      if (button) bind(button, 'click', () => this.setCameraPreset(preset));
    });
    const xrayButton = document.getElementById('wb-xray');
    if (xrayButton) {
      xrayButton.classList.remove('is-active');
      xrayButton.setAttribute('aria-pressed', 'false');
      bind(xrayButton, 'click', () => this.toggleXray());
    }
    if (this.dom.diagRun) bind(this.dom.diagRun, 'click', () => this.runDiagnostic());
    if (this.dom.diagComplete) bind(this.dom.diagComplete, 'click', () => this.completeRepair());
    if (this.dom.techosList) {
      bind(this.dom.techosList, 'click', (event) => {
        const button = event.target.closest?.('[data-techos-task]');
        if (button) this.runSoftwareTask(button.dataset.techosTask);
      });
    }
    const techosClose = document.getElementById('wb-techos-close');
    if (techosClose) bind(techosClose, 'click', () => this.closeTechOS());
  }

  resize() {
    if (this.disposed || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth || 800);
    const height = Math.max(1, this.container.clientHeight || 600);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  startLoop() {
    const tick = () => {
      if (this.disposed) return;
      this.frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  update(dt) {
    this.updateCameraTween(dt);
    this.controls?.update();
    if (this.hoveredPart && !this.hoveredPart.visible) this.clearHover();
    this.updateTweens(dt);
    const now = performance.now() * 0.001;

    this.fanRotors.forEach((fan) => {
      const rotor = fan.userData.rotor;
      if (!rotor) return;
      const speed = fan.userData.spinSpeed || 0;
      rotor.rotation.z += speed * dt * (fan.userData.direction || 1);
    });

    if (this.parts?.dust?.visible) {
      this.parts.dust.position.y = INSTALL.cooler.y + 0.13 + Math.sin(now * 1.4) * 0.008;
      if (this.dustPoints) this.dustPoints.rotation.y += dt * 0.22;
    }
    if (this.monitorLed) {
      this.monitorLed.material.color.setHex(Math.sin(now * 4) > 0 ? 0x7edbc8 : 0x4b9c8a);
    }
    if (this.plant) this.plant.rotation.y = Math.sin(now * 0.5) * 0.03;

    if (this.stepHighlight.length) {
      const pulse = 0.62 + Math.sin(now * 4.6) * 0.32;
      this.stepHighlight.forEach(({ material }) => {
        material.emissiveIntensity = pulse;
      });
    }
    if (this.guideLine?.visible) {
      this.guideLine.material.opacity = 0.5 + Math.abs(Math.sin(now * 2.4)) * 0.45;
    }
    this.updateStepBadge();
    this.updateSoftwareJob(dt);
    this.maybeSkipSoftwareStep();

    if (this.testingPost && this.postClock > 0) {
      this.postClock -= dt;
      if (this.postClock <= 0) this.finishPost();
    }

    if (this.diag.phase === 'running') {
      this.diag.elapsed += dt;
      this.diag.tick += dt;
      if (this.diag.tick >= 0.15) {
        this.diag.tick = 0;
        this.drawDiagScreen();
      }
      if (this.diag.elapsed >= this.diag.duration) this.finishDiagnostic();
    } else if (this.diag.phase === 'result' && this.mode === 'repair' && !this.completed) {
      this.diag.tick += dt;
      if (this.diag.tick >= 0.5) {
        this.diag.tick = 0;
        this.updateDiagReadouts();
        this.drawDiagScreen();
      }
    }

    if (this.stress) {
      this.stress.elapsed += dt;
      this.benchPercent = clampNum((this.stress.elapsed / this.stress.duration) * 100, 0, 100);
      if (this.dom.benchBar) this.dom.benchBar.style.width = `${this.benchPercent}%`;
      if (this.dom.benchScore) this.dom.benchScore.textContent = `${Math.round(this.benchPercent)}%`;
      if (this.stress.elapsed >= this.stress.duration) this.finishBuild();
    }

    const monitoring = this.testingPost || this.diag.phase === 'running' || Boolean(this.stress);
    if (monitoring) {
      this.monitorLogClock += dt;
      const interval = this.testingPost ? 0.28 : this.stress ? 1.1 : 0.38;
      if (this.monitorLogClock >= interval) {
        this.monitorLogClock = 0;
        if (this.testingPost && this.monitorBootIndex < this.bootLogs.length) {
          this.pushMonitorLog(this.bootLogs[this.monitorBootIndex]);
          this.monitorBootIndex += 1;
        } else if (this.stress) {
          this.pushMonitorLog(this.stressLogs[this.monitorDiagIndex % this.stressLogs.length]);
          this.monitorDiagIndex += 1;
        } else {
          this.pushMonitorLog(this.diagLogs[this.monitorDiagIndex % this.diagLogs.length]);
          this.monitorDiagIndex += 1;
        }
      }
      this.telemetryClock += dt;
      if (this.telemetryClock >= 0.12) {
        this.telemetryClock = 0;
        this.drawMonitorTelemetry();
      }
    }
  }

  updateTweens(dt) {
    if (!this.tweens.length) return;
    for (let i = this.tweens.length - 1; i >= 0; i -= 1) {
      const tween = this.tweens[i];
      tween.elapsed += dt;
      const t = clampNum(tween.elapsed / tween.duration, 0, 1);
      tween.onUpdate?.(t);
      if (t < 1) continue;
      this.tweens.splice(i, 1);
      tween.onDone?.();
    }
  }

  addTween(duration, onUpdate, onDone) {
    this.tweens.push({ duration: Math.max(0.01, duration), elapsed: 0, onUpdate, onDone });
  }

  monitorHitAt(event) {
    if (!this.monitorScreen || !this.renderer || !this.camera) return false;
    if (!this.raycaster) this.raycaster = new THREE.Raycaster();
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    return this.raycaster.intersectObject(this.monitorScreen, false).length > 0;
  }

  raycastAt(event, wantedKey = null) {
    if (!this.raycaster) this.raycaster = new THREE.Raycaster();
    if (!this.raycaster.params.Points) this.raycaster.params.Points = {};
    this.raycaster.params.Points.threshold = 0.028;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const hits = this.raycaster.intersectObjects(this.interactableParts, false);
    let fallback = null;
    for (const hit of hits) {
      const node = this.resolvePartRoot(hit.object);
      if (!node?.userData.workbenchKey) continue;
      let visible = true;
      let walk = hit.object;
      while (walk && walk !== this.root) {
        if (!walk.visible) { visible = false; break; }
        walk = walk.parent;
      }
      if (!visible) continue;
      const found = { key: node.userData.workbenchKey, object: node, point: hit.point };
      if (!wantedKey || found.key === wantedKey) return found;
      if (!fallback) fallback = found;
    }
    return fallback;
  }

  handlePick(event) {
    if (this.completed || this.busy || !this.steps.length) return;
    const step = this.steps[this.stepIndex];
    if (!step || step.action === 'post' || step.action === 'software') return;
    const hit = this.raycastAt(event, step.key);
    if (!hit) return;
    if (hit.key === step.key) {
      this.completeCurrentStep();
      return;
    }
    this.mistakes += 1;
    this.showToast('Bukan komponen itu. Ikuti tanda oranye.', 'bad');
    audio.play('error');
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.frameId) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.pickTimer);
    this.pickTimer = null;
    this.dom.toast?.classList.remove('show');
    this.resizeObserver?.disconnect();
    (this.bindEvents || []).forEach(({ target, type, fn, options }) => {
      target.removeEventListener(type, fn, options);
    });
    this.bindEvents = [];
    this.tweens = [];
    this.pickables = [];
    this.interactableParts = [];
    this.cameraTween = null;
    this.clearHover();
    this.controls?.dispose();
    this.controls = null;

    this.scene?.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      materials.forEach((material) => {
        Object.values(material).forEach((value) => {
          if (value && value.isTexture) value.dispose();
        });
        material.dispose();
      });
    });
    this.screenTexture?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
      this.renderer.domElement?.remove();
    }
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.canvas = null;
    this.guideLine = null;
    this.stepHighlight = [];
    this.highlightMaterials = new Set();
    this.badgeAnchor = null;
    this.parts = null;
    if (this.container) this.container.replaceChildren();
  }
}

export function createWorkbench(container, callbacks = {}) {
  return new Workbench3D(container, callbacks);
}

