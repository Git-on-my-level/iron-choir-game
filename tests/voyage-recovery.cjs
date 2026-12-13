'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('voyage-recovery');
const {drawRecovery,pinRecovery}=require('../dist/modules/web/voyage-recovery');

function fixture(){
    const calls=[];
    const ctx=new Proxy({
        measureText:text=>({width:text.length*7}),
        createRadialGradient(...args){calls.push(['glow',...args]);return {addColorStop(){}};}
    },{get(target,key){return target[key]??((...args)=>calls.push([key,...args]));}});
    const view={zoom:.5,x:0,y:0,hero:'b1',selected:new Set(['b1'])};
    const renderer={ctx,view,status:'ready',width:1200,height:800,
        toScreen:(x,y)=>({x:600+(x-view.x)*view.zoom,y:400+(y-view.y)*view.zoom})};
    const canvas={getContext:()=>ctx,width:208,height:136};
    const world={tick:0,time:0,paused:true,ships:[{id:'b1',team:0,x:0,y:0}],width:2080,height:1360};
    const recovery={x:60,y:40,radius:120},d={world,recovery};
    const find=method=>calls.filter(c=>c[0]===method);
    return {calls,find,view,renderer,canvas,world,recovery,d};
}

test('The world ring and minimap pin share the chart position, with a readable paused approach cue',()=>{
    const {calls,find,view,renderer,canvas,d}=fixture(),before=structuredClone(d);
    drawRecovery(renderer,d);
    assert.deepEqual(find('translate')[0],['translate',630,420]);
    assert.equal(find('arc')[0][3],60);
    assert(find('setLineDash').some(c=>c[1].length===2));
    assert.deepEqual(find('fillText').map(c=>c[1]),['Salvage · +1 scrap','Fly through the ring']);
    assert.equal(find('save').length,find('restore').length);
    calls.length=0;
    pinRecovery(canvas,d);
    assert.deepEqual(find('translate')[0],['translate',110,72]);
    calls.length=0;
    view.zoom=.1;view.hero=undefined;
    drawRecovery(renderer,d);
    assert.equal(find('arc')[0][3],12);
    assert(find('fillText').some(c=>c[1]==='Right-click the ring'));
    assert.deepEqual(d,before);
});

test('An offscreen cache gives a bearing and distance, with no misplaced ring or duplicate label',()=>{
    const {calls,find,renderer,recovery,d}=fixture();
    for(const [x,y,angle] of [[3000,0,0],[0,3000,Math.PI/2],[-3000,0,Math.PI],[0,-3000,-Math.PI/2]]){
        calls.length=0;
        Object.assign(recovery,{x,y});
        drawRecovery(renderer,d);
        const [,tx,ty]=find('translate')[0];
        assert(tx>80&&tx<renderer.width-80&&ty>20&&ty<renderer.height-20);
        assert.equal(find('rotate')[0][1],angle);
        assert.deepEqual(find('fillText').map(c=>c[1]),['Salvage · 3.0 km']);
        assert.equal(find('arc').length,0);
    }
});

test('Recovery removes the pin on its actual tick and replaces the cache once, then clears',()=>{
    const {calls,find,renderer,canvas,recovery,world,d}=fixture();
    Object.assign(recovery,{tick:30,collectedBy:'Pip'});
    pinRecovery(canvas,d);assert(calls.length);
    calls.length=0;
    world.tick=30;
    pinRecovery(canvas,d);assert.equal(calls.length,0);
    drawRecovery(renderer,d);
    assert.equal(find('arc').length,1);
    assert.deepEqual(find('fillText').map(c=>c[1]),['Pip · +1 scrap']);
    calls.length=0;
    world.tick=105;drawRecovery(renderer,d);assert.equal(calls.length,0);
    delete d.recovery;drawRecovery(renderer,d);pinRecovery(canvas,d);
    drawRecovery(renderer);pinRecovery(canvas);
    assert.equal(calls.length,0);
});

test('A pickup directly under the helm has a visible pointer below the instruments',()=>{
    const {find,renderer,view,recovery,d}=fixture();
    Object.assign(renderer,{width:1440,height:810});
    renderer.toScreen=()=>({x:720,y:56});
    drawRecovery(renderer,d);
    assert.deepEqual(find('translate')[0],['translate',720,56]);
    assert(find('translate')[1][2]>=176);
    assert.equal(find('rotate')[0][1],-Math.PI/2);
});

test('Reduced motion keeps the cache still and presents a steady collection receipt',()=>{
    const {calls,find,renderer,view,recovery,world,d}=fixture();
    view.reducedMotion=true;
    drawRecovery(renderer,d);
    const a=calls.splice(0);
    world.time+=1;drawRecovery(renderer,d);
    assert.deepEqual(calls,a);
    calls.length=0;
    Object.assign(recovery,{tick:0,collectedBy:'Tern'});
    drawRecovery(renderer,d);
    const b=calls.splice(0);
    world.tick=15;drawRecovery(renderer,d);
    assert.deepEqual(calls,b);
    assert.equal(find('arc').length,0);
    assert.equal(find('fillText')[0][1],'Tern · +1 scrap');
});
done();
