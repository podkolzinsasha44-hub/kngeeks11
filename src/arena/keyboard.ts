// Keyboard codes are physical positions, so WASD also works on Russian layouts.
const bindings = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyE: 'pass', Space: 'pass', KeyF: 'shot', KeyQ: 'switch', KeyR: 'skill',
  KeyC: 'camera', Escape: 'pause', KeyP: 'pause',
} as const;
type Action = (typeof bindings)[keyof typeof bindings];
export type MatchKey = 'pass' | 'shot' | 'switch' | 'skill' | 'camera' | 'pause';
export function matchBinding(code: string): Action | undefined {
  return Object.prototype.hasOwnProperty.call(bindings, code)
    ? bindings[code as keyof typeof bindings] : undefined;
}

export class MatchKeyboard {
  private pressed = new Map<string, number>();
  clear() { this.pressed.clear(); }
  private has(action: Action) {
    return [...this.pressed.keys()].some(code => matchBinding(code) === action);
  }
  down(code: string, now: number): MatchKey | undefined {
    const action = matchBinding(code);
    if (!action || this.pressed.has(code)) return;
    const already = this.has(action);
    this.pressed.set(code, now);
    if (!already && (action === 'switch' || action === 'skill' || action === 'camera' || action === 'pause')) return action;
  }
  up(code: string, now: number): { type: 'pass' | 'shot'; power: number } | undefined {
    const start = this.pressed.get(code);
    this.pressed.delete(code);
    const action = matchBinding(code);
    if (start === undefined || (action !== 'pass' && action !== 'shot') || this.has(action)) return;
    return { type: action, power: Math.max(0, Math.min(1, (now - start) / 650)) };
  }
  movement() {
    const x = Number(this.has('right')) - Number(this.has('left'));
    const z = Number(this.has('down')) - Number(this.has('up'));
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len, sprint: this.has('sprint') };
  }
}
