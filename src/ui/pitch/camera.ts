import { clamp } from '../../engine/util';

// Coordinates in metres. Near-side advertising starts at z=36.87,
// the first row at z=39. Keep the tracking lens inside both planes.
export function pitchCamera(panX:number,panZ:number,ball:{x:number;y:number;z:number},aspect:number,wide:boolean,close:boolean){
  if(wide){
    // Fit even the two corners closest to the camera in its 42° frustum.
    const s=Math.max(1.06, .15+1.40/aspect);
    return {x:0,y:94*s,z:43*s,tx:0,ty:0,tz:0};
  }
  const k=clamp(1.04/aspect,.83,1.42);
  const rise=clamp(ball.y-1,0,4);
  // Limit lag on restarts, where the ball can cross half the pitch in a tick.
  const lag=close?1.2:3;
  const x=clamp(ball.x+clamp((panX-ball.x)*.68,-lag,lag),-53,53);
  const z=clamp(ball.z+clamp((panZ-ball.z)*.64,-lag,lag),-34,34);
  const offset=(close?10.7+rise:26.3)*k;
  const desired=(close?z:z*.91)+offset;
  // Ease into a higher angle instead of crossing the advertising boards.
  const depth=desired<=26?desired:36-10*Math.exp((26-desired)/10);
  const lift=Math.max(0,desired-depth);
  // Keep the touchline horizontal enough for the on-screen joystick.
  const targetZ=z-(close?.65:1.7);
  const sideOffset=clamp(x*(close?.06:.16),-(depth-targetZ)*.29,(depth-targetZ)*.29);
  return {x:x-sideOffset,y:(close?4.1+rise*.55:12.4)*k+lift*.62,z:depth,
    tx:x,ty:close?.88+rise*.56:.4,tz:targetZ};
}
