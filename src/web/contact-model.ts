/** Pure presentation semantics, deliberately independent of the live enemy list. */
import { Contact, Vec } from '../core/types';
import { clamp } from '../core/math';
export const CONTACT_TTL=40;
export function smooth(a:number,b:number,x:number):number {const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v);}
export function contactDisplay(c:Contact,now:number){
    const age=Math.max(0,now-c.seen);
    const stale=smooth(.24,1.25,age);
    const expiry=1-smooth(9,CONTACT_TTL,age);
    return{
        age,stale,expiry,
        body:smooth(.34,.65,c.quality),
        uncertainty:Math.max(14,(1-c.quality)*55)+age*(40+Math.hypot(c.vx,c.vy)*.15),
        confidence:c.confidence*clamp(1-age/CONTACT_TTL,0,1),
        label:age>.5?`LAST SEEN ${age.toFixed(1)}s`:c.quality<.5?'UNRESOLVED TRACK':'SENSOR TRACK',
        // Forecast is an explicitly uncertain VECTOR, never a falsely live ship icon.
        forecast:{x:c.x+c.vx*Math.min(age,3),y:c.y+c.vy*Math.min(age,3)} as Vec
    };
}
