#!/usr/bin/env node
'use strict';
/** Paired autonomous openings. Keep the hull fixed when comparing weapon behavior. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const {sha256,sourceHash}=require('./fingerprint.cjs');
const build=require('../dist/build.json');
const {blueprint,cost,DRIFT_HULLS,DRIFT_WEAPONS}=require('../dist/modules/core/content');
const {createWorld,step}=require('../dist/modules/core/simulation');
const {assertWorld}=require('../dist/modules/core/invariants');
const {dist}=require('../dist/modules/core/math');
assert.equal(build.sourceHash,sourceHash());
assert.equal(build.artifactHash,sha256(fs.readFileSync(require.resolve('../PLAY.html'))));
function opening(blue,defense){
    const red=blueprint('bastion',{defense});
    const entry=blueprint=>[{blueprint,count:1}];
    const w=createWorld({mode:'custom',seed:42,blue:entry(blue),red:entry(red),visibility:'sensors'});
    const [s,rival]=w.ships;
    const launchCost=cost(blue), initialDistance=dist(s,rival);
    let firstPrimary=null,firstRange=null,closest=initialDistance;
    assertWorld(w);
    while(!w.ended&&w.tick<450){
        step(w);
        closest=Math.min(closest,dist(s,rival));
        if(firstPrimary===null&&s.combat?.primaryShots){firstPrimary=w.tick;firstRange=dist(s,rival);}
    }
    assertWorld(w);
    assert.equal(w.commandLog.length,0);
    return {hull:blue.hull,weapon:blue.weapon,defense,launchCost,initialDistance,tick:w.tick,
        firstPrimary,firstRange,closest,primary:s.combat?.primaryShots||0,secondary:s.combat?.secondaryShots||0,
        shield:s.combat?.shieldDamage||0,hullWork:s.combat?.hullDamage||0,interceptions:w.metrics.intercepted,
        shieldSuppression:w.metrics.shieldSuppressed||0,integrity:s.cap.integrity,trace:s.trace};
}
const stock=Object.keys(DRIFT_HULLS).map(id=>opening(blueprint(id),'shield'));
const paired=Object.keys(DRIFT_WEAPONS).flatMap(weapon=>['shield','pd'].map(d=>opening(blueprint('cormorant',{weapon}),d)));
console.log(JSON.stringify({build,runtime:process.version,harness:sha256(fs.readFileSync(__filename)),
    method:'Seed 42, default captains, ship sensors, 15 s or battle end, one Bastion opponent. All damage belongs to the original attacking body across all banks. Interceptions and suppression are world totals. Unmatched costs. No player orders or edited positions.',
    stock,paired},null,2));
