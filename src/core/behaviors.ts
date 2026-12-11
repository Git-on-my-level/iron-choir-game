import {meleeMotion,recoveryMotion} from './engagement-motion';
/** Small captain policies compose ordinary motion, observations and repair capabilities.
 * No hidden enemy modules, no faction names, and no override of an explicit helm order. */
import {Ship,World,Contact,Doctrine,Vec} from './types';
import {targetSurface,mountStats} from './fire-control';
import {weaponDelivery,isWeapon} from './content';
import {arrivalVelocity,limited} from './navigation';
import {projectedRadius} from './geometry';
import {dist,normalize,clamp} from './math';
import {trafficSlot,signedLane} from './traffic';
export interface PolicyMotion {point:Vec;velocity:Vec;heading:number;trace:string;}
export function behaviorMotion(w:World,s:Ship,d:Doctrine,target?:Contact):PolicyMotion|undefined {
 if(!d.behavior)return;
 if(d.behavior==='regenerate')return s.tactical?.role==='recover'&&target?recoveryMotion(w,s,target):undefined;
 if(d.behavior==='guard'){
  const kin=w.ships.filter(a=>a.team===s.team&&!a.neutral&&a.cap.mass>s.cap.mass*1.5&&a.cap.firepower>0).sort((a,b)=>b.cap.mass-a.cap.mass||a.id.localeCompare(b.id))[0];
  if(kin){const n=target?normalize(target.x-kin.x,target.y-kin.y):{x:Math.cos(kin.angle),y:Math.sin(kin.angle)},slot=signedLane(trafficSlot(w,s,`guard:${kin.root}`)),r=kin.radius+s.radius+220;
   // A guardian must not stand in its ward's committed contact/ram corridor.
   const contactApproach=kin.tactical?.role==='melee'||kin.currentMission.kind==='ram',lane=contactApproach?(slot>=0?slot+1:slot):slot;
   const ahead=contactApproach?r*.12:r,lateral=contactApproach?lane*r:lane*(s.radius*2.5+120);
   const point={x:kin.x+n.x*ahead-n.y*lateral,y:kin.y+n.y*ahead+n.x*lateral};
   const v=arrivalVelocity(s,point);return{point,velocity:limited({x:v.x+kin.vx,y:v.y+kin.vy},s.cap.maxSpeed),heading:Math.atan2(n.y,n.x),trace:'Living perimeter · persistent guard station'};}
 }
 if(d.behavior==='melee'&&target)return meleeMotion(w,s,target);
 return;
}
