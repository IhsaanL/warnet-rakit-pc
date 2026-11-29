/* Two tactile repair minigames: MCB breaker/voltage and RJ45 crimping.
   Every timer and listener is cleaned up on close so the sim never freezes. */
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);

/* ---------------- MCB breaker + 220V needle ---------------- */
export function createPowerMinigame({ onSuccess, onClose } = {}) {
  const modal = $('power-modal');
  const row = $('breaker-row');
  const gauge = $('voltage-gauge');
  const lockBtn = $('btn-power-lock');
  const note = $('power-note');
  const closeBtn = $('btn-power-close');
  if (!modal || !row || !gauge || !lockBtn) {
    return { open() {}, close() {}, isOpen: () => false };
  }

  let raf = 0;
  let phase = 0;
  let open = false;
  let breakersUp = 0;
  let needle = null;

  function setNote(text, bad = false) {
    if (!note) return;
    note.textContent = text;
    note.style.color = bad ? '#c05a44' : '';
  }

  function buildGauge() {
    gauge.innerHTML = `
      <div class="gauge-zones">
        <span class="gauge-zone low">180V</span>
        <span class="gauge-zone good">220V</span>
        <span class="gauge-zone high">260V</span>
      </div>
      <div class="gauge-needle"></div>
      <div class="gauge-pin"></div>`;
    needle = gauge.querySelector('.gauge-needle');
  }

  function reset() {
    breakersUp = 0;
    phase = 0;
    row.innerHTML = '';
    for (let index = 0; index < 3; index += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'breaker';
      button.innerHTML = `
        <span class="breaker-track"><span class="breaker-lever"></span></span>
        <span class="breaker-pilot"></span>
        <span class="breaker-label">MCB ${index + 1}</span>`;
      button.addEventListener('click', () => {
        if (button.classList.contains('is-up')) return;
        button.classList.add('is-up');
        breakersUp += 1;
        audio.play('click');
        if (breakersUp === 3) {
          lockBtn.disabled = false;
          setNote('Semua MCB naik. Kunci jarum tepat di zona hijau 220V.');
        }
      });
      row.appendChild(button);
    }
    lockBtn.disabled = true;
    buildGauge();
    setNote('Naikkan 3 saklar MCB, lalu kunci jarum di zona hijau 220V.');
  }

  function tick() {
    if (!open) return;
    phase += 0.045;
    const angle = Math.sin(phase) * 46;
    if (needle) needle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    raf = requestAnimationFrame(tick);
  }

  function close(viaUser = false) {
    if (!open) return;
    open = false;
    cancelAnimationFrame(raf);
    raf = 0;
    modal.hidden = true;
    if (viaUser) onClose?.();
  }

  function lock() {
    if (breakersUp < 3) {
      setNote('Masih ada MCB yang turun. Naikkan semuanya dulu.', true);
      audio.play('error');
      return;
    }
    const angle = Math.sin(phase) * 46;
    if (Math.abs(angle) > 24) {
      setNote('Jarum belum di zona 220V. Coba klik saat jarum di tengah.', true);
      audio.play('error');
      return;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    modal.hidden = true;
    open = false;
    onSuccess?.();
  }

  closeBtn?.addEventListener('click', () => close(true));
  lockBtn.addEventListener('click', lock);

  return {
    open() {
      if (open) return;
      open = true;
      reset();
      modal.hidden = false;
      audio.init();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    },
    close,
    isOpen: () => open,
  };
}

/* ---------------- RJ45 twisted-pair crimping ---------------- */
const PAIRS = [
  { id: 'orange', label: 'Orange', color: '#f08a3c' },
  { id: 'green', label: 'Green', color: '#5ec98a' },
  { id: 'blue', label: 'Blue', color: '#5b9ce8' },
];

export function createLanMinigame({ onSuccess, onClose } = {}) {
  const modal = $('lan-modal');
  const board = $('lan-board');
  const note = $('lan-note');
  const closeBtn = $('btn-lan-close');
  if (!modal || !board) {
    return { open() {}, close() {}, isOpen: () => false };
  }

  let open = false;
  let selectedPair = null;
  let linked = 0;
  let successTimer = 0;

  function setNote(text, bad = false) {
    if (!note) return;
    note.textContent = text;
    note.style.color = bad ? '#c05a44' : '';
  }

  function clearSelection() {
    selectedPair = null;
    board.querySelectorAll('.lan-node.is-selected').forEach((node) => node.classList.remove('is-selected'));
  }

  function build() {
    linked = 0;
    clearSelection();
    const pins = PAIRS.slice().sort(() => Math.random() - 0.5);
    const pairsHtml = PAIRS.map((pair) => `
      <button type="button" class="lan-node" data-pair="${pair.id}">
        <span class="dot" style="background:${pair.color}"></span>${pair.label}
      </button>`).join('');
    const pinsHtml = pins.map((pair) => `
      <button type="button" class="lan-node" data-pin="${pair.id}">
        <span class="dot" style="background:${pair.color}"></span>Pin ${pair.label}
      </button>`).join('');
    board.innerHTML = `
      <div class="lan-col">
        <span class="lan-side-label">Twisted pair</span>
        ${pairsHtml}
      </div>
      <div class="lan-jack">RJ45<br />8P8C</div>
      <div class="lan-col">
        <span class="lan-side-label">Pin konektor</span>
        ${pinsHtml}
      </div>`;
    setNote('Klik satu pasangan kabel, lalu klik pin RJ45 yang warnanya sama.');
  }

  function tryLink(pairId, pinId, pairNode, pinNode) {
    if (pairId === pinId) {
      pairNode.classList.add('is-linked');
      pinNode.classList.add('is-linked');
      pairNode.disabled = true;
      pinNode.disabled = true;
      linked += 1;
      audio.play('cable');
      clearSelection();
      if (linked === PAIRS.length) {
        setNote('Semua pair terkunci. Sinyal LAN kembali stabil!');
        successTimer = window.setTimeout(() => {
          successTimer = 0;
          if (open) close(false);
          onSuccess?.();
        }, 350);
      } else {
        setNote(`Pair ${linked}/3 tersambung. Lanjut pasangan berikutnya.`);
      }
      return;
    }
    pairNode.classList.add('is-wrong');
    pinNode.classList.add('is-wrong');
    window.setTimeout(() => {
      pairNode.classList.remove('is-wrong');
      pinNode.classList.remove('is-wrong');
    }, 320);
    clearSelection();
    audio.play('error');
    setNote('Warna tidak cocok. Pasangan harus ke pin yang sama.', true);
  }

  board?.addEventListener('click', (event) => {
    const node = event.target.closest('.lan-node');
    if (!node || node.disabled) return;
    if (node.dataset.pair) {
      clearSelection();
      selectedPair = node.dataset.pair;
      node.classList.add('is-selected');
      return;
    }
    if (!node.dataset.pin) return;
    if (!selectedPair) {
      setNote('Pilih pasangan kabel dulu, lalu klik pin tujuannya.', true);
      return;
    }
    const pairNode = board.querySelector(`.lan-node[data-pair="${selectedPair}"]`);
    if (!pairNode || pairNode.disabled) return;
    tryLink(selectedPair, node.dataset.pin, pairNode, node);
  });

  function close(viaUser = false) {
    if (!open) return;
    open = false;
    if (successTimer) {
      window.clearTimeout(successTimer);
      successTimer = 0;
    }
    modal.hidden = true;
    clearSelection();
    if (viaUser) onClose?.();
  }

  closeBtn?.addEventListener('click', () => close(true));

  return {
    open() {
      if (open) return;
      open = true;
      build();
      modal.hidden = false;
      audio.init();
    },
    close,
    isOpen: () => open,
  };
}
