import { it, expect } from 'vitest';
import fs from 'node:fs';
import { newCareer } from '../src/engine/world';
import { createMatch } from '../src/engine/match';
import { sideOf } from '../src/engine/projection';
const L = newCareer(JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')), {
  team: 'SPA',
  seed: 42,
  gmName: 'QA',
});
const match = () =>
  createMatch(L.players, sideOf(L.teams.SPA), sideOf(L.teams.ZEN), { detail: true, fieldSeed: 42, durationMinutes: 6 });
it('hands control back without a reset, moves and passes', () => {
  const m = match(),
    f = m.field!,
    p = f.owner;
  f.control = { home: true, x: 1, z: 0, sprint: true };
  for (let i = 0; i < 30; i++) m.step();
  expect(p.x).toBeGreaterThan(2);
  expect(f.passes).toBe(0);
  f.control.x = -1;
  f.control.command = { type: 'pass', power: 0.5, expires: 37 };
  m.step();
  expect(f.passes).toBe(1);
  f.control = undefined;
  m.step();
  expect(f.selected).toBeUndefined();
  expect(f.ticks).toBe(32);
});
it('takes a shot and plays two 180 second halves at 30Hz', () => {
  const m = match(),
    f = m.field!;
  f.control = { home: true, x: 0, z: 0, sprint: false, command: { type: 'shot', power: 0.8, expires: 7 } };
  m.step();
  expect(f.inFlight).toBe(true);
  f.control = undefined;
  while (m.minute < 45) m.step();
  expect(f.ticks).toBe(5400);
  expect(f.owner.home).toBe(false);
  while (!m.done) m.step();
  expect(f.ticks).toBe(10800);
  expect(m.box).toBeTruthy();
});
