import type { Player, Team } from './types';

export function intensity(plan: Team['tempoPlan'], minute: number) {
  if (!plan || minute > 90) return 1;
  const burst = plan === 'early' ? minute <= 30 : minute > 60;
  return burst ? 1.24 : 0.88;
}

export function signature(p: Player) {
  if (p.pos === 'G') return 'Реакция';
  if (p.pers.win >= 15) return 'Клатч';
  if (p.pers.prof >= 14) return 'Финишер';
  return 'Джокер';
}

export const abilities = {
  'Реакция': 'После 75-й минуты на 4% ниже шанс пропустить с игры.',
  'Клатч': 'При равном счёте после 75-й минуты реализация с игры выше на 10%.',
  'Финишер': 'При качестве момента от 0,15 реализация с игры выше на 4%.',
  'Джокер': 'После выхода на замену реализация с игры выше на 8%.',
};

export function finishBonus(p: Player, started: boolean, minute: number, tied: boolean, quality: number) {
  switch (signature(p)) {
    case 'Клатч': return tied && minute > 75 ? 1.1 : 1;
    case 'Финишер': return quality >= 0.15 ? 1.04 : 1;
    case 'Джокер': return started ? 1 : 1.08;
    default: return 1;
  }
}
