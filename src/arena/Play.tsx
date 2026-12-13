import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { HZ, type Control } from '../engine/field';
import type { LiveMatch } from '../engine/match';
import { surname } from '../ui/components/PlayerCard';
import {useEffects} from '../ui/effects';
import {drawRadar} from '../ui/pitch/TV';
import { stadium } from '../ui/pitch/stadium';
import type { KitIdentity } from '../ui/pitch/appearance';

import {interpolate} from './interpolate';
import { MatchKeyboard, matchBinding } from './keyboard';
export function Play({
  live,
  home,
  kits,
  leave,
  quick = false, teams,onPause,onEnd,kitDetails,
}: {
  live: LiveMatch;
  home: boolean;
  kits: string[];
  leave: () => void;
  quick?: boolean;teams:string[];onPause?:()=>void;onEnd?:()=>void;kitDetails?:readonly KitIdentity[];
}) {
  const lite=useEffects(s=>s.lite);
  const radar=useRef<HTMLCanvasElement>(null),lens=useRef(0);
  const skill=useRef<HTMLButtonElement>(null),meter=useRef<HTMLDivElement>(null);
  const charge=useRef<number|null>(null);
  const cycle=()=>{lens.current=(lens.current+1)%3};
  const field = live.field!,
    canvas = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLDivElement>(null),
    score=useRef<HTMLElement>(null),clock=useRef<HTMLTimeElement>(null);
  const [error, fail] = useState(false),
    [paused, pause] = useState(false),
    [ai, watch] = useState(false);
  const pad = useRef<Control>({ home, x: 0, z: 0, sprint: false }).current;
  const knob = useRef<HTMLSpanElement>(null),
    finger = useRef<number | null>(null),
    held = useRef(new Map<number, {time:number;x:number;y:number}>()).current;
  const keyboard = useRef(new MatchKeyboard()).current;
  const touch = useRef({ x: 0, z: 0, sprint: false }).current;
  const syncInput = () => {
    const keys = keyboard.movement();
    const moving = keys.x !== 0 || keys.z !== 0;
    pad.x = moving ? keys.x : touch.x;
    pad.z = moving ? keys.z : touch.z;
    pad.sprint = keys.sprint || touch.sprint;
    if (knob.current) knob.current.style.transform = 'translate(' + pad.x * 32 + 'px,' + pad.z * 32 + 'px)';
  };
  const reset = () => {
    keyboard.clear();
    touch.x = touch.z = 0;
    touch.sprint = false;
    pad.x = pad.z = 0;
    pad.sprint = pad.switch = false;
    pad.command = undefined;
    pad.skill=undefined;charge.current=null;
    finger.current = null;
    held.clear();
    if (knob.current) knob.current.style.transform = '';
  };
  const state = useRef({ paused, ai });
  state.current = { paused, ai };
  const pauseCallback = useRef(onPause);
  pauseCallback.current = onPause;
  const togglePause = () => {
    if (live.done) return;
    reset();
    const next = !state.current.paused;
    state.current.paused = next;
    if (next) pauseCallback.current?.();
    pause(next);
  };
  useEffect(() => {
    if (error || live.done) return;
    const editable = (e: KeyboardEvent) => e.target instanceof Element &&
      !!e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
    const down = (e: KeyboardEvent) => {
      const action = matchBinding(e.code);
      if (!action || editable(e) || e.ctrlKey || e.metaKey || e.altKey || live.done) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (action === 'pause') { togglePause(); return; }
      if (action === 'camera') { cycle(); return; }
      if (state.current.paused || state.current.ai) return;
      const event=keyboard.down(e.code, performance.now());
      if (event === 'switch') pad.switch = true;
      if (event === 'skill') pad.skill='auto';
      if (action==='pass'||action==='shot') charge.current=performance.now();
      syncInput();
    };
    const up = (e: KeyboardEvent) => {
      if (!matchBinding(e.code)) return;
      if (!editable(e)) { e.preventDefault(); e.stopPropagation(); }
      const command = keyboard.up(e.code, performance.now());
      if(command)charge.current=null;
      if (!state.current.paused && !state.current.ai && !live.done && command)
        pad.command = { ...command, expires: field.ticks + 7 };
      syncInput();
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      reset();
    };
  }, [live, error]);
  useEffect(() => {
    const el = canvas.current!;
    let scene: ReturnType<typeof stadium>;
    try {
      scene = stadium(el, kits, lite, field.stats.weather,undefined,kitDetails);
    } catch {
      fail(true);
      return;
    }
    let frame = 0,
      last = 0,
      debt = 0,
      slow = 0,
      paint = -100,
      prev = field.frame(),
      curr = field.frame(),
      out = field.frame();
    const stop = () => {
      reset();
      last = 0;
      state.current.paused = true;
      pause(true);pauseCallback.current?.();
    };
    const lost = () => {
      stop();
      fail(true);
      cancelAnimationFrame(frame);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || state.current.paused || live.done) {
        last = 0;
        return;
      }
      // Do not pay for 120 Hz rendering on phones. Physics always advances at HZ.
      const dt=now-last;
      if(last && dt<(lite?30:15))return;
      if(last&&dt<200){
        slow=dt>46?slow+1:Math.max(0,slow-1);
        if(slow>=24){scene.reduceResolution();slow=0}
      }
      field.control = state.current.ai ? undefined : pad;
      if (last) debt += (Math.min(100, now - last) * HZ) / 1000;
      last = now;
      while (debt >= 1 && !live.done) {
        live.step();
        debt--;
        prev = curr;
        curr = field.frame();
        if (out.team.length !== curr.team.length) out = field.frame();
        if (field.ticks === field.minuteTicks * 45) {
          stop();
          debt = 0;
          break;
        }
      }
      const pose = interpolate(prev, curr, debt, out);
      if (!state.current.ai && field.selected != null) pose.focus = field.selected;
      scene.renderFrame(pose,lens.current===2,lens.current===1);
      if(meter.current){
        const power=charge.current===null?0:Math.min(1,(now-charge.current)/650);
        meter.current.hidden=power<=0;
        meter.current.style.setProperty('--charge',String(power));
      }
      if (now - paint > 100 || live.done || field.ticks === field.minuteTicks * 45) {
        paint = now;
        if(skill.current){
          skill.current.textContent=field.defending?'Отбор':'Финт';
          skill.current.dataset.wait=String(field.skillDelay>0);
        }
        if(radar.current)drawRadar(radar.current,pose,kits);
        const seconds = Math.floor((field.ticks * 60) / field.minuteTicks),
          p = pose.team.find((q) => q.p.id === pose.focus);
        score.current!.textContent=live.score().join(' : ');
        clock.current!.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
        hud.current!.textContent=(field.attacksRight(home)?'→ ':'← ')+
          (p ? surname(p.p) : '') +
          '   ·   ' +
          (live.done ? 'Матч завершён' : pose.label);
      }
      if (live.done){stop();onEnd?.()}
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', stop);
    el.addEventListener('webglcontextlost', lost);
    return () => {
      field.control = undefined;
      reset();
      cancelAnimationFrame(frame);
      scene.dispose();
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', stop);
      el.removeEventListener('webglcontextlost', lost);
    };
  }, [live,lite]);
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== finger.current) return;
    const b = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      z = e.clientY - b.top - b.height / 2,
      r = Math.hypot(x, z),
      f = r < 6 ? 0 : Math.min(1, (r - 6) / 32) / r;
    touch.x = x * f;
    touch.z = z * f;
    syncInput();
  };
  return (
    <div className="gameplay">
      <canvas ref={canvas} />
      <canvas className="playRadar" ref={radar} width={210} height={136} aria-label="Мини-карта" />
      <div className="playHUD"><div className="matchBug">
        <span style={{borderColor:kits[0]}}>{teams[0]}</span><b ref={score}/>
        <span style={{borderColor:kits[1]}}>{teams[1]}</span><time ref={clock}/>
      </div><div ref={hud} className="onBall"/></div>
      <div ref={meter} hidden className="kickMeter"><div/></div>
      <div className="playOptions">
        {!error && !live.done && (
          <>
            <button aria-label="Камера" onClick={cycle}>◉</button>
            <button
              onClick={() => {
                reset();
                state.current.ai = !ai;
                watch(!ai);
              }}
            >
              {ai ? 'Управлять' : 'Авто'}
            </button>
            <button
              onClick={togglePause}
            >
              {paused ? 'Продолжить' : 'Пауза'}
            </button>
          </>
        )}
        <button onClick={leave}>{quick ? 'К составу' : 'К трансляции'}</button>
      </div>
      {error ? (
        <strong>3D недоступно. Вернитесь в меню.</strong>
      ) : paused ? (
        <strong>
          {live.done
            ? 'Финальный счёт ' + live.score().join(' : ')
            : field.ticks === 45 * field.minuteTicks
              ? 'Перерыв'
              : <>Пауза<small>Финт — касание или свайп вбок. Вверх — проброс, вниз — уход назад. В защите — отбор.</small><small>Пас вверх — на ход. Свайп с удара вверх или вниз — выбор угла. Удерживай для силы. Кнопка ◉ меняет камеру.</small></>}
        </strong>
      ) : (
        !ai && (
          <>
            <button
              aria-label="Движение"
              className="joystick"
              onPointerDown={(e) => {
                if (finger.current !== null) return;
                finger.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                move(e);
              }}
              onPointerMove={move}
              onLostPointerCapture={(e) => {
                if (e.pointerId === finger.current) {
                  finger.current = null;
                  touch.x = touch.z = 0;
                  syncInput();
                }
              }}
              onPointerCancel={reset}
            >
              <span ref={knob} />
            </button>
            <div className="keyboardHelp" aria-label="Управление с клавиатуры">
              <span><kbd>WASD</kbd> / <kbd>↑↓←→</kbd> Движение</span>
              <span><kbd>Shift</kbd> Рывок · <kbd>Q</kbd> Смена · <kbd>R</kbd> Финт</span>
              <span><kbd>E</kbd> / <kbd>Space</kbd> Пас · <kbd>F</kbd> Удар</span>
              <span><kbd>C</kbd> Камера · <kbd>Esc</kbd> / <kbd>P</kbd> Пауза</span>
            </div>
            <div className="padKeys">
              {(['switch', 'shot', 'pass', 'sprint', 'skill'] as const).map((k, i) => (
                <button
                  key={k}
                  ref={k==='skill'?skill:undefined}
                  className={'key-'+k}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    held.set(e.pointerId, {time:performance.now(),x:e.clientX,y:e.clientY});
                    if(k==='pass'||k==='shot')charge.current=performance.now();
                    if (k === 'sprint') { touch.sprint = true; syncInput(); }
                    if (k === 'switch') pad.switch = true;
                  }}
                  onPointerUp={(e) => {
                    const begin = held.get(e.pointerId);
                    if(begin&&k==='skill'){
                      const x=e.clientX-begin.x,y=e.clientY-begin.y;
                      pad.skill=Math.hypot(x,y)<14?'auto':Math.abs(y)>Math.abs(x)?(y<0?'push':'pull'):(x<0?'left':'right');
                    }
                    if(k==='pass'||k==='shot')charge.current=null;
                    if (begin !== undefined && (k === 'pass' || k === 'shot'))
                      pad.command = {
                        type: k,
                        through:k==='pass'&&e.clientY<begin.y-19,
                        aim:k==='shot'&&Math.abs(e.clientY-begin.y)>12?Math.max(-1,Math.min(1,(e.clientY-begin.y)/46)):undefined,
                        power: Math.min(1, (performance.now() - begin.time) / 650),
                        expires: field.ticks + 7,
                      };
                    held.delete(e.pointerId);
                    if (k === 'sprint') { touch.sprint = false; syncInput(); }
                  }}
                  onPointerCancel={reset}
                  onLostPointerCapture={(e) => {
                    if(held.has(e.pointerId)&&(k==='pass'||k==='shot'))charge.current=null;
                    held.delete(e.pointerId);
                    if (k === 'sprint') { touch.sprint = false; syncInput(); }
                  }}
                >
                  {['Смена', 'Удар', 'Пас', 'Рывок', 'Финт'][i]}
                </button>
              ))}
            </div>
          </>
        )
      )}
    </div>
  );
}
