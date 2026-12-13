import type {Frame} from '../engine/field';
export function interpolate(a: Frame, b: Frame, t: number, out: Frame) {
  const mix = (x: number, y: number) => x + (y - x) * t;
  if (a.team.length !== b.team.length || b.team.length !== out.team.length) return b;
  for (let i = 0; i < b.team.length; i++) {
    const x = a.team[i],
      y = b.team[i],
      q = out.team[i];
    if (x.p.id !== y.p.id || Math.abs(x.x - y.x) > 3 || Math.abs(x.z - y.z) > 3) return b;
    Object.assign(q, y);
    q.x = mix(x.x, y.x);
    q.z = mix(x.z, y.z);
    q.stride = mix(x.stride, y.stride);
    q.speed = mix(x.speed,y.speed);
    q.feint = mix(x.feint??0,y.feint??0);
    q.kick = y.kick>x.kick?y.kick:mix(x.kick,y.kick);
    q.dive = mix(x.dive,y.dive);
    q.angle = x.angle + Math.atan2(Math.sin(y.angle - x.angle), Math.cos(y.angle - x.angle)) * t;
  }
  for (const k of ['x', 'z', 'y'] as const) out.ball[k] = mix(a.ball[k], b.ball[k]);
  out.time = mix(a.time, b.time);
  out.focus = b.focus;
  out.celebrate = b.celebrate;
  out.label = b.label;
  return out;
}
