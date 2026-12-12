/** Finite fabrication on an authored anatomy, not healing a dead Part back to life.
 * Growth is local, adjacent, collision-checked, paid material with a fresh physical ID.
 * A morphology is a design shared by fragments. It is NOT a connection to their brain.
 */
import {Ship,World,Part} from './types';
import {systemEnabled} from './components';
import {recordWork} from './flight-recorder';
import {isWeapon} from './content';
import {rotate,dist} from './math';
import {tilePolygon,tileWidth,tileHeight} from './tiles';
import {worldPart,materialCandidates,localBounds,localPolygon} from './material';
import {polygonContact} from './geometry';
import {rockPolygon} from './asteroids';
import {queryBodies} from './spatial';
import {intrinsicRepairRate,prepareRegeneration,regenerationStatus} from './metabolism';

export function initializeMorphology(s:Ship):void {
 for(const p of s.parts)p.anatomySlot=p.id;
 s.morphology={slots:s.parts.map(p=>({part:{...p,links:[...p.links],mass:p.dryMass??p.mass,charge:0,deck:undefined},neighbors:[...(s.structuralGraph?.get(p.id)||[])]})),nextPartId:Math.max(...s.parts.map(p=>p.id))+1,originalMass:s.originalMass};
}
const priority=(p:Part)=>p.controlSource?9:p.kind==='reactor'?8:p.kind==='repair'?7:p.kind==='engine'||p.kind==='thruster'?6:isWeapon(p.kind)?5:p.kind==='bus'?4:p.kind==='sensor'?3:1;
function clearGrowth(w:World,s:Ship,p:Part):boolean {
 const poly=worldPart(s,p),center=rotate(p.x,p.y,s.angle),r=Math.hypot(tileWidth(p),tileHeight(p));
 for(const other of queryBodies(w,s.x+center.x,s.y+center.y,r)){
  if(other===s||!other.parts.length)continue;
  const local=localPolygon(other,poly);
  for(const q of materialCandidates(other,localBounds(local))){const c=polygonContact(local,tilePolygon(q));if(c&&c.depth>.05)return false;}
 }
 for(const rock of w.terrain)if(rock.kind==='asteroid'&&(rock.hp??1)>0&&dist({x:s.x+center.x,y:s.y+center.y},rock)<r+rock.radius){const c=polygonContact(poly,rockPolygon(rock));if(c&&c.depth>.05)return false;}
 return true;
}
/** Pay from controlled glands on THIS physical body. New glands have no reserve. */
function payMaterial(glands:Part[],mass:number):boolean {
 if(glands.reduce((n,p)=>n+p.charge*(p.biomassDensity||0),0)+1e-7<mass)return false;
 let left=mass;
 for(const g of glands){const density=g.biomassDensity||0;if(density<=0)continue;const used=Math.min(left,g.charge*density);g.charge-=used/density;g.mass-=used;left-=used;if(left<1e-7)break;}
 return true;
}
function effect(w:World,s:Ship,p:Part,growth=false):void {
 if(!growth&&w.tick%15!==0)return;
 const at=rotate(p.x,p.y,s.angle);
 w.effects.push({kind:'repair',x:s.x+at.x,y:s.y+at.y,vx:s.vx,vy:s.vy,life:growth?1.8:.5,maxLife:growth?1.8:.5,size:growth?Math.max(tileWidth(p),tileHeight(p))*1.6:10,team:s.team});
}
/** Mend surviving material. Organic mending spends work, not new structural mass;
 * mechanical fabricators still expend their finite maintenance inventory one-for-one. */
function mend(w:World,s:Ship,wounds:Part[],budget:number,glands?:Part[]):number {
 const initial=budget;
 for(const p of wounds){
  if(budget<=1e-8)break;
  let amount=Math.min(budget,p.maxHp-p.hp);
  if(glands){let left=amount;for(const q of glands){const used=Math.min(left,q.charge);q.charge-=used;left-=used;w.metrics.biomassSpent=(w.metrics.biomassSpent||0)+used;}amount-=left;}
  if(amount<=0)continue;p.hp+=amount;budget-=amount;s.revision++;w.metrics.repaired+=amount;effect(w,s,p);
  recordWork(w,s,'mender',amount);
 }
 return initial-budget;
}
/** Returns whether geometry/inertia must be rebuilt by the structure owner. */
export function repairAndRegrow(w:World,s:Ship,dt:number):boolean {
 if(dt<=0||!Number.isFinite(dt))return false;
 const organic=!!s.morphology;
 const glands=(s.staticParts?.modules||s.parts).filter(p=>p.kind==='repair'&&systemEnabled(p)&&p.connected&&p.supplied>.01&&p.charge>0);
 const g=s.growth??(s.growth={phase:'idle',reason:'Anatomy intact',work:0,needed:0,regrown:0});
 const alive=s.parts.filter(p=>p.hp>0),present=new Map(alive.map(p=>[p.anatomySlot,p]));
 const wounds=alive.filter(p=>p.hp<p.maxHp-1e-6&&systemEnabled(p)).sort((a,b)=>priority(b)-priority(a)||a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id);
 if(organic){
  const passive=mend(w,s,wounds,intrinsicRepairRate(s)*dt);w.metrics.passiveRepaired=(w.metrics.passiveRepaired||0)+passive;regenerationStatus(s).passiveRestored+=passive;
 }
 const missing=s.morphology?.slots.filter(q=>!q.part.controlSource&&!present.has(q.part.id)&&q.neighbors.some(id=>{const p=present.get(id);return p&&systemEnabled(p);}))||[];
 const stockMass=glands.reduce((n,p)=>n+p.charge*(p.biomassDensity||0),0);
 s.growthBlocked=(s.growthBlocked||[]).filter(b=>b.until>w.time);
 const affordable=missing.filter(q=>q.part.mass<=stockMass+1e-7&&!s.growthBlocked!.some(b=>b.slot===q.part.id)).sort((a,b)=>priority(b.part)-priority(a.part)||a.part.id-b.part.id);
 const slot=affordable.find(q=>q.part.id===g.slot)||affordable[0];
 const woundWork=wounds.reduce((n,p)=>n+p.maxHp-p.hp,0);
 const metabolic=organic?prepareRegeneration(w,s,dt,woundWork,!!slot):undefined;
 const rate=glands.reduce((n,p)=>n+7*(p.repairMultiplier||1)*Math.sqrt((s.cellSize||7)/7)*p.supplied*p.hp/p.maxHp,0);
 const available=metabolic?metabolic.available:rate*dt;
 let budget=available,spent=0,structural=false;
 if(!budget){
  g.phase=organic&&!s.cap.brains?'inert':woundWork>0&&organic?'mending':'exhausted';
  g.reason=organic?s.regeneration!.reason:'No supplied fabricator with maintenance stock';
  if(!woundWork&&missing.length&&missing.every(q=>s.growthBlocked!.some(b=>b.slot===q.part.id))){g.phase='blocked';g.reason='Adjacent growth sites occupied; retrying after clearance';}
  if(!woundWork&&!missing.length&&s.cap.brains!==0){g.phase='idle';g.reason='Anatomy intact';g.slot=undefined;g.work=0;}
  return false;
 }
 const emergency=wounds.some(p=>(p.controlSource||p.kind==='reactor'||p.kind==='repair')&&p.hp/p.maxHp<.45);
 const growthBudget=slot&&!emergency?budget*(woundWork>0?.68:1):0;
 budget-=growthBudget;
 const healed=mend(w,s,wounds,budget,organic?undefined:glands);budget-=healed;spent+=healed;
 if(organic){w.metrics.burstRepaired=(w.metrics.burstRepaired||0)+healed;s.regeneration!.burstRestored+=healed;}
 if(slot&&growthBudget>0){
  if(g.slot!==slot.part.id){g.slot=slot.part.id;g.work=0;}
  g.needed=slot.part.maxHp*.20;
  const work=Math.min(Math.max(0,g.needed-g.work),growthBudget+budget);g.work+=work;spent+=work;
  g.phase='budding';g.reason=`Budding ${slot.part.organ||slot.part.kind} · adjacent controlled tissue`;
  if(g.work+1e-7>=g.needed){
   const template=slot.part,p:Part={...template,id:s.morphology!.nextPartId,anatomySlot:template.id,x:template.x-s.offsetX,y:template.y-s.offsetY,hp:template.maxHp*.4,charge:0,regenCharge:template.regenCapacity!==undefined?0:undefined,supplied:0,connected:false,controlled:false,cooldown:1,links:[],grownAt:w.time,fireWarmup:undefined};
   if(!clearGrowth(w,s,p)){g.phase='blocked';g.reason='Growth site occupied; trying another adjacent section';s.growthBlocked.push({slot:template.id,until:w.time+2});g.slot=undefined;g.work=0;metabolic?.spend(spent);return false;}
   const before=massState(s),worldCOM=rotate(before.x,before.y,s.angle),vx=s.vx-s.omega*worldCOM.y,vy=s.vy+s.omega*worldCOM.x,L=before.inertia*s.omega;
   if(payMaterial(glands,p.mass)){
    const templates=new Map(s.morphology!.slots.map(q=>[q.part.id,q]));
    for(const other of alive){const q=templates.get(other.anatomySlot!);if(q&&(template.links.includes(q.part.id)||q.part.links.includes(template.id))){p.links.push(other.id);if(!other.links.includes(p.id))other.links.push(p.id);}}
    s.morphology!.nextPartId++;s.parts.push(p);s.revision++;s.materialRevision=(s.materialRevision||0)+1;s.powerGroups=undefined;s.staticParts=undefined;
    const after=massState(s),q=rotate(after.x,after.y,s.angle);s.omega=after.inertia>0?L/after.inertia:0;s.vx=vx+s.omega*q.y;s.vy=vy-s.omega*q.x;
    s.x+=worldCOM.x-q.x;s.y+=worldCOM.y-q.y;
    w.metrics.regrownParts=(w.metrics.regrownParts||0)+1;w.metrics.regrownMass=(w.metrics.regrownMass||0)+p.mass;
    w.metrics.biomassSpent=(w.metrics.biomassSpent||0)+p.mass/(glands[0].biomassDensity||1);g.regrown++;g.slot=undefined;g.work=0;effect(w,s,p,true);structural=true;
   }else{g.phase='exhausted';g.reason='Insufficient biomass to materialize this section';}
  }
 }else if(woundWork>0){g.phase='mending';g.reason=emergency?'Stabilizing vital organs':'Mending surviving tissue';}
 else if(missing.length){const blocked=missing.some(q=>q.part.mass<=stockMass&&s.growthBlocked!.some(b=>b.slot===q.part.id));g.phase=blocked?'blocked':'exhausted';g.reason=blocked?'Adjacent growth sites occupied; retrying after clearance':'Remaining frontier exceeds biomass reserve';}
 else{g.phase='idle';g.reason='Anatomy intact or no controlled growth frontier';g.slot=undefined;g.work=0;}
 metabolic?.spend(spent);
 return structural;
}

function massState(s:Ship):{mass:number;x:number;y:number;inertia:number}{
 const parts=s.parts.filter(p=>p.hp>0),mass=parts.reduce((n,p)=>n+p.mass,0),x=parts.reduce((n,p)=>n+p.x*p.mass,0)/Math.max(1,mass),y=parts.reduce((n,p)=>n+p.y*p.mass,0)/Math.max(1,mass);
 return{mass,x,y,inertia:parts.reduce((n,p)=>n+p.mass*((p.x-x)**2+(p.y-y)**2+(tileWidth(p)**2+tileHeight(p)**2)/12),0)};
}
