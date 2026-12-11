/** Stored-energy throughput is local to each physical capacitor. Empty banks add no rate.
 * Draining an enemy bank or paying a launch impulse is a separate instantaneous transaction.
 */
import {Part} from './types';
export function dischargeAllowance(p:Part,dt:number):number {
 if(!Number.isFinite(dt)||dt<=0||p.hp<=0)return 0;
 return Math.max(0,Math.min(p.charge,Math.max(0,p.dischargeRate??45)*dt));
}
export function dischargePower(parts:readonly Part[],dt:number):number {
 return dt>0&&Number.isFinite(dt)?parts.reduce((n,p)=>n+dischargeAllowance(p,dt),0)/dt:0;
}
/** Returns actual MJ spent; every source obeys its own MW ceiling. */
export function drawCapacitors(parts:readonly Part[],energy:number,dt:number):number {
 if(!Number.isFinite(energy)||energy<=0)return 0;
 let remaining=energy;for(const p of parts){const use=Math.min(remaining,dischargeAllowance(p,dt));p.charge-=use;remaining-=use;if(remaining<=1e-9)break;}
 return energy-remaining;
}
