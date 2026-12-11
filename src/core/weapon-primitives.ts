/** Generic continuous-solution windup, separate from cooldown and damage execution. */
import {Part} from './types';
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
