/** Body lifecycle is an allowlist, never {...parent} plus an expanding reset blacklist.
 * Physical parts transfer ownership. Morphology alone shares the root's birth design/ID allocator.
 * No controller memory, cached routes, leases or service plans cross a physical split.
 */
import {Ship,Part,Capabilities} from './types';
export function emptyCapabilities():Capabilities {
 return {mass:0,integrity:0,generation:0,stored:0,powerUse:0,thrust:0,acceleration:0,turn:0,maxSpeed:0,weapons:0,armed:0,firepower:0,sensors:0,comms:0,jammer:0,repairRate:0,repairStock:0,scanBoost:0,shieldMax:[0,0,0,0],shieldRegen:[0,0,0,0],engines:0,sections:0,networks:0};
}
export interface FragmentPlacement {id:string;x:number;y:number;vx:number;vy:number;offsetX:number;offsetY:number;mass:number;time:number;}
export function fragmentBody(parent:Ship,parts:Part[],at:FragmentPlacement):Ship {
 return {
  id:at.id,root:parent.root,name:`${parent.initial.name} · fragment`,hull:parent.hull,team:parent.team,
  x:at.x,y:at.y,vx:at.vx,vy:at.vy,angle:parent.angle,omega:parent.omega,
  parts,grid:new Map(),cellSize:parent.cellSize,offsetX:at.offsetX,offsetY:at.offsetY,radius:0,collisionHull:[],inertia:1,
  compound:parent.compound,neutral:parent.neutral,stationGroup:parent.stationGroup,
  morphology:parent.morphology,sortie:parent.sortie?{...parent.sortie}:undefined,
  home:parent.home?{...parent.home}:undefined,lastPushedBy:parent.lastPushedBy?{...parent.lastPushedBy}:undefined,lastHullDamage:parent.lastHullDamage,
  // Cooldowns follow separated hardware. Active thrust, driveBurn and its pivot
  // brake, earned spring, barrage and its actor, and wing coordination stay on the original controller.
  ...(parent.abilityReady?{abilityReady:{...parent.abilityReady}}:{}),
  originalMass:at.mass,originalParts:parts.length,cap:emptyCapabilities(),
  shields:[0,0,0,0],flash:[0,0,0,0],shieldDisruption:parent.shieldDisruption?.slice(),
  power:{...parent.power},doctrine:parent.doctrine,intents:[],currentMission:{kind:'engage'},
  activeBy:{movement:'captain',targeting:'captain',power:'captain',doctrine:'captain'},
  trace:'Separated body; captain reassessing surviving capabilities',
  desired:{x:at.x,y:at.y},desiredAngle:parent.angle,throttle:0,
  navigation:{phase:'Reassessing separated section',brakingDistance:0},collisionGraceUntil:at.time+.8,
  dirty:false,revision:parent.revision+1,hitFlash:0,initial:{...parent.initial},damageDealt:0,damageTaken:0,captainMemory:null
 };
}
