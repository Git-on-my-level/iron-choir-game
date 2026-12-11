#!/usr/bin/env node
'use strict';
// Probe the ordinary operation with no injected commands, damage or speed changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createWorld, step} = require('../dist/modules/core/simulation');
const {assertWorld} = require('../dist/modules/core/invariants');
const {contactsForShip} = require('../dist/modules/core/observation');
const {mountStats, contactSurface, inMountArc} = require('../dist/modules/core/fire-control');
const {systemEnabled} = require('../dist/modules/core/components');
const {dist, rotate} = require('../dist/modules/core/math');

function trial() {
    const config = {mode:'ebbandrend', seed:42, visibility:'open'};
    const w = createWorld(config);
    const s = w.ships.find(ship=>ship.hull==='myriarch');
    const target = w.ships.find(ship=>ship.hull==='seraph');
    const samples = [];
    let firstInReach = null, firstHullWork = null, inReachSamples = 0;
    while (w.tick < 1470 && !w.ended) {
        step(w, 15);
        const c = contactsForShip(w,s).find(c=>c.id===target.id);
        const claws = s.parts.filter(p=>p.kind==='claw' && systemEnabled(p) && p.connected);
        const faces = !c?.snapshot ? [] : claws.map(p=>{
            const offset = rotate(p.x,p.y,s.angle);
            const origin = {x:s.x+offset.x, y:s.y+offset.y};
            const face = contactSurface(origin,c);
            return {mount:p.id, gap:dist(origin,face), reach:mountStats(p).range,
                inArc:inMountArc(s,p,Math.atan2(face.y-origin.y,face.x-origin.x))};
        }).sort((a,b)=>a.gap-b.gap);
        const inReach = faces.some(f=>f.inArc && f.gap<=f.reach);
        if (inReach) {
            firstInReach ??= w.tick;
            inReachSamples++;
        }
        if (s.combat?.contactDamage>0) firstHullWork ??= w.tick;
        if (w.tick%60===0 || w.tick===1470 || w.tick===firstInReach || w.tick===firstHullWork || w.ended) {
            assertWorld(w);
            samples.push({tick:w.tick, aim:s.aim, role:s.tactical?.role, reason:s.tactical?.reason,
                trace:s.trace, avoiding:s.navigation?.avoiding, speed:Math.hypot(s.vx,s.vy),
                requested:s.desiredVelocity, afterTraffic:s.avoidance?.velocity, acceleration:s.cap.acceleration,
                claws:claws.length, supplied:claws.filter(p=>p.supplied>0).length,
                nearest:faces[0], committed:faces.find(f=>f.mount===s.engagement?.mount),
                primaryShots:s.combat?.primaryShots??0, hullHits:s.combat?.contactHits??0,
                clawHullDamage:s.combat?.contactDamage??0, clawShieldDamage:s.combat?.contactShieldDamage??0});
        }
    }
    return {config, orders:w.commandLog, ship:s.name, target:target.name, targetId:target.id, tick:w.tick,
        firstInReach, firstHullWork, inReachSamples, friendlyCollisionDamage:w.metrics.friendlyCollisionDamage??0, samples};
}
module.exports = {trial};
if (require.main===module) {
    const {sourceHash,sha256} = require('./fingerprint.cjs');
    const build = require('../dist/build.json');
    assert.equal(build.sourceHash,sourceHash(),'Rebuild first');
    assert.equal(build.artifactHash,sha256(fs.readFileSync(require.resolve('../PLAY.html'))));
    const run = trial();
    console.log(JSON.stringify({build,runtime:process.version,harness:sha256(fs.readFileSync(__filename)),
        method:'Unmodified Ebb and Rend through 49 s. Every 15 ticks test live controlled claw origins and arcs against the reported Glass Cathedral tiles. Work is Returning Hunger’s actual claw receipts across all targets, excluding spores and collisions. Times are first sampled ticks.',
        run},null,2));
    assert.equal(run.tick,1470);
    assert(run.inReachSamples>0,'No claw reached the reported Cathedral surface');
    assert(run.firstHullWork!==null,'No physical claw hull damage by 49 s');
}
