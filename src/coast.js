/* Retro coastal district. Coordinates share the floor's isometric projection. */
const TAU = Math.PI * 2;
const ink = '#214858';
const coral = '#f37259';
const linen = '#fff4d9';
const sun = '#ffca65';

function ellipse(c, x, y, rx, ry, fill, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function shape(c, path, fill, stroke, width = 1) {
  const p = new Path2D(path);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p); }
}

function line(c, x1, y1, x2, y2, color, width) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function gradient(c, x1, y1, x2, y2, ...colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

// Split leaves with a lit upper face and a darker underside.
function frond(c, x, y, angle, scale, dark, light) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  shape(c, 'M0 0 Q20 -32 60 -19 Q81 -13 95 14 L76 3 L72 -6 L72 2 L55 -3 L50 -14 L50 -4 L31 -6 L25 -14 L26 -5 Q11 -5 0 0Z', dark, '#165f604d', 1.5);
  shape(c, 'M0 0 Q20 -32 60 -19 Q81 -13 95 14 Q59 -25 0 0', light);
  shape(c, 'M0 0 Q47 -23 80 0', null, '#e7f48973', 1.8);
  c.restore();
}

function palm(c, x, y, size, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -size : size, size);
  ellipse(c, -15, 2, 56, 13, '#215c6040', 0.08);
  shape(c, 'M-12 0 Q-13 -63 18 -132 L27 -130 Q3 -60 11 0 Q0 6 -12 0', '#a06140', '#78503c', 2);
  shape(c, 'M-8 -2 Q-10 -66 20 -128 L24 -128 Q1 -62 1 0Z', '#d99355');
  for (let j = 1; j < 10; j++) {
    const u = j / 10, dx = 25 * u * u - 2 * u, r = 10 - 5 * u;
    line(c, dx - r, -130 * u, dx + r, 3 - 130 * u, '#774b3988', 2.5);
  }
  c.translate(22, -128);
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    frond(c, 0, 0, side === 1 ? -0.87 : -0.67, .77, '#197966', '#51b67a');
    frond(c, 0, 0, side * .12 - .2, side === 1 ? .88 : 1.04, '#1c8e72', '#7acb77');
    frond(c, 0, 0, side === 1 ? .43 : .63, .9, '#116859', '#25a174');
    c.restore();
  }
  ellipse(c, -6, 7, 7, 8, '#9c5933');
  ellipse(c, 5, 10, 7, 7, '#c57a3a');
  frond(c, 2, 1, 1.12, .64, '#127b69', '#4cbc77');
  c.restore();
}

function bush(c, x, y, size, flower = false) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  ellipse(c, 0, 1, 34, 9, '#23544840');
  for (let i = 0; i < 8; i++) {
    const a = (i - 3.5) * .42;
    const r = 10 + (i * 17) % 10;
    ellipse(c, Math.sin(a) * 19, -Math.cos(a) * 12 - 6, 7, r,
      ['#2a8d68','#58b66b','#22856b','#8ac863'][i % 4], a);
  }
  for (let i = -2; i <= 2; i++) {
    ellipse(c, i * 10, -7, 6, 12, i % 2 ? '#71c66d' : '#3fa478', i * .57);
  }
  if (flower) {
    for (const [fx, fy] of [[-14,-13],[9,-23],[18,-7]]) {
      for (let j = 0; j < 5; j++) {
        const a = TAU * j / 5;
        ellipse(c, fx + 4 * Math.sin(a), fy + 4 * Math.cos(a), 3, 3, fx < 0 ? linen : coral);
      }
      ellipse(c, fx, fy, 2.4, 2.4, sun);
    }
  }
  c.restore();
}

function parasol(c, x, y, color) {
  c.save();
  c.translate(x, y);
  ellipse(c, -15, 5, 53, 21, '#b3775655');
  line(c, 0, 0, 0, -95, '#99664b', 5);
  line(c, -1, 0, -1, -92, linen, 2);
  c.translate(0, -65);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, b = (i + 1) * TAU / 12;
    c.beginPath();
    c.moveTo(0, -32);
    c.lineTo(Math.cos(a) * 59, Math.sin(a) * 25);
    c.quadraticCurveTo(Math.cos((a + b) / 2) * 66, Math.sin((a + b) / 2) * 25 + 10, Math.cos(b) * 59, Math.sin(b) * 25);
    c.closePath();
    c.fillStyle = i % 2 ? linen : color;
    c.fill();
    c.strokeStyle = '#b679551f'; c.lineWidth = 1; c.stroke();
  }
  ellipse(c, 0, -32, 5, 4, linen);
  c.restore();
}

function beach(c) {
  // Striped towels, a pair of sandals and a volleyball.
  c.save();
  c.transform(1, .5, -1, .5, 101, 422);
  c.fillStyle = '#cb9259'; c.fillRect(0, 4, 79, 39);
  c.fillStyle = linen; c.fillRect(0, 0, 79, 39);
  c.fillStyle = '#38a8ad';
  for (let i = 0; i < 6; i++) c.fillRect(4 + i * 13, 0, 7, 39);
  c.restore();
  ellipse(c, 90, 459, 5, 9, coral, .8);
  ellipse(c, 101, 465, 5, 9, coral, .8);
  parasol(c, 121, 409, coral);
  ellipse(c, 222, 459, 14, 6, '#aa634944');
  ellipse(c, 225, 449, 12, 12, linen);
  shape(c,'M214 445 Q222 433 231 439 Q225 444 224 450Z',coral);
  shape(c,'M224 450 Q229 447 237 448 Q237 458 227 460Z','#40aece');
  parasol(c, -92, 474, '#39ada0');
  // Clusters framing the beach, leaving the access path clear.
  for (const [x,y,s] of [[238,307,.95],[-56,592,1.22],[100,714,1.5],[405,767,.76]]) {
    palm(c, x, y, s, x % 2 === 0);
    bush(c, x - 19, y + 5, s, true);
    bush(c, x + 21, y + 11, s * .8);
  }
  for (let i = 0; i < 85; i++) {
    const x = i * 71 % 830 - 290, y = 380 - .5 * x + (i * 107 % 188);
    ellipse(c, x, y, 2 + i % 4, 1.6, i % 3 ? '#bc84452e' : '#fff3c7');
  }
}

function boat(c, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(-.15);
  ellipse(c, -4, 5, 52, 11, '#19799166');
  shape(c, 'M-47 -8 Q0 1 46 -8 L29 9 Q-15 17 -41 4Z', coral, '#3e6a77', 2);
  shape(c, 'M-47 -8 Q0 -18 46 -8 Q8 6 -47 -8', linen, '#fff9db', 3);
  line(c, 0, -6, 0, -81, '#476575', 3);
  shape(c, 'M-4 -78 L-4 -15 L-40 -12Z', linen);
  shape(c, 'M4 -63 L36 -16 L4 -14Z', '#ffc265');
  shape(c, 'M-26 -39 L-4 -42 L-4 -32 L-31 -29Z', coral);
  shape(c, 'M0 -82 L20 -76 L0 -71Z', coral);
  c.restore();
}

function waterfront(c, iso, roomW) {
  const quad = (x, y, w, d, color, border) => {
    const pts = [iso(x,y), iso(x+w,y), iso(x+w,y+d), iso(x,y+d)];
    c.beginPath();
    for (const p of pts) c.lineTo(p.x, p.y);
    c.closePath();
    c.fillStyle = color; c.fill();
    if (border) { c.strokeStyle = border; c.lineWidth = 1; c.stroke(); }
  };
  const rail = (x1,y1,x2,y2,color,width,z = 0) => {
    const a = iso(x1,y1,z), b = iso(x2,y2,z);
    line(c,a.x,a.y,b.x,b.y,color,width);
  };
  // Continuous two-lane road with a paved promenade and painted kerbstones.
  quad(-28,-7,80,7,'#e7c59c');
  for (let i = -10; i < 32; i++) {
    for (let j = -7; j < 0; j++) {
      if (j === -4 || j === -5) continue;
      quad(i,j,1,1,(i+j)%2 ? '#efd7ad' : '#f6deb7','#daba90');
    }
  }
  quad(-28,-5.3,80,3,'#647885');
  rail(-28,-5.1,52,-5.1,'#c4ccbc',2);
  rail(-28,-2.5,52,-2.5,'#c4ccbc',2);
  c.setLineDash([22,18]);
  rail(-28,-3.8,52,-3.8,'#ffe1a0',3);
  c.setLineDash([]);
  for (let i = -12; i < 32; i++) {
    rail(i,-2.25,i+1,-2.25,i%2 ? '#e89772' : linen,5);
    rail(i,-5.36,i+1,-5.36,i%2 ? '#e89772' : linen,5);
    if (i%2 === 0) {
      const post = iso(i,-6.9);
      line(c,post.x,post.y,post.x,post.y-28,ink,6);
      rail(i,-6.9,i+2,-6.9,'#336578',4,23);
      rail(i,-6.9,i+2,-6.9,linen,2,25);
    }
  }
  for (let i = 0; i < 7; i++) quad(10.6+i*.32,-5,.17,2.45,'#fff8dfeb');
  for (const i of [3, 10, 17, 22, 26]) {
    const p = iso(i,-6.2);
    palm(c, p.x, p.y, i % 2 ? .82 : 1.12, i%8===3);
    bush(c,p.x,p.y+3,.98,true);
    bush(c,p.x+41,p.y+22,.82);
  }
  // Timber deck and steps around the open sides of the shop.
  quad(-.5,0,roomW+3,10.2,'#b37952');
  for (let i = 0; i < 24; i++) {
    quad(-.5,i*.42,roomW+3,.42,i%3 ? '#e8ae78' : '#f1bd87','#bd865e');
  }
  rail(-.5,10.1,roomW+2.5,10.1,linen,4);
  rail(roomW+2.47,10.1,roomW+2.47,0,linen,4);
  for (let i = 0; i < roomW + 2; i += 2) {
    const p = iso(i,10.18);
    if (i <= 6 || i % 6 === 0) continue;
    bush(c,p.x+12,p.y+6,.92,true);
    bush(c,p.x-27,p.y-8,.72);
  }
  for (let i = 0; i < 4; i++) {
    quad(3.35,10.15+i*.39,2.6,.4,'#f3c28f','#b48056');
  }
  for (let j = 1.2; j < 10; j+=1.4) {
    const p = iso(roomW+2.6,j);
    bush(c,p.x,p.y+6,.96, j%3 < 1);
  }
  const garden = iso(roomW+4.8,4.2);
  palm(c,garden.x,garden.y,1.17);
  bush(c,garden.x,garden.y+4,1.2,true);
  bush(c,garden.x+42,garden.y+18,.92);
  palm(c,garden.x+222,garden.y+127,1.5,true);
  bush(c,garden.x+212,garden.y+138,1.6,true);
  for (const [x,y,s] of [[290,764,1.18],[591,903,1.35],[800,950,.95],[958,886,1.25]]) {
    palm(c,x,y,s);
    bush(c,x-12,y,1.2,true);
    bush(c,x+36,y+7,1.05);
  }
}

function shorelinePath() {
  const path = new Path2D();
  path.moveTo(-4000,4000);
  for (let x = -4000; x <= 5000; x+=12) {
    const edge = Math.max(310 - x * .5, x * .5 - 512);
    path.lineTo(x, edge + Math.sin(x*.013)*17 + Math.sin(x*.039)*4);
  }
  path.lineTo(5000,4000);
  path.closePath();
  return path;
}

// Cache detailed static art separately from water, traffic and time-of-day lighting.
export function createCoast(iso, roomW, quality) {
  const canvas = document.createElement('canvas');
  const scale = quality === 'high' ? 1.5 : 1;
  canvas.width = 2400 * scale;
  canvas.height = 1280 * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  c.translate(480,320);
  c.lineJoin = 'round'; c.lineCap = 'round';
  beach(c);
  waterfront(c,iso,roomW);
  return {canvas, roomW, quality, shore: shorelinePath(), iso};
}

export function drawCoast(c, cache, bounds, now, light) {
  c.save();
  c.fillStyle = gradient(c,160,340,20,10,'#91e8d2','#48c9c4','#249eaf');
  c.fillRect(...bounds);
  c.fillStyle = 'rgba(17,54,98,' + light.night*.54 + ')';
  c.fillRect(...bounds);
  const wave = Math.sin(now * .0012) * 3;
  for (const [offset, color] of [[-39,'#ccfff438'],[-19,'#cfffee77'],[-6,'#fffde9dd'],[1,'#f6d5a3']]) {
    c.save();
    c.translate(0,offset + wave);
    c.fillStyle = color;
    c.fill(cache.shore);
    c.restore();
  }
  c.save();
  c.translate(0,18);
  c.clip(cache.shore);
  c.translate(0,-18);
  c.fillStyle = gradient(c,290,366,335,475,'#ffe2a8','#ebcf91','#aecf8b');
  c.fillRect(...bounds);
  shape(c,'M-1600 1600 L-1600 220 L336 215 Q190 368 407 458 Q338 585 171 546 Q-140 521 -1600 1600','#ffe2a8');
  c.restore();
  for (let i = 0; i < 230; i++) {
    const x = (i*643)%2460 - 490, y = (i*197)%1090 - 496;
    if (y > Math.max(306 - x*.5, x*.5 - 520) - 11) continue;
    const t = now*.0013 + i;
    ellipse(c, x + 6*Math.cos(t), y, 7 + 4*Math.sin(t), 1.6, '#dafffa8c');
    if (i%5 === 0) ellipse(c,x+16,y-4,4,1.3,'#f2ffffb3');
  }
  boat(c, 325 + 3*wave, 115 + wave);
  // Continue the road beyond the cached detail at wide aspect ratios.
  if (bounds[1] < -320 || bounds[0] + bounds[2] > 1920) {
    const road = cache.iso(0,-3.8);
    c.save();
    c.translate(road.x,road.y);
    c.rotate(Math.atan(.5));
    c.fillStyle = '#eed3aa'; c.fillRect(-5000,-120,10000,262);
    c.fillStyle = '#647885'; c.fillRect(-5000,-56,10000,112);
    for (const y of [-49,49]) line(c,-5000,y,5000,y,'#c4ccbc',2);
    c.setLineDash([22,18]);
    line(c,-5000,0,5000,0,'#ffe1a0',3);
    c.restore();
  }
  c.drawImage(cache.canvas,-480,-320,2400,1280);
  if (light.lamp > .1) {
    // The promenade lights mark the shop edge after sunset.
    c.globalAlpha = light.lamp;
    for (let j = .65; j < 10; j += 1.4) {
      const p = cache.iso(cache.roomW+2.23,j);
      const glow = c.createRadialGradient(p.x,p.y,1,p.x,p.y,35);
      glow.addColorStop(0,'#fff6b0');
      glow.addColorStop(1,'#ffac4700');
      ellipse(c,p.x,p.y,35,26,glow);
      ellipse(c,p.x,p.y,5,3,'#fff4b4');
    }
  }
  c.restore();
}

// Wall artwork is drawn in wall-local coordinates, so every detail follows
// the same slope as the floor, including the player's custom shop sign.
function panel(c, x, y, w, h, radius, color, edge, weight = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fillStyle = color; c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = weight; c.stroke(); }
}

function sunset(c, x, y, radius) {
  c.save();
  c.translate(x,y);
  c.scale(radius/50,radius/50);
  ellipse(c,0,0,50,50,gradient(c,0,-50,0,50,'#ffe277','#ff9c52','#f5636b'));
  c.clip();
  for (let i = 0; i < 5; i++) line(c,-50,1+i*10,50,1+i*10,ink,1.7+i);
  c.restore();
}

function palmPrint(c, x, y, size) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  shape(c,'M-11 65 Q-13 23 0 0 Q-7 25 -5 65Z M0 0 Q-21 -21 -36 5 Q-13 -3 0 0 Q-27 -2 -30 23 Q-15 6 0 0 Q-10 -29 -21 -25 Q-2 -27 0 0 Q10 -29 25 -22 Q8 -11 0 0 Q25 -19 36 4 Q19 -4 0 0 Q29 6 24 23 Q9 7 0 0Z',ink);
  c.restore();
}

export function drawClubWalls(c, iso, roomW, {name, neon, light, minutes, upstairs, power}) {
  const left = iso(0,8,152), origin = iso(0,0,152);
  const w = roomW*42;
  c.save();
  c.transform(1,-.5,0,1,left.x,left.y);
  panel(c,-5,0,341,152,0,gradient(c,0,0,0,152,'#225664','#278885','#246769'),ink,3);
  for (let i = 0; i < 336; i+=16) line(c,i,1,i,151,'#153e5233',1.5);
  panel(c,0,117,336,35,0,'#193f51');
  for (let i = 0; i < 336; i+=8) line(c,i,118,i,151,'#438181',3);
  line(c,0,117,336,117,sun,4);
  // Vintage stripes and a sunset behind the illuminated nameplate.
  [sun,'#fb9857',coral].forEach((color,i) => line(c,2,55+i*8,335,55+i*8,color,7));
  sunset(c,168,62,47);
  palmPrint(c,113,49,.66);
  palmPrint(c,214,44,.77);
  c.save();
  if (power) {
    c.shadowBlur = neon ? 17 : 7;
    c.shadowColor = neon ? '#ff85d1' : '#9efce5';
  }
  panel(c,68,63,200,42,12,ink, power ? (neon ? '#ff97d9' : '#92f8db') : '#67918d',3);
  c.textAlign = 'center';
  c.fillStyle = power ? '#fff7cf' : '#b1c2bd';
  c.font = '800 21px "Baloo 2",sans-serif';
  c.fillText(name.toUpperCase(),168,85,180);
  c.font = '800 8px "Nunito",sans-serif';
  c.fillStyle = neon ? '#ffabdc' : '#7ee4cf';
  c.fillText(upstairs ? 'V I P   •   E S P O R T S' : 'I N T E R N E T   •   C A F É',168,97);
  c.restore();
  for (const x of [0,330]) panel(c,x-4,0,10,152,0,'#21485a',ink);
  panel(c,-6,-3,343,9,1,'#205565',ink);
  line(c,0,-3,335,-3,'#6fc3ad',3);
  c.restore();

  c.save();
  c.transform(1,.5,0,1,origin.x,origin.y);
  panel(c,0,0,w,152,0,gradient(c,0,0,0,152,'#f7b474','#ffe5b7','#fff0c9'),ink,3);
  for (let i = 0; i < w; i+=21) line(c,i,0,i,120,'#ba5f4022',1.4);
  panel(c,0,114,w,38,0,'#2b7375');
  for (let i = 0; i < w; i+=9) line(c,i,114,i,152,'#19545e',2);
  line(c,0,114,w,114,ink,5);
  line(c,0,112,w,112,'#dc8658',3);
  // Sea view and candy-striped awning.
  c.save();
  panel(c,35,27,152,74,6,gradient(c,0,24,0,100,light.night > .42 ? '#244469' : '#7ddae4',light.sky[1]),ink,5);
  c.clip();
  ellipse(c,145,61,18,18,light.night > .42 ? '#fff8cf' : '#ffe497');
  panel(c,34,75,155,29,0,light.night > .42 ? '#276284' : '#35b7b4');
  for (let i = 0; i < 6; i++) line(c,132+i%3*5,76+i*4,160-i%2*7,76+i*4,'#fff1ad99',2);
  palmPrint(c,60,61,.78);
  for (const x of [86,135]) line(c,x,27,x,102,ink,4);
  shape(c,'M89 26 L111 26 L70 101 L48 101Z M128 28 L134 28 L94 101 L87 101Z','#ffffff45');
  c.restore();
  panel(c,27,100,168,9,2,'#c97c4d','#854940');
  line(c,29,100,193,100,'#ffda93',3);
  for (let i = 0; i < 10; i++) {
    const x = 31+i*16;
    panel(c,x,20,16.2,22,[0,0,8,8],i%2 ? linen : coral);
    line(c,x,21,x+16,21,i%2 ? '#fffefa' : '#ffa079',3);
  }
  // Clock hands follow the simulation time.
  ellipse(c,222,51,19,19,ink);
  ellipse(c,222,51,16,16,linen);
  for (const [period, length] of [[720,9],[60,13]]) {
    const a = minutes/period*TAU;
    line(c,222,51,222+Math.sin(a)*length,51-Math.cos(a)*length,ink,2.4);
  }
  ellipse(c,222,51,3,3,coral);
  if (w > 480) {
    panel(c,493,25,112,62,3,'#184e5f',linen,4);
    sunset(c,549,56,26);
    palmPrint(c,526,50,.48);
    c.font = '800 18px "Baloo 2",sans-serif';
    c.textAlign = 'center';
    c.fillStyle = linen; c.fillText('VIP',550,65);
  }
  panel(c,0,-3,w+4,10,1,'#234d5e',ink);
  line(c,0,-3,w,-3,'#91cfa4',3);
  for (const x of [0,w]) panel(c,x-4,0,8,152,0,'#285664',ink);
  c.restore();
}

export function drawShopDoor(c, iso, now, night) {
  const a = iso(9.16,0,137);
  c.save();
  c.transform(1,.5,0,1,a.x,a.y);
  panel(c,0,0,76,137,3,'#217378',ink,4);
  panel(c,8,8,60,114,3,gradient(c,0,8,0,122,night ? '#446184' : '#63cddb',night ? '#2e405d' : '#d3f8e2'),ink,3);
  shape(c,'M9 51 L44 9 L59 9 L9 70Z M9 78 L67 10 L67 20 L9 89Z','#fff7d65e');
  panel(c,8,87,60,9,1,'#3b9d94',ink);
  panel(c,57,63,6,18,3,sun,ink);
  c.save();
  c.translate(36,30);
  c.rotate(Math.sin(now*.0017)*.045);
  shape(c,'M-17 15 L0 0 L17 15',null,ink,1.5);
  panel(c,-22,14,44,19,4,coral,linen);
  c.textAlign = 'center'; c.fillStyle = linen;
  c.font = '800 12px "Baloo 2",sans-serif'; c.fillText('OPEN',0,28);
  c.restore();
  c.restore();
  const mat = iso(9.16,0);
  c.save();
  c.transform(1,.5,-1,.5,mat.x,mat.y);
  panel(c,0,1,76,35,3,'#145564',ink);
  panel(c,4,5,68,27,1,'#217575','#f5c77a');
  c.textAlign = 'center'; c.fillStyle = linen;
  c.font = '800 13px "Baloo 2",sans-serif'; c.fillText('MASUK',38,23);
  c.restore();
}

export function drawFloorPrint(c, iso) {
  const center = iso(4.55,4.05);
  c.save();
  c.translate(center.x, center.y);
  c.scale(1,.5);
  c.globalAlpha = .75;
  ellipse(c,0,0,90,90,'#db905e');
  ellipse(c,0,0,87,87,linen);
  ellipse(c,0,0,82,82,'#327d79');
  ellipse(c,0,0,76,76,linen);
  sunset(c,0,-3,64);
  palmPrint(c,-32,-17,1.05);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0,10+i*10);
    shape(c,'M-58 7 Q-43 -7 -25 7 T9 7 T43 7 T62 7',null,linen,8);
    shape(c,'M-58 7 Q-43 -7 -25 7 T9 7 T43 7 T62 7',null,'#237f82',5);
    c.restore();
  }
  c.restore();
}
