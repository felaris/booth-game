import { createGame, step, draft, ROLES, DURATION, ZONE, LANES } from './sim.js';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('live');
const COLORS = { Anchor: '#ff8a3d', Scout: '#3ddc97', Spark: '#c77dff', Sharp: '#ff5d73', Shield: '#2fb5ff' };
const GLYPH = { Anchor: 'A', Scout: 'S', Spark: 'Z', Sharp: 'X', Shield: 'H' };
const KEYS = { a: 0, arrowleft: 0, s: 1, arrowdown: 1, d: 2, arrowright: 2, '1': 0, '2': 1, '3': 2 };
const IDLE_RESET = 20;

let game = null, mode = 'title', best = 0, idle = 0, W = 0, H = 0, shake = 0;
let flashes = [], pops = [], seedBase = Date.now();
try { best = Number(localStorage.getItem('draft-rush-best')) || 0; } catch { /* storage may be blocked */ }

function resize() {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();

// ---- sound: tiny blips, started on the first press so browsers allow it
let ac = null;
function blip(freq, len = 0.09, type = 'square', vol = 0.05, slide = 0) {
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, ac.currentTime + len);
    g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + len);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + len);
  } catch { /* sound is optional */ }
}

function start() {
  game = createGame(seedBase++);
  mode = 'play'; idle = 0; flashes = []; pops = [];
  blip(440, 0.12, 'triangle', 0.06, 220);
}

function layout() {
  const bw = Math.min(W, H * 0.62), x0 = (W - bw) / 2;
  return { x0, bw, laneW: bw / LANES, top: H * 0.17, bottom: H * 0.97 };
}
const laneX = (L, lane) => L.x0 + lane * L.laneW;
const yOf = (L, f) => L.top + (L.bottom - L.top) * f;

function press(lane) {
  idle = 0;
  if (mode === 'title') return start();
  if (mode === 'over') { if (game.overFor > 0.8) start(); return; }
  const r = draft(game, lane);
  const L = layout();
  if (r.ok) {
    blip(520 + game.combo * 40, 0.1, 'square', 0.05, 160);
    pops.push({ x: laneX(L, lane) + L.laneW / 2, y: yOf(L, 0.82), text: '+' + r.points, color: COLORS[r.card.role], age: 0 });
    flashes.push({ lane, color: '#9dffd0', age: 0 });
    live.textContent = `Drafted ${r.card.role}, ${r.points} points`;
  } else {
    blip(120, 0.18, 'sawtooth', 0.06, -50);
    shake = 0.25;
    flashes.push({ lane, color: '#ff5d73', age: 0 });
    pops.push({ x: laneX(L, lane) + L.laneW / 2, y: yOf(L, 0.82), text: r.reason === 'wrong' ? '-2s' : '-0.3s', color: '#ff5d73', age: 0 });
    live.textContent = r.reason === 'wrong' ? 'Wrong role, two seconds lost' : 'Nothing to draft there';
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k in KEYS) { e.preventDefault(); press(KEYS[k]); }
  else if (k === ' ' || k === 'enter') { e.preventDefault(); if (mode !== 'play') press(1); }
});
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const L = layout();
  const lane = Math.min(LANES - 1, Math.max(0, Math.floor((e.clientX - L.x0) / L.laneW)));
  press(lane);
});

function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

function drawBoard(L, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1a33'); g.addColorStop(1, '#14305c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // drifting clouds, slow and quiet
  ctx.fillStyle = 'rgba(232,246,255,.06)';
  for (let i = 0; i < 5; i++) { const x = ((t * 8 * (i + 1) * 0.3 + i * 300) % (W + 200)) - 100; roundRect(x, 40 + i * 70, 140 + i * 20, 26, 13); ctx.fill(); }
  for (let i = 0; i < LANES; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.06)';
    ctx.fillRect(laneX(L, i), L.top, L.laneW, L.bottom - L.top);
  }
  const zy = yOf(L, ZONE[0]), zh = yOf(L, ZONE[1]) - zy;
  ctx.fillStyle = 'rgba(47,181,255,.14)'; ctx.fillRect(L.x0, zy, L.bw, zh);
  ctx.strokeStyle = 'rgba(47,181,255,.8)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
  ctx.strokeRect(L.x0, zy, L.bw, zh); ctx.setLineDash([]);
  for (let i = 0; i < LANES; i++) text(['A', 'S', 'D'][i], laneX(L, i) + L.laneW / 2, yOf(L, 0.985) - 4, Math.max(14, L.laneW * 0.12), 'rgba(232,246,255,.55)');
}

function drawCard(L, c) {
  const w = L.laneW * 0.8, h = Math.min(w * 1.05, (L.bottom - L.top) * 0.16);
  const x = laneX(L, c.lane) + (L.laneW - w) / 2, y = yOf(L, c.y) - h / 2;
  const col = COLORS[c.role], need = game && c.role === game.need[0];
  if (need) { ctx.shadowColor = col; ctx.shadowBlur = 22; }
  ctx.fillStyle = '#f4fbff'; roundRect(x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = col; roundRect(x, y, w, h * 0.34, 14); ctx.fill(); ctx.fillRect(x, y + h * 0.2, w, h * 0.14);
  text(c.role, x + w / 2, y + h * 0.17, h * 0.17, '#0b1a33');
  text(String(c.rating), x + w / 2, y + h * 0.63, h * 0.34, '#0b1a33');
  text(c.tag, x + w / 2, y + h * 0.88, h * 0.13, '#3b5f8a', 'center', 700);
  ctx.strokeStyle = col; ctx.lineWidth = need ? 4 : 2; roundRect(x, y, w, h, 14); ctx.stroke();
}

function drawHud(L) {
  text('DRAFT', L.x0 + 14, H * 0.045, Math.max(16, H * 0.03), '#e8f6ff', 'left', 900);
  text(String(game.score).padStart(5, '0'), L.x0 + L.bw - 14, H * 0.045, Math.max(18, H * 0.036), '#ffd23f', 'right', 900);
  const frac = game.timeLeft / DURATION;
  ctx.fillStyle = 'rgba(255,255,255,.12)'; roundRect(L.x0 + 14, H * 0.075, L.bw - 28, 12, 6); ctx.fill();
  ctx.fillStyle = frac < 0.2 ? '#ff5d73' : '#2fb5ff'; roundRect(L.x0 + 14, H * 0.075, (L.bw - 28) * frac, 12, 6); ctx.fill();
  text(Math.ceil(game.timeLeft) + 's', L.x0 + L.bw / 2, H * 0.075 + 6, 11, '#0b1a33');
  // the five slots, with the role being hunted lit
  const sw = (L.bw - 28) / 5;
  ROLES.forEach((r, i) => {
    const x = L.x0 + 14 + i * sw, y = H * 0.1;
    const done = !game.need.includes(r), now = r === game.need[0];
    ctx.fillStyle = done ? COLORS[r] : now ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)';
    roundRect(x + 3, y, sw - 6, H * 0.05, 10); ctx.fill();
    if (now) { ctx.strokeStyle = COLORS[r]; ctx.lineWidth = 3; ctx.stroke(); }
    text(r, x + sw / 2, y + H * 0.025, Math.max(10, Math.min(sw * 0.2, H * 0.02)), done ? '#0b1a33' : '#e8f6ff');
  });
  text(`Find a ${game.need[0]}`, L.x0 + L.bw / 2, H * 0.168, Math.max(13, H * 0.024), COLORS[game.need[0]]);
  if (game.combo > 1) text(`x${game.combo} combo`, L.x0 + L.bw / 2, yOf(L, 0.62), Math.max(16, H * 0.034), '#ffd23f');
}

function overlay(lines) {
  ctx.fillStyle = 'rgba(8,18,38,.82)'; ctx.fillRect(0, 0, W, H);
  lines.forEach(([s, y, size, color]) => text(s, W / 2, H * y, size, color));
}

let last = performance.now(), clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  const L = layout();
  if (mode === 'play') {
    step(game, dt);
    if (game.events.includes('team')) { blip(780, 0.35, 'triangle', 0.07, 400); pops.push({ x: W / 2, y: H * 0.45, text: 'TEAM COMPLETE', color: '#ffd23f', age: 0 }); }
    if (game.events.includes('slip')) blip(200, 0.1, 'triangle', 0.03);
    game.events.length = 0;
    if (game.over) {
      mode = 'over'; game.overFor = 0;
      if (game.score > best) { best = game.score; game.record = true; try { localStorage.setItem('draft-rush-best', String(best)); } catch { /* ignore */ } }
      blip(330, 0.5, 'triangle', 0.07, -200);
    }
  } else if (mode === 'over') { game.overFor += dt; idle += dt; if (idle > IDLE_RESET) { mode = 'title'; idle = 0; } }
  shake = Math.max(0, shake - dt);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake * 4, (Math.random() - 0.5) * 10 * shake * 4);
  drawBoard(L, clock);
  if (game && mode !== 'title') {
    for (const f of flashes) { ctx.fillStyle = f.color; ctx.globalAlpha = Math.max(0, 0.35 - f.age); ctx.fillRect(laneX(L, f.lane), yOf(L, ZONE[0]), L.laneW, yOf(L, ZONE[1]) - yOf(L, ZONE[0])); f.age += dt; }
    ctx.globalAlpha = 1; flashes = flashes.filter((f) => f.age < 0.35);
    ctx.save(); ctx.beginPath(); ctx.rect(L.x0, L.top, L.bw, H - L.top); ctx.clip();
    game.cards.forEach((c) => drawCard(L, c));
    ctx.restore();
    drawHud(L);
    for (const p of pops) { p.age += dt; ctx.globalAlpha = Math.max(0, 1 - p.age / 0.9); text(p.text, p.x, p.y - p.age * 60, Math.max(18, H * 0.04), p.color, 'center', 900); }
    ctx.globalAlpha = 1; pops = pops.filter((p) => p.age < 0.9);
  }
  ctx.restore();
  const u = Math.max(11, Math.min(H * 0.022, W * 0.034));
  if (mode === 'title') overlay([
    ['DRAFT RUSH', 0.28, Math.min(W * 0.14, H * 0.1), '#e8f6ff'],
    ['Build a five-role team in 60 seconds.', 0.4, u * 1.3, '#9ad6ff'],
    ['Cards fall in three lanes. When the one you need', 0.5, u, '#e8f6ff'],
    ['reaches the dashed zone, press its lane.', 0.535, u, '#e8f6ff'],
    ['Keys A  S  D  or tap a lane', 0.6, u * 1.1, '#ffd23f'],
    ['Wrong role costs 2 seconds. Finish a team to speed up.', 0.66, u * 0.9, '#9ad6ff'],
    [Math.floor(clock * 2) % 2 ? 'PRESS ANY LANE TO START' : '', 0.78, u * 1.5, '#ffd23f'],
    [best ? `Best on this screen: ${best}` : '', 0.88, u, '#9ad6ff'],
  ]);
  if (mode === 'over') overlay([
    ['TIME', 0.22, Math.min(W * 0.14, H * 0.1), '#e8f6ff'],
    [String(game.score), 0.38, Math.min(W * 0.2, H * 0.14), '#ffd23f'],
    [game.record ? 'New best on this screen!' : `Best on this screen: ${best}`, 0.48, u * 1.2, game.record ? '#3ddc97' : '#9ad6ff'],
    [`${game.teams} full team${game.teams === 1 ? '' : 's'}   ${game.drafted} drafted   best combo x${game.bestCombo}`, 0.57, u, '#e8f6ff'],
    [game.overFor > 0.8 ? 'Press any lane to play again' : '', 0.72, u * 1.4, '#ffd23f'],
  ]);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Hooks for automated checks. They only read state.
window.__draftRush = { get mode() { return mode; }, get game() { return game; } };
