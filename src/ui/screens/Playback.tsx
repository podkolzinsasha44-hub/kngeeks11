import { choices, important, type Moment } from '../../engine/moments';
import { Button, cx } from '../components/kit';
import { Sheet, Icon } from '../components/shell';

const keys=Object.keys(choices) as Moment[];
const pref='match-moments-v1';
export function readMoments():Moment[]{
  try {
    const saved=JSON.parse(localStorage.getItem(pref)??'null');
    const result=keys.filter(k=>Array.isArray(saved)&&saved.includes(k));
    if(result.length)return result;
  }catch{ /* Private browsing may disable storage. */ }
  return important;
}

export function Playback({panel,close,speed,setSpeed,selected,change,seek}:{
  panel:'speed'|'moments';close:()=>void;speed:number;setSpeed:(n:number)=>void;
  selected:Moment[];change:(list:Moment[])=>void;seek:()=>void;
}){
  function save(list:Moment[]){
    if(!list.length)return;
    change(list);
    try{localStorage.setItem(pref,JSON.stringify(list))}catch{ /* Session only */ }
  }
  const seconds=Math.round(5400/speed);
  return <Sheet open title={panel==='speed'?'Скорость матча':'Какие моменты показывать?'} onClose={close}>
    {panel==='speed'?<div className="pb-3">
      <div className="flex items-center justify-between">
        <strong className="num text-[36px] text-good">×{speed}</strong>
        <span className="text-sm text-muted">90 минут за {Math.floor(seconds/60)} мин {seconds%60||''}{seconds%60?' с':''}</span>
      </div>
      <input type="range" min={1} max={30} step={1} aria-label="Скорость матча" value={speed}
        onChange={e=>setSpeed(e.currentTarget.valueAsNumber)} className="match-slider"
        style={{backgroundSize:((speed-1)/29*100)+'% 6px,100% 6px'}}/>
      <div className="flex gap-2 mb-5">{[1,3,10,20,30].map(n=>
        <button key={n} aria-pressed={n===speed} className="moment-option flex-1" onClick={()=>setSpeed(n)}>×{n}</button>)}</div>
      <Button full variant="good" onClick={close}>Готово</Button>
    </div>:<div className="pb-3">
      <p className="text-sm text-muted mb-3">Остановимся на первом выбранном событии или в перерыве. В 3D увидишь повтор на ×1.</p>
      <div className="grid grid-cols-2 gap-2">{keys.map(k=>{
        const on=selected.includes(k);
        return <button key={k} className={cx('moment-option text-left px-3')} aria-pressed={on}
          disabled={on&&selected.length===1} onClick={()=>save(on?selected.filter(v=>v!==k):[...selected,k])}>
          <span aria-hidden>{on?'✓':''}</span>{choices[k]}</button>
      })}</div>
      <button className="text-sm text-muted h-11" onClick={()=>save(important)}>Вернуть важные события</button>
      <Button full variant="good" onClick={seek} icon={<Icon name="ff" size={16}/>}>К следующему моменту</Button>
    </div>}
  </Sheet>
}
