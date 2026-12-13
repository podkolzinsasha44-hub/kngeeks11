import * as T from 'three';
import type { Frame } from '../../engine/field';
import { clamp } from '../../engine/util';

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

export function squadRenderer(scene:T.Scene,kits:string[],lite:boolean,overcast:boolean){
  const cloth=new T.MeshLambertMaterial();
  const batches:T.InstancedMesh[]=[];
  const projected:T.InstancedMesh[]=[];
  const soft=new T.MeshBasicMaterial({color:'#0a1623',opacity:overcast?.12:.31,transparent:true,depthWrite:true,depthFunc:T.LessDepth});
  const project=new T.Matrix4().set(1,overcast?.32:.79,0,0, 0,0,0,.022, 0,.38,1,0, 0,0,0,1);
  function batch(geometry:T.BufferGeometry,count:number,mat=cloth){
    const mesh=new T.InstancedMesh(geometry,mat,count);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(mesh);scene.add(mesh);
    if(!lite){
      const shade=new T.InstancedMesh(geometry,soft,count);
      shade.instanceMatrix=mesh.instanceMatrix;
      shade.matrixAutoUpdate=false;shade.matrix.copy(project);
      shade.frustumCulled=false;projected.push(shade);scene.add(shade);
    }
    return mesh;
  }
  const n=lite?8:12;
  const atlas=document.createElement('canvas');
  atlas.width=lite?1024:2048;atlas.height=lite?512:1024;
  const g=atlas.getContext('2d')!;
  g.scale(atlas.width/2048,atlas.height/1024);
  const texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const jersey=new T.MeshLambertMaterial({map:texture});
  const torso=sculpt([[0,.172,.12],[.045,.196,.134],[.12,.185,.126],[.23,.174,.128],[.37,.208,.148],[.47,.224,.141],[.515,.2,.125],[.56,.092,.084],[.569,0,0]],n);
  const cells=new T.InstancedBufferAttribute(new Float32Array(24*2),2);
  torso.setAttribute('cell',cells);
  jersey.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 cell;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=cell+vec2(.001,.002)+uv*vec2(.248,.1626);');
  };
  const shirts=batch(torso,24,jersey);
  const head=batch(sculpt([[0,.059,.067],[.046,.089,.092],[.108,.102,.107],[.173,.096,.107],[.22,.073,.082],[.242,0,0]],n),24);
  const hair=batch(sculpt([[0,.096,.113],[.056,.107,.116],[.097,.087,.096],[.12,.035,.055],[.122,0,0]],n),24);
  const shorts=batch(sculpt([[0,.098,.104],[.054,.102,.111],[.19,.115,.122],[.267,.101,.12],[.29,.04,.05]],n),48);
  const calf=batch(sculpt([[0,.043,.05],[.075,.046,.048],[.218,.066,.075],[.292,.063,.071],[.36,.055,.057]],n),48);
  const boot=batch(sculpt([[0,.064,.142],[.033,.069,.148],[.068,.068,.134,.012],[.107,.059,.087,.044],[.133,.048,.052,.064],[.138,0,0,.064]],n),48);
  const tube=batch(sculpt([[-.5,.36,.36],[-.4,.48,.48],[.08,.51,.51],[.38,.46,.46],[.5,.32,.32]],lite?6:9),300);
  const detail=batch(new T.SphereGeometry(.5,lite?6:9,lite?4:6),500);
  const root=new T.Object3D(),joint=new T.Object3D(),local=new T.Object3D(),colour=new T.Color();
  const skinTone=['#9c5e42','#e8af87','#643821','#c38757','#ac6a44'];
  const styles=['#221715','#3e2318','#191417','#613c27','#241d19','#aa7a49'];
  const bootColors=['#fc5024','#262133','#faffed','#d5ff38','#50d3fe'];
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
    const key=f.team.map(a=>a.p.id+(a.keeper?'g':'')).join('/');
    const fresh=key!==roster;roster=key;repaint=fresh;
    for(const mesh of batches)mesh.count=0;
    const active=f.team.find(a=>a.p.id===f.focus);
    const numbers=[1,1];
    for(const [index,a] of f.team.entries()){
      const id=Math.abs(a.p.id);
      const shirt=a.keeper?(a.home?'#ffbf2c':'#27edc1'):kits[a.home?0:1];
      const dark=colour.set(shirt).getHSL(hsl).l<.58;
      const accent=dark?'#f7faff':'#121b34';
      const trim=a.keeper?'#12223e':a.home?'#f8faff':'#142039';
      const skin=skinTone[id%5],boots=bootColors[id%5],style=styles[id%6];
      if(fresh){
        const number=a.keeper?1:++numbers[+!a.home];
        cells.setXY(index,(index%4)/4,1-(1+Math.floor(index/4))/6);
        g.save();g.translate(index%4*512,Math.floor(index/4)*1024/6);
        g.fillStyle=shirt;g.fillRect(0,0,512,171);
        g.fillStyle='#00000016';
        for(let i=0;i<512;i+=16)g.fillRect(i,0,7,171);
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
        for(const x of [126,379])g.fillRect(x,0,9,171);
        g.fillRect(0,153,512,4);g.fillRect(0,0,512,15);
        g.font='900 88px sans-serif';g.textAlign='center';
        g.fillText(String(number),256,127,99);
        g.font='bold 17px sans-serif';g.fillText(a.p.ln.toUpperCase(),256,51,114);
        for(const x of [0,512]){
          g.fillRect(x-100,72,200,7);
          g.font='900 19px sans-serif';g.fillText('F G M',x,102,84);
          g.beginPath();g.arc(x+37,55,9,0,Math.PI*2);g.fill();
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
      const h=1.01+(id%12)*.008;
      const hip=.928+(.062*Math.sin(phase)**2-.032)*run-(a.keeper?.105:0)-fall*.18;
      root.position.set(a.x,fall*.3+dive*.23+(cheer?.27*Math.abs(Math.sin(f.time*8)):0),a.z);
      root.rotation.set(fall*1.41+a.dive*1.37,a.angle,0,'XYZ');
      root.scale.setScalar(h);root.updateMatrix();
      joint.position.set(0,hip+.016,0);
      joint.rotation.set(pitch,-oscillation*run*.24,-oscillation*.055*run,'YXZ');
      joint.updateMatrix();joint.matrix.premultiply(root.matrix);
      const top=joint.matrix;
      put(shirts,0,0,0,1,1,1,'',0,0,top);
      put(detail,0,hip-.01,-.015,.412,.266,.29,trim);
      put(tube,0,.577,0,.135,.164,.136,skin,0,0,top);
      put(head,0,.613,.034,1,1,1,skin,-pitch*.53,0,top);
      put(hair,0,.756,.012,1,.67+id%4*.19,1,style,-.26-pitch*.5,0,top);
      put(detail,0,.711,.14,.037,.053,.046,skin,0,0,top);
      if(!lite)for(const side of [-1,1]){
        put(detail,side*.039,.743,.133,.037,.013,.017,style,0,0,top);
        put(detail,side*.098,.723,.033,.026,.057,.032,skin,0,0,top);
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
        put(calf,side,fy,fz,1,1,1,shirt,shin);
        put(tube,side,fy+.307*Math.cos(shin),fz+.307*Math.sin(shin),.139,.038,.15,accent,shin);
        put(boot,side,fy-.082,fz+.052,1,1,1,boots,lift*.44-kick*.45);
        put(detail,side,fy-.074,fz+.056,.142,.038,.291,'#161928',lift*.44-kick*.45);
        const arm=cheer||dive>.2?-2.68:s*oscillation*gait*(.76*run+.2)+.32;
        const elbow=arm-.36-1.1*run;
        const spread=.2+.15*run+.58*a.kick;
        const sx=.205*s;
        const ex=sx+.31*s*Math.sin(spread),ey=.448-.31*Math.cos(arm)*Math.cos(spread),ez=-.31*Math.sin(arm);
        put(tube,(sx+ex)/2,(.448+ey)/2,ez/2,.111,.336,.116,skin,arm,s*spread,top);
        put(tube,sx+.032*s,.448-.092*Math.cos(arm),-.092*Math.sin(arm),.163,.235,.17,shirt,arm,s*spread,top);
        put(detail,sx,.46,0,.162,.148,.157,shirt,0,0,top);
        put(tube,ex,ey-.14*Math.cos(elbow),ez-.14*Math.sin(elbow),.093,.305,.104,skin,elbow,0,top);
        put(detail,ex,ey-.32*Math.cos(elbow),ez-.32*Math.sin(elbow),.094,.157,.114,a.keeper?'#fff':skin,elbow,0,top);
      }
    }
    if(fresh){cells.needsUpdate=true;texture.needsUpdate=true}
    for(const [i,m] of batches.entries()){
      m.instanceMatrix.needsUpdate=true;
      if(fresh&&m.instanceColor)m.instanceColor.needsUpdate=true;
      if(projected[i])projected[i].count=m.count;
    }
  }
  const hsl={h:0,s:0,l:0};
  return {draw,
    dispose(){
      for(const m of batches){m.removeFromParent();m.geometry.dispose();m.dispose()}
      for(const m of projected){m.removeFromParent();m.dispose()}
      cloth.dispose();soft.dispose();jersey.dispose();texture.dispose();
    }};
}
