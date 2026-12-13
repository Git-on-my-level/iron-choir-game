import {systemEnabled} from '../core/components';
import {firstRockHit} from '../core/asteroids';
import {inMountArc,mountStats,contactSurface,predictedContact,mountHasLine} from '../core/fire-control';
import {fittedMount} from '../core/hull-mods';
import {rotate} from '../core/math';
import type {Ship,Contact,World} from '../core/types';
import {shieldReadout,fittedFaces} from './voyage-shields';

// Compare the two banks even mid-turn. The arc describes the reported center,
// not an intercept, a clear line through cover or a promise of automatic fire.
export function bankReadout(s:Ship,track?:Contact) {
    const faces=shieldReadout(s,fittedFaces(s)).faces;
    const port={loaded:0,live:0,arc:false,reach:false},starboard={...port};
    for(const p of s.staticParts?.modules??s.parts){
        if(!fittedMount(s.initial,p)||!systemEnabled(p)||!p.connected||p.supplied<.03||p.defenseCooling)continue;
        const side=Math.sin(p.mountHeading??0);
        if(Math.abs(side)<.5)continue;
        const bank=side<0?port:starboard;
        bank.live++;
        if(p.cooldown<=0)bank.loaded++;
        if(!track)continue;
        const offset=rotate(p.x,p.y,s.angle);
        const dx=track.x-s.x-offset.x,dy=track.y-s.y-offset.y;
        if(!inMountArc(s,p,Math.atan2(dy,dx)))continue;
        bank.arc=true;
        if(Math.hypot(dx,dy)<=mountStats(p).range)bank.reach=true;
    }
    const label=(bank:typeof port,index:number)=>{
        const face=faces[index];
        return (bank.reach?'▶ ':'')+face.name+' '+(bank.live?bank.loaded+' loaded':'offline')+
            (face.state==='none'?'':' · '+face.label+' shield');
    };
    const bearing=!track||!port.live&&!starboard.live?undefined:
        port.reach?'Port in arc':starboard.reach?'Starboard in arc':
        port.arc||starboard.arc?'Out of range':'Turn side-on';
    return {line:label(port,3)+'  /  '+label(starboard,1),bearing};
}

// The figure is the extra distance to close from a working claw, not
// center-to-center range. Cooldown stays separate from physical reach.
export function jawReadout(w:World,s:Ship,report:Contact):string|undefined {
    if(w.time-report.seen>.5||!report.snapshot?.tiles.length)return;
    const c=predictedContact(report,w.time);
    let gap=Infinity,live=false,aimed=false,covered=false;
    for(const p of s.staticParts?.modules??s.parts){
        if(p.kind!=='claw'||!systemEnabled(p)||!p.connected||p.supplied<.03)continue;
        live=true;
        const offset=rotate(p.x,p.y,s.angle),pos={x:s.x+offset.x,y:s.y+offset.y};
        const face=contactSurface(pos,c);
        if(!inMountArc(s,p,Math.atan2(face.y-pos.y,face.x-pos.x)))continue;
        aimed=true;
        const extra=Math.hypot(face.x-pos.x,face.y-pos.y)-mountStats(p).range;
        if(extra>0){gap=Math.min(gap,extra);continue;}
        if(!mountHasLine(s,p,face)||firstRockHit(w,pos,face)){covered=true;continue;}
        return 'Bite range';
    }
    if(!live)return;
    if(!aimed)return 'Turn toward prey';
    if(covered)return 'Bite blocked';
    if(Number.isFinite(gap))return 'Close '+Math.ceil(gap/5)*5+' m';
}
