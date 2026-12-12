import type { GameEvent } from './types';
import type { LiveMatch } from './match';

export const choices = {
  goal:'Голы', penalty:'Пенальти', red:'Удаления', injury:'Травмы',
  save:'Сейвы', chance:'Удары мимо', yellow:'Жёлтые карточки',
  offside:'Офсайды', corner:'Угловые', foul:'Фолы', sub:'Замены',
};
export type Moment = keyof typeof choices;
export const important: Moment[] = ['goal','penalty','red','injury'];

export function matches(e: GameEvent, selected: Moment[]) {
  if(e.type==='pen')return selected.includes('goal')||selected.includes('penalty');
  if(e.type==='penmiss')return selected.includes('penalty');
  return selected.some(key=>key===e.type);
}

// Advance the same simulation in short slices. Only inspect newly emitted events,
// including when a single tackle generates both a foul and a card.
export function seekSlice(live:LiveMatch, selected:Moment[], budget=7) {
  const until=performance.now()+budget;
  let index=live.events.length;
  for(let i=0;i<5400&&!live.done;i++){
    live.step();
    let hit:GameEvent|undefined;
    while(index<live.events.length){
      const event=live.events[index++];
      if(event.type==='half')return event;
      if(matches(event,selected))hit=event;
    }
    if(hit)return hit;
    if(i%64===63&&performance.now()>=until)break;
  }
}
