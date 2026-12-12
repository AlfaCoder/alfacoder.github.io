/* Katze in der Börde: kleines Laufspiel, ohne Bibliotheken.
   Alles wird mit Canvas gezeichnet, Pixelgrafik selbst entworfen.
   Es wird nichts gespeichert, auch der Rekord nur bis zum Neuladen. */
(() => {
'use strict';
const W = 256, H = 110, HZ = 74, MB = 86, GY = 94, CX = 26;
const C = {bg:'#0a0a0a', ink:'#ededed', soft:'#a3a3a3', dim:'#8a8a8a'};
const cv = document.getElementById('game');
if (!cv) return;
const ctx = cv.getContext('2d');
const live = document.getElementById('game-live');
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- Pixelgrafik ---------- */
function sprite(rows, pal) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const p = pal[r[i]]; if (p) { x.fillStyle = p; x.fillRect(i, j, 1, 1); } } });
  return c;
}
function grid(w, h, f) { const r = []; for (let j = 0; j < h; j++) { let s = ''; for (let i = 0; i < w; i++) s += f(i, j) || '.'; r.push(s); } return r; }
function canvasRows(w, h, paint) { // kleine Zeichenhilfe für zusammengesetzte Motive
  const g = Array.from({length: h}, () => Array(w).fill('.'));
  const rect = (x, y, ww, hh, ch) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (j >= 0 && j < h && i >= 0 && i < w) g[j][i] = ch; };
  const circ = (cx, cy, r, ch, inner, ri) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = Math.hypot(i - cx, j - cy); if (d <= r) g[j][i] = (inner && d <= ri) ? inner : ch; } };
  paint(rect, circ);
  return g.map(r => r.join(''));
}

const CAT = {'#': C.ink, '+': C.soft};
const HEAD = [
  '.............#....#.',
  '.............##..##.',
  '#............######.',
  '#............#.##.#.',
  '.#...........#######'];
const HEAD_BLINK = HEAD.slice(); HEAD_BLINK[3] = '#............######.';
const BODY = [
  '.#.###############..',
  '..##+##+##+#######..',
  '...##############...',
  '...#############....'];
const LEG1 = ['...##........##.....', '..##..........##....', '.##............##...'];
const LEG2 = ['....##......##......', '.....##....##.......', '.....##....##.......'];
const LEGJ = ['..##..........##....', '.##............##...', '....................'];
const S_RUN1 = sprite([...HEAD, ...BODY, ...LEG1], CAT);
const S_RUN2 = sprite([...HEAD, ...BODY, ...LEG2], CAT);
const S_JUMP = sprite([...HEAD, ...BODY, ...LEGJ], CAT);
const S_IDLE = sprite([...HEAD, ...BODY, ...LEG2], CAT);
const S_BLINK = sprite([...HEAD_BLINK, ...BODY, ...LEG2], CAT);
const DUCK_TOP = [
  '................#...#.',
  '................#####.',
  '................#.#.##',
  '##.#################..',
  '...##+##+##+#######...',
  '...################...'];
const S_DUCK1 = sprite([...DUCK_TOP, '...##..........##.....', '..##..........##......'], CAT);
const S_DUCK2 = sprite([...DUCK_TOP, '.....##.....##........', '.....##.....##........'], CAT);

const OB = {'#': C.ink, '+': C.soft, '-': '#5c5c5c'};
const S_BEET = sprite([
  '..+...+..',
  '.++..++..',
  '..++++...',
  '...++....',
  '..#####..',
  '.#######.',
  '#########',
  '####-####',
  '.#######.',
  '..#####..',
  '...###...'], OB);
const S_BALE = sprite(grid(14, 14, (i, j) => {
  const d = Math.hypot(i - 6.5, j - 6.5);
  if (d > 7) return '.'; if (d > 6.1) return '#';
  if (Math.abs(d - 4.2) < .55 || Math.abs(d - 1.8) < .55) return '-'; return '+';
}), OB);
const S_STONE = sprite(grid(11, 6, (i, j) => {
  const dx = (i - 5) / 5.6, dy = (j - 6) / 6.2;
  return dx * dx + dy * dy <= 1 ? ((i * 7 + j * 3) % 5 === 0 ? '-' : '+') : '.';
}), OB);
const S_KITE1 = sprite([
  '##.........##.',
  '.##.......##..',
  '..###...###...',
  '#############.',
  '..........#.#.',
  '.........#...#',
  '..............'], OB);
const S_KITE2 = sprite([
  '..............',
  '..............',
  '..............',
  '#############.',
  '..###...###.#.',
  '.##.......##.#',
  '##.........##.'], OB);
const S_MOUSE1 = sprite(['.#......', '####....', '#####---', '.#.#....'], OB);
const S_MOUSE2 = sprite(['.#......', '####..-.', '#####-.-', '..#.#...'], OB);

/* Hintergrund: bewusst gedämpft, damit Hindernisse vorne klar bleiben */
const BG = {'#': '#3a3a3a', '+': '#4a4a4a', '-': '#1f1f1f', '*': '#5a5a5a'};
const S_TRACTOR = sprite(canvasRows(26, 16, (rect, circ) => {
  rect(4, 0, 7, 1, '#'); rect(4, 1, 1, 6, '#'); rect(10, 1, 1, 6, '#'); rect(5, 1, 5, 5, '-');
  rect(10, 5, 12, 4, '#'); rect(19, 2, 1, 3, '#'); rect(3, 6, 8, 3, '#');
  circ(6.5, 11, 4.5, '#', '-', 2); circ(19.5, 12.5, 3, '#', '-', 1.2);
}), BG);
const S_CHURCH = sprite(canvasRows(34, 36, (rect) => {
  rect(2, 10, 8, 26, '#');
  for (let j = 0; j < 8; j++) { const hw = j >> 1; rect(5 - hw, 2 + j, 2 + 2 * hw, 1, '+'); }
  rect(5, 0, 2, 3, '*'); rect(4, 1, 4, 1, '*');
  rect(10, 22, 23, 14, '#');
  for (let j = 0; j < 6; j++) rect(10, 16 + j, 18 + j, 1, '+');
  rect(5, 14, 2, 3, '-'); rect(14, 26, 2, 5, '-'); rect(20, 26, 2, 5, '-'); rect(26, 26, 2, 5, '-');
}), BG);
const S_TENT = sprite(canvasRows(46, 24, (rect) => {
  for (let j = 0; j < 8; j++) { const hw = Math.min(23, Math.round(3 + j * 2.9)); rect(23 - hw, j, 2 * hw, 1, '+'); }
  for (let i = 1; i < 45; i++) rect(i, 8, 1, 16, (Math.floor(i / 3) % 2) ? '#' : '+');
  rect(19, 13, 8, 11, '-');
}), BG);
const S_CROWN = sprite([
  '.....*.....',
  '....***....',
  '...*.*.*...',
  '..*..*..*..',
  '.*...*...*.',
  '*....*....*',
  '***********',
  '*+*+*+*+*+*',
  '***********',
  '+.+.+.+.+.+',
  '+...+.+...+'], BG);
const S_SACK = sprite(['..##..', '.####.', '######', '##+###', '######', '.####.'], BG);
const S_MIETE = sprite(grid(50, 8, (i, j) => {
  const top = 8 - Math.round(8 * Math.sqrt(Math.max(0, 1 - ((i - 24.5) / 25) ** 2)));
  return j >= top ? ((i + j * 2) % 3 === 0 ? '+' : '#') : '.';
}), BG);
const S_SBALE = sprite(grid(7, 7, (i, j) => { const d = Math.hypot(i - 3, j - 3); return d <= 3.4 ? (Math.abs(d - 1.8) < .5 ? '-' : '+') : '.'; }), BG);

/* ---------- Zustand ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
let S = 3, state = 'ready', last = 0, raf = 0, visible = true;
let clock = 0, runTime = 0, speed = 0, dist = 0, score = 0, bonus = 0, best = 0, overAt = 0;
const cat = {y: 0, vy: 0, air: false, duck: false, hold: false};
let obs = [], mids = [], fars = [], clouds = [], parts = [], texts = [], pebbles = [];
let nextObs = 0, nextMid = 0, lastMid = '';
const GRAV = 900, V0 = 250;

function fit() {
  const w = cv.clientWidth || W * 3, dpr = window.devicePixelRatio || 1;
  S = Math.max(1, Math.round(w * dpr / W));
  cv.width = W * S; cv.height = H * S;
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false;
  draw();
}

function midTypes() { return ['tractor', 'tractor', 'church', 'kartoffel', 'ernte', 'miete', 'bales']; }
function spawnMid(x) {
  let type; do { type = midTypes()[Math.random() * 7 | 0]; } while (type === lastMid);
  lastMid = type;
  const w = {tractor: 26, church: 34, kartoffel: 84, ernte: 84, miete: 50, bales: 40}[type];
  mids.push({type, x, w, vx: type === 'tractor' ? rnd(8, 16) : 0});
  return w;
}
function setupScene() {
  mids = []; fars = []; clouds = []; pebbles = []; lastMid = '';
  let x = rnd(0, 30); while (x < W + 20) x += spawnMid(x) + rnd(25, 80);
  nextMid = x - W;
  for (let fx = rnd(5, 30); fx < W + 90; fx += rnd(45, 85)) fars.push(turbine(fx));
  for (let i = 0; i < 4; i++) clouds.push({x: rnd(0, W), y: rnd(10, 40), w: rnd(14, 30) | 0});
  for (let i = 0; i < 14; i++) pebbles.push({x: rnd(0, W), y: GY + 2 + (rnd(0, 13) | 0)});
}
function turbine(x) { return {x, h: rnd(20, 34) | 0, ph: rnd(0, 6.3), sp: rnd(.9, 1.5)}; }

function reset() {
  obs = []; parts = []; texts = [];
  runTime = 0; dist = 0; bonus = 0; score = 0; speed = 105; nextObs = 120;
  Object.assign(cat, {y: 0, vy: 0, air: false, duck: false});
}

const KINDS = {
  beet:   {spr: S_BEET,  w: 9,  h: 11, hb: [1, 3, 7, 8]},
  beets:  {spr: S_BEET,  w: 17, h: 11, hb: [1, 3, 15, 8], twin: true},
  bale:   {spr: S_BALE,  w: 14, h: 14, hb: [1, 1, 12, 13]},
  stone:  {spr: S_STONE, w: 11, h: 6,  hb: [1, 1, 9, 5]},
  kiteLo: {spr: S_KITE1, w: 14, h: 7,  hb: [1, 2, 12, 4], bird: true, y: GY - 10},
  kiteHi: {spr: S_KITE1, w: 14, h: 7,  hb: [1, 2, 12, 4], bird: true, y: GY - 15},
  mouse:  {spr: S_MOUSE1, w: 8, h: 4,  hb: [0, 0, 8, 4], mouse: true}
};
function spawnObs() {
  const s = score, pool = ['beet', 'beet'];
  if (s > 60) pool.push('bale', 'stone');
  if (s > 150) pool.push('beets');
  if (s > 250) pool.push('kiteLo', 'kiteHi');
  const kind = pool[Math.random() * pool.length | 0], k = KINDS[kind];
  obs.push({kind, x: W + 10, y: k.y ?? GY - k.h, k});
  const gap = speed * 0.62 + rnd(30, 140) + (speed - 105) * 0.2;
  if (s > 20 && Math.random() < .3) obs.push({kind: 'mouse', x: W + 10 + gap * .5, y: GY - 4, k: KINDS.mouse});
  return gap;
}

/* ---------- Ablauf ---------- */
function start() { reset(); state = 'run'; say('Spiel läuft.'); loop(); }
function over() {
  state = 'over'; overAt = performance.now();
  best = Math.max(best, score);
  say(`Spiel vorbei. ${score} Punkte, Rekord ${best}.`);
  draw();
}
function pause() { if (state !== 'run') return; state = 'pause'; say('Pause.'); draw(); }
function press() {
  if (state === 'ready') return start();
  if (state === 'over') { if (performance.now() - overAt > 450) start(); return; }
  if (state === 'pause') { state = 'run'; say('Weiter.'); loop(); return; }
  cat.hold = true;
  if (!cat.air) { cat.vy = -V0; cat.air = true; cat.duck = false; }
}
function release() { cat.hold = false; }
function duck(on) { if (state === 'run') cat.duck = on; }
function say(t) { if (live) live.textContent = t; }

function update(dt) {
  clock += dt;
  for (const c of clouds) { c.x -= dt * 3 + (state === 'run' ? speed * dt * .04 : 0); if (c.x + c.w < 0) { c.x = W + rnd(0, 40); c.y = rnd(10, 40); } }
  if (state !== 'run') return;
  runTime += dt;
  speed = Math.min(240, 105 + runTime * 2.2);
  const dx = speed * dt;
  dist += dx;

  // Katze
  if (cat.air) {
    let g = GRAV;
    if (cat.vy < 0 && !cat.hold) g *= 2.2;
    if (cat.duck) g *= 2.6;
    cat.vy += g * dt; cat.y += cat.vy * dt;
    if (cat.y >= 0) { cat.y = 0; cat.vy = 0; cat.air = false; dust(); }
  }

  // Hintergrund
  for (const f of fars) f.x -= dx * .12;
  if (fars[0] && fars[0].x < -20) { fars.shift(); fars.push(turbine(fars[fars.length - 1].x + rnd(45, 85))); }
  for (const m of mids) m.x -= dx * .4 - m.vx * dt;
  mids = mids.filter(m => m.x + m.w > -20);
  nextMid -= dx * .4;
  if (nextMid <= 0) nextMid = spawnMid(W + 20) + rnd(25, 90);
  for (const p of pebbles) { p.x -= dx; if (p.x < 0) { p.x += W + rnd(0, 20); p.y = GY + 2 + (rnd(0, 13) | 0); } }

  // Hindernisse
  for (const o of obs) o.x -= dx + (o.k.bird ? 22 * dt : 0);
  obs = obs.filter(o => o.x + o.k.w > -5);
  nextObs -= dx;
  if (nextObs <= 0) nextObs = spawnObs();

  for (const p of parts) { p.x += p.vx * dt - dx * .5; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const t of texts) { t.y -= 14 * dt; t.life -= dt; }
  texts = texts.filter(t => t.life > 0);

  score = Math.floor(dist / 8) + bonus;

  // Zusammenstoß
  const low = cat.duck && !cat.air;
  const cb = low ? [CX + 4, GY - 7, 16, 6] : [CX + 4, GY - 11 + cat.y, 14, 10];
  for (const o of obs) {
    const h = o.k.hb, ob = [o.x + h[0], o.y + h[1], h[2], h[3]];
    if (cb[0] < ob[0] + ob[2] && cb[0] + cb[2] > ob[0] && cb[1] < ob[1] + ob[3] && cb[1] + cb[3] > ob[1]) {
      if (o.k.mouse) { o.gone = true; bonus += 25; texts.push({x: o.x, y: o.y - 4, t: '+25', life: .9}); }
      else return over();
    }
  }
  obs = obs.filter(o => !o.gone);
}
function dust() { for (let i = 0; i < 4; i++) parts.push({x: CX + 6 + i * 3, y: GY - 1, vx: rnd(-20, 10), vy: rnd(-14, -4), life: rnd(.2, .4)}); }

/* ---------- Zeichnen ---------- */
const pad = n => String(n).padStart(5, '0');
function font(px, wgt = 500) { ctx.font = `${wgt} ${px}px "IBM Plex Mono", ui-monospace, monospace`; }

function drawMid(m) {
  const x = Math.round(m.x);
  switch (m.type) {
    case 'tractor': {
      ctx.drawImage(S_TRACTOR, x, MB - 16);
      ctx.fillStyle = '#2a2a2a';
      for (let k = 0; k < 3; k++) { const a = (clock * 1.5 + k / 3) % 1; ctx.fillRect(Math.round(x + 19 - a * 8), Math.round(MB - 18 - a * 10), 2, 2); }
      break;
    }
    case 'church': ctx.drawImage(S_CHURCH, x, MB - 36); break;
    case 'miete': ctx.drawImage(S_MIETE, x, MB - 8); break;
    case 'bales': for (let i = 0; i < 4; i++) ctx.drawImage(S_SBALE, x + i * 10, MB - 7); break;
    case 'kartoffel': case 'ernte': {
      ctx.fillStyle = '#3a3a3a';
      ctx.fillRect(x, MB - 40, 1, 40); ctx.fillRect(x + 62, MB - 40, 1, 40);
      for (let i = 2; i < 62; i += 4) {               // Wimpelkette
        const y = Math.round(MB - 39 + 4 * Math.sin(Math.PI * i / 62));
        ctx.fillStyle = (i / 4 | 0) % 2 ? '#5a5a5a' : '#444';
        ctx.fillRect(x + i, y, 3, 1); ctx.fillRect(x + i + 1, y + 1, 1, 1);
      }
      ctx.drawImage(S_TENT, x + 8, MB - 24);
      ctx.fillStyle = '#121212'; ctx.fillRect(x + 9, MB - 33, 44, 7);
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x + 9, MB - 33, 44, 1); ctx.fillRect(x + 9, MB - 27, 44, 1);
      font(4.6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#9a9a9a';
      ctx.fillText(m.type === 'ernte' ? 'ERNTEDANKFEST' : 'KARTOFFELFEST', x + 31, MB - 29.6);
      if (m.type === 'kartoffel') {
        ctx.drawImage(S_SACK, x + 68, MB - 6); ctx.drawImage(S_SACK, x + 75, MB - 6);
        ctx.fillStyle = '#4a4a4a'; [[66, 1], [69, 0], [72, 1], [82, 1], [83, 0]].forEach(([dx, dy]) => ctx.fillRect(x + dx, MB - 1 - dy, 2, 1));
      } else {
        ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x + 70, MB - 32, 1, 32); ctx.fillRect(x + 70, MB - 32, 9, 1); ctx.fillRect(x + 78, MB - 31, 1, 3);
        ctx.drawImage(S_CROWN, x + 73, MB - 28);
      }
      break;
    }
  }
}

function draw() {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#161616';
  for (const c of clouds) { const x = Math.round(c.x), y = Math.round(c.y); ctx.fillRect(x, y, c.w, 2); ctx.fillRect(x + 4, y - 2, c.w - 9, 2); }
  // Windräder am Horizont
  ctx.fillStyle = '#2c2c2c'; ctx.strokeStyle = '#2c2c2c'; ctx.lineWidth = .8;
  for (const f of fars) {
    const x = Math.round(f.x), top = HZ - f.h;
    ctx.fillRect(x, top, 1, f.h); ctx.fillRect(x - 1, top - 1, 3, 2);
    const a0 = f.ph + (reduced && state !== 'run' ? 0 : clock * f.sp), L = f.h * .48;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = a0 + k * 2.094; ctx.moveTo(x + .5, top); ctx.lineTo(x + .5 + Math.cos(a) * L, top + Math.sin(a) * L); }
    ctx.stroke();
  }
  ctx.fillStyle = '#262626'; ctx.fillRect(0, HZ, W, 1);
  // Felder bis zum Horizont
  [[HZ + 4, .18, '#1a1a1a'], [HZ + 9, .28, '#1e1e1e']].forEach(([y, k, col]) => {
    ctx.fillStyle = col; const off = (dist * k) % 10;
    for (let x = -off; x < W; x += 10) ctx.fillRect(Math.round(x), y, 5, 1);
  });
  for (const m of mids) drawMid(m);
  // Boden vorne
  ctx.fillStyle = C.soft; ctx.fillRect(0, GY, W, 1);
  [[GY + 4, 14, '#333'], [GY + 8, 18, '#2a2a2a'], [GY + 13, 22, '#222']].forEach(([y, sp, col]) => {
    ctx.fillStyle = col; const off = dist % sp;
    for (let x = -off; x < W; x += sp) ctx.fillRect(Math.round(x), y, 5, 1);
  });
  ctx.fillStyle = '#4a4a4a'; for (const p of pebbles) ctx.fillRect(Math.round(p.x), p.y, 1, 1);
  // Hindernisse und Mäuse
  const flap = Math.floor(clock * 6) % 2;
  for (const o of obs) {
    const x = Math.round(o.x), y = Math.round(o.y);
    if (o.k.bird) ctx.drawImage(flap ? S_KITE1 : S_KITE2, x, y);
    else if (o.k.mouse) ctx.drawImage(flap ? S_MOUSE1 : S_MOUSE2, x, y);
    else { ctx.drawImage(o.k.spr, x, y); if (o.k.twin) ctx.drawImage(o.k.spr, x + 8, y); }
  }
  // Katze
  let spr, cy = GY - 12 + Math.round(cat.y);
  if (state === 'ready' || state === 'pause') spr = (clock % 3.2 < .14) ? S_BLINK : S_IDLE;
  else if (cat.air) spr = S_JUMP;
  else if (cat.duck) { spr = Math.floor(dist / 7) % 2 ? S_DUCK1 : S_DUCK2; cy = GY - 8; }
  else spr = Math.floor(dist / 7) % 2 ? S_RUN1 : S_RUN2;
  ctx.drawImage(spr, CX, cy);
  ctx.fillStyle = C.dim; for (const p of parts) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  font(6); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const t of texts) { ctx.fillStyle = C.ink; ctx.fillText(t.t, Math.round(t.x), Math.round(t.y)); }
  // Anzeige
  if (state !== 'ready') {
    font(7); ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillStyle = C.ink; ctx.fillText(pad(score), W - 6, 6);
    if (best) { ctx.fillStyle = C.dim; ctx.fillText('HI ' + pad(best), W - 36, 6); }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (state === 'ready') banner('KATZE IN DER BÖRDE', 'Leertaste, ↑ oder Tippen: springen · ↓: ducken');
  if (state === 'pause') banner('PAUSE', 'Weiter: Leertaste oder Tippen');
  if (state === 'over') banner('MIAU.', `${score} Punkte · Rekord ${best} · Nochmal: Leertaste oder Tippen`);
}
function banner(title, sub) {
  ctx.fillStyle = 'rgba(10,10,10,.78)'; ctx.fillRect(0, 22, W, 32);
  font(10, 500); ctx.fillStyle = C.ink; ctx.fillText(title, W / 2, 33);
  font(5.2, 400); ctx.fillStyle = C.soft; ctx.fillText(sub, W / 2, 45);
}

function loop() {
  cancelAnimationFrame(raf);
  last = performance.now();
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    update(dt); draw();
    const animateIdle = state === 'ready' && !reduced;
    if ((state === 'run' || animateIdle) && visible && !document.hidden) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

/* ---------- Eingabe ---------- */
const JUMP = ['Space', 'ArrowUp', 'KeyW'], DOWN = ['ArrowDown', 'KeyS'];
cv.addEventListener('keydown', e => {
  if (JUMP.includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); }
  else if (DOWN.includes(e.code)) { e.preventDefault(); duck(true); }
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'run') { e.preventDefault(); pause(); } }
});
cv.addEventListener('keyup', e => { if (JUMP.includes(e.code)) release(); if (DOWN.includes(e.code)) duck(false); });
let py = null;
cv.addEventListener('pointerdown', e => { cv.focus({preventScroll: true}); py = e.clientY; press(); });
cv.addEventListener('pointermove', e => { if (py !== null && e.clientY - py > 24) { release(); duck(true); } });
const up = () => { py = null; release(); duck(false); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('focusout', e => { if (!(e.relatedTarget && e.relatedTarget.closest('.pad'))) pause(); });
document.querySelectorAll('.pad button').forEach(b => {
  const act = b.dataset.act;
  b.addEventListener('pointerdown', e => { e.preventDefault(); act === 'jump' ? press() : duck(true); });
  const stop = () => act === 'jump' ? release() : duck(false);
  b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('pointerleave', stop);
  b.addEventListener('click', e => { if (e.detail === 0) { act === 'jump' ? press() : null; } }); // Tastatur auf dem Knopf
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (!visible) pause(); else if (state === 'ready') loop(); }).observe(cv);
addEventListener('resize', fit);

setupScene(); reset(); fit();
if (document.fonts) document.fonts.ready.then(draw);
loop();
})();
