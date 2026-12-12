import * as T from 'three';

// Bake the distant spectators once. Separate tiers keep parallax along the touchline.
export function stands(scene:T.Scene,kits:string[],lite:boolean){
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const el=document.createElement('canvas');
  el.width=lite?1024:2048;el.height=lite?256:512;
  const g=el.getContext('2d')!;
  g.scale(el.width/2048,el.height/512);
  g.fillStyle='#141823';g.fillRect(0,0,2048,512);
  const shirts=['#212839','#404455','#10131e','#25212a','#1a2636','#f3e8d1','#8b493f',...kits];
  const skin=['#a36b54','#da9981','#522e27','#efc49c','#825449'];
  for(let row=0;row<14;row++){
    const y=row*35+15;
    g.fillStyle='#303037';g.fillRect(0,y+22,2048,7);
    for(let i=0;i<80;i++){
      const x=i*26+rand()*5;
      if(i%20<2){
        g.fillStyle='#504e56';g.fillRect(x,y+17,28,8);continue;
      }
      const top=y+rand()*12;
      const c=rand()<.22?kits[Math.floor(i/20)%2]:shirts[Math.floor(rand()*shirts.length)];
      const face=skin[Math.floor(rand()*skin.length)];
      g.fillStyle=c;g.beginPath();g.roundRect(x,top+9,21,30,6);g.fill();
      g.fillStyle=face;g.beginPath();g.ellipse(x+10,top+5,5.1,7,0,0,Math.PI*2);g.fill();
      g.fillStyle='#251e1f';g.fillRect(x+5,top-2,10,4);
      const raised=rand()<.22;
      for(const side of [-1,1]){
        g.beginPath();g.strokeStyle=face;g.lineWidth=3.5;
        g.moveTo(x+10+side*9,top+18);
        g.lineTo(x+10+side*13,top+(raised?-4:31));g.stroke();
      }
      if(raised&&rand()<.45){
        g.fillStyle=rand()<.5?'white':kits[1];g.fillRect(x-5,top-8,32,5);
      }
    }
    const shade=g.createLinearGradient(0,y,0,y+38);
    shade.addColorStop(0,'#070d1922');shade.addColorStop(1,'#080c19bc');
    g.fillStyle=shade;g.fillRect(0,y,2048,38);
  }
  g.fillStyle='#121625';g.fillRect(0,480,2048,32);
  g.fillStyle='#9da4b9';g.fillRect(0,482,2048,3);
  for(let i=0;i<2048;i+=40)g.fillRect(i,482,3,30);
  const crowd=new T.CanvasTexture(el);crowd.colorSpace=T.SRGBColorSpace;
  crowd.wrapS=T.RepeatWrapping;crowd.repeat.x=3;
  const mat=new T.MeshBasicMaterial({map:crowd,side:T.DoubleSide});
  const geo=new T.PlaneGeometry(1,1);
  const rail=new T.MeshBasicMaterial({color:'#191c2e',side:T.DoubleSide});
  for(let i=0;i<4;i++){
    const length=i%2?97:135,r=i*Math.PI/2;
    const floor=i%2?58:38;
    for(let j=0;j<3;j++){
      const tier=new T.Mesh(geo,mat);
      const depth=floor+5+j*8;
      tier.scale.set(length+j*16,10,1);tier.rotation.order='YXZ';
      tier.rotation.y=r;tier.rotation.x=-.927;
      tier.position.set(-Math.sin(r)*depth,3+j*7.4,-Math.cos(r)*depth);
      scene.add(tier);
      const ledge=new T.Mesh(geo,rail);
      ledge.scale.set(length+j*16,1.42,1);ledge.rotation.y=r;
      ledge.position.set(-Math.sin(r)*(depth+3.99),6.69+j*7.4,-Math.cos(r)*(depth+3.99));
      scene.add(ledge);
    }
  }
  return ()=>{geo.dispose();mat.dispose();rail.dispose();crowd.dispose()};
}

export function matchBall(){
  const el=document.createElement('canvas');el.width=512;el.height=256;
  const ctx=el.getContext('2d')!;
  ctx.fillStyle='#fffef8';ctx.fillRect(0,0,512,256);
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const x=i*85+23+j%2*37,y=32+j*64;
    ctx.beginPath();
    for(let k=0;k<5;k++)ctx.lineTo(x+17*Math.cos(k*1.257),y+15*Math.sin(k*1.257));
    ctx.closePath();ctx.fillStyle='#0b1830';ctx.fill();ctx.strokeStyle='#00aac0';ctx.lineWidth=3;ctx.stroke();
  }
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;return map;
}
