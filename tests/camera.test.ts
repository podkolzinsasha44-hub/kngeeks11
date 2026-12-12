import { it,expect } from 'vitest';
import { PerspectiveCamera,Vector3 } from 'three';
import {pitchCamera} from '../src/ui/pitch/camera';
it('keeps the tracking lens in front of the stand and the ball in frame at both ends',()=>{
  let worst=0,depth=-Infinity;
  for(const aspect of [0.55,1,1.5,2.2,2.8]){
    const cam=new PerspectiveCamera(42,aspect,.2,450);
    for(const wide of [true,false])for(const close of [false,true])
    for(const x of [-52.5,-30,0,30,52.5])for(let z=-34;z<=34;z+=2){
      const p=pitchCamera(x,z,{x,z,y:.15},aspect,wide,close);
      if(!wide){
        depth=Math.max(depth,p.z);
        expect(Math.abs(p.x-p.tx)/(p.z-p.tz)).toBeLessThan(.291);
      }
      cam.position.set(p.x,p.y,p.z);cam.lookAt(p.tx,p.ty,p.tz);cam.updateMatrixWorld();
      const v=new Vector3(x,.15,z).project(cam);
      worst=Math.max(worst,Math.abs(v.x),Math.abs(v.y),v.z);
    }
  }
  expect(depth).toBeLessThan(36.1);
  expect(worst).toBeLessThan(1);
});
