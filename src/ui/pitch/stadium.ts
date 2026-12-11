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
    g.fillStyle=i%2?'#218560':'#279367';
    g.fillRect(-59.06+i*6.5625,-38,6.58,76);
  }
  let seed=127;
  const noise=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<145000;i++){
    g.fillStyle=i%2?'#072b241a':'#d0ffba16';
    g.fillRect(noise()*116-58,noise()*76-38,.13,.08);
  }
  const shade=g.createRadialGradient(0,0,12,0,0,65);
  shade.addColorStop(0,'#acf97910');shade.addColorStop(1,'#02172c82');
  g.fillStyle=shade;g.fillRect(-60,-40,120,80);
  g.lineWidth=.16;g.strokeStyle='#e2ffe6';g.fillStyle='white';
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

export function stadium(canvas:HTMLCanvasElement,kits:string[],lite:boolean){
  const renderer=new T.WebGLRenderer({canvas,antialias:!lite,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.2,450);
  scene.background=new T.Color('#081731');
  const haze=new T.Fog('#152846',63,137);
  const sun=new T.DirectionalLight('#fff1d2',2.05);
  sun.position.set(-15,25,-10);scene.add(sun,new T.HemisphereLight('#f0f8ff','#8ba1b7',1.9));
  const map=turf(), plane=new T.Mesh(new T.PlaneGeometry(120,80),new T.MeshBasicMaterial({map}));
  plane.rotation.x=-Math.PI/2;scene.add(plane);
  const cube=new T.BoxGeometry(), cloth=new T.MeshLambertMaterial();
  const arena=new T.InstancedMesh(cube,cloth,6500), humans=new T.InstancedMesh(cube,cloth,500);
  arena.count=humans.count=0;humans.frustumCulled=false;
  scene.add(arena,humans);
  const helper=new T.Object3D(),color=new T.Color(),body=new T.Object3D();
  const add=(batch:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,l:number,c:string,pitch=0)=>{
    helper.position.set(x,y,z);helper.scale.set(w,h,l);helper.rotation.set(pitch,0,0);
    helper.updateMatrix();
    if(batch===humans)helper.matrix.premultiply(body.matrix);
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
      for(let row=0;row<12;row++){
        box(0,.35+row*.65,2+row,2*n+8,1.2,1.3,'#102342');
        for(let j=-n;j<n;j++){
          if(j%17===0)continue;
          const v=Math.abs(Math.sin(j*233.7+row*225.1));
          box(j,1.18+row*.65,2+row,.8,.42+v*.49,.65,v>.93?'#dceaff':v>.84?kits[d>0?1:0]:v>.48?'#3a527a':'#182947');
        }
      }
    }
  }
  const net=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:'#e4ffff',transparent:true,opacity:.5}));
  scene.add(net);
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:'#031b2c',transparent:true,opacity:.35,depthWrite:false}),24);
  shadows.frustumCulled=false;scene.add(shadows);
  const shadow=(x:number,z:number,w:number)=>{
    helper.position.set(x,.032,z);helper.scale.set(w,w*.55,1);helper.rotation.set(-Math.PI/2,0,0);
    helper.updateMatrix();shadows.setMatrixAt(shadows.count++,helper.matrix);
  };
  const ball=new T.Mesh(new T.IcosahedronGeometry(.235,1),new T.MeshStandardMaterial({color:'#ffffff',emissive:'#747474',flatShading:true}));
  scene.add(ball);
  const ring=new T.Mesh(new T.RingGeometry(.85,.96,32),new T.MeshBasicMaterial({color:'#fff49a'}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,lite?1:2,1250/w));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  function draw(c:Sequence,time:number,wide:boolean){
    const b=sample(c,time);
    humans.count=0;shadows.count=0;
    for(const r of c.players){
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
      const stride=running?Math.sin(phase)*.61:0;
      const cheer=c.attempt?.outcome==='goal' && att && time>c.impact;
      const kit=r.keeper?(att?'#f88638':'#ffce32'):kits[r.home?0:1];
      const skin=['#a86645','#e4a77b','#80442d','#dba16d'][Math.abs(r.p.id)%4];
      body.position.set(x,(running?Math.abs(Math.sin(phase))*.095:0)+(cheer?Math.abs(Math.sin(time*8))*.24:0)+dive*.26,z);
      body.rotation.set(dive*lean*1.28,aim*Math.PI/2,0,'XYZ');
      body.scale.setScalar(1.14);body.updateMatrix();
      shadow(x+.18,z+.19,.79);
      if(r===b.owner)ring.position.set(x,.048,z);
      add(humans,0,1.23,0,.55,.68,.34,kit,.1);
      add(humans,0,1.56,.04,.48,.07,.35,'#f3f5ff');
      add(humans,0,1.78,.06,.36,.38,.35,skin);
      add(humans,0,1.96,.02,.38,.13,.36,'#352932');
      add(humans,0,.91,0,.53,.27,.39,r.keeper?'#1e2544':r.home?'#f7faff':'#1c2946');
      for(const s of [-1,1]){
        const swing=stride*s-kick*s;
        const upper=swing-.16,lower=swing+.25+Math.max(0,swing)*.38;
        const ky=.88-.38*Math.cos(upper),kz=-.38*Math.sin(upper);
        add(humans,s*.15,(ky+.88)/2,kz/2,.21,.42,.23,skin,upper);
        add(humans,s*.15,ky-.2*Math.cos(lower),kz-.2*Math.sin(lower),.17,.42,.18,kit,lower);
        add(humans,s*.15,ky-.4*Math.cos(lower),kz-.4*Math.sin(lower)+.06,.2,.13,.34,'#101828',lower);
        const arm=cheer?2.75:dive?-2.5:-s*stride;
        add(humans,s*.365,1.43-.13*Math.cos(arm),-.13*Math.sin(arm),.2,.35,.23,kit,arm);
        add(humans,s*.365,1.43-.45*Math.cos(arm),-.45*Math.sin(arm),.155,.35,.17,skin,arm);
      }
    }
    humans.instanceMatrix.needsUpdate=true;humans.instanceColor!.needsUpdate=true;
    ball.position.set(b.x,b.y,b.z);ball.rotation.x=time*7;shadow(b.x,b.z,.27);shadows.instanceMatrix.needsUpdate=true;
    const goal=c.attempt?c.side*52:0;
    const focus=wide?0:clamp(b.x*.67+goal*.33,-42,42);
    const depth=wide?0:b.z*.58;
    const scale=wide?Math.max(1,1.65/camera.aspect):Math.max(.92,1.12/camera.aspect);
    scene.fog=wide?null:haze;
    camera.position.set(focus*.78,(wide?94:22)*scale,depth+(wide?43:34)*scale);
    camera.lookAt(focus,0,depth);renderer.render(scene,camera);
  }
  return {draw,dispose(){
    observer.disconnect();map.dispose();
    for(const obj of [plane,arena,humans,net,ball,ring,shadows]){
      obj.geometry.dispose();obj.material.dispose();
      if(obj instanceof T.InstancedMesh)obj.dispose();
    }
    renderer.dispose();
  }};
}
