/** Pilot actions consume simulation ticks. The HUD reads the same gates as issue(). */
import {Blueprint, Part, PilotAbility, Ship, World} from './types';
import {CELL, DT, dist, rotate} from './math';
import {HULLS, WEAPONS, isGuided, isWeapon, weaponDelivery} from './content';
import {contactsForShip} from './observation';
import {winningIntent} from './permissions';
import {systemEnabled} from './components';
import {inMountArc, mountHasLine, mountMuzzle, mountStats} from './fire-control';
import {ACTIVE_WING_LIMIT_PER_TEAM, flightMode, wingRepresentatives} from './carriers';

export interface PilotSkill {
    id:PilotAbility; name:string; key:'1'|'2'; detail:string;
    remaining:number; cooldown:number; blocked?:string; active:boolean; range?:number; speed?:number; spread?:number;
}

type SkillPlan=Pick<PilotSkill,'id'|'name'|'detail'>;

// A fitting selects the controls. Its live hardware still has to do the work.
export function pilotLoadout(b:Blueprint):[SkillPlan,SkillPlan] {
    const hull=HULLS[b.hull],battery=WEAPONS[b.weapon];
    const reinforced=b.armorLayout==='prow'&&(b.armor>=1||(b.armorLayers??1)>1);
    const heavy=hull.nx*(hull.cell??CELL)>=250;
    const sniper=battery.range>=1000&&!battery.guided;
    const drive:SkillPlan=b.utility==='carrier'||heavy||reinforced||sniper?
        {id:'reverse',name:'Crash reverse',detail:'Brake forward motion, then back away for the rest of a 1.5 s burn. Keep aiming. Shift cuts the burn.'}:
        {id:'boost',name:'Drive burst',detail:'Burst forward for 1 second. Hold Shift to cut the burn and brake.'};
    if(b.utility==='carrier')return [drive,{id:'scramble',name:'Scramble',
        detail:'Cycle decks rapidly for 5 seconds. Launches spend reserves and need clear lanes.'}];
    if(battery.guided)return [drive,{id:'salvo',name:'Rocket fan',
        detail:'Launch a spread of interceptable rounds. A fresh track and working radio let them home in.'}];
    if(battery.delivery==='beam'&&!battery.windup)return [drive,{id:'salvo',name:'Pulse fan',
        detail:'Fire three fast energy pulses per clear bow emitter. Close in to land the whole spread.'}];
    return [drive,{id:'salvo',name:'Heavy salvo',
        detail:'Fire a heavy round straight ahead from each powered bow gun. No lock required.'}];
}

const heavySpeed=(speed:number)=>Math.max(1100,speed*1.4);
const salvoSpeed=(stats:ReturnType<typeof mountStats>)=>stats.guided?stats.speed*1.65:
    stats.delivery==='beam'&&!stats.windup?1700:heavySpeed(stats.speed);

const salvoSpread=(stats:ReturnType<typeof mountStats>)=>stats.guided?(stats.pattern?.spacing??.14):
    stats.delivery==='beam'&&!stats.windup ? .083 : 0;

function forwardBank(s:Ship){
    const bank=[];
    const dx=Math.cos(s.angle),dy=Math.sin(s.angle);
    for(const p of s.staticParts?.modules||s.parts){
        if(!p.primary||!isWeapon(p.kind)||weaponDelivery(p.kind)==='contact'||!systemEnabled(p)||
            !p.connected||p.supplied<.03||p.defenseCooling||!inMountArc(s,p,s.angle))continue;
        const stats=mountStats(p);
        // The extra round has its own recharge. A safed mount cannot fire it.
        if(p.cooldown>stats.cooldown/.15+1)continue;
        const range=stats.range*1.8,offset=rotate(p.x,p.y,s.angle);
        const end={x:s.x+offset.x+dx*range,y:s.y+offset.y+dy*range};
        if(!mountHasLine(s,p,end))continue;
        bank.push({p,stats,range,offset,origin:mountMuzzle(s,p,end)});
    }
    return bank;
}

function deckBlock(w:World,s:Ship,decks:Part[]):string|undefined {
    const mode=flightMode(w,s);
    if(mode==='hold'||mode==='recall')return 'Reserve held';
    if(!decks.length)return 'Decks lost';
    if(!decks.some(p=>p.deck!.stock>0))return 'Reserve empty';
    const ready=decks.filter(p=>p.deck!.stock>0&&systemEnabled(p)&&p.connected&&p.supplied>.05);
    if(!ready.length)return 'No deck power';
    const active=wingRepresentatives(w.ships).filter(c=>c.team===s.team);
    if(active.length>=ACTIVE_WING_LIMIT_PER_TEAM||!ready.some(p=>
        active.filter(c=>c.sortie!.carrierRoot===s.root&&c.sortie!.bayId===p.id).length<p.deck!.activeLimit))
        return 'Wing limit reached';
}

export function pilotSkills(w:World,s:Ship):[PilotSkill,PilotSkill] {
    const remaining=(id:PilotAbility)=>Math.max(0,(s.abilityReady?.[id]??0)-w.tick)*DT;
    const blocked=w.ended?'Battle ended':s.neutral||!s.parts.length||s.cap.controlledFraction===0?'No control':undefined;
    const [movement,special]=pilotLoadout(s.initial);
    const drive:PilotSkill={...movement,key:'1',cooldown:8,remaining:remaining(movement.id),
        active:s.cap.acceleration>0&&((movement.id==='reverse'?s.reverseUntil:s.boostUntil)??0)>w.tick,
        blocked:blocked||(s.cap.acceleration<=0?'No powered drive':undefined)};
    if(special.id==='scramble'){
        const decks=(s.staticParts?.modules||s.parts).filter(p=>p.hp>0&&p.kind==='hangar'&&p.deck);
        return [drive,{...special,key:'2',cooldown:18,remaining:remaining('scramble'),
            active:(s.scrambleUntil??0)>w.tick,blocked:blocked||deckBlock(w,s,decks)}];
    }
    const bank=forwardBank(s);
    return [drive,{...special,key:'2',cooldown:10,remaining:remaining('salvo'),
        active:false,speed:bank.length?salvoSpeed(bank[0].stats):undefined,
        spread:bank.length?salvoSpread(bank[0].stats):undefined,
        range:Math.max(0,...bank.map(b=>b.range+b.p.x)),blocked:blocked||(!bank.length?'No forward guns':undefined)}];
}

// A manual pin never silently switches contacts. A cold launch is still legal.
function rocketTrack(w:World,s:Ship){
    if(s.cap.comms<=100)return;
    const pin=winningIntent(w,s,'targeting')?.target;
    const tracks=contactsForShip(w,s).filter(c=>!c.neutral&&c.team!==s.team&&w.time-c.seen<=.5);
    return pin?tracks.find(c=>c.id===pin):tracks.sort((a,b)=>dist(s,a)-dist(s,b))[0];
}

/** Called by issue() only after canonical validation and channel arbitration. */
export function activateAbility(w:World,s:Ship,id:PilotAbility):string|undefined {
    const skill=pilotSkills(w,s).find(a=>a.id===id);
    if(!skill)return 'Not fitted';
    if(skill.blocked)return skill.blocked;
    if(skill.remaining>0)return 'Recharging';
    const ready=s.abilityReady??(s.abilityReady={});
    ready[id]=w.tick+Math.round(skill.cooldown/DT);
    if(id==='boost')s.boostUntil=w.tick+Math.round(1/DT);
    else if(id==='reverse')s.reverseUntil=w.tick+Math.round(1.5/DT);
    else if(id==='scramble')s.scrambleUntil=w.tick+Math.round(5/DT);
    else {
        const combat=s.combat??(s.combat={shots:0,shieldDamage:0,hullDamage:0,ionDrain:0,supportSeconds:0,primaryShots:0,secondaryShots:0});
        const track=isGuided(s.initial.weapon)?rocketTrack(w,s):undefined;
        for(const {p,stats,range,origin,offset:mount} of forwardBank(s)){
            if(!isWeapon(p.kind))continue;
            const speed=salvoSpeed(stats),scale=p.weaponScale||1;
            const pulse=stats.delivery==='beam'&&!stats.windup;
            const spacing=salvoSpread(stats);
            const count=spacing?3:1;
            // One finite discharge per mount. A blocked side lane loses its share.
            // Fan shots retain the fitted damage type and normal interception rules.
            const charge=Math.sqrt(stats.pattern?.count??1);
            const budget=stats.damage*(pulse?5:3)*charge*Math.min(1,p.supplied*2)*p.hp/p.maxHp;
            for(let i=0;i<count;i++){
                const offset=(i-(count-1)/2)*spacing,angle=s.angle+offset;
                const aim={x:s.x+mount.x+Math.cos(angle)*range,y:s.y+mount.y+Math.sin(angle)*range};
                if(offset&&(!inMountArc(s,p,angle)||!mountHasLine(s,p,aim)))continue;
                const muzzle=offset?mountMuzzle(s,p,aim):origin;
                w.projectiles.push({id:++w.nextId,kind:spacing?p.kind:'railgun',salvo:true,
                    team:s.team,source:s.id,...muzzle,px:muzzle.x,py:muzzle.y,
                    vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
                    damage:budget/count,life:range/speed,penetration:stats.penetration,caliber:scale,trail:[],
                    ...(stats.guided?{target:track?.id,guidanceTurn:stats.turnRate,splashScale:Math.sqrt(scale)}:{})});
                combat.shots++;combat.primaryShots++;w.metrics.shots++;
            }
            w.effects.push({kind:'muzzle',...origin,vx:s.vx,vy:s.vy,life:.35,maxLife:.35,
                size:Math.max(22,(s.cellSize||7)*3),team:s.team,angle:s.angle});
            p.lastShot=s.lastFired=combat.lastVolley=w.time;
            // The auxiliary round has its own reload. Recoil can delay a
            // normal shot, but never restarts a full heavy battery cycle.
            const recoil=Math.min(stats.cooldown,skill.cooldown/4)/Math.max(.15,p.supplied);
            p.cooldown=Math.max(p.cooldown,recoil);
        }
    }
}
