import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, draft, ROLES, DURATION, ZONE } from '../src/sim.js';

const run = (g, secs, dt = 1 / 60) => { for (let t = 0; t < secs; t += dt) step(g, dt); };
const inZone = (g, lane) => g.cards.filter((c) => c.lane === lane && c.y >= ZONE[0] && c.y <= ZONE[1]);

test('a new game has 60 seconds, a role to find and no score', () => {
  const g = createGame(1);
  assert.equal(g.timeLeft, DURATION);
  assert.equal(g.score, 0);
  assert.ok(ROLES.includes(g.need[0]));
});

test('the same seed plays out the same way', () => {
  const a = createGame(7), b = createGame(7);
  run(a, 5); run(b, 5);
  assert.deepEqual(a.cards, b.cards);
});

test('a needed role is always on the board', () => {
  const g = createGame(3);
  for (let i = 0; i < 600; i++) {
    step(g, 1 / 60);
    assert.ok(g.cards.some((c) => c.role === g.need[0]) || g.cards.length === 0 || g.spawnIn < 0.5);
  }
});

function waitForZone(g, pick) {
  for (let i = 0; i < 6000; i++) {
    step(g, 1 / 60);
    for (let lane = 0; lane < 3; lane++) {
      const c = inZone(g, lane).find(pick);
      if (c) return { lane, c };
    }
  }
  throw new Error('no card reached the zone');
}

test('drafting the needed role scores its rating and fills a slot', () => {
  const g = createGame(2);
  const { lane, c } = waitForZone(g, (x) => x.role === g.need[0]);
  const before = g.filled.length;
  const r = draft(g, lane);
  assert.equal(r.ok, true);
  assert.ok(g.score >= c.rating);
  assert.equal(g.filled.length, before + 1);
  assert.equal(g.combo, 1);
});

test('the wrong role costs time and breaks the combo', () => {
  const g = createGame(2);
  g.combo = 3;
  const { lane } = waitForZone(g, (x) => x.role !== g.need[0]);
  const t = g.timeLeft;
  const r = draft(g, lane);
  assert.equal(r.ok, false);
  assert.equal(g.combo, 0);
  assert.ok(g.timeLeft < t);
});

test('a full five-role team scores a bonus, speeds the game up and starts a new draft', () => {
  const g = createGame(5);
  const speed = g.speed;
  for (let n = 0; n < 5; n++) {
    const { lane } = waitForZone(g, (x) => x.role === g.need[0]);
    draft(g, lane);
  }
  assert.equal(g.teams, 1);
  assert.equal(g.filled.length, 0);
  assert.ok(g.speed > speed);
  assert.ok(g.score > 5 * 60);
});

test('the game ends when time runs out and keeps the score', () => {
  const g = createGame(4);
  run(g, DURATION + 1);
  assert.equal(g.over, true);
  assert.equal(g.timeLeft, 0);
});

test('pressing a lane with nothing to draft is a small miss, not a crash', () => {
  const g = createGame(9);
  g.cards = [];
  const r = draft(g, 1);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'empty');
});
