/** Generic continuous-solution windup, separate from cooldown and damage execution. */
import {Part,WeaponKind} from './types';
import {isWeapon,WEAPONS} from './content';
export function resetCharge(p:Part):void {p.fireWarmup=undefined;}
export function chargeReady(p:Part,target:string,time:number,dt:number):boolean {
 const duration=isWeapon(p.kind)?WEAPONS[p.kind].windup:undefined;if(!duration)return true;
 if(p.hp<=0||!p.connected||p.controlled===false||p.supplied<.03||p.cooldown>0){resetCharge(p);return false;}
 let warm=p.fireWarmup;
 if(!warm||warm.target!==target||time-warm.lastValid>dt*1.6)warm=p.fireWarmup={target,progress:0,lastValid:time};
 warm.lastValid=time;warm.progress+=dt*Math.min(1,p.supplied)*Math.max(.2,p.hp/p.maxHp);
 if(warm.progress+1e-8<duration)return false;
 resetCharge(p);return true;
}

/** Divide the post-shield budget before armor. Sparse hits can waste splash.
 * Existing profiles without a share retain their original area falloff. */
export function splitImpact(kind:WeaponKind,parts:readonly Part[],hit:Part,damage:number,scale:number) {
 const weapon=WEAPONS[kind],share=weapon.splashShare;
 if(share===undefined)return;
 const radius=weapon.splash*scale, neighbors:[Part,number][]=[];
 let weight=0;
 for(const part of parts){
  if(part===hit||part.hp<=0)continue;
  const distance=Math.hypot(part.x-hit.x,part.y-hit.y);
  if(distance>=radius)continue;
  const falloff=1-distance/radius;
  neighbors.push([part,falloff]);weight+=falloff;
 }
 const unit=damage*share/Math.max(1,weight);
 for(const entry of neighbors)entry[1]*=unit;
 return {direct:damage*(1-share),neighbors};
}
