import {pitchCamera} from './camera';
import { surface,rainfall } from './surface';
import type { Weather } from '../../engine/football';
import { astraSquad } from './astra';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import { stands,matchBall } from './stands';
import type {Frame} from '../../engine/field';
import * as T from 'three';
import { sample, type Sequence } from '../../engine/broadcast';
import { clamp } from '../../engine/util';

function turf(){
  const el=document.createElement('canvas');
  el.width=2048;el.height=1360;
  const g=el.getContext('2d')!;
  g.scale(el.width/120,el.height/80);
  g.fillStyle='#13594b';g.fillRect(0,0,120,80);
  g.translate(60,40);
  for(let i=0;i<18;i++){
    g.fillStyle=i%2?'#447d36':'#518c3f';
    g.fillRect(-59.06+i*6.5625,-38,6.58,76);
  }
  let seed=127;
  const noise=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<220000;i++){
    g.fillStyle=i%2?'#15291522':'#dcfa991d';
    g.fillRect(noise()*116-58,noise()*76-38,.095,.06);
  }
  for(let i=0;i<2200;i++){
    const x=noise()*116-58,y=noise()*76-38,r=.45+noise()*3;
    const patch=g.createRadialGradient(x,y,0,x,y,r);
    patch.addColorStop(0,i%2?'#202f1515':'#d7e8770e');patch.addColorStop(1,'#57773600');
    g.fillStyle=patch;g.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=-34;i<34;i+=8.5){g.fillStyle='#192e1b10';g.fillRect(-53,i,106,4.25)}
  const shade=g.createRadialGradient(0,0,12,0,0,65);
  shade.addColorStop(0,'#b8ed6617');shade.addColorStop(1,'#081d19ba');
  g.fillStyle=shade;g.fillRect(-60,-40,120,80);
  // Scuffed turf near both goals and a soft shadow from the far stand.
  for(const x of [-51,51])for(let i=0;i<2900;i++){
    g.fillStyle=i%2?'#b5955930':'#303b201a';
    g.fillRect(x+noise()*3-1.5,(noise()-.5)*8,.08,.11);
  }
  const roof=g.createLinearGradient(0,-38,0,-23);
  roof.addColorStop(0,'#081331bb');roof.addColorStop(.64,'#111a3318');roof.addColorStop(1,'#08133100');
  g.fillStyle=roof;g.fillRect(-60,-40,120,18);
  g.lineWidth=.13;g.strokeStyle='#e2ffe6';g.fillStyle='white';
  const arc=(x:number,y:number,r:number,a=0,b=2*Math.PI)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke()};
  g.strokeRect(-52.5,-34,105,68);g.fillRect(-.08,-34,.16,68);arc(0,0,9.15);arc(0,0,.2);
  for(let d=0;d<2;d++){
    g.strokeRect(36,-20.16,16.5,40.32);g.strokeRect(47,-9.16,5.5,18.32);
    arc(41.5,0,.2);arc(41.5,0,9.15,Math.PI-.925,Math.PI+.925);
    arc(52.5,-34,1,Math.PI/2,Math.PI);arc(52.5,34,1,Math.PI,Math.PI*1.5);
    g.scale(-1,1);
  }
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function stadium(canvas:HTMLCanvasElement,kits:string[],lite:boolean,sky:Weather='clear',wear=.3,_identities?:readonly import('./appearance').KitIdentity[]){
  const overcast=sky==='rain'||sky==='overcast';
  const renderer=new T.WebGLRenderer({canvas,antialias:!lite,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.2,450);
  scene.background=new T.Color('#081731');
  const haze=new T.Fog(overcast?'#52627c':'#161c29',overcast?24:34,overcast?89:105);
  const drops=rainfall(scene,!lite&&sky==='rain');
  const sun=new T.DirectionalLight(overcast?'#ecf5ff':'#fff1d2',overcast?1.12:2.05);
  sun.position.set(-15,25,-10);scene.add(sun,new T.HemisphereLight('#f0f8ff','#8ba1b7',1.9));
  const map=turf(),grass=surface(map,sky,wear,lite);
  const plane=new T.Mesh(new T.PlaneGeometry(120,80),grass.mat);
  plane.rotation.x=-Math.PI/2;scene.add(plane);
  const cube=new T.BoxGeometry(), cloth=new T.MeshLambertMaterial();
  const arena=new T.InstancedMesh(cube,cloth,512);
  arena.count=0;
  scene.add(arena);
  const helper=new T.Object3D(),color=new T.Color();
  const add=(batch:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,l:number,c:string,pitch=0)=>{
    helper.position.set(x,y,z);helper.scale.set(w,h,l);helper.rotation.set(pitch,0,0);
    helper.updateMatrix();

    batch.setMatrixAt(batch.count,helper.matrix);batch.setColorAt(batch.count++,color.set(c));
  };
  const lines:number[]=[];
  for(const d of [-1,1]){
    for(const z of [-3.66,3.66]){
      add(arena,d*52.5,1.22,z,.17,2.44,.17,'#ffffff');
      for(let j=0;j<=10;j++)lines.push(52.5*d,j*.244,z,54.35*d,j*.244,z);
      for(let j=0;j<=7;j++)lines.push((52.5+j*.26)*d,0,z,(52.5+j*.26)*d,2.44,z);
    }
    for(let i=0;i<=28;i++){
      const z=-3.66+7.32*i/28;
      lines.push(54.35*d,0,z,54.35*d,2.44,z,54.35*d,2.44,z,52.5*d,2.44,z);
    }
    for(let j=0;j<=10;j++)lines.push(54.35*d,j*.244,-3.66,54.35*d,j*.244,3.66);
    add(arena,d*52.5,2.44,0,.17,.17,7.5,'white');
    for(const z of [-34,34]){
      add(arena,d*52.5,.85,z,.09,1.7,.09,'white');
      add(arena,d*52.76,1.5,z,.52,.35,.08,'#ffb03b');
    }
    for(const end of [true,false]){
      const box=(along:number,height:number,depth:number,w:number,h:number,l:number,c:string)=>
        end?add(arena,d*(57+depth),height,along,l,h,w,c):add(arena,along,height,d*(37+depth),w,h,l,c);
      const n=end?35:53;
      for(let j=-n;j<=n;j+=5){
        box(j,.58,0,4.98,1.16,.19,j%3===0?'#29c8d2':'#234da6');
        box(j,.98,-.12,3,.12,.02,'#a5eaff');
      }
    }
  }
  const releaseStands=stands(scene,kits,lite);
  const squad=astraSquad(scene,kits,lite,overcast,_identities);
  let park:T.Group|undefined,disposed=false;
  const steel=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  new GLTFLoader().load(import.meta.env.BASE_URL+'arena/park.glb',g=>{
    g.scene.traverse(o=>{
      if(o instanceof T.Mesh){
        o.material.dispose();
        if(disposed){o.geometry.dispose();return}
        o.geometry.computeVertexNormals();o.material=steel;
      }
    });
    if(!disposed){park=g.scene;scene.add(park)}
  },undefined,()=>{/* The baked crowd also works without the roof. */});
  const ad=document.createElement('canvas');
  ad.width=1024;ad.height=64;
  const ctx=ad.getContext('2d')!;
  for(let i=0;i<4;i++){
    ctx.fillStyle=i%2?'#222037':'#bacbf6';ctx.fillRect(i*256,0,256,64);
    ctx.font='italic 900 29px sans-serif';ctx.textAlign='center';
    ctx.fillStyle=i%2?'#dce4ff':'#12132d';ctx.fillText(i%2?'FOOTBALL GM':'// MATCHDAY',128+i*256,43,229);
  }
  const adMap=new T.CanvasTexture(ad);
  adMap.colorSpace=T.SRGBColorSpace;adMap.wrapS=T.RepeatWrapping;adMap.repeat.x=6;
  const boards=new T.Mesh(new T.PlaneGeometry(112,1.22),new T.MeshBasicMaterial({map:adMap}));
  boards.position.set(0,.61,-36.79);scene.add(boards);
  const net=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:'#e4ffff',transparent:true,opacity:.5}));
  scene.add(net);
  const patch=document.createElement('canvas');
  patch.width=patch.height=64;
  const pen=patch.getContext('2d')!,shade=pen.createRadialGradient(32,32,1,32,32,32);
  shade.addColorStop(0,'#061320bb');shade.addColorStop(.55,'#02151e65');shade.addColorStop(1,'#02151e00');
  pen.fillStyle=shade;pen.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(patch);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}),50);
  shadows.frustumCulled=false;scene.add(shadows);
  const shadow=(x:number,z:number,w:number)=>{
    helper.position.set(x,.032,z);helper.scale.set(w,w*.55,1);helper.rotation.set(-Math.PI/2,0,0);
    helper.updateMatrix();shadows.setMatrixAt(shadows.count++,helper.matrix);
  };
  const leather=matchBall();
  const ball=new T.Mesh(new T.SphereGeometry(.22,16,12),new T.MeshStandardMaterial({map:leather,emissive:'#303030'}));
  scene.add(ball);
  const ring=new T.Mesh(new T.RingGeometry(.69,.75,48),new T.MeshBasicMaterial({color:'#fff49a',transparent:true,opacity:.8}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  let quality=lite?1:1.75;
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,quality,1250/w,Math.sqrt((lite?420000:910000)/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  function draw(c:Sequence,time:number,wide:boolean,close=false){
    const b=sample(c,time);
    const team=c.players.map(r=>{
      const f=Math.min(1,b.t),att=r.home===c.home;
      const dive=r===c.keeper?clamp((b.flight-.32)/.68,0,1):0;
      const save=c.attempt?.outcome==='save';
      const x=r.x+r.dx*f+(save&&dive?(c.target.x-r.x)*dive:0);
      const lean=save?Math.sign(c.target.z-r.z):-Math.sign(c.target.z);
      const z=r.z+r.dz*f+(dive?(save?c.target.z-r.z-lean*1.7:lean*1.5)*dive:0);
      const running=!r.keeper&&b.t<1;
      const dir=c.side*(att?1:-1);
      const aim=r===b.owner?dir:Math.sign(b.x-x)||dir;
      const phase=time*(8+Math.abs(r.dx)*.32)+r.p.id%17;
      const contact=r===c.route[2]&&c.attempt?1:r===c.route[1]&&c.passes?c.release:r===c.route[0]&&c.passes===2?.09:-1;
      const kick=Math.max(0,1-Math.abs(time-c.strike*contact)/.21);
      return {p:r.p,x,z,home:r.home,keeper:r.keeper,angle:aim*Math.PI/2,
        speed:running?Math.hypot(r.dx,r.dz)/c.strike:0,stride:phase,kick,dive:dive*lean,fall:0};
    });
    renderFrame({team,time,ball:b,focus:b.owner.p.id,label:'',celebrate:c.attempt?.outcome==='goal'&&time>=c.impact},wide,close);
  }
  const strands=net.geometry.getAttribute('position');
  let rippling=false,impact=0;
  let panX=0,panZ=0,lastTime=-1;
  function renderFrame(frame:Frame,wide:boolean,close=false){
    const b=frame.ball,t=frame.time;
    const elapsed=t-lastTime;
    const blend=lastTime<0||elapsed<0||elapsed>1?1:1-Math.exp(-elapsed*4.8);
    panX+=(b.x-panX)*blend;panZ+=(b.z-panZ)*blend;lastTime=t;
    shadows.count=0;
    const active=frame.team.find(r=>r.p.id===frame.focus);
    drops?.update(t);
    squad.draw(frame);
    const status=squad.info().status;
    if(canvas.dataset.renderer!==status)canvas.dataset.renderer=status;
    if(park)park.visible=!wide;
    for(const a of frame.team){
      shadow(a.x+.16,a.z+.08,.63);
      if(a===active)ring.position.set(a.x,.046,a.z);
    }
    ball.scale.setScalar(.68);ball.position.set(b.x,Math.max(.15,b.y),b.z);
    ball.rotation.set(b.z*5,0,-b.x*5);
    shadow(b.x,b.z,.24);shadows.instanceMatrix.needsUpdate=true;
    const view=pitchCamera(panX,panZ,b,camera.aspect,wide,close);
    scene.fog=wide?null:haze;
    camera.position.set(view.x,view.y,view.z);
    camera.lookAt(view.tx,view.ty,view.tz);
    if(frame.celebrate||rippling){
      if(!rippling)impact=t;
      rippling=!!frame.celebrate;
      const age=Math.max(0,t-impact);
      const pulse=rippling?Math.sin(age*12)*Math.exp(-age*3.2):0;
      for(let i=0;i<lines.length;i+=3){
        const x=lines[i],y=lines[i+1],z=lines[i+2];
        const radius=(y-b.y)**2+(z-b.z)**2;
        const amp=x*b.x>0&&Math.abs(x)>54?.81*Math.exp(-radius*.29)*pulse:0;
        strands.setX(i/3,x+Math.sign(x)*amp);
      }
      strands.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  return {draw,renderFrame,diagnostics:()=>({...squad.info(),park:!!park,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,resolution:[canvas.width,canvas.height]}),reduceResolution(){
    if(quality<=.85)return;
    quality=Math.max(.85,Math.min(quality,renderer.getPixelRatio())*.81);
    resize();
  },dispose(){
    disposed=true;park?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});steel.dispose();
    observer.disconnect();drops?.dispose();grass.grain.dispose();map.dispose();releaseStands();squad.dispose();leather.dispose();shadowMap.dispose();adMap.dispose();
    for(const obj of [plane,arena,net,ball,ring,shadows,boards]){
      obj.geometry.dispose();obj.material.dispose();
      if(obj instanceof T.InstancedMesh)obj.dispose();
    }
    renderer.dispose();
  }};
}
