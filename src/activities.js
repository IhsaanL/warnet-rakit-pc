import { BUILD_ITEMS, BUILD_CATS, orderHardwareTier, orderHardware, buildError,
  buildLaborCost, buildPayoutFor, formatRupiah as rp } from './state.js';
import { en, translate } from './language.js';

export const activity = document.getElementById('activity');
const guide = {
  CPU: ['Menjalankan instruksi aplikasi. Lebih banyak inti membantu saat banyak tugas berjalan bersamaan.', 'Executes instructions. More cores help with simultaneous tasks.'],
  GPU: ['Menggambar tampilan 3D. Resolusi lebih tinggi berarti lebih banyak piksel untuk diproses.', 'Renders 3D scenes. Higher resolutions require processing more pixels.'],
  RAM: ['Menyimpan data yang sedang dipakai. DDR4 dan DDR5 perlu slot berbeda.', 'Holds active data. DDR4 and DDR5 require different slots.'],
  PSU: ['Mengubah listrik AC menjadi DC. Sisakan kapasitas untuk lonjakan daya saat beban tinggi.', 'Converts AC to DC. Allow headroom for power spikes under load.'],
  Cooler: ['Memindahkan panas CPU ke udara. Pasta termal mengisi celah antara CPU dan pendingin.', 'Transfers CPU heat to the air. Thermal paste fills gaps between the chip and cooler.'],
  Case: ['Melindungi komponen. Periksa ruang untuk GPU, radiator dan jalur udara.', 'Protects parts. Check GPU clearance, radiator space and airflow.'],
  Motherboard: ['Menghubungkan komponen. Soket harus cocok dengan CPU. Di sini papan dipilih otomatis sesuai CPU dan RAM.', 'Connects parts. The socket must fit the CPU. The game matches the board to your CPU and RAM.'],
  SSD: ['Menyimpan sistem dan berkas saat listrik mati. SSD yang cepat memperpendek waktu muat.', 'Keeps files and the OS when power is off. Fast storage reduces loading times.'],
};
function open(title, body) {
  activity.innerHTML = `<button class="btn btn-chip" aria-label="Close">✕</button><h2 id="activity-title"></h2>${body}`;
  activity.querySelector('h2').textContent = title;
  activity.querySelector('button').onclick = () => activity.close();
  activity.showModal();
  activity.scrollTop = 0;
}

export function showGuide() {
  open(en ? 'PC parts guide' : 'Kenali Komponen PC', Object.entries(guide).map(([key, desc]) =>
    `<p><b>${key}</b><br>${desc[+en]}</p>`).join(''));
}

export function configureBuild(order, start) {
  const tier = orderHardwareTier(order);
  open(translate(order.title), `<p></p><form>${BUILD_CATS.map(cat =>
    `<label>${cat}<select name="${cat}">${BUILD_ITEMS.filter(i => i.cat === cat).map(i =>
      `<option value="${i.tier}" ${i.tier === (order.config?.[cat] || tier) ? 'selected' : ''}>${i.name} · ${rp(i.price)}</option>`
    ).join('')}</select><small>${guide[cat][+en]}</small></label>`).join('')}
    <footer><output aria-live="polite"></output><button class="btn btn-mint">${en ? 'Build PC' : 'Mulai Rakit'}</button></footer></form>`);
  activity.querySelector('p').textContent = order.customer + ' · ' + translate(order.note || order.target);
  const form = activity.querySelector('form');
  const read = () => Object.fromEntries(new FormData(form));
  form.onchange = () => {
    const draft = { ...order, config: read() };
    const hw = orderHardware(draft);
    const error = buildError(draft);
    form.querySelector('output').textContent = `Perf ${hw.performanceScore} · ⚡ ${hw.wattage}W · ${en ? 'Labor' : 'Upah'} ${rp(buildLaborCost(order))}\nTotal ${rp(buildPayoutFor(draft))} / ${rp(order.budget*1e6)}\n${translate(error)}`;
    form.querySelector('button').disabled = !!error;
  };
  form.onsubmit = event => {
    event.preventDefault();
    const config = read();
    if (buildError({ ...order, config })) return;
    activity.close();
    start(config);
  };
  form.onchange();
}

export function cook(station, serve) {
  const order = station.customer?.order;
  if (!order || activity.open) return;
  const steps = order.kind === 'mie'
    ? (en ? ['Boil water','Cook noodles','Add seasoning'] : ['Didihkan air','Masak mie','Beri bumbu'])
    : (en ? ['Brew tea','Stir in sugar','Add ice'] : ['Seduh teh','Aduk gula','Tambah es']);
  open(order.icon + ' ' + translate(order.label), `<p>${en ? 'Tap in the green zone three times for a 25% bonus.' : 'Tekan di zona hijau tiga kali untuk bonus 25%.'}</p>
    <div class="cook-track"><i></i></div><p aria-live="polite"></p><button class="btn btn-mint"></button>`);
  const button = activity.lastElementChild;
  let step = 0, hits = 0;
  const next = () => {
    button.textContent = (step + 1) + '/3 · ' + steps[step];
    activity.querySelector('i').style.animationDuration = (1.4 - step*.22) + 's';
  };
  next();
  button.onclick = () => {
    const bar = activity.querySelector('.cook-track').getBoundingClientRect();
    const pos = (activity.querySelector('i').getBoundingClientRect().left + 3 - bar.left) / bar.width;
    const good = pos >= .34 && pos <= .66;
    if (good) hits++;
    button.previousElementSibling.textContent = (good ? '✓ ' : '× ') + hits + '/3';
    if (++step < 3) return next();
    activity.close();
    if (station.customer?.order === order) serve(hits === 3);
  };
}
