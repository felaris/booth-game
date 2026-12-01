// Draft Rush rules. Pure functions, no drawing, so every rule can be tested.
export const ROLES = ['Anchor', 'Scout', 'Spark', 'Sharp', 'Shield'];
export const DURATION = 60;
export const ZONE = [0.7, 0.95]; // the band of the board where a card can be drafted
export const LANES = 3;
const TAGS = ['Zephyr', 'Mako', 'Juno', 'Kestrel', 'Onyx', 'Vesper', 'Rook', 'Sable', 'Nova', 'Tarn', 'Ember', 'Quill',
  'Bram', 'Lyric', 'Cinder', 'Halo', 'Fable', 'Orbit', 'Pike', 'Wren', 'Dusk', 'Ibis', 'Flint', 'Mica'];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(rand) {
  const a = [...ROLES];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function createGame(seed = Date.now()) {
  const rand = mulberry(seed);
  return {
    rand, timeLeft: DURATION, score: 0, combo: 0, bestCombo: 0, teams: 0, drafted: 0, misses: 0,
    speed: 0.3, spawnIn: 0.2, nextId: 1, cards: [], need: shuffled(rand), filled: [], over: false, events: [],
  };
}

function spawn(g, role) {
  const r = g.rand;
  const lane = Math.floor(r() * LANES);
  if (g.cards.some((c) => c.lane === lane && c.y < 0.12)) return false;
  const rating = 60 + Math.floor(Math.pow(r(), 1.6) * 40);
  g.cards.push({
    id: g.nextId++, lane, y: -0.12, role: role ?? ROLES[Math.floor(r() * ROLES.length)], rating,
    tag: TAGS[Math.floor(r() * TAGS.length)],
  });
  return true;
}

export function step(g, dt) {
  if (g.over) return;
  g.timeLeft -= dt;
  if (g.timeLeft <= 0) { g.timeLeft = 0; g.over = true; g.events.push('end'); return; }
  for (const c of g.cards) c.y += g.speed * dt;
  g.cards = g.cards.filter((c) => {
    if (c.y <= 1.08) return true;
    if (c.role === g.need[0]) { g.combo = 0; g.events.push('slip'); }
    return false;
  });
  g.spawnIn -= dt;
  const needOnBoard = g.cards.some((c) => c.role === g.need[0] && c.y < ZONE[0]);
  if (!needOnBoard && g.cards.length < 8) spawn(g, g.need[0]);
  if (g.spawnIn <= 0) {
    // About half of the cards are the role being hunted, so the board is never a guessing game.
    if (spawn(g, g.rand() < 0.45 ? g.need[0] : undefined)) g.spawnIn = 0.6 / Math.sqrt(g.speed / 0.3);
    else g.spawnIn = 0.1;
  }
}

export function draft(g, lane) {
  if (g.over) return { ok: false, reason: 'over' };
  const inZone = g.cards.filter((c) => c.lane === lane && c.y >= ZONE[0] && c.y <= ZONE[1]);
  if (!inZone.length) { g.timeLeft = Math.max(0, g.timeLeft - 0.3); g.misses++; g.events.push('miss'); return { ok: false, reason: 'empty' }; }
  const card = inZone.reduce((a, b) => (b.y > a.y ? b : a));
  g.cards = g.cards.filter((c) => c !== card);
  if (card.role !== g.need[0]) {
    g.combo = 0; g.timeLeft = Math.max(0, g.timeLeft - 2); g.misses++; g.events.push('wrong');
    return { ok: false, reason: 'wrong', card };
  }
  const points = Math.round(card.rating * (1 + 0.1 * Math.min(g.combo, 10)));
  g.score += points; g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo); g.drafted++;
  g.filled.push(g.need.shift());
  g.events.push('draft');
  if (!g.need.length) {
    g.teams++; g.score += 250 * g.teams; g.speed *= 1.12; g.need = shuffled(g.rand); g.filled = []; g.events.push('team');
  }
  return { ok: true, points, card };
}
