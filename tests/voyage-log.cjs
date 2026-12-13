'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-log');
const {VoyageLog}=require('../dist/modules/web/voyage-log');
const {freshProfile,startRun,command,readRun,sail,receipt}=require('../dist/modules/core/voyage');
const {damagePart}=require('../dist/modules/core/ships');
const {issue}=require('../dist/modules/core/permissions');
const {pilotLoadout}=require('../dist/modules/core/abilities');
const {step,traceShot}=require('../dist/modules/core/simulation');
const {applyCondition,conditionAt}=require('../dist/modules/core/voyage-conditions');
const {WEAPONS}=require('../dist/modules/core/content');

class Memory {
    values=new Map();
    writes=0;
    getItem(key){
        if(this.denied)throw Error('Blocked');
        return this.values.get(key)??null;
    }
    setItem(key,value){
        assert(key.startsWith('iron-choir.voyage-log.v1.'));
        if(this.full)throw Error('Full');
        this.values.set(key,value);
        this.writes++;
    }
}
function fixture(id='watch'){
    let p=startRun(freshProfile(),id,2802611126,true);
    p=command(p,p.last,{type:'launch',formation:'spear',fork:0});
    const t=p.runs[p.last],d=sail(readRun(p,p.last)),w=d.world,s=w.ships.find(x=>x.id===d.roots[0]);
    return {t,d,w,s};
}
const battles=log=>JSON.parse(log.export()).battles;
function tick(w,n){w.tick=n;w.time=n/30;}

test('Admiral deployment, ordered movement, physical state and charted clearances survive a reload',()=>{
    const {t,d,w,s}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    const selected=new Set([s.id]),rng=w.rng;
    log.start(d,t,selected);
    assert.equal(w.rng,rng);
    assert.equal(log.latest(),undefined);
    const first=battles(log)[0];
    assert.deepEqual(first.ticket,t);
    assert.equal(first.worldSeed,w.seed);
    assert.equal(first.build.version,'development');
    assert.equal(first.fleet.length,d.roots.length);
    assert.equal(first.commands.length,0);
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'move',point:{x:210,y:20}}}).ok);
    step(w);
    tick(w,30);
    log.step(d,selected);
    const sample=battles(log)[0].samples[1].ships[0];
    assert.equal(sample.selected,true);
    assert.equal(sample.mission.kind,'move');
    assert.equal(sample.owner,'player');
    assert.equal(sample.requested,'move');
    assert.equal(sample.role,'ordered');
    assert(Number.isFinite(sample.stormClearance)&&Number.isFinite(sample.rock.clearance));
    const rock=w.terrain.find(r=>r.id===sample.rock.id);
    assert(Math.abs(sample.rock.clearance-(Math.hypot(s.x-rock.x,s.y-rock.y)-s.radius-rock.radius))<.01);
    assert.equal(mem.writes,1);
    tick(w,300);log.step(d);
    assert.equal(mem.writes,2);
    assert.deepEqual(battles(new VoyageLog(mem)),battles(log));
});

test('Private playtest journals retain remix, contract, veteran, recovery and cleared pursuit',()=>{
    const {contractOffers}=require('../dist/modules/core/voyage-contracts');
    const {starters}=require('../dist/modules/core/voyage-fits');
    const {storyChoices}=require('../dist/modules/core/voyage-stories');
    const contract=contractOffers(starters.find(s=>s.id==='tern'),42)[0].id;
    let p=startRun(freshProfile(),'tern',42,true,2,{remix:true,veteran:true,contract});
    const act=a=>{p=command(p,'pilot',a);};
    const launch={type:'launch',fork:0,formation:'spear'};
    act(launch);
    act({type:'result',ticks:300,plates:[96],cause:'clear',recovery:'Tern',hunterDown:true});
    act({type:'story',id:storyChoices(readRun(p,'pilot')).find(c=>!c.disabled).id});
    act({type:'draft',id:'scrap'});act(launch);
    const ticket=p.runs.pilot,d=sail(readRun(p,'pilot')),log=new VoyageLog(new Memory());
    log.start(d,{...ticket,notes:'PRIVATE',orders:ticket.orders.map(a=>({...a,comment:'PRIVATE'}))});
    assert.deepEqual(battles(log)[0].ticket,ticket);
    assert(!log.export().includes('PRIVATE'));
});

test('Only accepted player inputs are recorded. Held direct controls fold by input despite turning',()=>{
    const {t,d,w,s}=fixture('tern'),log=new VoyageLog(new Memory());
    t.private='PRIVATE';t.orders[0].note='PRIVATE';
    log.start(d,t);
    t.orders[0].fork=1;
    assert(!issue(w,'player',{type:'manual',ships:['PRIVATE']}).ok);
    const ability=pilotLoadout(s.initial)[0].id;
    assert(issue(w,'player',{type:'ability',ability,ships:[s.id]}).ok);
    for(let i=0;i<5;i++){
        assert(issue(w,'player',{type:'manual',ships:[s.id,'PRIVATE'],note:'PRIVATE',
            manual:{turn:i<3?1:0,heading:i/10,throttle:1,strafe:0}}).ok);
        tick(w,i+1);log.step(d);
    }
    assert(!log.export().includes('PRIVATE'));
    const b=battles(log)[0];
    assert.equal(b.ticket.orders[0].fork,0);
    assert.deepEqual(b.commands.map(c=>[c.tick,c.throughTick,c.order.ability]),[[0,undefined,ability],[0,2,undefined],[3,4,undefined]]);
    assert.equal(b.commands[1].order.manual.turn,1);
    assert.equal(b.commands[2].order.manual.turn,0);
    assert.equal(w.commandLog.at(-1).order.note,'PRIVATE');
});

test('Glass Sea starting facings are snapshots, not combat breaks. A beam can drop and recover one face between samples',()=>{
    const {d,t,w,s}=fixture('tern'),mem=new Memory(),log=new VoyageLog(mem);
    const fork=conditionAt(42,4,0).id==='ends'?0:1;
    applyCondition(w,d.site,42,4,fork);
    w.terrain=[];
    log.start(d,t);
    const first=battles(log)[0],ship=first.samples[0].ships[0];
    assert.equal(first.fleet[0].defense,'shield');
    assert.deepEqual(first.shieldEvents,[]);
    for(let i=0;i<4;i++){
        assert(ship.shieldMax[i]>0);
        assert(Math.abs(ship.shields[i]/ship.shieldMax[i]-(i%2?1:.25))<.001);
    }
    // Trace a real shot into starboard, from outside the shield radius.
    const angle=s.angle+Math.PI/2,distance=s.cap.shieldRadius+50;
    const start={x:s.x+Math.cos(angle)*distance,y:s.y+Math.sin(angle)*distance};
    const hit=mj=>assert(traceShot(w,{kind:'beam',source:'incoming',team:1,damage:mj/WEAPONS.beam.shieldFactor,
        vx:0,vy:0,penetration:0},start,{x:s.x,y:s.y}));
    tick(w,1);hit(s.shields[1]*.61);log.step(d);
    tick(w,2);hit(s.shields[1]);log.step(d);log.step(d);
    assert(s.shields[1]<=.1);
    const combined=s.shields.reduce((sum,n)=>sum+n,0);
    step(w);log.step(d);
    assert(s.shields[1]>.1);
    log.flush();
    const saved=battles(new VoyageLog(mem))[0];
    assert.equal(saved.samples.length,1);
    assert.deepEqual(saved.samples[0].ships[0].shields,ship.shields);
    assert.deepEqual(saved.shieldEvents.map(e=>[e.tick,e.sector,e.kind,e.hit]),
        [[1,1,'low',true],[2,1,'break',true],[3,1,'restored',false]]);
    const drop=saved.shieldEvents[1];
    assert.equal(drop.root,s.root);assert.equal(drop.id,s.id);
    assert.equal(drop.maxBefore,ship.shieldMax[1]);
    assert(Math.abs(drop.total-combined)<.01&&drop.total>0&&drop.total<drop.totalMax);
    assert.equal(drop.totalBefore,saved.shieldEvents[0].total);
    assert.equal(drop.totalMaxBefore,drop.totalMax);
    assert(drop.before>0&&drop.charge===0);
    assert.deepEqual(saved.incidents,[]);
});

test('No break is invented for a missing face, new hardware, replacement section or legacy battle',()=>{
    const {d,t,w,s}=fixture('tern'),mem=new Memory(),log=new VoyageLog(mem);
    s.shields.fill(0);s.cap.shieldMax.fill(0);
    log.start(d,t);
    tick(w,1);log.step(d);
    s.cap.shieldMax[0]=100;s.shields[0]=100;
    tick(w,2);log.step(d);
    s.shields[0]=40;tick(w,3);log.step(d);
    s.shields[0]=.1;tick(w,4);log.step(d);
    s.cap.shieldMax[0]=s.shields[0]=0;tick(w,5);log.step(d);
    s.cap.shieldMax[0]=100;s.shields[0]=100;tick(w,6);log.step(d);
    const piece=structuredClone(s);
    piece.id=s.root+'-f1';piece.shields[0]=0;
    w.ships=[piece];tick(w,7);log.step(d);
    tick(w,30);log.step(d);log.stop();
    const b=battles(log)[0];
    assert.deepEqual(b.samples[0].ships[0].shieldMax,[0,0,0,0]);
    assert.deepEqual(b.shieldEvents.map(e=>[e.tick,e.kind,e.hit]),[[3,'low',false],[4,'break',false],[5,'offline',false]]);
    assert.equal(b.samples.at(-1).ships[0].id,piece.id);
    delete b.shieldEvents;
    for(const sample of b.samples)for(const ship of sample.ships){delete ship.shields;delete ship.shieldMax;}
    for(const ship of b.fleet)delete ship.defense;
    mem.values.set('iron-choir.voyage-log.v1.0',JSON.stringify(b));
    assert.deepEqual(battles(new VoyageLog(mem)),[b]);
});

test('Sustained crossing chatter has a bounded tail and cannot crowd out the deployment',()=>{
    const {d,t,w,s}=fixture('tern'),log=new VoyageLog(new Memory());
    log.start(d,t);
    for(let n=1;n<=600;n++){
        tick(w,n);s.shields[0]=n%2?0:s.cap.shieldMax[0];log.step(d);
    }
    const b=battles(log)[0];
    assert(b.truncated);assert(b.shieldEvents.length<=256);
    assert.equal(b.shieldEvents.at(-1).tick,600);
    assert.equal(b.samples[0].tick,0);
    assert(JSON.stringify(b).length<=220000);
});

test('A continuing rock burst is counted once, followed by its distinct damage chain and terminal sample',()=>{
    const {t,d,w,s}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    log.start(d,t);
    const part=s.parts.find(p=>p.kind==='engine');
    for(const [n,kind] of [[830,'rock'],[831,'rock'],[832,'fire'],[837,'rock']]){
        tick(w,n);
        damagePart(w,s,part,1,undefined,kind);
        log.step(d);
    }
    tick(w,838);w.ended=true;w.winner=1;
    const result=receipt(d);
    log.step(d);log.finish(d,result);log.finish(d,result);
    const env=JSON.parse(log.latest()),b=env.battles[0];
    assert.equal(env.kind,'iron-choir-voyage-log');
    assert.equal(env.tickRate,30);
    assert.equal(b.samples.at(-1).tick,838);
    assert.deepEqual(b.incidents.map(r=>[r.tick,r.kind,r.damage]),[[831,'rock',2],[832,'fire',1],[837,'rock',1]]);
    assert.deepEqual(b.result,result);
    assert.equal(log.count,1);
    assert.deepEqual(battles(new VoyageLog(mem)),[b]);
});

test('The first damaging pair records pre-impulse speed and closure only where observable, outside the profile',()=>{
    const {resolveImpact}=require('../dist/modules/core/collisions');
    const {finalIncidents}=require('../dist/modules/core/flight-recorder');
    for(const visibility of ['open','sensors']){
        const {t,d,w,s}=fixture('tern'),log=new VoyageLog(new Memory());
        w.visibility=visibility;
        const other=w.ships.find(body=>body.team===1);
        Object.assign(s,{x:0,y:0,vx:80,vy:60,angle:0,omega:0});
        Object.assign(other,{x:100,y:0,vx:-10,vy:0,angle:0,omega:0});
        log.start(d,t);
        tick(w,1);
        resolveImpact(w,s,other,{normal:{x:1,y:0},point:{x:40,y:0},depth:1},()=>undefined);
        log.step(d);
        const first=battles(log)[0].incidents[0];
        assert.equal(first.kind,'impact');
        assert.deepEqual(first.contact,{tick:1,id:s.id,speed:100,...(visibility==='open'?{other:other.id,closure:90}:{})});
        assert(!('contact' in finalIncidents(w,s.root)[0]));
        tick(w,2);
        damagePart(w,s,s.parts.find(p=>p.hp>0),1,undefined,'impact');
        log.step(d);
        const burst=battles(log)[0].incidents[0];
        assert.equal(burst.tick,2);
        assert.deepEqual(burst.contact,first.contact);
    }
});

test('An interrupted battle checkpoints the burst window without reporting a result',()=>{
    const {d,t,w,s}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    log.start(d,t);
    const part=s.parts.find(p=>p.kind==='engine');
    for(const [n,kinds] of [[1,['rock','fire','rock']],[2,['rock']],[16,['rock']],[17,['rock']]]){
        tick(w,n);
        for(const kind of kinds)damagePart(w,s,part,1,undefined,kind);
        log.step(d);
    }
    log.stop();
    tick(w,300);log.step(d);
    assert.equal(log.latest(),undefined);
    const b=battles(new VoyageLog(mem))[0];
    assert.equal(b.result,undefined);
    assert.deepEqual(b.incidents.map(r=>[r.firstTick,r.tick,r.kind,r.damage]),
        [[1,1,'rock',1],[1,1,'fire',1],[1,16,'rock',3],[17,17,'rock',1]]);
});

test('Export, page hide and exit each drain accepted paused orders once without advancing time',()=>{
    const {d,t,w,s}=fixture('tern'),mem=new Memory(),log=new VoyageLog(mem);
    w.paused=true;
    log.start(d,t);
    const move=x=>assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'move',point:{x,y:0}},note:'PRIVATE'}).ok);
    const read=other=>battles(other)[0].commands.map(c=>[c.tick,c.order.mission.point.x]);
    move(10);
    assert.deepEqual(read(log),[[0,10]]);
    assert.deepEqual(read(log),[[0,10]]);
    assert(!issue(w,'player',{type:'mission',ships:['UNKNOWN'],mission:{kind:'hold'}}).ok);
    move(20);log.flush();log.flush();
    assert.deepEqual(read(new VoyageLog(mem)),[[0,10],[0,20]]);
    move(30);log.stop();
    assert.deepEqual(read(new VoyageLog(mem)),[[0,10],[0,20],[0,30]]);
    assert(!log.export().includes('PRIVATE'));
    assert.equal(w.tick,0);
});

test('Leaving the tab saves recent movement without ending or interrupting the battle',()=>{
    const {d,t,w}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    log.start(d,t);
    tick(w,30);log.step(d);log.flush();
    const saved=battles(new VoyageLog(mem))[0];
    assert.equal(saved.samples.at(-1).tick,30);
    assert.equal(saved.result,undefined);
    tick(w,60);log.step(d);log.stop();
    assert.equal(battles(new VoyageLog(mem))[0].samples.at(-1).tick,60);
});

test('Opting out stops the current log, survives reload and leaves existing slots and the profile alone',()=>{
    const {t,d,w}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    mem.values.set('iron-choir.profile.v1','PRIVATE');
    log.start(d,t);
    const before=log.export();
    log.setEnabled(false);
    tick(w,300);log.step(d);
    log.setEnabled(true);
    w.ended=true;w.winner=0;log.finish(d,receipt(d));
    assert.equal(log.latest(),undefined);
    log.setEnabled(false);
    const next=new VoyageLog(mem);
    assert.equal(next.enabled,false);
    next.start(d,t);
    assert.equal(next.export(),before);
    assert.equal(mem.values.get('iron-choir.profile.v1'),'PRIVATE');
});

test('Quota, blocked reads, damaged slots and stale writers keep a session export with no blind overwrite',()=>{
    const {d,t}=fixture();
    for(const error of ['denied','full','damaged','stale']){
        const mem=new Memory();
        if(error==='damaged')mem.values.set('iron-choir.voyage-log.v1.0','{');
        if(error==='denied'||error==='full')mem[error]=true;
        const log=new VoyageLog(mem);
        if(error==='stale')new VoyageLog(mem).start(d,t);
        const before=[...mem.values];
        log.start(d,t);
        assert(log.temporary);assert.equal(battles(log).length,1);
        assert.deepEqual([...mem.values],before);
    }
});

test('Six bounded slots keep the opening and latest approach on an untimed encounter',()=>{
    const {d,t,w}=fixture(),mem=new Memory(),log=new VoyageLog(mem);
    for(let i=0;i<8;i++)log.start(d,{...t,seed:i});
    for(let n=1;n<=250;n++){tick(w,n*30);log.step(d);}
    assert.deepEqual(battles(log).map(b=>b.ticket.seed),[2,3,4,5,6,7]);
    const b=battles(log).at(-1);
    assert.equal(b.truncated,true);
    assert.equal(b.samples[0].tick,0);assert.equal(b.samples.at(-1).tick,7500);
    assert.equal(mem.values.size,6);
    assert([...mem.values.values()].every(raw=>raw.length<=220000));
    assert.equal(new VoyageLog(mem).count,6);
});
done();
