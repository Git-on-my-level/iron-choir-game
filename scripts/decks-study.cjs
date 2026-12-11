#!/usr/bin/env node
'use strict';
/** Controlled deck trials. Optionally pass another built checkout for a paired comparison. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {sha256} = require('./fingerprint.cjs');
const root = path.resolve(__dirname, '..');
function trials(dir = root) {
    const core = file => require(path.resolve(dir, 'dist/modules/core', file));
    const {createWorld, step} = core('simulation');
    const {blueprint} = core('content');
    const {makeShip, resolvePower} = core('ships');
    const {setVisibility} = core('observation');
    const {issue} = core('permissions');
    const {assertWorld} = core('invariants');
    const {dist} = core('math');
    function order(w, actor, request) {
        const result = issue(w, actor, request);
        assert(result.ok && !result.rejected.length, JSON.stringify(result));
    }
    function fixture(y = 0) {
        const w = createWorld({mode:'duel', seed:42});
        const home = makeShip(blueprint('eidolon', {utility:'carrier', wing:'interceptor',
            reactorType:'fusion', doctrine:'carrier'}), 'b1', 0, 0, 0);
        const target = makeShip(blueprint('atlas'), 'r1', 1, 6800, 0);
        w.ships = [home, target];
        w.terrain = [];
        w.bounds = w.chart = undefined;
        w.contacts = [new Map(), new Map()];
        w.localContacts.clear();
        w.contactCache.clear();
        home.vx = 60;
        for (const ship of w.ships) for (const p of ship.parts) {
            p.cooldown = 1000;
            if (p.deck) p.deck.progress = p.deck.cycle;
        }
        resolvePower(home, 0);
        setVisibility(w, 'open');
        order(w, 'player', {type:'mission', ships:[home.id], mission:{kind:'move', point:{x:5000,y}}});
        order(w, 'opponent', {type:'mission', ships:[target.id], mission:{kind:'hold'}});
        return {w, home};
    }
    function departure(y) {
        const {w, home} = fixture(y);
        step(w);
        const wing = w.ships.filter(a => a.sortie);
        order(w, 'player', {type:'flight', ships:[home.id], flightMode:'hold'});
        for (const craft of wing) for (const p of craft.parts) p.cooldown = 1000;
        const exits = {}, samples = [];
        while (w.tick < 450 && !w.ended) {
            step(w);
            for (const craft of wing) {
                if (craft.parts.length && !craft.departure && dist(craft,home)>home.radius+craft.radius)
                    exits[craft.id] ??= w.tick;
            }
            if (w.tick%90 === 0) {
                assertWorld(w);
                samples.push({tick:w.tick, x:home.x, y:home.y, vx:home.vx, angle:home.angle,
                    cleared:Object.keys(exits).length, avoiding:home.navigation.avoiding, trace:home.trace});
            }
        }
        return {seed:w.seed, tick:w.tick, orders:w.commandLog, launched:wing.length, exits, samples,
            friendlyDamage:w.metrics.friendlyCollisionDamage || 0, damaged:wing.filter(a=>a.damageTaken>0).length};
    }
    function blocked() {
        const {w,home} = fixture();
        const stock = home.cap.reserveCraft;
        // Leave each spawn open and obstruct the middle of its departure lane.
        for (const p of home.parts) if (p.deck) {
            const {launchOffset:a, exitOffset:b} = p.deck;
            w.terrain.push({kind:'asteroid', id:'rock-'+p.id, seed:1, hp:1000,
                x:p.x+(a.x+b.x)/2, y:p.y+(a.y+b.y)/2, radius:18, vx:0, vy:0});
        }
        step(w);
        assertWorld(w);
        return {seed:w.seed, tick:w.tick, orders:w.commandLog, stock, remaining:home.cap.reserveCraft,
            launched:w.metrics.craftLaunched || 0, reason:home.flight.reason};
    }
    return {fixture, departure, blocked};
}
module.exports = trials;
if (require.main === module) {
    function run(dir) {
        const build = require(path.resolve(dir, 'dist/build.json'));
        assert.equal(build.sourceHash, require(path.resolve(dir,'scripts/fingerprint.cjs')).sourceHash());
        assert.equal(build.artifactHash, sha256(fs.readFileSync(path.resolve(dir,'PLAY.html'))));
        const {departure, blocked} = trials(dir);
        return {build, blocked:blocked(), departures:[0,5000,-5000].map(departure)};
    }
    console.log(JSON.stringify({runtime:process.version, harness:sha256(fs.readFileSync(__filename)),
        method:'Controlled seed 42. Open visibility, bare map, weapons deferred, fusion Eidolon at 60 m/s with all decks ready, Atlas holding at (6800,0). Obstruction trial uses three stationary rocks at lane midpoints for one tick. Other runs hold reserves after one wave. Exit tick requires route completion and separation beyond both radii. Fixed 15 s observation window.',
        baseline:process.argv[2] ? run(path.resolve(process.argv[2])) : undefined, current:run(root)}, null, 2));
}
