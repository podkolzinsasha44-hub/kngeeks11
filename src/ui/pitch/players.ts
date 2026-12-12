import * as T from 'three';
import type { Frame } from '../../engine/field';
import { clamp } from '../../engine/util';
import { appearance, shirtNumbers, kitProfile, keeperColors, type Appearance, type KitIdentity } from './appearance';
import { faceGeometry, hairGeometry, paintFace } from './characterGeometry';

type Ring=[number,number,number,number?];
// Cross sections are [height, half width, half depth, forward offset] in metres.
function sculpt(rows:Ring[],n:number){
  const pos:number[]=[],uv:number[]=[],tri:number[]=[];
  for(let j=0;j<rows.length;j++){
    const [y,w,d,z=0]=rows[j];
    for(let i=0;i<=n;i++){
      const a=i*2*Math.PI/n;
      pos.push(-w*Math.sin(a),y,z-d*Math.cos(a));
      uv.push(i/n,(y-rows[0][0])/(rows[rows.length-1][0]-rows[0][0]));
      if(j&&i){
        const k=j*(n+1)+i;
        tri.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(tri);geo.computeVertexNormals();
  const normals=geo.getAttribute('normal');
  for(let j=0;j<rows.length;j++){
    const l=j*(n+1),r=l+n;
    const a=new T.Vector3().fromBufferAttribute(normals,l).add(new T.Vector3().fromBufferAttribute(normals,r)).normalize();
    normals.setXYZ(l,a.x,a.y,a.z);normals.setXYZ(r,a.x,a.y,a.z);
  }
  // Seam at the front for one continuous number panel across the back.
  geo.rotateY(Math.PI);
  return geo;
}

export function squadRenderer(scene:T.Scene,kits:string[],lite:boolean,overcast:boolean,identities?:readonly KitIdentity[]){
  const profiles=[kitProfile(kits[0],identities?.[0],true),kitProfile(kits[1],identities?.[1],false)];
  const keepers=keeperColors(profiles[0].shirt,profiles[1].shirt);
  const keeperProfiles=keepers.map((color,i)=>kitProfile(color,identities?.[i],i===0));
  const cloth=new T.MeshLambertMaterial();
  const batches:T.InstancedMesh[]=[];
  const projected:(T.InstancedMesh|undefined)[]=[];
  const soft=new T.MeshBasicMaterial({color:'#0a1623',opacity:overcast?.12:.31,transparent:true,depthWrite:true,depthFunc:T.LessDepth});
  const project=new T.Matrix4().set(1,overcast?.32:.79,0,0, 0,0,0,.022, 0,.38,1,0, 0,0,0,1);
  function batch(geometry:T.BufferGeometry,count:number,mat=cloth,cast=true){
    const mesh=new T.InstancedMesh(geometry,mat,count);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(mesh);scene.add(mesh);
    if(!lite&&cast){
      const shade=new T.InstancedMesh(geometry,soft,count);
      shade.instanceMatrix=mesh.instanceMatrix;
      shade.matrixAutoUpdate=false;shade.matrix.copy(project);
      shade.frustumCulled=false;projected.push(shade);scene.add(shade);
    }else projected.push(undefined);
    return mesh;
  }
  const n=lite?9:18;
  const atlas=document.createElement('canvas');
  atlas.width=lite?1024:2048;atlas.height=lite?512:1024;
  const g=atlas.getContext('2d')!;
  g.scale(atlas.width/2048,atlas.height/1024);
  const texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const jersey=new T.MeshLambertMaterial({map:texture});
  const torso=sculpt([[0,.166,.112],[.025,.188,.128],[.074,.190,.131],[.14,.178,.124],[.23,.171,.126],[.31,.188,.138],[.38,.210,.150],[.44,.221,.143],[.486,.218,.135],[.52,.184,.117],[.545,.112,.086],[.562,.075,.065],[.57,0,0]],n);
  const cells=new T.InstancedBufferAttribute(new Float32Array(24*2),2);
  torso.setAttribute('cell',cells);
  jersey.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 cell;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=cell+vec2(.001,.002)+uv*vec2(.248,.1626);');
  };
  const shirts=batch(torso,24,jersey);
  // Face atlas: 24 independently painted skins, one texture/material, no downloads.
  const faceCanvas=document.createElement('canvas'),faceTile=lite?128:256;
  faceCanvas.width=faceTile*4;faceCanvas.height=faceTile*8;
  const fg=faceCanvas.getContext('2d')!;
  const faceTex=new T.CanvasTexture(faceCanvas);faceTex.colorSpace=T.SRGBColorSpace;faceTex.anisotropy=2;
  const faceMat=new T.MeshLambertMaterial({map:faceTex});
  faceMat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 faceCell;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=faceCell+vec2(.002,.001)+uv*vec2(.246,.123);');
  };
  faceMat.customProgramCacheKey=()=> 'fgm-face-atlas-v1';
  const faceBatches=[.91,1,1.09].map(jaw=>{
    const geo=faceGeometry(lite,jaw);
    const attr=new T.InstancedBufferAttribute(new Float32Array(24*2),2);
    geo.setAttribute('faceCell',attr);
    return {mesh:batch(geo,24,faceMat,false),attr};
  });
  const hairBatches=[1,2,3,4].map(style=>batch(hairGeometry(lite,style),24,cloth,false));
  const shorts=batch(sculpt([[0,.098,.104],[.054,.102,.111],[.19,.115,.122],[.267,.101,.12],[.29,.04,.05]],n),48);
  const calf=batch(sculpt([[0,.043,.05],[.075,.046,.048],[.218,.066,.075],[.292,.063,.071],[.36,.055,.057]],n),48);
  const boot=batch(sculpt([[0,.064,.142],[.033,.069,.148],[.068,.068,.134,.012],[.107,.059,.087,.044],[.133,.048,.052,.064],[.138,0,0,.064]],n),48);
  const tube=batch(sculpt([[-.5,.30,.34],[-.43,.41,.42],[-.26,.49,.48],[.02,.52,.52],[.26,.49,.49],[.43,.40,.42],[.5,.31,.33]],lite?8:12),300);
  const detail=batch(new T.SphereGeometry(.5,lite?8:12,lite?5:8),500);
  const root=new T.Object3D(),joint=new T.Object3D(),headJoint=new T.Object3D(),local=new T.Object3D();
  let looks:Appearance[]=[],numbers:number[]=[];
  let repaint=true;
  const cache=new Map<string,T.Color>();
  function put(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,c:string,rx=0,rz=0,parent=root.matrix){
    local.position.set(x,y,z);local.rotation.set(rx,0,rz,'ZXY');local.scale.set(w,h,d);
    local.updateMatrix();local.matrix.premultiply(parent);
    const idx=mesh.count++;
    mesh.setMatrixAt(idx,local.matrix);
    if(c&&repaint){
      let tint=cache.get(c);
      if(!tint){tint=new T.Color(c);cache.set(c,tint)}
      mesh.setColorAt(idx,tint);
    }
  }
  let roster='';
  function draw(f:Frame){
    const key=f.team.map(a=>[a.p.id,a.p.num,a.p.team,a.home,a.keeper].join(':')).join('/');
    const fresh=key!==roster;roster=key;repaint=fresh;
    if(fresh){
      looks=f.team.map(a=>appearance(a.p));numbers=shirtNumbers(f.team);
      fg.clearRect(0,0,faceCanvas.width,faceCanvas.height);
      for(const [i,p] of looks.entries()){
        fg.save();fg.translate((i%4)*faceTile,Math.floor(i/4)*faceTile);fg.scale(faceTile/256,faceTile/256);
        paintFace(fg,p);fg.restore();
      }
      faceTex.needsUpdate=true;
    }
    for(const mesh of batches)mesh.count=0;
    const active=f.team.find(a=>a.p.id===f.focus);
    for(const [index,a] of f.team.entries()){
      const look=looks[index];
      const profile=(a.keeper?keeperProfiles:profiles)[a.home?0:1];
      const {shirt,ink:accent,trim}=profile;
      const {skin,boot:boots,hair:style}=look;
      if(fresh){
        const number=numbers[index];
        cells.setXY(index,(index%4)/4,1-(1+Math.floor(index/4))/6);
        g.save();g.translate(index%4*512,Math.floor(index/4)*1024/6);
        g.fillStyle=shirt;g.fillRect(0,0,512,171);
        const pattern=profile.pattern;
        g.fillStyle='#00000015';
        if(pattern===0)for(let i=0;i<512;i+=64)g.fillRect(i,0,27,171);
        if(pattern===1)for(let i=0;i<171;i+=36)g.fillRect(0,i,512,13);
        if(pattern===2){g.beginPath();g.moveTo(0,0);g.lineTo(80,0);g.lineTo(512,171);g.lineTo(432,171);g.fill()}
        if(pattern===3)for(const x of [30,110,370,450])g.fillRect(x,0,12,171);
        const fabric=g.createLinearGradient(0,0,0,171);fabric.addColorStop(0,'#00000013');fabric.addColorStop(.5,'#ffffff0d');fabric.addColorStop(1,'#00000025');
        g.fillStyle=fabric;g.fillRect(0,0,512,171);
        if(!lite){
          g.fillStyle='#ffffff12';
          for(let row=0;row<170;row+=4)g.fillRect(0,row,512,1);
          for(let fold=0;fold<16;fold++){
            const start=fold*34;
            const draw=g.createLinearGradient(start,0,start+28,0);
            draw.addColorStop(0,'#00000000');draw.addColorStop(.57,'#070d2636');draw.addColorStop(1,'#ffffff08');
            g.fillStyle=draw;g.beginPath();g.moveTo(start,148);g.lineTo(start+27,155);g.lineTo(start+10,73);g.fill();
          }
        }
        g.fillStyle=accent;
        for(const x of [126,379])g.fillRect(x,9,3,153);
        g.fillRect(0,153,512,3);
        // Neck seam and front V-neck; the printed FGM crest is original artwork.
        g.fillRect(0,0,512,7);
        g.strokeStyle=accent;g.lineWidth=6;
        for(const x of [0,512]){g.beginPath();g.moveTo(x-24,0);g.lineTo(x,26);g.lineTo(x+24,0);g.stroke()}
        g.font='900 88px sans-serif';g.textAlign='center';
        g.fillText(String(number),256,127,99);
        g.font='bold 17px sans-serif';g.fillText(a.p.ln.toUpperCase(),256,51,114);
        for(const x of [0,512]){
          g.fillRect(x-68,72,136,3);
          g.font='800 16px sans-serif';g.fillText(profile.label,x,101,80);
          const cx=x+34;g.beginPath();g.moveTo(cx-10,40);g.lineTo(cx+10,40);g.lineTo(cx+9,55);g.lineTo(cx,62);g.lineTo(cx-9,55);g.closePath();g.fill();
          g.fillStyle=shirt;g.font='900 8px sans-serif';g.fillText('FG',cx,51,13);g.fillStyle=accent;
        }
        g.restore();
      }
      const run=clamp((a.speed-1.05)/3.7,0,1);
      const cheer=f.celebrate&&a.home===active?.home;
      const fall=clamp(Math.min((1.6-a.fall)*3.3,a.fall*2),0,1);
      const dive=Math.abs(a.dive);
      const gait=Math.min(1,a.speed/.95);
      const phase=a.stride, oscillation=Math.sin(phase);
      const pitch=.035+.31*run+.12*a.kick+(a.keeper?.15:0)+fall*.25;
      const h=look.height/181;
      const hip=.928+(.062*Math.sin(phase)**2-.032)*run-(a.keeper?.105:0)-fall*.18;
      root.position.set(a.x,fall*.3+dive*.23+(cheer?.27*Math.abs(Math.sin(f.time*8)):0),a.z);
      root.rotation.set(fall*1.41+a.dive*1.37,a.angle,0,'XYZ');
      root.scale.set(h*look.body,h,h*look.depth);root.updateMatrix();
      joint.position.set(0,hip+.016,0);
      joint.rotation.set(pitch,-oscillation*run*.24,-oscillation*.055*run,'YXZ');
      joint.updateMatrix();joint.matrix.premultiply(root.matrix);
      const top=joint.matrix;
      put(shirts,0,0,0,1,1,1,'',0,0,top);
      put(detail,0,hip-.01,-.015,.412,.266,.29,trim);
      put(tube,0,.577,0,.135,.164,.136,skin,0,0,top);
      headJoint.position.set(0,.605,.018);
      headJoint.rotation.set(-pitch*.65,0,0);
      headJoint.scale.set(look.headWidth/look.body,look.headHeight,look.headDepth/look.depth);
      headJoint.updateMatrix();headJoint.matrix.premultiply(top);
      const face=faceBatches[look.jaw<.965?0:look.jaw>1.035?2:1];
      if(fresh)face.attr.setXY(face.mesh.count,(index%4)/4,1-(1+Math.floor(index/4))/8);
      put(face.mesh,0,0,0,1,1,1,'',0,0,headJoint.matrix);
      if(look.style>=2)put(hairBatches[look.style-2],0,0,0,1,1,1,style,0,0,headJoint.matrix);
      for(const side of [-1,1]){
        put(detail,side*.093,.124,.006,.026,.057,.041,skin,0,side*.12,headJoint.matrix);
        if(!lite)put(detail,side*.103,.124,.013,.009,.031,.023,skin,0,side*.12,headJoint.matrix);
      }
      for(const s of [-1,1]){
        const side=.107*s;
        // Solve two equal leg links against a stance/swing foot path. The stance
        // foot moves backwards in local space as the pelvis travels forwards.
        const theta=phase+(s<0?Math.PI:0);
        const swing=Math.sin(theta),lift=Math.max(0,Math.cos(theta));
        const kick=s===1?a.kick:0;
        const ankleZ=(.207+.305*run)*gait*swing+kick*.61+(a.keeper?.052*s:0);
        const ankleY=.09+gait*lift*(.065+.365*run)+kick*.32;
        const dist=Math.min(.878,Math.hypot(hip-ankleY,ankleZ));
        const mid=Math.atan2(-ankleZ,hip-ankleY),flex=Math.acos(dist/.88);
        const thigh=mid-flex,shin=mid+flex;
        const ky=hip-.44*Math.cos(thigh),kz=-.44*Math.sin(thigh);
        const fy=ky-.44*Math.cos(shin),fz=kz-.44*Math.sin(shin);
        put(tube,side,(hip+ky)/2,kz/2,.157,.46,.174,skin,thigh);
        put(shorts,side,hip-.226*Math.cos(thigh),-.226*Math.sin(thigh),1,1,1,trim,thigh);
        put(detail,side,ky,kz,.14,.152,.145,skin);
        put(calf,side,fy,fz,1,1,1,look.sock?trim:shirt,shin);
        put(tube,side,fy+.307*Math.cos(shin),fz+.307*Math.sin(shin),.139,.038,.15,accent,shin);
        put(boot,side,fy-.082,fz+.052,1,1,1,boots,lift*.44-kick*.45);
        put(detail,side,fy-.074,fz+.056,.142,.038,.291,'#161928',lift*.44-kick*.45);
        const arm=cheer||dive>.2?-2.68:s*oscillation*gait*(.76*run+.2)+.32;
        const elbow=arm-.36-1.1*run;
        const spread=.2+.15*run+.58*a.kick;
        const sx=.205*s;
        const ex=sx+.31*s*Math.sin(spread),ey=.448-.31*Math.cos(arm)*Math.cos(spread),ez=-.31*Math.sin(arm);
        put(tube,(sx+ex)/2,(.448+ey)/2,ez/2,.111,.336,.116,look.sleeve?shirt:skin,arm,s*spread,top);
        put(tube,sx+.032*s,.448-.092*Math.cos(arm),-.092*Math.sin(arm),.163,.235,.17,shirt,arm,s*spread,top);
        put(detail,sx,.46,0,.162,.148,.157,shirt,0,0,top);
        put(tube,ex,ey-.14*Math.cos(elbow),ez-.14*Math.sin(elbow),.093,.305,.104,look.sleeve?shirt:skin,elbow,0,top);
        put(detail,ex,ey-.32*Math.cos(elbow),ez-.32*Math.sin(elbow),.087,.145,.093,a.keeper?'#fff':skin,elbow,0,top);
        if(look.band&&s===1)put(tube,ex,ey-.273*Math.cos(elbow),ez-.273*Math.sin(elbow),.087,.035,.092,accent,elbow,0,top);
      }
    }
    if(fresh){cells.needsUpdate=true;texture.needsUpdate=true;for(const f of faceBatches)f.attr.needsUpdate=true}
    for(const [i,m] of batches.entries()){
      m.instanceMatrix.needsUpdate=true;
      if(fresh&&m.instanceColor)m.instanceColor.needsUpdate=true;
      m.visible=m.count>0;
      const shadow=projected[i];if(shadow){shadow.count=m.count;shadow.visible=m.visible}
    }
  }
  return {draw,
    dispose(){
      for(const m of batches){m.removeFromParent();m.geometry.dispose();m.dispose()}
      for(const m of projected){m?.removeFromParent();m?.dispose()}
      cloth.dispose();soft.dispose();jersey.dispose();texture.dispose();faceMat.dispose();faceTex.dispose();
    }};
}
