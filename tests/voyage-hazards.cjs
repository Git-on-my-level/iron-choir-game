'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-hazards');
const {closingHull,evasiveCue,limitedPower}=require('../dist/modules/web/voyage-hazards');

const pilot={id:'b1',root:'b1',name:'Tern',x:0,y:0,vx:140,vy:0,angle:0,team:0,
    collisionHull:[],collisionGraceUntil:0,radius:40,cap:{acceleration:11},parts:[{}]};
const report={id:'r1',root:'r1',name:'Fox',x:350,y:0,vx:-10,vy:0,bearing:0,
    seen:10,team:1,radius:30,signature:'track'};
const find=(patch={},self=pilot)=>closingHull(self,10,[{...report,...patch}],[]);
test('Signal depends on projected closure, not proximity or the nose direction',()=>{
    const hit=find();
    assert.equal(hit.id,'r1');
    assert.equal(hit.closure,150);
    assert(Math.abs(hit.seconds-280/150)<1e-9);
    assert.equal(find({x:100,y:100}),undefined);
    assert.equal(find({x:120,vx:180}),undefined);
    assert.equal(find({x:100,vx:140}),undefined);
    assert.equal(find({x:90,vx:135}),undefined);
    assert.equal(find({x:850}),undefined);
    assert.equal(find({x:-100,vx:235}).bearing,Math.PI);
    assert.equal(find({x:130,y:120,vx:10,vy:-120}).id,'r1');
});
test('Only fresh observations and friendly bodies can supply warnings',()=>{
    for(const patch of [{seen:9.4},{seen:11},{signature:'emission'},{neutral:true}])assert.equal(find(patch),undefined);
    const enemy={...pilot,team:1,id:'r2',root:'r2',vx:-30,x:180};
    assert.equal(closingHull(pilot,10,[],[enemy,pilot]),undefined);
    const friend={...enemy,name:'Courier',id:'b2',root:'b2',team:0};
    assert.equal(closingHull(pilot,10,[report],[friend]).name,'Courier');
    assert.equal(closingHull(pilot,10,[],[{...friend,parts:[]}]),undefined);
    const sister={...friend,root:'b1',collisionGraceUntil:11};
    assert.equal(closingHull(pilot,10,[],[sister]),undefined);
    assert.equal(closingHull(pilot,11,[],[sister]).id,'b2');
});
test('Large unarmed fragments count, and silhouettes reject clear side passes',()=>{
    const wreck={id:'r1.f1',assessment:'unarmed',radius:22};
    assert.equal(find(wreck).id,wreck.id);
    assert.equal(find({...wreck,radius:10}),undefined);
    const hull=[{x:35,y:5},{x:35,y:-5},{x:-35,y:-5},{x:-35,y:5}];
    const narrow={...pilot,collisionHull:hull};
    assert.equal(find({y:30,snapshot:{hull}},narrow),undefined);
    assert(find({y:30,bearing:Math.PI/2,snapshot:{hull}},narrow));
    const nearEdge={...report,x:450};
    assert.equal(closingHull(pilot,10,[nearEdge],[]),undefined);
    assert(closingHull(pilot,10,[nearEdge],[],'r1'));
    assert.equal(closingHull(pilot,10,[{...nearEdge,vx:190}],[],'r1'),undefined);
});
test('The nearest projected contact can be a charted asteroid, including a moving rim fragment',()=>{
    const t=Object.freeze({kind:'asteroid',id:'ore',radius:36,x:210,y:0,seed:13});
    const hazard=(patch,ships=[report])=>closingHull(pilot,10,ships,[],undefined,[{...t,...patch}]);
    assert.equal(closingHull(pilot,10,[report],[],undefined,[t]).name,'Asteroid');
    assert.equal(hazard({rim:true,vx:-40}).closure,180);
    assert.equal(hazard({rim:true,vx:-40}).name,'Rim asteroid');
    assert.equal(hazard({x:395}).id,report.id);
    for(const patch of [{kind:'nebula'},{vx:160},{hp:0},{radius:9},{y:190}])assert(!hazard(patch,[]));
});
test('Suggest reverse only for ready, forward-facing danger, with cues for a rear approach',()=>{
    const drive={id:'reverse',remaining:0,active:false};
    const hint=(patch={},bearing=0,ship=pilot)=>evasiveCue(ship,bearing,{...drive,...patch},false);
    assert.match(hint(),/1 .*Crash reverse/);
    for(const patch of [{remaining:2},{blocked:'No control'},{id:'boost',remaining:1}])assert.match(hint(patch),/Shift/);
    assert.match(hint({id:'boost'}),/Q or E \+ 1/);
    assert.match(hint({active:true}),/Reversing/);
    assert.match(hint({},Math.PI),/Pull clear/);
    assert.match(hint({},0,{...pilot,cap:{acceleration:0}}),/offline/);
    assert.match(evasiveCue(pilot,Math.PI,drive,true),/WASD/);
});
test('Read local drive and battery supply, weighted by demand and ignoring dead parts',()=>{
    const engine={kind:'engine',hp:10,demand:12,supplied:.5};
    const gun={kind:'railgun',primary:true,hp:10,demand:4,supplied:.9};
    assert.equal(limitedPower({parts:[engine,gun]}),'Drive power · 50%');
    assert.equal(limitedPower({parts:[engine,gun,{...gun,demand:12,supplied:.1}]}),'Battery power · 30%');
    assert.equal(limitedPower({parts:[{...engine,hp:0},gun]}),'');
});
done();
