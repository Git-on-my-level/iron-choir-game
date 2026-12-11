import {dischargeAllowance} from './resources';
/** Capability gates independent of hull/faction names. Control and power are different graphs. */
import {Ship,Part} from './types';
const nerves=new WeakMap<Ship,{revision:number;sources:string;reached:Set<number>}>();
const controlKinds=new WeakMap<Ship,{parts:Part[];revision:number;needed:boolean}>();
export function resolveControl(s:Ship,dt:number):void {
 let kinds=controlKinds.get(s);
 const material=s.materialRevision??s.revision;
 if(!kinds||kinds.parts!==s.parts||kinds.revision!==material){kinds={parts:s.parts,revision:material,needed:s.parts.some(p=>p.controlRequired||p.controlSource)};controlKinds.set(s,kinds);}
 if(!kinds.needed)return;
 const available=new Set<number>();
 for(const group of s.powerGroups||[]){
  const energy=group.reduce((n,p)=>n+(p.kind==='reactor'?p.output*Math.max(.15,p.hp/p.maxHp):p.kind==='capacitor'&&dt>0&&s.power.mode!=='charge'?dischargeAllowance(p,dt)/dt:0),0);
  const sources=group.filter(p=>p.controlSource&&p.hp>0),demand=sources.reduce((n,p)=>n+p.demand,0),supply=s.power.mode==='charge'?energy*.32:energy;
  if(supply>=demand)for(const p of sources)available.add(p.id);
 }
 const sources=[...available].sort((a,b)=>a-b).join(','),revision=s.materialRevision??s.revision;
 let cache=nerves.get(s);
 if(!cache||cache.revision!==revision||cache.sources!==sources||s.dirty){
  const parts=new Map(s.parts.filter(p=>p.hp>0&&p.controlConductor).map(p=>[p.id,p])),reached=new Set<number>(),queue:Part[]=[];
  for(const id of available){const p=parts.get(id);if(p){queue.push(p);reached.add(id);}}
  for(let i=0;i<queue.length;i++)for(const id of s.structuralGraph?.get(queue[i].id)||[]){const p=parts.get(id);if(p&&!reached.has(id)){reached.add(id);queue.push(p);}}
  cache={revision,sources,reached};nerves.set(s,cache);
 }
 for(const p of s.parts)p.controlled=!p.controlRequired||cache.reached.has(p.id);
}
export const systemEnabled=(p:Part):boolean=>p.hp>0&&(!p.controlRequired||p.controlled===true);
export function hasActiveSystems(s:Ship):boolean {
 const c=s.cap;
 if(c.controlledFraction===0)return false;
 return c.generation>0||c.stored>0||c.sensors>0||c.comms>0||c.acceleration>0||c.turn>0||c.firepower>0||c.repairRate>0||(c.serviceRate||0)>0||(c.launchReady||0)>0;
}
export function canAct(s:Ship):boolean {
 const c=s.cap;return c.acceleration>0||c.turn>0||c.firepower>0||(c.serviceRate||0)>0||(c.launchReady||0)>0||(c.grappleForce||0)>0;
}
/** Explicit reason from present physical capabilities, not a cosmetic damage-state enum. */
export function capabilityReason(s:Ship):string|undefined {
 if(s.parts.some(p=>p.controlRequired)&&!s.parts.some(p=>p.controlRequired&&p.controlled))return 'Neural path lost · no powered brain in surviving tissue';
 if(!hasActiveSystems(s))return 'Passive wreck · no powered active systems';
 return undefined;
}

/** A surviving but browned-out brain may recover from a power order; a missing brain may not. */
export const needsControlRecovery=(s:Ship):boolean=>s.cap.brains===0&&(s.staticParts?.modules||s.parts).some(p=>p.hp>0&&p.controlSource);
