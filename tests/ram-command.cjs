'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('ram-command');
const {createWorld,step,planCaptain}=require('../dist/modules/core/simulation');
const {blueprint}=require('../dist/modules/core/content');
const {issue,winningIntent,createActor}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
const duel=()=>createWorld({mode:'duel',seed:42,visibility:'open'});
function orderRam(w,target,actor='player'){
    return issue(w,actor,{type:'mission',ships:['b1'],mission:{kind:'ram',target}});
}
const {observe}=require('../dist/modules/core/observation');
const measurements={};

test('Ram requires a fresh hostile report before replacing movement',()=>{
    const w=duel(),s=w.ships[0],report=w.contacts[0].get('r1');
    assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind:'hold'}}).ok);
    for(const id of [undefined,'b1','unreported'])assert(!orderRam(w,id).ok);
    for(const patch of [{seen:-3},{neutral:true},{team:0}]){
        w.contacts[0].set('r1',{...report,...patch});
        assert(!orderRam(w,'r1').ok);
    }
    assert.equal(winningIntent(w,s,'movement').mission.kind,'hold');
    assert.equal(w.commandLog.length,1);
});

test('Scoped orders follow a friendly radio report and lose it beyond transmitter range',()=>{
    const fleet=count=>[{blueprint:blueprint('cormorant'),count}];
    const w=createWorld({mode:'custom',seed:42,blue:fleet(2),red:fleet(1),visibility:'sensors'});
    const [ship,ally]=w.ships,report=w.contacts[0].get('r1');
    assert(report && ship.cap.comms>100 && ally.cap.comms>100);
    createActor(w,'player',{id:'wing',name:'Wing',scope:[ship.id],observe:'scope',channels:['movement','targeting'],
        priority:50,expires:60,enabled:true,kind:'external',canDelegate:false});
    w.localContacts.set(ship.id,[]);
    w.localContacts.set(ally.id,[report]);
    const target=()=>issue(w,'wing',{type:'target',ships:[ship.id],target:'r1'});
    for(const linked of [false,true,false]){
        ally.x=ship.x+(linked?80:ship.cap.comms+500);
        ally.y=ship.y;
        w.contactCache.clear();
        assert.equal(observe(w,'wing').contacts.some(c=>c.id==='r1'),linked);
        assert.equal(orderRam(w,'r1','wing').ok,linked);
        assert.equal(target().ok,linked);
    }
});

test('Movement locks to the chosen report while fire and power retain separate owners',()=>{
    const fleet=count=>[{blueprint:blueprint('cormorant'),count}];
    const w=createWorld({mode:'custom',seed:42,blue:fleet(1),red:fleet(2),visibility:'open'}),s=w.ships[0];
    for(const channel of ['movement','targeting'])createActor(w,'player',{
        id:channel,name:channel,scope:['b1'],observe:'scope',channels:[channel],
        priority:50,expires:60,enabled:true,kind:'external',canDelegate:false
    });
    assert(!orderRam(w,'r2','targeting').ok);
    const reports=w.localContacts.get(s.id);
    w.localContacts.set(s.id,reports.filter(c=>c.id!=='r2'));
    // In open play everyone still gets the published report.
    assert(observe(w,'movement').contacts.some(c=>c.id==='r2'));
    assert(orderRam(w,'r2','movement').ok);
    w.localContacts.set(s.id,reports);
    assert(issue(w,'targeting',{type:'target',ships:[s.id],target:'r1'}).ok);
    assert(issue(w,'player',{type:'power',ships:[s.id],power:{engines:.5,weapons:.25,shields:.25}}).ok);
    assert(orderRam(w,'r2','movement').ok);
    planCaptain(w,s);
    assert.equal(s.aim,'r1');
    assert.equal(s.power.weapons,.25);
    assert(s.desiredVelocity.y>0);
    const course={...s.desiredVelocity};
    const lock=w.contacts[0].get('r2');
    w.contacts[0].delete('r2'); // Live hull and another observed enemy still exist.
    planCaptain(w,s);
    assert.deepEqual(s.desiredVelocity,{x:0,y:0});
    assert.match(s.trace,/contact lost/i);
    assert.equal(s.currentMission.target,'r2');
    assert.equal(s.aim,'r1');
    w.contacts[0].set('r2',lock);
    planCaptain(w,s);
    assert.deepEqual(s.desiredVelocity,course);
    assert(issue(w,'movement',{type:'release',ships:[s.id],channels:['movement']}).ok);
    planCaptain(w,s);
    assert.notEqual(s.currentMission.kind,'ram');
    assert.equal(s.activeBy.targeting,'targeting');
    assert.equal(s.activeBy.power,'player');
});

test('The original comparison lab issues its station lock after sensors initialize',()=>{
    const w=createWorld({mode:'ramming',seed:42});
    assert.equal(w.metrics.rejected,0);
    const attackers=w.ships.filter(s=>s.team===0);
    assert.equal(attackers.length,12);
    for(const s of attackers)assert.deepEqual(winningIntent(w,s,'movement').mission,{kind:'ram',target:'r1'});
});

test('Armed stock Duel makes physical contact on Ram and holds range on Engage',()=>{
    function run(kind){
        const w=duel(),[s,enemy]=w.ships;
        assert(s.cap.armed>0&&enemy.cap.armed>0);
        assert(issue(w,'player',{type:'mission',ships:[s.id],mission:{kind,target:enemy.id}}).ok);
        let contactTick;
        while(w.tick<150&&!w.ended){
            step(w,1);
            if(w.metrics.collisionDamage>0&&contactTick===undefined)contactTick=w.tick;
        }
        assertWorld(w);
        return {tick:w.tick,contactTick,damage:w.metrics.collisionDamage,shots:w.metrics.shots,partsLost:w.metrics.partsLost};
    }
    measurements.ram=run('ram');
    measurements.engage=run('engage');
    assert.deepEqual(run('ram'),measurements.ram);
    assert.equal(measurements.ram.tick,150);
    assert.equal(measurements.engage.tick,150);
    assert(measurements.ram.contactTick>1&&measurements.ram.damage>0&&measurements.ram.partsLost>0);
    assert.equal(measurements.engage.damage,0);
    assert(measurements.engage.shots>0);
});
done(measurements);
