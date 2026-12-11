/** Persistent assignment, not frame-by-frame roster rank. Losing a neighbor does not move
 * every surviving craft. Reservations are world-local and roots survive fragmentation. */
import {Ship,World} from './types';
const reservations=new WeakMap<World,Map<string,Map<string,number>>>();
export function trafficSlot(w:World,s:Ship,anchor:string):number {
 let anchors=reservations.get(w);if(!anchors){anchors=new Map();reservations.set(w,anchors);}
 let slots=anchors.get(anchor);if(!slots){slots=new Map();anchors.set(anchor,slots);}
 let index=slots.get(s.root);
 if(index===undefined){
  // Reuse vacated reservations without ever renumbering a surviving root.
  const live=new Set(w.ships.filter(s=>s.parts.length).map(s=>s.root));
  for(const root of slots.keys())if(!live.has(root))slots.delete(root);
  const used=new Set(slots.values());index=0;while(used.has(index))index++;slots.set(s.root,index);}
 s.trafficSlot={anchor,index};return index;
}
/** 0, -1, +1, -2, +2... Fixed spacing avoids roster-size-dependent lane changes. */
export const signedLane=(slot:number):number=>slot===0?0:(slot%2?-1:1)*Math.ceil(slot/2);
