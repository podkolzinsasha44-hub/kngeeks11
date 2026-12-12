import * as T from 'three';
import type { Weather } from '../../engine/football';

// One repeating texture supplies blade colour, roughness and normal variation.
// No extra render target or reflection pass on the phone.
export function surface(map:T.Texture,sky:Weather,wear:number,lite:boolean){
  const wet=sky==='rain';
  const cloudy=sky==='overcast'||wet;
  const mat=new T.MeshBasicMaterial({map,color:wet?0xb5c7d6:cloudy?0xd4e1f3:sky==='heat'?0xfff0cc:0xffffff});
  const data=new Uint8Array(256*256*4);
  let seed=812;
  const noise=()=>((seed=Math.imul(seed,16807)>>>0)>>>24);
  for(let i=0;i<data.length;i+=4){
    data[i]=noise();data[i+1]=noise();data[i+2]=noise();data[i+3]=255;
  }
  const grain=new T.DataTexture(data,256,256);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.minFilter=T.LinearMipMapLinearFilter;grain.magFilter=T.LinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  if(!lite)mat.onBeforeCompile=shader=>{
    shader.uniforms.blades={value:grain};
    shader.uniforms.wear={value:wear};
    shader.uniforms.wetness={value:wet?1:cloudy?.13:.03};
    shader.vertexShader='varying vec3 turfPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n turfPoint=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 turfPoint; uniform sampler2D blades; uniform float wear, wetness;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=turfPoint.xz;
      vec3 grain=texture2D(blades,p*vec2(.18,.09)).rgb-.5;
      float patches=texture2D(blades,p*.0011).r;
      float goalMouth=1.-smoothstep(0.,8.,length(vec2(abs(p.x)-51.,p.y*.65)));
      float worn=wear*(.55*goalMouth+.11*(1.-smoothstep(0.,7.,length(p))))*patches;
      diffuseColor.rgb*=1.+grain.g*.36+grain.b*.08;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.135,.048),worn);
      vec3 V=normalize(cameraPosition-turfPoint);
      vec3 N=normalize(vec3(grain.x*.36,1.,grain.y*.4));
      vec3 reflected=reflect(-V,N);
      float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
      float sheen=wetness*(.3+patches*.7);
      float glint=pow(max(0.,dot(reflected,normalize(vec3(-.34,.52,-1.)))),48.);
      float lights=pow(max(0.,dot(reflected,normalize(vec3(.64,.47,-1.)))),74.);
      diffuseColor.rgb+=vec3(.64,.79,1.)*sheen*(.24*fresnel+.13*glint+.16*lights);
    `);
  };
  return {mat,grain};
}

export function rainfall(scene:T.Scene,enabled:boolean){
  if(!enabled)return;
  const lines:number[]=[];
  for(let j=1;j<=1400;j++){
    const x=(j*31.7417)%114-57,z=(j*17.337)%78-39,y=(j*4.793)%17;
    lines.push(x,y,z,x+.042,y-.38,z);
  }
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const mat=new T.LineBasicMaterial({transparent:true,opacity:.25,depthWrite:false,color:'#d0e7ff'});
  mat.onBeforeCompile=s=>{
    s.uniforms.clock=clock;
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float tail=mod(float(gl_VertexID),2.);
      transformed.y=mod(position.y+.38*tail-clock*13.,17.)-.38*tail;
    `);
  };
  const clock={value:0};
  scene.add(new T.LineSegments(geometry,mat));
  return {update(time:number){clock.value=time},dispose(){geometry.dispose();mat.dispose()}};
}
