/** Rechargeable catalytic work is not fabrication mass. A powered gland can recharge
 * its surge reserve; only finite physical biomass can become missing anatomy.
 * Slow intrinsic mending is supplied by surviving, brain-controlled living tissue.
 */
import {Part,Ship,World,RegenerationStatus} from './types';
import {systemEnabled} from './components';
import {clamp} from './math';
export const REGENERATION = Object.freeze({passiveFraction:.00045,rechargeDelay:4,workMultiplier:6,reserveSeconds:7,rechargeSeconds:14,restartFraction:.30});
export const intrinsicRepairRate=(s:Ship):number=>s.cap.brains?s.parts.reduce((n,p)=>n+(systemEnabled(p)?(p.passiveRepair||0)*Math.sqrt(p.hp/p.maxHp):0),0):0;
export const glandRate=(s:Ship,p:Part):number=>7*(p.repairMultiplier||1)*Math.sqrt((s.cellSize||7)/7)*REGENERATION.workMultiplier*Math.min(1,p.supplied)*p.hp/p.maxHp;
export function regenerationStatus(s:Ship):RegenerationStatus {
 return s.regeneration??(s.regeneration={phase:'idle',reason:'Living tissue is intact',charge:0,capacity:0,passiveRate:0,burstRate:0,rechargeRate:0,delay:0,active:false,passiveRestored:0,burstRestored:0,workSpent:0});
}
export interface RegenerationBudget {available:number;spend:(work:number)=>void;}
/** Sources remain per physical gland. No shared reservoir survives a split or crosses
 * an unpowered nerve. Calling this with dt=0 cannot charge, spend or heal anything.
 */
export function prepareRegeneration(w:World,s:Ship,dt:number,wounds:number,growth:boolean):RegenerationBudget {
 if(!Number.isFinite(dt)||dt<=0)return{available:0,spend:()=>{}};
 const status=regenerationStatus(s),glands=s.parts.filter(p=>p.regenCapacity!==undefined&&systemEnabled(p)&&p.connected&&p.supplied>.01&&s.cap.brains);
 status.passiveRate=intrinsicRepairRate(s);
 status.capacity=glands.reduce((n,p)=>n+(p.regenCapacity||0),0);
 status.burstRate=glands.reduce((n,p)=>n+glandRate(s,p),0);
 status.rechargeRate=glands.reduce((n,p)=>n+(p.regenRecharge||0)*Math.min(1,p.supplied)*p.hp/p.maxHp,0);
 status.delay=Math.max(0,REGENERATION.rechargeDelay-(w.time-(s.lastHullDamage??-Infinity)));
 const command=s.power.regeneration||'auto';
 if(!s.cap.brains||!glands.length){status.active=false;status.phase=s.cap.brains?'depleted':'inert';status.reason=s.cap.brains?'No supplied regenerative gland; intrinsic mending continues':'No powered brain; living systems are inert';status.charge=0;return{available:0,spend:()=>{}};}
 const workRemains=wounds>1e-7||growth;
 if(!workRemains||command==='hold')status.active=false;
 if(!status.active&&status.delay<=0&&dt>0){
  for(const p of glands){const gain=Math.min(Math.max(0,(p.regenCapacity||0)-(p.regenCharge||0)),(p.regenRecharge||0)*Math.min(1,p.supplied)*p.hp/p.maxHp*dt);p.regenCharge=(p.regenCharge||0)+gain;w.metrics.regenRecharged=(w.metrics.regenRecharged||0)+gain;}
 }
 status.charge=glands.reduce((n,p)=>n+(p.regenCharge||0),0);
 const trigger=growth||wounds>Math.max(8,status.burstRate*.18);
 if(!status.active&&workRemains&&command!=='hold'&&(command==='burst'||trigger)&&status.charge>=(command==='burst'?1e-7:status.capacity*REGENERATION.restartFraction))status.active=true;
 if(status.charge<1e-7)status.active=false;
 const sources=glands.map(p=>({p,available:Math.min(p.regenCharge||0,glandRate(s,p)*Math.max(0,dt))}));
 const available=status.active?sources.reduce((n,q)=>n+q.available,0):0;
 const describe=()=>{
  status.phase=status.active?'surging':status.delay>0&&status.charge<status.capacity?'delayed':status.charge<status.capacity-.001?'recharging':'idle';
  status.reason=status.active?'Spending regenerative charge; fabrication also consumes biomass':status.delay>0&&status.charge<status.capacity?'Hull impacts delay surge recharge; intrinsic mending continues':command==='hold'?'Holding surge reserve; intrinsic mending continues':status.charge<status.capacity-.001?'Powered glands rebuilding surge reserve':'Surge reserve ready';
 };
 describe();
 let remaining=available;
 return{available,spend:(amount:number)=>{
  const spent=Number.isFinite(amount)?clamp(amount,0,remaining):0;remaining-=spent;if(spent>0&&available>0)for(const q of sources)q.p.regenCharge=Math.max(0,(q.p.regenCharge||0)-spent*q.available/available);
  status.charge=glands.reduce((n,p)=>n+(p.regenCharge||0),0);status.workSpent+=spent;w.metrics.regenWorkSpent=(w.metrics.regenWorkSpent||0)+spent;
  if(status.charge<1e-7)status.active=false;describe();
  s.cap.regenCharge=status.charge;s.cap.regenCapacity=status.capacity;
 }};
}
