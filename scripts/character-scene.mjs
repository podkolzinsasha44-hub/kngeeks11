import * as T from 'three';
import {authoredSquad} from '../src/ui/pitch/authoredPlayers.ts';
export async function characterScene(canvas,lite){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(1000,600,false);renderer.setPixelRatio(1);
  const scene=new T.Scene();scene.background=new T.Color('#192433');
  scene.add(new T.HemisphereLight('#f0f8ff','#889ba7',1.8));
  const sun=new T.DirectionalLight('#fff1d2',2);sun.position.set(3,5,4);scene.add(sun);
  const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshLambertMaterial({color:'#3b594d'}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  const camera=new T.PerspectiveCamera(36,1000/600,.02,100);
  const squad=authoredSquad(scene,['#841e36','#1c48b5'],lite,false,[{id:'HOM',primary:'#841e36',secondary:'#f4eee8'},{id:'AWY',primary:'#1c48b5',secondary:'#f5cf48'}]);
  if(!await squad.ready)throw new Error('Authored character asset failed to load');
  const team=Array.from({length:22},(_,i)=>({p:{id:1001+i,ht:166+i%8*4,num:i%11+1,ln:'Player '+i,team:i%2?'CLUB1':'CLUB2'},home:i<11,keeper:i%11===0,angle:0,x:(i%11-5)*.8,z:i<11?0:-2.2,speed:0,stride:0,kick:0,fall:0,dive:0}));
  const frame={team,time:0,ball:{x:0,y:.11,z:1},focus:team[4].p.id,label:''};
  return {draw(mode){
    if(mode==='run'||mode==='strike'){team[4].speed=mode==='run'?7:2;team[4].stride=2.2;team[4].kick=mode==='strike'?.85:0}else{team[4].speed=0;team[4].kick=0}
    if(mode==='sub'){team[1]={...team[1],p:{...team[1].p,id:2027,ht:193,num:33}}}
    if(mode==='front'||mode==='back'||mode==='run'||mode==='strike'){
      const p=team[4];camera.position.set(p.x+(mode!=='back'?.45:-.45),1.25,mode!=='back'?3.45:-3.45);camera.lookAt(p.x,.92,0);
    }else if(mode==='face'){
      const p=team[4];camera.position.set(p.x+.09,1.72,.62);camera.lookAt(p.x,1.66,0);
    }else {camera.position.set(0,4.2,12);camera.lookAt(0,.8,-1)}
    frame.time+=.4;squad.draw(frame,camera);renderer.render(scene,camera);
    const gl=renderer.getContext();const rgba=new Uint8Array(4);gl.readPixels(500,300,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return {authored:squad.isAuthored(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,error:gl.getError(),center:[...rgba]};
  },dispose(){squad.dispose();floor.geometry.dispose();floor.material.dispose();renderer.dispose()}};
}
