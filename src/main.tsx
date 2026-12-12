import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/oswald';
import './index.css';
import './liquid.css';
import './detail.css';
import './arena/arena.css';
import './arena/career.css';
import { Effects } from './ui/effects';
import App from './App';
import {Squad} from './arena/Squad';
import { registerSW } from 'virtual:pwa-register';
import { installCloudSync } from './store/cloud';
import { installViewportFix } from './ui/viewport';

// A home-screen app on iOS rarely restarts: look for a new version whenever the app comes back to the screen and
// every half hour; the new version takes over by itself (autoUpdate).
if (location.protocol === 'https:' || location.protocol === 'http:') registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 30 * 60 * 1000);
  },
});
installCloudSync();
installViewportFix();

// Debug hooks (used by automated UI checks)
import { useGame } from './store/game';
import { useNav } from './store/nav';
(window as unknown as { __fgm: unknown }).__fgm = { game: useGame, nav: useNav };

const root=createRoot(document.getElementById('root')!)
const params=new URLSearchParams(location.search)
async function preview(){
 root.render(<div className="lab">Загрузка Football GM 27…</div>)
 if(params.has('benchmark')){
 const {default:Test}=await import('./arena/Benchmark')
 root.render(<Test/>)
 }else{

 const {newCareer}=await import('./engine/world')
 const world=await useGame.getState().loadWorld()
 const requested=params.get('team')
 const L=newCareer(world,{team:requested&&world.teams.some(t=>t.id===requested&&t.lg!=='U17')?requested:'SPA',seed:42,gmName:'Arena'})
 root.render(<Squad L={L}/>)
 }
}
if(params.has('benchmark')||params.has('arena'))preview().catch(()=>root.render(<div className="lab">Ошибка загрузки. <button onClick={()=>location.reload()}>Повторить</button></div>))
else root.render(
  <StrictMode>
    <Effects><App /></Effects>
  </StrictMode>,
);
