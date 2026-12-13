import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Frame, Pose } from '../../engine/field';
import { clamp } from '../../engine/util';
import { appearance, keeperColors, shirtNumbers, type KitIdentity } from './appearance';
import { outfit, printKit, type Outfit } from './strips';
import { squadRenderer as classic } from './classicPlayers';

type Source = T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>;
type Parts = Map<string,Source[]>;
const S=1536, N=256;
function readSource(scene:T.Group){
  const parts:Parts=new Map();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=S;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#fff';c.fillRect(0,0,S,S);
  for(const name of ['Athlete','Cleats','Face_01','Face_02','Hair_01','Hair_02','Shirt_Home','Shorts_Home','Socks_Home']){
    const list:Source[]=[];
    scene.getObjectByName(name)?.traverse(o=>{if(o instanceof T.SkinnedMesh)list.push(o as Source)});
    if(!list.length)throw Error('Missing Astra part '+name);
    parts.set(name,list);
  }
  c.drawImage(parts.get('Face_01')![0].material.map!.image,0,1024,768,512);
  c.drawImage(parts.get('Hair_01')![0].material.map!.image,768,1024,512,512);
  const texture=new T.CanvasTexture(canvas);
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide});
  return {parts,c,texture,material};
}
type SourceData=ReturnType<typeof readSource>;

// Assemble only at lineup changes. All clothing, skin, hair and boots share one draw per athlete.
function player(lib:SourceData,p:Pose,kit:Outfit,cell:number,num:number,lite:boolean){
  const look=appearance(p.p),style=look.style;
  const hair=style===0?[]:[style<3?'Hair_01':'Hair_02'];
  const names=['Athlete','Cleats','Face_0'+(1+(look.seed%2)),...hair,'Shirt_Home','Shorts_Home','Socks_Home'];
  const parts=names.flatMap(name=>lib.parts.get(name)!.map(part=>({name,part})));
  const x0=cell%6*N,y0=Math.floor(cell/6)*N;
  lib.c.save();lib.c.translate(x0,y0);printKit(lib.c,kit,num);lib.c.restore();
  const total=parts.reduce((sum,{part})=>sum+part.geometry.attributes.position.count,0);
  const pos=new Float32Array(total*3),norm=new Float32Array(total*3),col=new Float32Array(total*3);
  const uv=new Float32Array(total*2),weights=new Float32Array(total*4),joint=new Uint16Array(total*4);
  const indices:number[]=[];
  const base=new T.Color('#bf8768'),tone=new T.Color(look.skin);
  const shirt=new T.Color(kit.shirt),trim=new T.Color(kit.trim),shorts=new T.Color(kit.shorts);
  const tintHair=new T.Color(look.hair),shoe=new T.Color(look.boot);
  const tint=new T.Color();
  let start=0;
  for(const {part,name} of parts){
    const g=part.geometry,{position,normal,skinIndex,skinWeight,color,uv:tex}=g.attributes;
    const face=name.startsWith('Face'),lock=name.startsWith('Hair');
    const printed=!!part.material.map&&!face&&!lock;
    for(let i=0;i<position.count;i++){
      const v=start+i, x=position.getX(i), y=position.getY(i),z=position.getZ(i);
      if(face||lock){
        const jaw=1+clamp((1.69-y)*12,0,1)*(look.jaw-1);
        const flat=lock&&style===2;
        pos[v*3]=x*look.headWidth*jaw*(flat?1.06:1);
        pos[v*3+1]=1.69+(y-1.69)*look.headHeight*(flat&&y>1.79 ? .94:1);
        pos[v*3+2]=z*look.headDepth;
      }else{
        pos[v*3]=x;pos[v*3+1]=y;pos[v*3+2]=z;
      }
      norm[v*3]=normal.getX(i);norm[v*3+1]=normal.getY(i);norm[v*3+2]=normal.getZ(i);
      for(let j=0;j<4;j++){
        joint[v*4+j]=skinIndex.getComponent(i,j);
        weights[v*4+j]=skinWeight.getComponent(i,j);
      }
      const r=color.getX(i),b=color.getZ(i),u=tex.getX(i),w=tex.getY(i);
      let tx=1410,ty=1210;
      tint.setRGB(r,color.getY(i),b);
      if(face){
        tx=768*u;ty=1024+512*w;
        tint.setRGB(tone.r/base.r,tone.g/base.g,tone.b/base.b);
      }else if(lock){
        tx=1024+x*2400;ty=1280-(y-1.74)*1810;
        tint.setRGB(.28+13*tintHair.r,.25+16*tintHair.g,.25+19*tintHair.b).multiplyScalar(r);
      }else if(name==='Athlete'){
        tint.copy(tone).multiplyScalar(r/base.r);
      }else if(name==='Cleats'){
        if(r>.56&&b>.45)tint.copy(shoe);
      }else if(printed){
        tx=x0+2+252*u;ty=y0+2+252*w;
      }else if(r<.38 || b<.17){
        tint.copy(trim);
      }else{
        const baseColor=name.startsWith('Shorts')?shorts:name.startsWith('Shirt')&&kit.style==='sleeves'?trim:shirt;
        tint.copy(baseColor).multiplyScalar(r/.88);
      }
      uv[2*v]=tx/S;uv[2*v+1]=ty/S;
      tint.toArray(col,v*3);
    }
    for(const i of g.index!.array)indices.push(start+i);
    start+=position.count;
  }
  const geo=new T.BufferGeometry();
  for(const [key,array,width] of [['position',pos,3],['normal',norm,3],['color',col,3],['uv',uv,2],['skinIndex',joint,4],['skinWeight',weights,4]] as const)
    geo.setAttribute(key,new T.BufferAttribute(array,width));
  geo.setIndex(indices);geo.computeBoundingSphere();
  const template=parts[0].part.skeleton;
  const root=template.bones.find(b=>!(b.parent instanceof T.Bone))!.clone();
  const bones=template.bones.map(b=>root.getObjectByName(b.name) as T.Bone);
  const skeleton=new T.Skeleton(bones,template.boneInverses);
  const mesh=new T.SkinnedMesh(geo,lib.material);
  mesh.name='Astra '+p.p.id;
  mesh.add(root);mesh.bind(skeleton,new T.Matrix4());
  root.updateMatrixWorld(true);
  const e=new T.Euler(),q=new T.Quaternion(),foot=new T.Vector3(),tip=new T.Vector3();
  // Local rest orientations differ on left/right and across the chain.
  const jointAt=(name:string)=>{
    const bone=root.getObjectByName(name) as T.Bone;
    const rest=bone.getWorldQuaternion(new T.Quaternion());
    const inv=bone.parent!.getWorldQuaternion(new T.Quaternion()).invert();
    return {bone,pose(x:number,y=0,z=0){
      q.setFromEuler(e.set(x,y,z,'YXZ'));
      bone.quaternion.copy(inv).multiply(q).multiply(rest);
    }};
  };
  const hips=jointAt('hips'),chest=jointAt('chest'),head=jointAt('head');
  const legs=['L','R'].map(s=>({
    thigh:jointAt('thigh'+s),shin:jointAt('shin'+s),foot:jointAt('foot'+s),toe:jointAt('toe'+s),
    arm:jointAt('arm'+s),elbow:jointAt('forearm'+s),hand:jointAt('fingers'+s)
  }));
  const scale=look.height/183;
  const group=new T.Group();group.add(mesh);
  mesh.scale.set(scale*look.body,scale,scale*look.depth);
  let minY=0;
  const leftFoot=p.p.foot==='L'?1:-1;
  function animate(a:Pose,f:Frame){
    const run=clamp(a.speed/7.6,0,1),move=clamp(a.speed*.7,0,1);
    const phase=a.stride,osc=Math.sin(phase),turn=Math.cos(phase);
    const kick=a.kick,fall=clamp(a.fall*4,0,1),dive=Math.abs(a.dive);
    const skill=a.feint??0,evade=Math.abs(skill);
    const celebrate=f.celebrate&&a.p.id===f.focus;
    const idle=Math.sin(f.time*2.7+a.p.id);
    group.position.set(a.x,0,a.z);group.rotation.y=a.angle;
    hips.pose(.085*run,-.12*osc*move+.28*skill,-.053*turn*run-.19*skill);
    chest.pose(.025+.18*run-.22*kick+.014*idle,.26*osc*move-.58*skill,.12*leftFoot*kick+.34*skill);
    head.pose(-.18*run-.03+.08*kick,-.14*osc*move+.17*skill);
    mesh.position.y=0;
    for(let i=0;i<2;i++){
      const side=i?-1:1,leg=legs[i],swing=side*osc;
      const strike=side===leftFoot?kick:0;
      const follow=strike>0?Math.sin((1-strike)*Math.PI):0;
      const recovery=Math.max(0,turn*side);
      const flex=(.09+.14*move+recovery*(.42+.86*run))*(1-strike);
      leg.thigh.pose(-.045+move*(swing*(.28+run*.48)-.23*recovery)-strike*.68-follow*.72-evade*.14,
        .15*skill,side*(.04+evade*.19+.08*dive));
      leg.shin.pose(flex+.19*strike+.23*evade);
      leg.foot.pose(-.055-.35*flex+.38*strike+.22*follow);
      leg.arm.pose(.18-move*swing*(.23+.46*run)-dive*1.72,
        0,side*(.04+.16*run+.68*kick+.44*evade+(celebrate?2.36:dive*1.4)));
      leg.elbow.pose(-.23-.94*run-.15*move+.2*dive);
      leg.hand.pose(0,0,-.43*side);
    }
    if(!lite||a.p.id===f.focus){
      // Evaluate both heel and toe in player space before translating to the grass.
      minY=Infinity;
      for(const leg of legs){
        leg.toe.bone.updateWorldMatrix(true,false);
        const inv=group.matrixWorld;
        foot.setFromMatrixPosition(leg.foot.bone.matrixWorld);
        tip.setFromMatrixPosition(leg.toe.bone.matrixWorld);
        minY=Math.min(minY,foot.y-inv.elements[13]-.091*scale,tip.y-inv.elements[13]-.032*scale);
      }
    }else minY=-(.03-.03*osc*osc)*run;
    const ground=clamp(-minY,-.115,.07);
    mesh.position.y=ground+(celebrate ? .2*Math.abs(Math.sin(f.time*6)):0);
    group.rotation.z=-a.dive*1.31;group.rotation.x=fall*1.42;
    group.position.y=.23*fall+.23*dive;
  }
  return {group,animate,dispose(){group.removeFromParent();geo.dispose();skeleton.dispose()}};
}

function release(scene:T.Group){
  const textures=new Set<T.Texture>();
  scene.traverse(o=>{
    if(o instanceof T.SkinnedMesh){
      o.geometry.dispose();o.skeleton.dispose();
      if(o.material.map)textures.add(o.material.map);
      o.material.dispose();
    }
  });
  for(const t of textures){t.dispose();t.image?.close?.()}
}
export function astraSquad(scene:T.Scene,kits:string[],lite:boolean,overcast:boolean,ids?:readonly KitIdentity[]){
  let dead=false,source:SourceData|undefined,fallback:ReturnType<typeof classic>|undefined;
  const profiles=kits.map((s,i)=>outfit(s,ids?.[i],!i));
  const gk=keeperColors(kits[0],kits[1]).map((s,i)=>outfit(s,ids?.[i],!i,true));
  const slots:{id:number;num:number;home:boolean;keeper:boolean;rig:ReturnType<typeof player>}[]=[];
  let failed=false;
  new GLTFLoader().load(import.meta.env.BASE_URL+'arena/astra.glb',g=>{
    if(dead){release(g.scene);return}
    try{source=readSource(g.scene)}catch(e){failed=true;console.warn('Astra',e)}
    finally{release(g.scene)}
  },undefined,()=>{failed=true});
  function draw(f:Frame){
    if(!source){
      fallback??=classic(scene,kits,lite,overcast);fallback.draw(f);return;
    }
    if(fallback){fallback.dispose();fallback=undefined}
    while(slots.length>f.team.length)slots.pop()!.rig.dispose();
    let numbers:number[]|undefined;
    for(let i=0;i<f.team.length;i++){
      const a=f.team[i],s=slots[i];
      if(!s||s.id!==a.p.id||s.home!==a.home||s.keeper!==a.keeper)numbers??=shirtNumbers(f.team);
    }
    for(let i=0;i<f.team.length;i++){
      const a=f.team[i],s=slots[i];
      if(!s||s.id!==a.p.id||s.home!==a.home||s.keeper!==a.keeper||(numbers&&s.num!==numbers[i])){
        s?.rig.dispose();
        const num=numbers![i];
        const rig=player(source,a,(a.keeper?gk:profiles)[+!a.home],i,num,lite);
        scene.add(rig.group);slots[i]={rig,num,id:a.p.id,home:a.home,keeper:a.keeper};
      }
      slots[i].rig.animate(a,f);
    }
    if(numbers)source.texture.needsUpdate=true;
  }
  return {draw,info:()=>({models:slots.length,status:failed?'fallback':source?'astra':'loading'}),
    dispose(){dead=true;fallback?.dispose();for(const s of slots)s.rig.dispose();source?.material.dispose();source?.texture.dispose()}};
}
