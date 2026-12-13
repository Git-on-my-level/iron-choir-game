'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('pilot-drives');
const {pilotLoadout,pilotSkills,BREACH_BRAKE_TICKS}=require('../dist/modules/core/abilities');
const {createWorld,step,disableSubsystem}=require('../dist/modules/core/simulation');
const {issue,createActor}=require('../dist/modules/core/permissions');
const {assertWorld}=require('../dist/modules/core/invariants');
const {normAngle,DT}=require('../dist/modules/core/math');
const {blueprint}=require('../dist/modules/core/content');
const {starters,upgrades,fit,previewFit}=require('../dist/modules/core/voyage-fits');
const pilots=Object.fromEntries(starters.filter(s=>s.mode==='pilot').map(s=>[s.id,s.fleet[0]]));
const measures={seed:42};

function flight(fit){
    const b=typeof fit==='string'?pilots[fit]:fit;
    const w=createWorld({mode:'custom',visibility:'open',seed:measures.seed,
        blue:[{blueprint:b,count:1}],red:[{blueprint:pilots.tern,count:1}]});
    const [s,target]=w.ships;
    w.terrain=[];s.x=s.y=0;target.x=4200;
    assert(issue(w,'opponent',{type:'mission',ships:[target.id],mission:{kind:'hold'}}).ok);
    const skill=()=>pilotSkills(w,s)[0];
    const press=(boostSide,actor='player',ability=skill().id)=>
        issue(w,actor,{type:'ability',ships:[s.id],ability,boostSide});
    function fly(ticks,patch={}){
        for(let i=0;i<ticks;i++){
            const manual={heading:s.angle,turn:0,throttle:0,strafe:0,...patch};
            assert(issue(w,'player',{type:'manual',ships:[s.id],manual}).ok);
            step(w);
        }
    }
    return {w,s,skill,press,fly};
}

test('The eight starters use six drives, selected by physical fit even after a rename or conversion',()=>{
    const expected={tern:'reverse',rook:'boost',kite:'slide',flint:'brake',arc:'breach',shrike:'pivot',votive:'reverse',pall:'reverse'};
    const drive=bp=>pilotLoadout({...bp,name:'Anonymous'})[0].id;
    assert.deepEqual(Object.fromEntries(Object.entries(pilots).map(([id,bp])=>[id,drive(bp)])),expected);
    for(const [patch,id] of [[{batteryLayout:'broadside'},'pivot'],[{weapon:'claw'},'breach'],
        [{weapon:'missile'},'slide'],[{weapon:'lance'},'brake'],[{utility:'carrier'},'reverse']])
        assert.equal(drive({...pilots.arc,...patch}),id);
    assert.equal(drive(blueprint('needle',{weapon:'beam'})),'boost');
});

test('Double skin keeps the close-range drive on Arc after Porcelain, while a flight deck still changes the helm',()=>{
    const get=id=>upgrades.find(u=>u.id===id);
    for(const original of [pilots.arc,fit('pilot',[pilots.arc],get('ceramic'))[0]]){
        const change=previewFit('pilot',[original],get('double'));
        const b=fit('pilot',[original],get('double'))[0];
        assert.equal(b.armorLayout,'uniform');
        assert.equal(b.armorLayers,2);
        assert.equal(b.weapon,'plasma');
        assert(!change.removed.includes('Breach drive'));
        assert(!change.added.includes('Crash reverse'));
        assert.equal(flight(b).skill().id,'breach');
        assert.equal(pilotLoadout({...b,utility:'carrier'})[0].id,'reverse');
    }
});

test('Arc accelerates before braking just its bow, with a real stopping distance and limited turn',()=>{
    const {w,s,skill,press,fly}=flight('arc');
    s.vy=37;
    assert(press().ok);
    assert.equal(s.vx,0);
    assert.equal(s.driveBurn.until,66);
    fly(42);
    assert.equal(s.driveBurn.until-w.tick,BREACH_BRAKE_TICKS);
    measures.arcPeak=s.vx;
    assert(s.vx>450&&s.vx<=s.cap.maxSpeed);
    const start=s.x;
    fly(1);
    assert(s.vx>0&&s.vx<measures.arcPeak);
    fly(BREACH_BRAKE_TICKS-1);
    measures.arcDistance=s.x;
    assert(s.x>start+120&&s.x<540);
    assert(Math.abs(s.vx)<.001&&s.vy===37);
    assert(!skill().active);
    assertWorld(w);
    const run=flight('arc'),normal=flight('arc');
    assert(run.press().ok);
    for(const f of [run,normal])f.fly(42,{turn:1});
    assert(run.s.angle>0&&run.s.angle<normal.s.angle*.6);
});

test('Kite slides to the chosen side of its own hull and coasts after release',()=>{
    for(const side of [undefined,'port']){
        const {w,s,skill,press,fly}=flight('kite');
        s.angle=Math.PI/2;s.vy=93;
        assert(press(side).ok);
        assert.equal(s.boostSide,side??'starboard');
        fly(30);
        const lateral=s.vx;
        assert((side?1:-1)*lateral>450&&Math.abs(lateral)<=s.cap.maxSpeed*.65+.001);
        assert(!skill().active);
        fly(6);
        assert.equal(s.boostSide,undefined);
        assert.equal(s.vx,lateral);
        assert(Math.abs(s.vy-93)<.001);
        measures.kiteDrift=Math.abs(lateral);
        assertWorld(w);
    }
});

test('Flint refuses to spend a stop at rest, then brakes both axes while aiming freely',()=>{
    const {w,s,skill,press,fly}=flight('flint');
    s.vx=4;
    assert.equal(skill().blocked,'Already stopped');
    assert(!press().ok);
    assert.equal(s.abilityReady,undefined);
    s.vx=470;s.vy=-200;
    assert(press().ok);
    assert.equal(s.vx,470);
    fly(1,{turn:1});
    assert(s.vx>400&&s.vx<470&&s.vy< -150&&s.vy> -200);
    fly(44,{turn:1,throttle:1});
    assert(Math.hypot(s.vx,s.vy)<.001&&s.angle>.2);
    measures.flintDistance=Math.hypot(s.x,s.y);
    assert(!skill().active);
    fly(1,{throttle:1});
    assert(s.vx>0);
    assertWorld(w);
});

test('Snap turn crosses the angle seam in either direction, preserves drift and lets heavy banks settle',()=>{
    for(const side of ['port','starboard']){
        const {w,s,press,fly}=flight('shrike');
        const sign=side==='port'?-1:1,start=sign*3;
        s.angle=start;s.vx=80;s.vy=-40;
        assert(press(side).ok);
        assert.equal(s.omega,0);
        fly(12);
        assert(sign*normAngle(s.angle-start)>.2);
        fly(63);
        measures.shrikeTurn=Math.abs(normAngle(s.angle-start))*180/Math.PI;
        assert(measures.shrikeTurn>179&&Math.abs(s.omega)<.01);
        assert.equal(s.vx,80);assert.equal(s.vy,-40);
        assertWorld(w);
    }
    const heavy=flight(blueprint('leviathan',{batteryLayout:'broadside'}));
    assert(heavy.press().ok);
    heavy.fly(75);
    assert(heavy.s.angle>.1&&Math.abs(heavy.s.omega)<.01);
    measures.heavyTurn=heavy.s.angle*180/Math.PI;
    assertWorld(heavy.w);
});

test('Cutting a turn at peak yaw spends only the remaining counter-thrust and does not snap to a stop',()=>{
    const {w,s,skill,press,fly}=flight('shrike');
    assert(press().ok);
    fly(24);
    const before=s.angle,peak=s.omega;
    assert(peak>2.5);
    fly(1,{brake:true});
    assert(!skill().active&&s.omega>0&&s.omega<peak);
    fly(27);
    assert.equal(s.omega,0);
    assert.equal(s.pivotBrakeUntil,undefined);
    measures.cutDrift=(s.angle-before)*180/Math.PI;
    assert(measures.cutDrift>0&&measures.cutDrift<70);
    fly(1,{turn:-1});
    assert(Math.abs(s.omega+s.cap.turn*DT)<.001);
    assertWorld(w);
});

test('Only movement authority can activate a fitted drive. Shift cuts it immediately without refund',()=>{
    for(const id of ['arc','kite','flint','shrike']){
        const {w,s,skill,press,fly}=flight(id);
        s.vx=100;
        for(const channel of ['movement','targeting'])createActor(w,'player',{id:channel,name:channel,
            scope:[s.id],observe:'scope',channels:[channel],kind:'external',priority:10,enabled:true,canDelegate:false,expires:90});
        assert(!press(undefined,'targeting').ok);
        assert(!press(undefined,'player','reverse').ok);
        assert(!press('diagonal').ok);
        if(id==='arc'||id==='flint')assert(!press('port').ok);
        assert.equal(s.abilityReady,undefined);
        assert(press(undefined,'movement').ok);
        assert.equal(skill().remaining,8);
        fly(3);
        assert(skill().active);
        fly(1,{brake:true});
        assert(!skill().active);
        assert.equal(s.driveBurn,undefined);
        assert.equal(s.boostSide,undefined);
        assert.equal(skill().remaining,(240-w.tick)*DT);
        assert(!press().ok);
        assertWorld(w);
    }
});

test('Engine or turn-jet loss during a maneuver cuts the powered effect and leaves ordinary inertia',()=>{
    for(const id of ['arc','kite','flint','shrike']){
        const {w,s,skill,press,fly}=flight(id);
        s.vx=250;
        assert(press().ok);
        fly(3);
        disableSubsystem(w,s.id,id==='shrike'?'thruster':'engine');
        const before=[s.vx,s.vy,s.omega];
        fly(3);
        assert.deepEqual([s.vx,s.vy,s.omega],before);
        assert.equal(s.driveBurn,undefined);
        assert(skill().blocked&&!skill().active);
        assertWorld(w);
    }
});
done(measures);
