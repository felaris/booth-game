import { createGame, step, draft, ROLES, DURATION, ZONE, LANES } from './sim.js';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('live');
const COLORS = { Anchor: '#ff8a3d', Scout: '#3ddc97', Spark: '#c77dff', Sharp: '#ff5d73', Shield: '#2fb5ff' };
const GLYPH = { Anchor: 'A', Scout: 'S', Spark: 'Z', Sharp: 'X', Shield: 'H' };
const KEYS = { a: 0, arrowleft: 0, s: 1, arrowdown: 1, d: 2, arrowright: 2, '1': 0, '2': 1, '3': 2 };
const IDLE_RESET = 20;

let games = [], game = null, mode = 'title', players = 1, best = 0, idle = 0, W = 0, H = 0, shake = 0;
let flashes = [], pops = [], seedBase = Date.now(), top = [], initials = null, btns = [];
const canTwo = () => W > H * 0.9; // two players need a wide screen
function toMenu() { mode = 'title'; idle = 0; initials = null; games = []; game = null; flashes = []; pops = []; blip(330, 0.08, 'triangle', 0.04); }
const TOP_KEY = 'draft-rush-top5';
try { top = JSON.parse(localStorage.getItem(TOP_KEY)) || []; best = top[0]?.s || 0; } catch { /* storage may be blocked */ }
const qualifies = (score) => score > 0 && (top.length < 5 || score > top[top.length - 1].s);
function saveScore(name, score) {
  top.push({ n: name, s: score }); top.sort((a, b) => b.s - a.s); top = top.slice(0, 5); best = top[0].s;
  try { localStorage.setItem(TOP_KEY, JSON.stringify(top)); } catch { /* ignore */ }
}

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

function start(n = 1) {
  players = n; const seed = seedBase++;
  games = Array.from({ length: n }, () => createGame(seed)); game = games[0];
  mode = 'play'; idle = 0; flashes = []; pops = []; initials = null;
  blip(440, 0.12, 'triangle', 0.06, 220);
}

function layout(i = 0) {
  const slot = players === 2 ? W / 2 : W;
  const bw = Math.min(slot - (players === 2 ? 24 : 0), H * 0.62), x0 = i * (players === 2 ? W / 2 : 0) + (slot - bw) / 2;
  return { x0, bw, laneW: bw / LANES, top: H * 0.17, bottom: H * 0.97 };
}
const laneX = (L, lane) => L.x0 + lane * L.laneW;
const yOf = (L, f) => L.top + (L.bottom - L.top) * f;

function press(lane, who = 0) {
  idle = 0;
  if (mode === 'title') return start(1);
  if (mode === 'over') {
    if (initials) { // left and right change the letter, the middle one locks it in
      if (lane === 0) initials.letters[initials.i] = String.fromCharCode(65 + (initials.letters[initials.i].charCodeAt(0) - 65 + 25) % 26);
      else if (lane === 2) initials.letters[initials.i] = String.fromCharCode(65 + (initials.letters[initials.i].charCodeAt(0) - 65 + 1) % 26);
      else if (++initials.i === 3) { saveScore(initials.letters.join(''), games[0].score); initials = null; games[0].overFor = 0; }
      blip(600 + lane * 80, 0.05, 'square', 0.04);
      return;
    }
    if (games[0].overFor > 0.8) { if (lane === 2) toMenu(); else start(players); }
    return;
  }
  const g = games[who];
  if (!g) return;
  const r = draft(g, lane);
  const L = layout(who);
  if (r.ok) {
    blip(520 + g.combo * 40, 0.1, 'square', 0.05, 160);
    pops.push({ who, x: laneX(L, lane) + L.laneW / 2, y: yOf(L, 0.82), text: '+' + r.points, color: COLORS[r.card.role], age: 0 });
    flashes.push({ who, lane, color: '#9dffd0', age: 0 });
    live.textContent = `Drafted ${r.card.role}, ${r.points} points`;
  } else {
    blip(120, 0.18, 'sawtooth', 0.06, -50);
    shake = 0.25;
    flashes.push({ who, lane, color: '#ff5d73', age: 0 });
    pops.push({ who, x: laneX(L, lane) + L.laneW / 2, y: yOf(L, 0.82), text: r.reason === 'wrong' ? '-2s' : '-0.3s', color: '#ff5d73', age: 0 });
    live.textContent = r.reason === 'wrong' ? 'Wrong role, two seconds lost' : 'Nothing to draft there';
  }
}

const P2KEYS = { j: 0, k: 1, l: 2 };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'm') { if (mode !== 'title') { e.preventDefault(); toMenu(); } return; }
  if (mode === 'title') { // A = one player, D (or J K L) = two players, S or Enter = one player
    idle = 0;
    if (k === 'd' || k === 'arrowright' || k === '3' || k in P2KEYS) { e.preventDefault(); return start(canTwo() ? 2 : 1); }
    if (k in KEYS || k === ' ' || k === 'enter') { e.preventDefault(); return start(1); }
    return;
  }
  if (players === 2 && k in P2KEYS) { e.preventDefault(); return press(P2KEYS[k], 1); }
  if (k in KEYS) { e.preventDefault(); press(KEYS[k], 0); }
  else if (k === ' ' || k === 'enter') { e.preventDefault(); if (mode !== 'play') press(1); }
});
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const b = btns.find((q) => e.clientX >= q.x && e.clientX <= q.x + q.w && e.clientY >= q.y && e.clientY <= q.y + q.h);
  if (b) { idle = 0; b.go(); return; }
  if (mode === 'title') return; // from the menu only the buttons start a game
  for (let i = 0; i < players; i++) {
    const L = layout(i);
    if (e.clientX >= L.x0 && e.clientX <= L.x0 + L.bw) return press(Math.min(LANES - 1, Math.floor((e.clientX - L.x0) / L.laneW)), i);
  }
  press(1, 0);
});

function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

function drawBackdrop(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1a33'); g.addColorStop(1, '#14305c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // drifting clouds, slow and quiet
  ctx.fillStyle = 'rgba(232,246,255,.06)';
  for (let i = 0; i < 5; i++) { const x = ((t * 8 * (i + 1) * 0.3 + i * 300) % (W + 200)) - 100; roundRect(x, 40 + i * 70, 140 + i * 20, 26, 13); ctx.fill(); }
}

function button(x, y, w, h, label, sub, fill, go) {
  btns.push({ x, y, w, h, go });
  ctx.fillStyle = fill; roundRect(x, y, w, h, h * 0.28); ctx.fill();
  text(label, x + w / 2, y + h * (sub ? 0.38 : 0.5), h * 0.3, '#0b1a33', 'center', 900);
  if (sub) text(sub, x + w / 2, y + h * 0.74, h * 0.2, '#0b1a33', 'center', 700);
}
function menuPill(cx, cy, w) {
  const h = Math.max(26, H * 0.04);
  btns.push({ x: cx - w / 2 - 6, y: cy - h / 2 - 6, w: w + 12, h: h + 12, go: toMenu });
  ctx.fillStyle = 'rgba(232,246,255,.16)'; roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
  text('‹ MENU', cx, cy, Math.max(12, h * 0.42), '#e8f6ff', 'center', 900);
}
// the lane holding the role being hunted, closest to the zone, so the person knows which key to press
function targetLane(g) {
  let best = null;
  for (const c of g.cards) if (c.role === g.need[0] && c.y > -0.05 && c.y <= ZONE[1] && (!best || c.y > best.y)) best = c;
  return best ? best.lane : -1;
}

function drawBoard(L, keys, g) {
  const tl = targetLane(g), col = COLORS[g.need[0]];
  for (let i = 0; i < LANES; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.06)';
    ctx.fillRect(laneX(L, i), L.top, L.laneW, L.bottom - L.top);
    if (i === tl) { ctx.globalAlpha = 0.12; ctx.fillStyle = col; ctx.fillRect(laneX(L, i), L.top, L.laneW, L.bottom - L.top); ctx.globalAlpha = 1; }
  }
  const zy = yOf(L, ZONE[0]), zh = yOf(L, ZONE[1]) - zy;
  ctx.fillStyle = 'rgba(47,181,255,.14)'; ctx.fillRect(L.x0, zy, L.bw, zh);
  ctx.strokeStyle = 'rgba(47,181,255,.8)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
  ctx.strokeRect(L.x0, zy, L.bw, zh); ctx.setLineDash([]);
  for (let i = 0; i < LANES; i++) {
    const hot = i === tl, size = Math.max(14, L.laneW * 0.12) * (hot ? 1.5 : 1);
    text(keys[i], laneX(L, i) + L.laneW / 2, yOf(L, 0.985) - 4, size, hot ? col : 'rgba(232,246,255,.3)', 'center', 900);
  }
}

function drawCard(L, c, g) {
  const w = L.laneW * 0.8, h = Math.min(w * 1.05, (L.bottom - L.top) * 0.16);
  const x = laneX(L, c.lane) + (L.laneW - w) / 2, y = yOf(L, c.y) - h / 2;
  const col = COLORS[c.role], need = c.role === g.need[0];
  ctx.globalAlpha = need ? 1 : 0.5; // cards you should leave alone are muted
  if (need) { ctx.shadowColor = col; ctx.shadowBlur = 22; }
  ctx.fillStyle = '#f4fbff'; roundRect(x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = col; roundRect(x, y, w, h * 0.34, 14); ctx.fill(); ctx.fillRect(x, y + h * 0.2, w, h * 0.14);
  text(c.role, x + w / 2, y + h * 0.17, h * 0.17, '#0b1a33');
  text(String(c.rating), x + w / 2, y + h * 0.63, h * 0.34, '#0b1a33');
  text(c.tag, x + w / 2, y + h * 0.88, h * 0.13, '#3b5f8a', 'center', 700);
  ctx.strokeStyle = col; ctx.lineWidth = need ? 4 : 2; roundRect(x, y, w, h, 14); ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawHud(L, game, label) {
  if (players === 1) menuPill(L.x0 + 14 + Math.max(36, H * 0.055), H * 0.045, Math.max(72, H * 0.11));
  else text(label, L.x0 + 14, H * 0.045, Math.max(16, H * 0.03), '#e8f6ff', 'left', 900);
  text(String(game.score).padStart(5, '0'), L.x0 + L.bw - 14, H * 0.045, Math.max(18, H * 0.036), '#ffd23f', 'right', 900);
  const frac = game.timeLeft / DURATION;
  ctx.fillStyle = 'rgba(255,255,255,.12)'; roundRect(L.x0 + 14, H * 0.075, L.bw - 28, 12, 6); ctx.fill();
  ctx.fillStyle = frac < 0.2 ? '#ff5d73' : '#2fb5ff'; roundRect(L.x0 + 14, H * 0.075, (L.bw - 28) * frac, 12, 6); ctx.fill();
  text(Math.ceil(game.timeLeft) + 's', L.x0 + L.bw / 2, H * 0.075 + 6, 11, '#0b1a33');
  // the five roles: the one to pick now is filled and bold, every other one is muted but keeps its colour
  const sw = (L.bw - 28) / 5;
  ROLES.forEach((r, i) => {
    const x = L.x0 + 14 + i * sw, y = H * 0.1, now = r === game.need[0], done = !game.need.includes(r), col = COLORS[r];
    const fs = Math.max(10, Math.min(sw * 0.2, H * 0.02));
    if (now) {
      ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.fillStyle = col; roundRect(x + 1, y - H * 0.006, sw - 2, H * 0.062, 11); ctx.fill();
      ctx.shadowBlur = 0;
      text(r, x + sw / 2, y + H * 0.025, fs * 1.15, '#0b1a33', 'center', 900);
    } else {
      ctx.globalAlpha = done ? 0.32 : 0.16; ctx.fillStyle = col; roundRect(x + 3, y, sw - 6, H * 0.05, 10); ctx.fill();
      ctx.globalAlpha = 1;
      text((done ? '✓ ' : '') + r, x + sw / 2, y + H * 0.025, fs, done ? 'rgba(232,246,255,.7)' : 'rgba(232,246,255,.4)', 'center', 700);
    }
  });
  text(`Find a ${game.need[0]}`, L.x0 + L.bw / 2, H * 0.168, Math.max(13, H * 0.024), COLORS[game.need[0]]);
  if (game.combo > 1) text(`x${game.combo} combo`, L.x0 + L.bw / 2, yOf(L, 0.62), Math.max(16, H * 0.034), '#ffd23f');
}

function overlay(lines) {
  ctx.fillStyle = 'rgba(8,18,38,.94)'; ctx.fillRect(0, 0, W, H);
  lines.forEach(([s, y, size, color]) => text(s, W / 2, H * y, size, color));
}

// two buttons on the result screens: play again on the left lane key, main menu on the right one
function overButtons(u, again, sub, subMenu = 'press D') {
  if (initials || !games[0] || games[0].overFor <= 0.8) return;
  const bw = Math.min(W * 0.42, 280), bh = Math.min(H * 0.12, 84), by = H * (players === 2 ? 0.66 : 0.82), gap = 16;
  button(W / 2 - bw - gap / 2, by, bw, bh, again, sub, '#ffd23f', () => start(players));
  button(W / 2 + gap / 2, by, bw, bh, 'MAIN MENU', subMenu, '#9ad6ff', toMenu);
}

let last = performance.now(), clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; btns = [];
  if (mode === 'play') {
    games.forEach((g, who) => {
      step(g, dt);
      const L = layout(who);
      if (g.events.includes('team')) { blip(780, 0.35, 'triangle', 0.07, 400); pops.push({ who, x: L.x0 + L.bw / 2, y: H * 0.45, text: 'TEAM COMPLETE', color: '#ffd23f', age: 0 }); }
      if (g.events.includes('slip')) blip(200, 0.1, 'triangle', 0.03);
      g.events.length = 0;
    });
    if (games.every((g) => g.over)) {
      mode = 'over'; games.forEach((g) => { g.overFor = 0; });
      if (players === 1 && qualifies(games[0].score)) initials = { letters: ['A', 'A', 'A'], i: 0 };
      blip(330, 0.5, 'triangle', 0.07, -200);
    }
  } else if (mode === 'over') { games[0].overFor += dt; if (!initials) idle += dt; if (idle > IDLE_RESET) { mode = 'title'; idle = 0; initials = null; } }
  shake = Math.max(0, shake - dt);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 40 * shake, (Math.random() - 0.5) * 40 * shake);
  drawBackdrop(clock);
  if (games.length && mode !== 'title') {
    games.forEach((g, who) => {
      const L = layout(who);
      drawBoard(L, who === 0 ? ['A', 'S', 'D'] : ['J', 'K', 'L'], g);
      for (const f of flashes) if (f.who === who) { ctx.fillStyle = f.color; ctx.globalAlpha = Math.max(0, 0.35 - f.age); ctx.fillRect(laneX(L, f.lane), yOf(L, ZONE[0]), L.laneW, yOf(L, ZONE[1]) - yOf(L, ZONE[0])); }
      ctx.globalAlpha = 1;
      ctx.save(); ctx.beginPath(); ctx.rect(L.x0, L.top, L.bw, H - L.top); ctx.clip();
      g.cards.forEach((c) => drawCard(L, c, g));
      ctx.restore();
      drawHud(L, g, players === 2 ? `P${who + 1}` : 'DRAFT');
    });
    if (mode === 'play' && players === 2) {
      const gap = layout(1).x0 - (layout(0).x0 + layout(0).bw);
      if (gap >= 90) menuPill(W / 2, H * 0.045, 78);
    }
    for (const f of flashes) f.age += dt;
    flashes = flashes.filter((f) => f.age < 0.35);
    for (const p of pops) { p.age += dt; ctx.globalAlpha = Math.max(0, 1 - p.age / 0.9); text(p.text, p.x, p.y - p.age * 60, Math.max(18, H * 0.04), p.color, 'center', 900); }
    ctx.globalAlpha = 1; pops = pops.filter((p) => p.age < 0.9);
  }
  ctx.restore();
  const u = Math.max(11, Math.min(H * 0.022, W * 0.034));
  const wide = W > H * 0.9;
  if (mode === 'title') {
    overlay([
      ['DRAFT RUSH', 0.12, Math.min(W * 0.14, H * 0.09), '#e8f6ff'],
      ['Build a five-role team in 60 seconds.', 0.2, u * 1.3, '#9ad6ff'],
      ['The top bar lights up the role to pick next.', 0.27, u, '#e8f6ff'],
      ['When that card reaches the dashed zone, press its lane.', 0.305, u, '#e8f6ff'],
      ['Wrong role costs 2 seconds. Finish a team to speed up.', 0.34, u * 0.9, '#9ad6ff'],
    ]);
    // the five roles, the same colours as in the game
    const rw = Math.min(W * 0.92, 640) / 5, rx = W / 2 - rw * 2.5, ry = H * 0.385;
    ROLES.forEach((r, i) => {
      ctx.fillStyle = COLORS[r]; roundRect(rx + i * rw + 3, ry, rw - 6, H * 0.045, 10); ctx.fill();
      text(r, rx + i * rw + rw / 2, ry + H * 0.0225, Math.max(10, Math.min(rw * 0.2, H * 0.02)), '#0b1a33', 'center', 900);
    });
    const bw = wide ? Math.min(W * 0.42, 300) : Math.min(W * 0.8, 360), bh = Math.min(H * 0.13, 92), by = H * 0.47, gap = 18;
    const pulse = Math.floor(clock * 2) % 2 ? '#ffd23f' : '#ffe27a';
    if (wide) {
      button(W / 2 - bw - gap / 2, by, bw, bh, '1 PLAYER', 'press A  or tap', pulse, () => start(1));
      button(W / 2 + gap / 2, by, bw, bh, '2 PLAYERS', 'P1: A S D   P2: J K L   (press D)', '#3ddc97', () => start(2));
    } else button(W / 2 - bw / 2, by, bw, bh, 'PLAY', 'tap here', pulse, () => start(1));
    text('Keys A S D, or tap a lane.  Esc = back to this menu.', W / 2, by + bh + H * 0.04, u * 0.95, '#9ad6ff', 'center', 700);
    if (top.length) text('TOP 5', W / 2, H * 0.72, u * 1.1, '#e8f6ff', 'center', 900);
    top.slice(0, 5).forEach((t, n) => text(`${n + 1}.  ${t.n}   ${t.s}`, W / 2, H * (0.76 + n * 0.035), u * 0.95, n ? '#9ad6ff' : '#ffd23f'));
  }
  if (mode === 'over' && players === 1) {
    const g = games[0];
    if (initials) overlay([
      ['NEW TOP 5!', 0.2, Math.min(W * 0.12, H * 0.08), '#3ddc97'],
      [String(g.score), 0.32, Math.min(W * 0.18, H * 0.12), '#ffd23f'],
      ['Enter your initials', 0.42, u * 1.2, '#e8f6ff'],
      [initials.letters.map((l, n) => (n === initials.i && Math.floor(clock * 3) % 2 ? '_' : l)).join('  '), 0.54, Math.min(W * 0.16, H * 0.11), '#e8f6ff'],
      ['A = letter back    S = lock in    D = letter forward', 0.67, u, '#9ad6ff'],
      ['(or tap the left, middle, right lane)', 0.71, u * 0.9, '#9ad6ff'],
    ]);
    else overlay([
      ['TIME', 0.16, Math.min(W * 0.14, H * 0.1), '#e8f6ff'],
      [String(g.score), 0.29, Math.min(W * 0.2, H * 0.14), '#ffd23f'],
      [`${g.teams} full team${g.teams === 1 ? '' : 's'}   ${g.drafted} drafted   best combo x${g.bestCombo}`, 0.39, u, '#e8f6ff'],
      ...top.map((t, n) => [`${n + 1}.  ${t.n}   ${t.s}`, 0.49 + n * 0.04, u * 1.15, n ? '#9ad6ff' : '#ffd23f']),
    ]);
    overButtons(u, 'PLAY AGAIN', 'press A or S');
  }
  if (mode === 'over' && players === 2) {
    const [a, b] = games, win = a.score === b.score ? 'IT IS A TIE' : `PLAYER ${a.score > b.score ? 1 : 2} WINS`;
    overlay([
      [win, 0.25, Math.min(W * 0.12, H * 0.09), '#3ddc97'],
      [`P1  ${a.score}`, 0.4, Math.min(W * 0.1, H * 0.08), '#ffd23f'],
      [`P2  ${b.score}`, 0.52, Math.min(W * 0.1, H * 0.08), '#ffd23f'],
    ]);
    overButtons(u, 'REMATCH', 'press A or J', 'press D or L');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Hooks for automated checks. They only read state.
window.__draftRush = { get mode() { return mode; }, get game() { return games[0]; }, get games() { return games; }, get top() { return top; } };
