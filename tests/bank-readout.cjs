'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('bank-readout');
const {bankReadout}=require('../dist/modules/web/bank-readout');
const {createWorld}=require('../dist/modules/core/simulation');
const {starters}=require('../dist/modules/core/voyage-fits');
const {fittedMount}=require('../dist/modules/core/hull-mods');

function fathom(){
    const blueprint=starters.find(v=>v.id==='anchor').fleet[1];
    const {ships:[s]}=createWorld({mode:'custom',visibility:'open',seed:42,
        blue:[{blueprint,count:1}],red:[{blueprint,count:1}]});
    s.x=s.y=s.angle=0;
    const guns=s.parts.filter(p=>fittedMount(s.initial,p));
    for(const p of guns){p.cooldown=0;p.supplied=1;}
    s.shields[3]=s.cap.shieldMax[3]*.15;
    s.shields[1]=s.cap.shieldMax[1];
    return {s,port:guns.filter(p=>p.mountHeading<0)};
}

test('A half turn changes which bank bears without swapping the charge on the hull',()=>{
    const {s}=fathom(),track={x:0,y:-400};
    const before=bankReadout(s,track);
    assert.match(before.line,/Port 3 loaded · 15% shield.*Starboard 3 loaded · 100% shield/);
    assert.equal(before.bearing,'Port in arc');
    s.angle=Math.PI;
    const after=bankReadout(s,track);
    assert.match(before.line,/▶ Port/);
    assert.match(after.line,/▶ Starboard/);
    assert.equal(after.bearing,'Starboard in arc');
    assert.equal(after.line.replace('▶ ',''),before.line.replace('▶ ',''));
    assert.equal(bankReadout(s).bearing,undefined);
    assert.equal(bankReadout(s,{x:400,y:0}).bearing,'Turn side-on');
    assert.equal(bankReadout(s,{x:0,y:100000}).bearing,'Out of range');
});

test('Only live fitted guns count and reload stays distinct from power loss',()=>{
    const {s,port}=fathom();
    port[0].cooldown=1;
    port[1].supplied=0;
    port[2].connected=false;
    assert.match(bankReadout(s).line,/Port 0 loaded/);
    port[0].hp=0;
    assert.match(bankReadout(s).line,/Port offline/);
    port[1].supplied=1;
    port[1].supportMount='deck';
    assert.match(bankReadout(s).line,/Port offline/);
});
done();
