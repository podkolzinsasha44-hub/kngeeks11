import { describe, expect, it } from 'vitest';
import { MatchKeyboard, matchBinding } from '../src/arena/keyboard';

describe('PC match keyboard', () => {
  it('uses physical codes and normalizes diagonal movement', () => {
    const k = new MatchKeyboard();
    k.down('KeyW', 0); k.down('KeyD', 0);
    expect(k.movement().x).toBeCloseTo(Math.SQRT1_2);
    expect(k.movement().z).toBeCloseTo(-Math.SQRT1_2);
    k.down('ArrowUp', 1); k.up('KeyW', 2);
    expect(k.movement().z).toBeLessThan(0);
    k.down('KeyA', 3);
    expect(k.movement().x).toBe(0);
    k.clear();
    expect(k.movement()).toEqual({ x: 0, z: 0, sprint: false });
    expect(matchBinding('toString')).toBeUndefined();
  });
  it('holds sprint until both shift keys are released', () => {
    const k = new MatchKeyboard();
    k.down('ShiftLeft', 0); k.down('ShiftRight', 1);
    k.up('ShiftLeft', 2);
    expect(k.movement().sprint).toBe(true);
    k.up('ShiftRight', 3);
    expect(k.movement().sprint).toBe(false);
  });
  it('charges pass and shot, ignores repeats and releases after reset', () => {
    const k = new MatchKeyboard();
    k.down('KeyE', 100); k.down('KeyE', 300);
    expect(k.up('KeyE', 425)).toEqual({ type: 'pass', power: .5 });
    k.down('Space', 500);
    expect(k.up('Space', 1200)).toEqual({ type: 'pass', power: 1 });
    k.down('KeyF', 1500);
    expect(k.up('KeyF', 1662.5)).toEqual({ type: 'shot', power: .25 });
    k.down('KeyF', 1800); k.clear();
    expect(k.up('KeyF', 2000)).toBeUndefined();
  });
  it('switches players once per press', () => {
    const k = new MatchKeyboard();
    expect(k.down('KeyQ', 0)).toBe('switch');
    expect(k.down('KeyQ', 1)).toBeUndefined();
    k.up('KeyQ', 2);
    expect(k.down('KeyQ', 3)).toBe('switch');
    expect(matchBinding('Escape')).toBe('pause');
    expect(matchBinding('KeyC')).toBe('camera');
  });
});
