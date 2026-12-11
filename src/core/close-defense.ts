/** Local dual-purpose mounts: short reach, limited tracking, bursts and cooling windows.
 * No damage is applied here. Fire control still casts ordinary beams/projectiles through material. */
import {Contact,Part,Ship} from './types';
import {clamp} from './math';
export function coolDefense(p:Part,dt:number):void {
 if(!p.closeDefense)return;
 p.defenseHeat=Math.max(0,(p.defenseHeat||0)-dt*.085*(p.coolingMultiplier||1));
 if(p.defenseCooling&&p.defenseHeat<=.32)p.defenseCooling=false;
 if(p.defenseHeat>=1)p.defenseCooling=true;
}
export function defenseReady(s:Ship,p:Part,c:Contact,dt:number):boolean {
 if(!p.closeDefense)return true;
 if(p.defenseCooling)return false;
 if(p.defenseTrack?.target!==c.id)p.defenseTrack={target:c.id,lock:0};
 p.defenseTrack.lock=Math.min(2,p.defenseTrack.lock+dt*clamp(Math.min(c.quality,s.cap.tracking||.25),.1,1)*(p.fireControl||1));
 return p.defenseTrack.lock>=.45;
}
export function heatDefense(p:Part):void {
 if(!p.closeDefense)return;
 p.defenseHeat=(p.defenseHeat||0)+.36;
 if(p.defenseHeat>=1)p.defenseCooling=true;
}
