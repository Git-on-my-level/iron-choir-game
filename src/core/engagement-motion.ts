/** Mount-relative close engagement and physical shielding are shared motion primitives. */
import {Ship,World,Contact,Vec} from './types';
import {isWeapon,weaponDelivery} from './content';
import {targetSurface,contactSurface,predictedContact,mountStats,broadsideBearing,batteryEnvelope} from './fire-control';
import {arrivalVelocity,limited,combatVelocity} from './navigation';
import {rotate,normalize,dist,clamp,normAngle} from './math';
import {trafficSlot,signedLane} from './traffic';
import {systemEnabled} from './components';
export interface PolicyMotion {point:Vec;velocity:Vec;heading:number;trace:string;}
/** The target face is queried from a MOUNT, then the required body pose is solved. A long
 * horn elsewhere on the hull cannot masquerade as a weapon or force backing out of reach.
 */
export function meleeMotion(w:World,s:Ship,target:Contact):PolicyMotion|undefined {
 const mounts=(s.staticParts?.modules||s.parts).filter(p=>isWeapon(p.kind)&&weaponDelivery(p.kind)==='contact'&&systemEnabled(p)&&p.connected);
 if(!mounts.length)return;
 target=predictedContact(target,w.time);
 const bearing=Math.atan2(target.y-s.y,target.x-s.x);
 const choices=mounts.map(p=>{
  const committed=s.engagement?.target===target.id&&s.engagement.mount===p.id?s.engagement.heading:undefined;
  // Commit a contact approach axis. Re-aiming the BODY at the target while sliding an
  // off-axis mandible into place creates an endless self-induced orbit.
  const wanted=normAngle(bearing-(p.mountHeading||0));
  const heading=committed===undefined?wanted:Math.abs(normAngle(wanted-committed))>.55?normAngle(committed+clamp(normAngle(wanted-committed),-.12,.12)):committed;const offset=rotate(p.x,p.y,heading);
  const origin={x:s.x+offset.x,y:s.y+offset.y};const face=contactSurface(origin,target),n=normalize(face.x-origin.x,face.y-origin.y);
  const reach=mountStats(p).range*.55;
  const point={x:face.x-n.x*reach-offset.x,y:face.y-n.y*reach-offset.y};
  const sticky=s.engagement?.target===target.id&&s.engagement.mount===p.id;
  return{p,heading,point,face,n,reach,score:dist(s,point)+Math.abs(normAngle(heading-s.angle))*s.radius*.35-(sticky?Math.max(80,s.radius*.35):0)+(s.engagement?.failedMount===p.id?s.radius*2:0)};
 }).sort((a,b)=>a.score-b.score||a.p.id-b.p.id);
 const chosen=choices[0];if(s.engagement?.target!==target.id||s.engagement.mount!==chosen.p.id)s.engagement={target:target.id,mount:chosen.p.id,since:w.time,heading:chosen.heading};else s.engagement.heading=chosen.heading;
 const {point,heading,face}=chosen,d=dist(s,point);
 const n=normalize(point.x-s.x,point.y-s.y),speed=Math.min(s.cap.maxSpeed,d*1.15,Math.sqrt(Math.max(0,2*s.cap.acceleration*.32*d)));
 const v={x:n.x*speed,y:n.y*speed},match=clamp(1-d/Math.max(400,chosen.reach*4),0,1),follow=limited({x:target.vx,y:target.vy},s.cap.maxSpeed*.95);
 // Feedforward is bounded and LOCAL: a distant fleeing target cannot drag a capital backwards.
 return{point,velocity:limited({x:v.x+follow.x*match,y:v.y+follow.y*match},s.cap.maxSpeed),heading,
  trace:d<chosen.reach*.45?'Mandibles working · physical contact geometry':`Committed approach · mandible ${chosen.p.id}`};
}
export function screeningMotion(w:World,s:Ship,target:Contact,ally:Ship):PolicyMotion {
 const n=normalize(target.x-ally.x,target.y-ally.y),lane=signedLane(trafficSlot(w,s,`screen:${ally.root}`));
 const stand=ally.radius+s.radius+Math.max(90,s.radius*.12),spacing=s.radius*1.25+80;
 const point={x:ally.x+n.x*stand-n.y*lane*spacing,y:ally.y+n.y*stand+n.x*lane*spacing};
 const strongest=s.cap.shieldMax.map((max,i)=>({i,score:s.shields[i]+s.cap.shieldRegen[i]*4+max*.1})).sort((a,b)=>b.score-a.score||a.i-b.i)[0].i;
 const heading=Math.atan2(n.y,n.x)-strongest*Math.PI/2,v=arrivalVelocity(s,point);
 return{point,velocity:limited({x:v.x+ally.vx,y:v.y+ally.vy},s.cap.maxSpeed),heading,trace:`Shield interposition · protecting ${ally.name}`};
}
export function supportBatteryMotion(w:World,s:Ship,target:Contact):PolicyMotion {
 const bank=broadsideBearing(s,target),envelope=batteryEnvelope(s,target,bank.heading,.72);
 const n=normalize(target.x-s.x,target.y-s.y),range=envelope.range;
 const point={x:target.x-n.x*range,y:target.y-n.y*range},d=dist(s,target);
 return{point,velocity:combatVelocity(s,target,range,0,1),heading:d>range*1.25?Math.atan2(n.y,n.x):bank.heading,trace:((s.cap.reserveCraft||0)>0?'Wing deployed':'Deck exhausted')+(d>range*1.1?' · advancing to support battery':' · supporting fire / local defense')};
}

/** Fixed withdrawal anchor and deadline belong to policy, not a waypoint receding forever. */
export function recoveryMotion(w:World,s:Ship,target:Contact):PolicyMotion {
 const memory=s.behaviorMemory??(s.behaviorMemory={resting:true,since:w.time});
 if(!memory.anchor){const n=normalize(s.x-target.x,s.y-target.y),distance=Math.min(850,Math.max(180,s.cap.maxSpeed*5));memory.anchor={x:s.x+n.x*distance,y:s.y+n.y*distance};}
 const point=memory.anchor;
 return{point,velocity:arrivalVelocity(s,point),heading:Math.atan2(target.y-s.y,target.x-s.x),trace:`Mending withdrawal · ${s.regeneration?.phase||s.growth?.phase||'repairing'} / recharge and return`};
}
