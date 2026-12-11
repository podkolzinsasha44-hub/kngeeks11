import { MotionConfig, useReducedMotion } from 'motion/react';
import { useLayoutEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { useGame } from '../store/game';

const key = 'football-gm:motion';
function initial() {
  try { return localStorage.getItem(key) === 'light'; } catch { return false; }
}
export const useEffects = create<{ lite: boolean; toggle: () => void }>((set) => ({
  lite: initial(),
  toggle: () => set(({lite}) => {
    try { localStorage.setItem(key, lite ? 'full' : 'light'); } catch { /* private browsing */ }
    return { lite: !lite };
  }),
}));

export function Effects({ children }: { children: ReactNode }) {
  const lite = useEffects(s => s.lite);
  const sim = useGame(s => !!s.sim?.running);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light-fx', lite);
    root.classList.toggle('simulating', sim);
  }, [lite, sim]);
  return <MotionConfig reducedMotion={lite || reduced ? 'always' : 'user'}>{children}</MotionConfig>;
}
