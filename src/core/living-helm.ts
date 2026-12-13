/** A muscle stroke is a short, steerable application of thrust. The pilot
 * chooses the direction. Fresh reports can shorten the run, never steer it.
 * No immunity, collision edits, or read access to hidden enemy bodies. */
import {DT,clamp,rotate} from './math';
import {contactsForShip} from './observation';
import {predictedContact} from './fire-control';
import {tileWidth,tileHeight} from './tiles';
import type {Ship,World,Vec} from './types';

export const POUNCE_BRAKE=Math.round(.4/DT);
export const POUNCE_TICKS=Math.round(.8/DT)+POUNCE_BRAKE;
export const SPRING_TICKS=Math.round(2/DT);

// Only a forward leap that actually connected earns another stroke. Multiple
// claws, penetrating hits and a retreat through the same target count once.
export function landedBite(w:World,s:Ship|undefined,target:Ship) {
    if(!s||s.driveBurn?.id!=='pounce'||s.driveBurn.returning||s.boostSide||
        s.driveBurn.until<w.tick||s.springUntil||target.neutral||target.team===s.team)return;
    s.springUntil=w.tick+SPRING_TICKS;
}

function strokeLimits(s:Ship) {
    const a=s.cap.acceleration;
    return {thrust:28*a,brake:44*a,top:Math.min(670,2.8*s.cap.maxSpeed,16*a)};
}

// Project actual reported tiles on the stroke axis. A bounding circle alone
// would stop the jaws outside bite range against long, thin targets.
function approach(w:World,s:Ship,side:number,back:boolean,feeding=false) {
    const axis=s.angle+(side?side*Math.PI/2:back?Math.PI:0),dx=Math.cos(axis),dy=Math.sin(axis);
    const {thrust,brake,top}=strokeLimits(s);
    let speed=feeding?Infinity:top,nose=0,half=0,room=Infinity;
    for(const p of s.parts)if(p.hp>0){
        nose=Math.max(nose,side?side*p.y+tileHeight(p)/2:(back?-p.x:p.x)+tileWidth(p)/2);
        half=Math.max(half,side?Math.abs(p.x)+tileWidth(p)/2:Math.abs(p.y)+tileHeight(p)/2);
    }
    const check=(x:number,y:number,r:number,vx:number,vy:number)=>{
        const ahead=(x-s.x)*dx+(y-s.y)*dy;
        if(ahead+r<0||Math.abs((y-s.y)*dx-(x-s.x)*dy)>half+r+8)return;
        const gap=ahead-r-nose;
        if(feeding){
            // Limit relative closure. A closing target can require reverse
            // thrust even when the pilot has already stopped in world space.
            // Leave room for the prey to turn across the jaws. Inside the
            // buffer, ease apart even if both hulls have the same speed.
            const spare=gap-45;
            const limit=spare<0?Math.max(-65,spare*3):
                Math.min(spare*3,Math.sqrt(2*s.cap.acceleration*8*spare));
            speed=Math.min(speed,vx*dx+vy*dy+limit);
            return;
        }
        const clearance=Math.max(0,gap-65);
        room=Math.min(room,clearance);
        const safe=Math.sqrt(2*brake*clearance)*.78+vx*dx+vy*dy;
        speed=Math.min(speed,Math.max(0,safe));
    };
    if(!feeding){
        for(const t of w.terrain)if(t.kind==='asteroid'&&(t.hp??1)>0)
            check(t.x,t.y,t.radius,t.vx??0,t.vy??0);
        for(const a of w.ships)if(a!==s&&a.team===s.team&&!a.neutral&&a.parts.length)
            check(a.x,a.y,a.radius,a.vx,a.vy);
    }
    for(const report of contactsForShip(w,s)){
        if(w.time-report.seen>.5||feeding&&(report.neutral||!report.snapshot?.tiles.length))continue;
        const c=predictedContact(report,w.time);
        if(Math.hypot(c.x-s.x,c.y-s.y)>s.radius+c.radius+700)continue;
        if(!c.snapshot?.tiles.length){check(c.x,c.y,c.radius,c.vx,c.vy);continue;}
        const cos=Math.cos(c.bearing),sin=Math.sin(c.bearing);
        for(const t of c.snapshot.tiles)
            check(c.x+t.x*cos-t.y*sin,c.y+t.x*sin+t.y*cos,
                Math.hypot(t.width,t.height)/2,c.vx,c.vy);
    }
    return {speed,room,axis,thrust,brake,nose};
}

// Estimated position of the leading edge at rest, assuming no turn or
// change of cover. This shares the drive's obstacle and power limits.
export function pounceGuide(w:World,s:Ship,side:Ship['boostSide'],back:boolean) {
    const {axis,nose,room,speed,thrust,brake}=approach(w,s,side==='port'?-1:side?1:0,back);
    const along=s.vx*Math.cos(axis)+s.vy*Math.sin(axis);
    const ramp=clamp((speed-along)/Math.max(.01,thrust),0,.8);
    const run=speed*.8-(speed-along)*ramp/2+speed*speed/(2*Math.max(.01,brake));
    return {axis,nose,travel:clamp(run,0,room)};
}

export function pounceForce(w:World,s:Ship,dt:number,left:number):Vec {
    const side=s.boostSide==='port'?-1:s.boostSide==='starboard'?1:0;
    const local=rotate(s.vx,s.vy,-s.angle),back=!!s.driveBurn?.returning;
    const {thrust,brake}=strokeLimits(s);
    if(!thrust)return {x:0,y:0};
    const sign=back?-1:1, along=side?local.y*side:sign*local.x;
    const speed=left<POUNCE_BRAKE?0:approach(w,s,side,back).speed;
    // Resolve one vector against a single budget. Keep braking authority if
    // the pilot bends the stroke or starts with a high sideways drift.
    const push=clamp((speed-along)/dt,-brake,thrust);
    const cross=clamp(-(side?local.x:local.y)/dt,-brake,brake);
    const load=Math.max(1,Math.hypot(push/(push>0?thrust:brake),cross/brake));
    return side?{x:cross/load,y:side*push/load}:{x:sign*push/load,y:cross/load};
}

// A governor on forward thrust only. Never chase a retreating target, cancel
// lateral input or add reverse thrust through a blocked stern.
export function feedingForce(w:World,s:Ship,dt:number,ax:number):number {
    const forward=s.vx*Math.cos(s.angle)+s.vy*Math.sin(s.angle);
    let limit=approach(w,s,0,false,true).speed;
    if(limit>=forward+ax*dt)return ax;
    if(limit<0)limit=Math.max(limit,-approach(w,s,0,true).speed,-s.cap.maxSpeed*.78);
    return Math.min(ax,Math.max(-s.cap.acceleration*12,(limit-forward)/dt));
}
