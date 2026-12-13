/** Untrusted transport values become detached, canonical commands here.
 * This module owns shape/range validation only. permissions.ts owns authority and targets.
 */
import {Channel, Mission, OrderRequest, Power, Actor} from './types';
import {finite} from './math';
import {DOCTRINES} from './content';
export const COMMAND_CHANNELS: readonly Channel[] = ['movement','targeting','power','doctrine'];
const record=(x:unknown): x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x);
function text(x:unknown,name:string,max=160):string {
 if(typeof x!=='string'||!x.length||x.length>max)throw Error(`${name} must be a nonempty string of at most ${max} characters`);
 return x;
}
function number(x:unknown,name:string,min:number,max:number):number {
 if(!finite(x)||x<min||x>max)throw Error(`Invalid ${name}`);return x;
}
function choice<T extends string>(x:unknown,values:readonly T[],name:string):T {
 if(typeof x!=='string'||!values.includes(x as T))throw Error(`Invalid ${name}`);return x as T;
}
export function validateOrder(value:unknown):OrderRequest {
 if(!record(value))throw Error('Command must be an object');
 const x=value;
 const type=choice(x.type,['mission','power','target','doctrine','release','manual','flight','ability'] as const,'command type');
 if(!Array.isArray(x.ships)||x.ships.length<1||x.ships.length>300)throw Error('Select 1–300 ship IDs');
 const out:OrderRequest={type,ships:[...new Set(x.ships.map(id=>text(id,'Ship ID')))]};
 if(x.duration!==undefined)out.duration=number(x.duration,'duration',0,86400);
 if(x.priority!==undefined)out.priority=number(x.priority,'priority',0,100);
 if(x.note!==undefined){if(typeof x.note!=='string'||x.note.length>240)throw Error('Note too long');out.note=x.note;}
 if(type==='mission'){
  if(!record(x.mission))throw Error('Mission must be an object');const m=x.mission;
  const mission:Mission={kind:choice(m.kind,['engage','move','hold','ram','push','broadside','strike','orbit','escort','retreat','flank'] as const,'mission')};
  if(m.point!==undefined){if(!record(m.point))throw Error('Waypoint must be an object');mission.point={x:number(m.point.x,'waypoint x',-250000,250000),y:number(m.point.y,'waypoint y',-250000,250000)};}
  if(mission.kind==='move'&&!mission.point)throw Error('Move needs a waypoint');
  if(m.target!==undefined)mission.target=text(m.target,'Target ID');
  if(mission.kind==='ram'&&!mission.target)throw Error('Ram needs a hostile contact');
  if(m.range!==undefined)mission.range=number(m.range,'range',0,100000);
  if(m.leash!==undefined)mission.leash=number(m.leash,'leash',0,200000);
  if(m.facing!==undefined)mission.facing=number(m.facing,'facing',-Number.MAX_VALUE,Number.MAX_VALUE);
  if(m.side!==undefined){if(m.side!==1&&m.side!==-1)throw Error('Side must be -1 or 1');mission.side=m.side;}
  out.mission=mission;
 }
 if(type==='power'){
  if(!record(x.power))throw Error('Power must be an object');const p=x.power;
  const power:Power={engines:number(p.engines,'engine weight',0,1),weapons:number(p.weapons,'weapon weight',0,1),shields:number(p.shields,'shield weight',0,1)};
  if(power.engines+power.weapons+power.shields<.01)throw Error('Power weights must have a positive total');
  if(p.mode!==undefined)power.mode=choice(p.mode,['normal','charge','burst'] as const,'power mode');
  if(p.regeneration!==undefined)power.regeneration=choice(p.regeneration,['auto','hold','burst'] as const,'regeneration mode');out.power=power;
 }
 if(type==='ability'){
  out.ability=choice(x.ability,['boost','reverse','pounce','breach','slide','brake','pivot','salvo','scramble','barrage'] as const,'pilot ability');
  if(x.boostSide!==undefined){
   if(out.ability!=='pounce'&&out.ability!=='boost'&&out.ability!=='slide'&&out.ability!=='pivot')throw Error('This ability has no side selection');
   out.boostSide=choice(x.boostSide,['port','starboard'] as const,'burst direction');
  }
 }
 if(type==='manual'){
  if(!record(x.manual))throw Error('Manual control must be an object');const m=x.manual;
  out.manual={heading:number(m.heading,'heading',-Number.MAX_VALUE,Number.MAX_VALUE),throttle:number(m.throttle,'throttle',-1,1),strafe:number(m.strafe,'strafe',-1,1)};
  if(m.turn!==undefined)out.manual.turn=number(m.turn,'turn',-1,1);
  if(m.brake!==undefined){
   if(typeof m.brake!=='boolean'||m.turn===undefined)throw Error('Brake requires direct steering and a boolean');
   out.manual.brake=m.brake;
  }
 }
 if(type==='flight')out.flightMode=choice(x.flightMode,['auto','hold','recall','defend','assault'] as const,'flight mode');
 if(type==='doctrine'){
  const id=text(x.doctrine,'Doctrine ID');if(!Object.prototype.hasOwnProperty.call(DOCTRINES,id))throw Error('Unknown doctrine');out.doctrine=id as OrderRequest['doctrine'];
 }
 if(type==='target'){
  if(x.target!==undefined)out.target=text(x.target,'Target ID');
  if(x.focus!==undefined)out.focus=choice(x.focus,['center','engines','weapons','reactors','brain'] as const,'target preference');
  if(x.targetPolicy!==undefined)out.targetPolicy=choice(x.targetPolicy,['threat','nearest','finish'] as const,'target policy');
 }
 if(type==='release'&&x.channels!==undefined){
  if(!Array.isArray(x.channels)||x.channels.length>COMMAND_CHANNELS.length)throw Error('Channels must be an array of channel names');
  out.channels=[...new Set(x.channels.map(c=>choice(c,COMMAND_CHANNELS,'channel')))];
 }
 return out;
}
/** Project grants rather than spreading transport objects into live authority state. */
export function validateActorGrant(value:unknown):Omit<Actor,'team'|'parent'> {
 if(!record(value))throw Error('Grant must be an object');const x=value;
 const id=text(x.id,'Actor ID',48);if(!/^[a-zA-Z0-9_-]+$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw Error('Invalid actor ID');
 if(typeof x.enabled!=='boolean'||typeof x.canDelegate!=='boolean'||(x.canInstallCode!==undefined&&typeof x.canInstallCode!=='boolean'))throw Error('Invalid grant flags');
 if(!Array.isArray(x.channels)||x.channels.length>4)throw Error('Invalid grant channels');
 const channels=[...new Set(x.channels.map(c=>choice(c,COMMAND_CHANNELS,'channel')))];
 let scope:Actor['scope'];if(x.scope==='all')scope='all';else{
  if(!Array.isArray(x.scope)||x.scope.length>300)throw Error('Scope must be all or up to 300 ship IDs');scope=[...new Set(x.scope.map(id=>text(id,'Scope ID')))];
 }
 const out:Omit<Actor,'team'|'parent'>={id,name:text(x.name,'Actor name',64),scope,channels,observe:choice(x.observe,['fleet','scope'] as const,'observation scope'),priority:number(x.priority,'priority',0,100),expires:number(x.expires,'expiry',0,Number.MAX_SAFE_INTEGER),enabled:x.enabled,canDelegate:x.canDelegate,kind:choice(x.kind,['local','external'] as const,'actor kind')};
 if(x.canInstallCode!==undefined)out.canInstallCode=x.canInstallCode as boolean;
 if(x.policy!==undefined){const id=text(x.policy,'Policy ID');if(!Object.prototype.hasOwnProperty.call(DOCTRINES,id))throw Error('Unknown policy');out.policy=id as Actor['policy'];}
 return out;
}
