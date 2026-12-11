/** Captain-facing affordances derived from our own parts, not class or damage-state labels.
 * Installed != connected != currently supplied. Cooling or deprioritizing guns is NOT disarmament.
 */
import {normAngle} from './math';
import {Ship} from './types';
import {isWeapon,weaponDelivery} from './content';
import {systemEnabled} from './components';
import {mountStats} from './fire-control';
export interface Affordances {
 installedWeapons:number;usableWeapons:number;melee:number;ranged:number;contactBattery:boolean;
 mobile:boolean;shielding:number;shieldReserve:number;decks:number;stock:number;
 repairWork:number;missing:number;repairRate:number;biomass:number;canRegrow:boolean;
}
export function assessShip(s:Ship):Affordances {
 const parts=s.parts.filter(p=>p.hp>0),modules=s.staticParts?.modules||parts;
 const installed=parts.filter(p=>isWeapon(p.kind)),usable=installed.filter(p=>systemEnabled(p)&&p.connected);
 const primary=usable.filter(p=>p.primary);
 const contactBattery=primary.length>0&&primary.every(p=>weaponDelivery(p.kind)==='contact');
 const work=parts.reduce((n,p)=>n+(systemEnabled(p)?p.maxHp-p.hp:0),0);
 const stock=modules.filter(p=>p.kind==='hangar').reduce((n,p)=>n+(p.deck?.stock||0),0);
 const living=new Map(parts.map(p=>[p.anatomySlot,p]));
 const frontier=s.morphology?.slots.filter(q=>!q.part.controlSource&&!living.has(q.part.id)&&q.neighbors.some(id=>{const p=living.get(id);return p&&systemEnabled(p);}))||[];
 return{contactBattery,installedWeapons:installed.length,usableWeapons:usable.length,melee:usable.filter(p=>weaponDelivery(p.kind)==='contact').length,ranged:usable.filter(p=>weaponDelivery(p.kind)!=='contact').length,
 mobile:!s.cap.anchored&&modules.some(p=>p.kind==='engine'&&p.output>0&&p.connected&&systemEnabled(p)),
 shielding:s.cap.shieldMax.reduce((a,b)=>a+b,0),shieldReserve:s.shields.reduce((a,b)=>a+b,0),decks:modules.filter(p=>p.kind==='hangar').length,stock,
 repairWork:work,missing:s.cap.missingTissue||0,repairRate:s.cap.repairRate,biomass:s.cap.repairStock,
 canRegrow:!!s.cap.brains&&s.cap.repairRate>0&&frontier.some(q=>q.part.mass<=(s.cap.regrowthMass||0))};
}
/** A representative fitted range, rather than one anomalously long gun dictating every role. */
export function usefulWeaponRange(s:Ship,primaryOnly=false):number {
 const mounts=(s.staticParts?.modules||s.parts).filter(p=>systemEnabled(p)&&p.connected&&isWeapon(p.kind)&&(!primaryOnly||p.primary));
 if(!mounts.length)return 0;
 const ranges=mounts.map(p=>({range:mountStats(p).range,weight:mountStats(p).damage/mountStats(p).cooldown})).sort((a,b)=>a.range-b.range);
 const total=ranges.reduce((n,v)=>n+v.weight,0);let n=0;
 for(const v of ranges){n+=v.weight;if(n>=total*.35)return v.range;}
 return ranges[0].range;
}

/** If the bow has gone silent, turn the nearest surviving primary bank into arc.
 * Keep a forward solution when it works. A cooldown is not loss of a gun. */
export function survivingBatteryHeading(s:Ship,bearing:number):number|undefined {
 let best:number|undefined,turn=Infinity;
 for(const p of s.staticParts?.modules||s.parts){
  if(!p.primary||!p.connected||!systemEnabled(p)||!isWeapon(p.kind))continue;
  const axis=p.mountHeading||0;
  if(Math.abs(normAngle(axis))<=mountStats(p).arc)return;
  const heading=normAngle(bearing-axis),delta=Math.abs(normAngle(heading-s.angle));
  if(delta<turn){turn=delta;best=heading;}
 }
 return best;
}

/** Can finite controlled material still rebuild an offensive organ? Used only for battle
 * continuation, not enemy observation or damage. Weighted anatomy paths prevent a tiny
 * reserve plus a distant missing gun from counting as an immortal combatant. */
export function canRecoverOffense(s:Ship):boolean {
 if(!s.morphology||!s.cap.brains||s.cap.repairRate<=0||(s.cap.regrowthMass||0)<=0)return false;
 const slots=s.morphology.slots,map=new Map(slots.map(q=>[q.part.id,q])),present=new Map(s.parts.filter(p=>p.hp>0).map(p=>[p.anatomySlot,p]));
 const cost=new Map<number,number>(),queue:{id:number;cost:number}[]=[],limit=s.cap.regrowthMass||0;
 for(const [id,p]of present)if(id!==undefined&&systemEnabled(p)){cost.set(id,0);queue.push({id,cost:0});}
 // Dijkstra over only the authored root anatomy, stopping at the first affordable weapon.
 while(queue.length){queue.sort((a,b)=>b.cost-a.cost||b.id-a.id);const q=queue.pop()!;if(q.cost!==cost.get(q.id))continue;
  const slot=map.get(q.id);if(!slot)continue;
  if(q.cost>0&&isWeapon(slot.part.kind))return true;
  for(const id of slot.neighbors){const next=map.get(id);if(!next||next.part.controlSource&&!present.has(id))continue;
   const charge=present.has(id)?0:next.part.mass,n=q.cost+charge;
   if(n<=limit&&n<(cost.get(id)??Infinity)){cost.set(id,n);queue.push({id,cost:n});}
  }
 }
 return false;
}
