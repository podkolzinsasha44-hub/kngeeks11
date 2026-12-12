import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import type {Frame,Pose} from '../../engine/field';
import {appearance,kitProfile,keeperColors,shirtNumbers,type Appearance,type KitIdentity} from './appearance';
import {squadRenderer as procedural} from './players';
import {clamp} from '../../engine/util';
import {motionPresentation,contactCorrection} from './motionPresentation';

type Profile=ReturnType<typeof kitProfile>;
type Template={gltf:GLTF;floor:number;height:number};
type Rig={group:T.Group;model:T.Group;mixer:T.AnimationMixer;actions:Map<string,T.AnimationAction>;active:T.AnimationAction[];materials:T.Material[];geometry:T.BufferGeometry[];skeletons:Set<T.Skeleton>;template:Template;feet:T.Bone[];restFoot:number;ground:number;used:T.AnimationAction[]};
type Entry={look:Appearance;profile:Profile;decal:T.CanvasTexture;low?:Rig;high?:Rig;portrait?:Rig;key:string};
const smooth=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
const asset=(tier:string)=>import.meta.env.BASE_URL+'characters/player-01'+(tier==='portrait'?'':'-'+tier)+'.glb';

function template(gltf:GLTF):Template{
  gltf.scene.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(gltf.scene,true);
  const height=b.max.y-b.min.y;
  if(!Number.isFinite(height)||height<1||height>3||!gltf.animations.some(a=>a.name==='sprint'))throw Error('Invalid character asset');
  return {gltf,floor:b.min.y,height};
}
function releaseTemplate(t:Template){
  const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>(),textures=new Set<T.Texture>(),skeletons=new Set<T.Skeleton>();
  t.gltf.scene.traverse(o=>{
    if(o instanceof T.Mesh){
      g.add(o.geometry);
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        m.add(mat);
        for(const v of Object.values(mat))if(v instanceof T.Texture)textures.add(v);
      }
      if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);
    }
  });
  for(const x of g)x.dispose();for(const x of m)x.dispose();for(const x of textures){x.dispose();const data=x.source.data;if(typeof ImageBitmap!=='undefined'&&data instanceof ImageBitmap)data.close()}
  for(const x of skeletons)x.dispose();
}
function decals(profile:Profile,number:number,name:string,lite:boolean){
  const el=document.createElement('canvas');el.width=lite?256:512;el.height=el.width/2;
  const c=el.getContext('2d')!;c.scale(el.width/512,el.height/256);
  const {ink,trim,label}=profile;
  // Transparent jersey art. Left half back, right half front. No third-party sponsor art.
  c.font='700 22px sans-serif';c.textAlign='center';c.fillStyle=ink;
  c.fillText(name.toUpperCase(),128,60,205);
  c.font='900 108px sans-serif';c.fillText(String(number),128,165,155);
  c.fillStyle=trim;c.fillRect(61,188,134,3);
  c.fillStyle=ink;c.font='700 13px sans-serif';c.fillText(label,128,212,155);
  c.beginPath();c.moveTo(420,38);c.lineTo(450,38);c.lineTo(447,66);c.lineTo(435,75);c.lineTo(423,66);c.closePath();c.fill();
  c.fillStyle=profile.shirt;c.font='900 12px sans-serif';c.fillText(label.slice(0,3),435,57,25);
  c.fillStyle=ink;c.font='700 20px sans-serif';c.fillText(label,384,118,125);
  c.font='bold 15px sans-serif';c.fillText(String(number),336,62,38);
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
}
/** Reuse the authored topology and weights; deform all face attachments in the same rest coordinates. */
function personalize(source:T.BufferGeometry,look:Appearance,skin:boolean){
  const g=source.clone(),p=g.getAttribute('position'),n=g.getAttribute('normal'),old=g.getAttribute('color');
  const colors=skin?new Float32Array(p.count*3):null;
  const complexion=new T.Color(look.skin),hair=new T.Color(look.hair),tone=new T.Color(),lip=new T.Color('#864e43');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const head=smooth(1.54,1.61,y);
    const jaw=Math.exp(-Math.pow((y-1.602)/.048,2))*head;
    const nose=Math.exp(-Math.pow((y-1.646)/.036,2)-Math.pow(x/.027,2))*smooth(.10,.17,z);
    let nx=x*(1+(look.headWidth-1)*head+(look.jaw-1)*jaw*.7);
    let ny=y+(y-1.60)*(look.headHeight-1)*head;
    let nz=z+(z-.045)*(look.headDepth-1)*head+(look.nose-1)*nose*.07;
    if(colors){
      // Original asset has dark scalp vertex colours and a consistent skin base.
      const sourceR=old?old.getX(i):.3;
      let h=1-clamp((sourceR-.033)/.267,0,1);
      if(y<1.67)h=0;
      if(look.style===0)h=0;
      else if(look.style===1)h*=.7;
      else if(look.style>=3){
        const crown=smooth(1.70,1.79,y)*h;
        const wave=.5+.5*Math.sin(x*92+z*38+look.seed%13);
        const volume=(look.style===3?.020:look.style===4?.029:.036)*crown*(.8+.2*wave);
        nx+=n.getX(i)*volume;ny+=n.getY(i)*volume;nz+=n.getZ(i)*volume;
      }
      tone.copy(complexion).lerp(hair,h);
      if(h<.2&&y>1.58&&y<1.73&&z>.1){const blush=Math.exp(-Math.pow((Math.abs(x)-.052)/.024,2)-Math.pow((y-1.65)/.025,2));tone.lerp(lip,.10*blush)}
      if(look.beard&&y>1.575&&y<1.635&&z>.087){
        const mouthClear=Math.abs(x)<.027&&y>1.605&&y<1.624;
        if(!mouthClear)tone.lerp(hair,(look.beard===1?.20:look.beard===2?.55:.80)*smooth(.085,.14,z));
      }
      if(Math.abs(x)<.024*look.mouth&&Math.abs(y-1.614)<.006&&z>.14)tone.lerp(lip,.28);
      colors.set([tone.r,tone.g,tone.b],i*3);
    }
    p.setXYZ(i,nx,ny,nz);
  }
  p.needsUpdate=true;
  if(colors)g.setAttribute('color',new T.BufferAttribute(colors,3));
  if(skin){g.computeVertexNormals();const normals=g.getAttribute('normal'),sums=new Map<string,T.Vector3>();
    const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(':');
    for(let i=0;i<p.count;i++){const k=key(i),v=sums.get(k)??new T.Vector3();v.x+=normals.getX(i);v.y+=normals.getY(i);v.z+=normals.getZ(i);sums.set(k,v)}
    for(const v of sums.values())v.normalize();
    for(let i=0;i<p.count;i++){const v=sums.get(key(i))!;normals.setXYZ(i,v.x,v.y,v.z)}normals.needsUpdate=true;
  }
  g.computeBoundingSphere();return g;
}
function clothMaterial(original:T.MeshStandardMaterial,color:string,lite:boolean,shirt=false,decal?:T.Texture,profile?:Profile){
  const mat=lite?new T.MeshLambertMaterial({color}):original.clone();
  mat.color.set(color);mat.map=null;mat.vertexColors=false;
  if(mat instanceof T.MeshStandardMaterial){mat.metalness=0;mat.roughness=shirt?.76:.85}
  if(shirt&&decal&&profile){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.kitArt={value:decal};shader.uniforms.kitPattern={value:profile.pattern};
      shader.vertexShader='varying vec3 vKitP; varying vec3 vKitN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vKitP=position;vKitN=normal;');
      shader.fragmentShader='varying vec3 vKitP; varying vec3 vKitN; uniform sampler2D kitArt; uniform float kitPattern;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float stripe=0.0;
        if(kitPattern<0.5)stripe=step(0.55,fract((vKitP.x+.5)*14.0));
        else if(kitPattern<1.5)stripe=step(0.76,fract(vKitP.y*19.0));
        else if(kitPattern<2.5)stripe=step(0.74,fract((vKitP.x+vKitP.y*.6)*9.0));
        else if(kitPattern<3.5)stripe=step(0.72,fract(vKitP.x*32.0));
        diffuseColor.rgb*=1.0-stripe*.13;
        float front=step(0.0,vKitN.z);
        vec2 uv=vec2((mix(-vKitP.x,vKitP.x,front)/.47+.5)*.5+front*.5,(vKitP.y-1.00)/.52);
        vec4 art=texture2D(kitArt,clamp(uv,vec2(.001),vec2(.999)));
        float panel=smoothstep(.35,.8,abs(vKitN.z))*step(abs(vKitP.x),.235)*step(1.0,vKitP.y)*step(vKitP.y,1.52);
        diffuseColor.rgb=mix(diffuseColor.rgb,art.rgb,art.a*panel);
      `);
    };
    mat.customProgramCacheKey=()=> 'fgm-authored-shirt-v2';
  }
  return mat;
}
function createRig(t:Template,e:Entry,cheap:boolean,scene:T.Scene):Rig{
  const model=cloneSkeleton(t.gltf.scene) as T.Group;
  const group=new T.Group();group.add(model);scene.add(group);
  const scale=e.look.height/100/t.height;
  group.scale.set(scale*e.look.body,scale,scale*e.look.depth);
  model.position.y=-t.floor;
  const materials:T.Material[]=[],geometry:T.BufferGeometry[]=[],skeletons=new Set<T.Skeleton>();
  model.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    if(o instanceof T.SkinnedMesh){o.frustumCulled=false;skeletons.add(o.skeleton)}
    o.castShadow=false;o.receiveShadow=false;
    const orig=o.material;if(Array.isArray(orig)||!(orig instanceof T.MeshStandardMaterial))return;
    const name=orig.name;
    let m:T.Material;
    if(name==='skin'||name==='eye_decal'||name==='eyebrow'){
      o.geometry=personalize(o.geometry,e.look,name==='skin');geometry.push(o.geometry);
      if(name==='skin'){
        const s=cheap?new T.MeshLambertMaterial({vertexColors:true}):orig.clone();
        s.color.set('#ffffff');s.vertexColors=true;if(s instanceof T.MeshStandardMaterial){s.roughness=.77;s.metalness=0;s.normalScale.set(.5,.5)}m=s;
      }else if(name==='eyebrow'){m=orig.clone();(m as T.MeshStandardMaterial).color.set(e.look.hair)}
      else m=orig.clone();
    }else if(name==='kit_shirt')m=clothMaterial(orig,e.profile.shirt,cheap,true,e.decal,e.profile);
    else if(name==='kit_shorts')m=clothMaterial(orig,e.profile.trim,cheap);
    else if(name==='socks_solid')m=clothMaterial(orig,e.look.sock?e.profile.trim:e.profile.shirt,cheap);
    else if(name==='kit_collar'||name==='kit_trim')m=clothMaterial(orig,e.profile.trim,cheap);
    else if(name==='boot_sole')m=clothMaterial(orig,'#292d32',cheap);
    else if(name==='kit_boots'){m=clothMaterial(orig,e.look.boot,cheap);if(m instanceof T.MeshStandardMaterial)m.roughness=.45}
    else m=orig.clone();
    o.material=m;materials.push(m);
  });
  const feet:T.Bone[]=[];model.traverse(o=>{if(o instanceof T.Bone&&/^(foot|toe)_[lr]$/.test(o.name))feet.push(o)});
  group.updateMatrixWorld(true);
  const foot=new T.Vector3(),restFoot=feet.length?Math.min(...feet.map(b=>b.getWorldPosition(foot).y)):0;
  return {group,model,mixer:new T.AnimationMixer(model),actions:new Map(),active:[],used:[],materials,geometry,skeletons,template:t,feet,restFoot,ground:0};
}
function disposeRig(r:Rig){
  r.mixer.stopAllAction();r.mixer.uncacheRoot(r.model);r.group.removeFromParent();
  for(const m of r.materials)m.dispose();for(const g of r.geometry)g.dispose();for(const s of r.skeletons)s.dispose();
}
function sample(r:Rig,name:string,phase:number,weight:number,used:T.AnimationAction[]){
  if(weight<.002)return;
  let a=r.actions.get(name);
  if(!a){const clip=r.template.gltf.animations.find(c=>c.name===name);if(!clip)return;
    a=r.mixer.clipAction(clip);a.play();a.paused=true;r.actions.set(name,a)}
  a.enabled=true;a.setEffectiveWeight(weight);a.time=clamp(phase,0,.999)*a.getClip().duration;used.push(a);
}
const footPoint=new T.Vector3();
function pose(r:Rig,a:Pose,f:Frame,cheer:boolean,near:boolean){
  const v=motionPresentation({...a,time:f.time,id:a.p.id,cheer});
  const used=r.used;used.length=0;
  sample(r,'idle',v.idle,v.stand,used);
  sample(r,'jog',v.phase,v.jog,used);
  sample(r,'sprint',v.phase,v.sprint,used);
  if(v.event)sample(r,v.event,v.eventPhase,v.w,used);
  for(const old of r.active)if(!used.includes(old))old.setEffectiveWeight(0);
  r.used=r.active;r.active=used;r.mixer.update(0);
  const airborne=v.event==='celebrate'?.035*Math.abs(Math.sin(f.time*8)):v.event.startsWith('dive')?.06*Math.abs(a.dive):0;
  r.group.position.set(a.x,airborne,a.z);r.group.rotation.set(0,a.angle,0,'YXZ');
  if(v.grounded&&near&&r.feet.length){
    r.group.updateMatrixWorld(true);
    let min=Infinity;for(const foot of r.feet)min=Math.min(min,foot.getWorldPosition(footPoint).y);
    const target=contactCorrection(min-airborne,r.restFoot);
    r.ground+=(target-r.ground)*.45;r.group.position.y+=r.ground;
  }else r.ground=0;
}
export function authoredSquad(scene:T.Scene,kits:string[],lite:boolean,overcast:boolean,identities?:readonly KitIdentity[]){
  let fallback:ReturnType<typeof procedural>|undefined=procedural(scene,kits,lite,overcast,identities);
  let low:Template|undefined,high:Template|undefined,portrait:Template|undefined,disposed=false;
  const entries=new Map<number,Entry>();
  const profiles=[kitProfile(kits[0],identities?.[0],true),kitProfile(kits[1],identities?.[1],false)];
  const keepers=keeperColors(profiles[0].shirt,profiles[1].shirt).map((c,i)=>kitProfile(c,identities?.[i],i===0));
  const loader=new GLTFLoader();
  // Load local, versioned CC0 assets; never depend on an external server at play time.
  const ready=Promise.allSettled([loader.loadAsync(asset('low')).then(template),lite?Promise.resolve(undefined):loader.loadAsync(asset('match')).then(template),lite?Promise.resolve(undefined):loader.loadAsync(asset('portrait')).then(template)]).then(results=>{
    const l=results[0].status==='fulfilled'?results[0].value:undefined;
    const h=results[1].status==='fulfilled'?results[1].value:undefined;
    const p=results[2].status==='fulfilled'?results[2].value:undefined;
    if(disposed||!l){if(l)releaseTemplate(l);if(h)releaseTemplate(h);if(p)releaseTemplate(p);return false}
    low=l;high=h;portrait=p;fallback?.dispose();fallback=undefined;return true;
  });
  const selected=new Set<number>();let nextLOD=-Infinity,portraitId:number|undefined;
  let previousRoster='',numbers:number[]=[];
  function clear(e:Entry){if(e.low)disposeRig(e.low);if(e.high)disposeRig(e.high);if(e.portrait)disposeRig(e.portrait);e.decal.dispose()}
  return {ready,isAuthored:()=>!!low,
    draw(f:Frame,camera?:T.Camera){
      if(!low){fallback?.draw(f);return}
      const focus=f.team.find(a=>a.p.id===f.focus);
      const roster=f.team.map(a=>[a.p.id,a.p.num,a.home,a.keeper].join(':')).join('/');
      if(roster!==previousRoster){previousRoster=roster;numbers=shirtNumbers(f.team);nextLOD=-Infinity;
        const ids=new Set(f.team.map(a=>a.p.id));for(const [id,e] of entries)if(!ids.has(id)){clear(e);entries.delete(id)}
      }
      if(f.time>=nextLOD||f.time<nextLOD-.7){
        selected.clear();portraitId=undefined;nextLOD=f.time+.24;
        if(high){
          // Only a few close players use the higher-detail mesh. Broadcast stays lightweight.
          const p=camera?.position;
          const nearby=f.team.map(a=>({a,d:p?Math.hypot(a.x-p.x,p.y-.9,a.z-p.z):a.p.id===f.focus?0:100})).filter(v=>v.d<18).sort((a,b)=>a.d-b.d);
          for(const v of nearby.slice(0,4))selected.add(v.a.p.id);
          if(portrait&&nearby[0]?.d<4.2)portraitId=nearby[0].a.p.id;
        }
      }
      for(const [i,a] of f.team.entries()){
        const profile=(a.keeper?keepers:profiles)[a.home?0:1],key=[profile.key,profile.shirt,a.keeper,numbers[i],a.p.ht,a.p.ln].join(':');
        let e=entries.get(a.p.id);
        if(!e||e.key!==key){if(e)clear(e);e={key,look:appearance(a.p),profile,decal:decals(profile,numbers[i],a.p.ln,lite)};entries.set(a.p.id,e)}
        const usePortrait=!!portrait&&portraitId===a.p.id;
        const useHigh=!usePortrait&&!!high&&selected.has(a.p.id);
        const r=usePortrait?(e.portrait??=createRig(portrait!,e,false,scene)):useHigh?(e.high??=createRig(high!,e,false,scene)):(e.low??=createRig(low,e,true,scene));
        if(e.low)e.low.group.visible=!usePortrait&&!useHigh;if(e.high)e.high.group.visible=useHigh;if(e.portrait)e.portrait.group.visible=usePortrait;
        pose(r,a,f,!!f.celebrate&&a.home===focus?.home,usePortrait||useHigh||a.p.id===f.focus);
      }
    },
    dispose(){disposed=true;fallback?.dispose();for(const e of entries.values())clear(e);entries.clear();if(low)releaseTemplate(low);if(high)releaseTemplate(high);if(portrait)releaseTemplate(portrait);low=high=portrait=undefined}
  };
}
