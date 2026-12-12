import * as T from 'three';
import type { Appearance } from './appearance';

const TAU=Math.PI*2;
type Section=[number,number,number,number];
// Anatomical sections from chin to crown: height, half-width, depth, centre.
const skull:Section[]=[
  [0,0,0,.035],[.008,.034,.044,.032],[.019,.051,.056,.025],[.034,.065,.067,.017],
  [.052,.075,.078,.008],[.072,.083,.086,.004],[.09,.088,.095,0],[.112,.094,.102,0],
  [.132,.092,.105,-.003],[.15,.092,.104,-.004],[.168,.095,.104,-.006],
  [.188,.094,.102,-.007],[.205,.086,.096,-.008],[.222,.073,.085,-.010],
  [.235,.051,.065,-.010],[.246,.027,.039,-.012],[.251,0,0,-.013]
];
function section(y:number):Section{
  for(let i=1;i<skull.length;i++){if(y<=skull[i][0]){
    const a=skull[i-1],b=skull[i],t=Math.max(0,(y-a[0])/(b[0]-a[0]));
    return [y,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t];
  }}
  return skull[skull.length-1];
}
function bump(v:number,c:number,w:number){return Math.exp(-(((v-c)/w)**2))}
function point(y:number,a:number,jaw=1):[number,number,number]{
  const [,w,d,z]=section(y);
  const theta=a-Math.PI,front=Math.max(0,Math.cos(theta)),side=Math.abs(theta);
  const cheek=bump(y,.112,.028)*bump(side,.65,.26)*.009;
  const nose=(.023*bump(y,.113,.022)+.010*bump(y,.147,.027))*bump(theta,0,.19);
  const nostril=.004*bump(y,.101,.009)*bump(side,.16,.10);
  const socket=.010*bump(y,.151,.013)*bump(side,.42,.19);
  const brow=.005*bump(y,.171,.011)*bump(side,.38,.28);
  const lips=.006*bump(y,.064,.012)*bump(theta,0,.31);
  const chin=.004*bump(y,.027,.02)*bump(theta,0,.45);
  return [-w*Math.sin(a)*(1+(jaw-1)*bump(y,.053,.05)),y,z-d*Math.cos(a)+front*(cheek+nose+nostril-socket+brow+lips+chin)];
}
/** Seam is behind the head; front is u=.5. Seam normals are welded. */
function grid(rows:number,segments:number,sample:(v:number,a:number)=>[number,number,number]){
  const pos:number[]=[],uv:number[]=[],tri:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
    pos.push(...sample(j/rows,i/segments*TAU));uv.push(i/segments,j/rows);
    if(j&&i){const k=j*(segments+1)+i;tri.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);g.computeVertexNormals();
  const n=g.getAttribute('normal'),v=new T.Vector3(),w=new T.Vector3();
  for(let j=0;j<=rows;j++){const a=j*(segments+1),b=a+segments;
    v.fromBufferAttribute(n,a).add(w.fromBufferAttribute(n,b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
  }
  g.computeBoundingSphere();return g;
}
export function faceGeometry(lite:boolean,jaw=1){
  return grid(lite?15:30,lite?18:32,(v,a)=>point(v*.251,a,jaw));
}
/** Four real scalp silhouettes instead of an ellipsoid floating above the head. */
export function hairGeometry(lite:boolean,style:number){
  return grid(lite?8:13,lite?16:28,(v,a)=>{
    const theta=a-Math.PI,front=Math.max(0,Math.cos(theta));
    const part=style===3?.010*Math.sin(theta):0;
    const start=.106+.083*front+part+(style===1?.012:0);
    const y=start+(.251-start)*v;
    const [x,,z]=point(y,a);
    const volume=style===1?.009:style===2?.020:style===3?.027:.034;
    const strand=style===4?Math.sin(a*13+v*15)*Math.sin(a*7-v*10):Math.sin(a*19+v*7);
    const swell=(.002+volume*Math.sin(v*Math.PI*.52))*(1+.08*strand*Math.sin(v*Math.PI));
    return [x-Math.sin(a)*swell*(1-v),y+swell*Math.sin(v*Math.PI*.5),z-Math.cos(a)*swell*(1-v)];
  });
}
function mix(color:string,other:string,f:number){
  const c=new T.Color(color).lerp(new T.Color(other),f);return '#'+c.getHexString();
}
/** Paint at roster changes only; one shared texture for all visible faces.
 * Coordinates are cylindrical UVs, not an external face image. */
export function paintFace(ctx:CanvasRenderingContext2D,p:Appearance){
  const s=p.skin,shade=mix(s,'#452a25',.30),light=mix(s,'#ffe9d4',.24);
  ctx.fillStyle=s;ctx.fillRect(0,0,256,256);
  const tone=ctx.createLinearGradient(0,0,256,0);
  tone.addColorStop(0,shade);tone.addColorStop(.24,s);tone.addColorStop(.5,light);tone.addColorStop(.76,s);tone.addColorStop(1,shade);
  ctx.fillStyle=tone;ctx.fillRect(0,0,256,256);
  const spot=(x:number,y:number,rx:number,ry:number,c:string,alpha:number)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,c);g.addColorStop(1,'#00000000');
    ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  };
  const oval=(x:number,y:number,rx:number,ry:number,c:string)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill();
  };
  const line=(x:number,y:number,ex:number,ey:number,c:string,w:number)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
  };
  // Hairline and very short hair live in the texture; the 3D cap adds volume.
  if(p.style!==0){
    ctx.fillStyle=p.hair;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(256,0);ctx.lineTo(256,147);
    for(let i=256;i>=0;i-=4){const a=(i/256-.5)*TAU;ctx.lineTo(i,145-83*Math.max(0,Math.cos(a))+(p.style===3?5*Math.sin(a):0))}
    ctx.closePath();ctx.fill();
    let n=p.seed;
    for(let i=0;i<420;i++){
      n=(Math.imul(n,1664525)+1013904223)>>>0;const x=n%256;
      n=(Math.imul(n,1664525)+1013904223)>>>0;const y=n%150;
      if(y<140-83*Math.max(0,Math.cos((x/256-.5)*TAU))){
        ctx.globalAlpha=.16;line(x,y,x+1,y+3,i%3?shade:light,.8);
      }
    }
    ctx.globalAlpha=1;
  }
  for(const side of [-1,1]){
    const x=128+side*17*p.eyeSpread,ey=102;
    spot(x,ey,17,13,shade,.55);
    spot(x+side*9,137,19,18,mix(s,'#a14940',.48),.42);
    spot(x+side*11,122,12,8,light,.38);
    // Upper/lower lid, sclera, iris and pupil. The eye is almond shaped.
    ctx.beginPath();ctx.moveTo(x-7,ey);ctx.quadraticCurveTo(x,ey-6,x+7,ey);ctx.quadraticCurveTo(x,ey+4,x-7,ey);
    ctx.fillStyle='#ded9cc';ctx.fill();ctx.strokeStyle=shade;ctx.lineWidth=1.5;ctx.stroke();
    oval(x,ey,2.8,3.8,p.eye);oval(x,ey,.95,2,'#191517');oval(x-.8,ey-1,.65,.85,'#f8f6e8');
    line(x-7,ey-12-side*p.brow,x+7,ey-13+side*p.brow,p.hair,2.8);
    spot(128+side*5*p.nose,143,5,4,shade,.78);
    oval(128+side*4*p.nose,144,1.8,1.3,mix(shade,'#2d1d1b',.5));
  }
  spot(128,123,6*p.nose,19,light,.75);
  spot(128,157,7,5,shade,.25);
  if(p.beard){
    const dark=mix(s,p.hair,p.beard===3?.70:.47);
    spot(128,197,36,49,dark,p.beard===1?.45:.92);
    spot(128,177,20,11,dark,.58);spot(128,155,15,7,dark,.5);
    let n=p.seed;
    for(let i=0;i<240;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;const x=90+n%76;n=(Math.imul(n,1664525)+1013904223)>>>0;const y=165+n%68;if(Math.abs(x-128)<(238-y)*.68+9&&!(y>178&&y<194&&Math.abs(x-128)<13))oval(x,y,.42,.68,dark)}
  }
  const lip=mix(s,'#89493e',.38),mx=8.5*p.mouth;
  ctx.fillStyle=lip;ctx.beginPath();ctx.moveTo(128-mx,188);ctx.quadraticCurveTo(124,182,128,185);ctx.quadraticCurveTo(132,182,128+mx,188);ctx.quadraticCurveTo(128,195,128-mx,188);ctx.fill();
  line(128-mx,188,128+mx,188,mix(lip,'#472623',.45),1.25);
  spot(128,205,13,9,light,.34);
}
