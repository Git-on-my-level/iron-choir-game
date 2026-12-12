/** Pilot actions consume simulation ticks. The HUD reads the same gates as issue(). */
import {Blueprint, Part, PilotAbility, Ship, World} from './types';
import {CELL, DT, dist, rotate} from './math';
import {HULLS, WEAPONS, isGuided, isWeapon, weaponDelivery} from './content';
import {contactsForShip} from './observation';
import {winningIntent} from './permissions';
import {systemEnabled} from './components';
import {followVolley,recordWork} from './flight-recorder';
import {fittedMount,rankOf} from './hull-mods';
import {inMountArc, mountHasLine, mountMuzzle, mountStats} from './fire-control';
import {ACTIVE_WING_LIMIT_PER_TEAM, flightMode, linkedWing, wingRepresentatives} from './carriers';

export interface PilotSkill {
    id:PilotAbility; name:string; key:'1'|'2'; detail:string;
    remaining:number; cooldown:number; blocked?:string; active:boolean; range?:number; speed?:number; spread?:number;
    mounts?:number;
}

type SkillPlan=Pick<PilotSkill,'id'|'name'|'detail'>;

// A fitting selects the controls. Its live hardware still has to do the work.
export function pilotLoadout(b:Blueprint):[SkillPlan,SkillPlan] {
    const hull=HULLS[b.hull],battery=WEAPONS[b.weapon];
    const reinforced=b.armorLayout==='prow'&&(b.armor>=1||(b.armorLayers??1)>1);
    const length=hull.nx*(hull.cell??CELL);
    const heavy=length>=250||length>=175&&b.armor>=1;
    const sniper=battery.range>=1000&&!battery.guided;
    const drive:SkillPlan=b.utility==='carrier'||heavy||reinforced||sniper?
        {id:'reverse',name:'Crash reverse',detail:'Brake forward motion, then back away for the rest of a 1.5 s burn. Keep aiming. Shift cuts the burn.'}:
        {id:'boost',name:'Drive burst',detail:'Burst forward for 1 second. Hold Q or E when you press 1 to dodge sideways instead. Shift cuts the burn.'};
    if(b.utility==='carrier')return [drive,{id:'scramble',name:'Scramble',
        detail:'For 5 seconds, launch reserves rapidly and let attacking craft reload at 4× speed. Works with a full wing. Keep the deck powered.'}];
    if(battery.delivery==='contact')return [drive,{id:'barrage',name:'Feeding frenzy',
        detail:'Cycle mandibles at 3× speed for 4 seconds. Stay in contact range. A bite cannot cross a gap.'}];
    if(b.batteryLayout==='broadside'||b.batteryLayout==='distributed')return [drive,{id:'barrage',name:'Rolling barrage',
        detail:'Cycle the main guns at 3× speed for 4 seconds. Turn a loaded bank toward the target. Guns still need a clear shot.'}];
    if(battery.guided)return [drive,{id:'salvo',name:'Rocket fan',
        detail:'Launch a spread of interceptable rounds. A fresh track and working radio let them home in.'}];
    if(battery.delivery==='beam'&&battery.windup)return [drive,{id:'salvo',name:'Snap lance',
        detail:'Fire down the bow without waiting for a lock. Line up a clear shot first. The beams cannot bend.'}];
    if(battery.delivery==='beam'&&!battery.windup)return [drive,{id:'salvo',name:'Pulse fan',
        detail:'Fire three fast energy pulses per clear bow emitter. Close in to land the whole spread.'}];
    if(battery.pattern)return [drive,{id:'salvo',name:'Scatter burst',
        detail:'Throw a tight fan of heavy darts. Catch a crossing ship at close range.'}];
    if(battery.damageType==='energy')return [drive,{id:'salvo',name:'Shield breaker',
        detail:'Fire a fast line of energy bolts. Aim at a fresh shield arc to open a gap for the gunners.'}];
    if(battery.splash)return [drive,{id:'salvo',name:'Blast salvo',
        detail:'Send explosive rounds straight ahead. Aim for clustered targets. Interceptors can stop them.'}];
    return [drive,{id:'salvo',name:'Heavy salvo',
        detail:'Fire a heavy round straight ahead from each powered bow gun. No lock required.'}];
}

// Tenths of a second are exact multiples of three simulation ticks.
function specialSeconds(id:PilotAbility,rank:number):number {
    const base=id==='scramble'?18:id==='barrage'?13:10;
    return Math.round(base*(rank===2?65:rank===1?80:100)/10)/10;
}

/** Fitting preview assumes an intact, powered communications controller. */
export function specialCooldown(b:Blueprint):number {
    return specialSeconds(pilotLoadout(b)[1].id,rankOf(b,'relay'));
}

const heavySpeed=(speed:number)=>Math.max(1100,speed*1.4);
const salvoSpeed=(stats:ReturnType<typeof mountStats>)=>stats.guided?stats.speed*1.65:
    stats.delivery==='beam'?stats.windup?stats.range*1.8/DT:1700:heavySpeed(stats.speed);

const salvoSpread=(stats:ReturnType<typeof mountStats>)=>stats.guided?(stats.pattern?.spacing??.14):
    stats.delivery==='beam'&&!stats.windup ? .083 : stats.pattern?.spacing??0;

function liveMount(s:Ship,p:Part){
    return fittedMount(s.initial,p)&&isWeapon(p.kind)&&systemEnabled(p)&&p.connected&&p.supplied>=.03&&!p.defenseCooling;
}
function forwardBank(s:Ship){
    const bank=[];
    const dx=Math.cos(s.angle),dy=Math.sin(s.angle);
    for(const p of s.staticParts?.modules||s.parts){
        if(!liveMount(s,p)||weaponDelivery(p.kind)==='contact'||!inMountArc(s,p,s.angle))continue;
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
    const active=wingRepresentatives(w.ships).filter(c=>c.team===s.team);
    if(active.some(c=>linkedWing(s,c)))return;
    if(!decks.some(p=>p.deck!.stock>0))return 'Reserve empty';
    const ready=decks.filter(p=>p.deck!.stock>0&&systemEnabled(p)&&p.connected&&p.supplied>.05);
    if(!ready.length)return 'No deck power';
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
    // Sample this body's powered controller at activation. A split cannot reset an
    // existing deadline or grant the next accelerated recharge to a radio-less fragment.
    const relay=rankOf(s.initial,'relay');
    const powered=relay&&s.cap.comms>100&&(s.staticParts?.modules??s.parts).some(p=>
        p.kind==='comms'&&systemEnabled(p)&&p.connected&&p.supplied>.05);
    const cooldown=specialSeconds(special.id,powered?relay:0);
    if(special.id==='scramble'){
        const decks=(s.staticParts?.modules||s.parts).filter(p=>p.hp>0&&p.kind==='hangar'&&p.deck);
        return [drive,{...special,key:'2',cooldown,remaining:remaining('scramble'),
            active:(s.scrambleUntil??0)>w.tick,blocked:blocked||deckBlock(w,s,decks)}];
    }
    if(special.id==='barrage'){
        const mounts=(s.staticParts?.modules??s.parts).filter(p=>liveMount(s,p)).length;
        return [drive,{...special,key:'2',cooldown,remaining:remaining('barrage'),mounts,
            active:(s.barrageUntil??0)>w.tick,blocked:blocked||(!mounts?'No powered mounts':undefined)}];
    }
    const bank=forwardBank(s);
    return [drive,{...special,key:'2',cooldown,remaining:remaining('salvo'),
        active:false,mounts:bank.length,speed:bank.length?salvoSpeed(bank[0].stats):undefined,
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
export function activateAbility(w:World,s:Ship,id:PilotAbility,side?:Ship['boostSide']):string|undefined {
    const skill=pilotSkills(w,s).find(a=>a.id===id);
    if(!skill)return 'Not fitted';
    if(skill.blocked)return skill.blocked;
    if(skill.remaining>0)return 'Recharging';
    const ready=s.abilityReady??(s.abilityReady={});
    if(skill.key==='2'&&skill.cooldown<specialSeconds(id,0))recordWork(w,s,'relay',1);
    ready[id]=w.tick+Math.round(skill.cooldown/DT);
    if(id==='boost'){
        s.boostSide=side;
        s.boostUntil=w.tick+Math.round((side?.8:1)/DT);
    }
    else if(id==='reverse')s.reverseUntil=w.tick+Math.round(1.5/DT);
    else if(id==='scramble')s.scrambleUntil=w.tick+Math.round(5/DT);
    else if(id==='barrage')s.barrageUntil=w.tick+Math.round(4/DT);
    else {
        const combat=s.combat??(s.combat={shots:0,shieldDamage:0,hullDamage:0,ionDrain:0,supportSeconds:0,primaryShots:0,secondaryShots:0});
        const track=isGuided(s.initial.weapon)?rocketTrack(w,s):undefined;
        const first=w.projectiles.length;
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
                w.projectiles.push({id:++w.nextId,kind:p.kind,salvo:true,
                    ...(p.pairedMount==='main'?{bank:'extra' as const}:{}),
                    team:s.team,source:s.id,...muzzle,px:muzzle.x,py:muzzle.y,
                    vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
                    damage:budget/count,life:range/speed,penetration:stats.penetration,caliber:scale,trail:[],
                    ...(stats.splash?{splashScale:Math.sqrt(scale)}:{}),
                    ...(stats.guided?{target:track?.id,guidanceTurn:stats.turnRate}:{})});
                combat.shots++;combat.primaryShots++;w.metrics.shots++;
            }
            w.effects.push({kind:'muzzle',...origin,vx:s.vx,vy:s.vy,life:.35,maxLife:.35,
                size:Math.max(22,(s.cellSize||7)*3),team:s.team,angle:s.angle});
            p.lastShot=s.lastFired=combat.lastVolley=w.time;
            // The auxiliary round has its own reload. Recoil can delay a
            // normal shot, but never restarts a full heavy battery cycle.
            const recoil=Math.min(stats.cooldown,specialSeconds('salvo',0)/4)/Math.max(.15,p.supplied);
            p.cooldown=Math.max(p.cooldown,recoil);
        }
        followVolley(w,s,skill.name,first);
    }
}
