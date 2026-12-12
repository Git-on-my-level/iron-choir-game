"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trackForRoot = trackForRoot;
exports.obscured = obscured;
exports.sensorFactor = sensorFactor;
exports.contactSnapshot = contactSnapshot;
exports.refreshSensors = refreshSensors;
exports.setVisibility = setVisibility;
exports.fullView = fullView;
exports.contactsForShip = contactsForShip;
exports.ownView = ownView;
exports.contactsForActor = contactsForActor;
exports.observe = observe;
const spatial_1 = require("./spatial");
const flight_recorder_1 = require("./flight-recorder");
const geometry_1 = require("./geometry");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const math_1 = require("./math");
const ships_1 = require("./ships");
/** Follow a marked hull after a split using only current reports. Prefer the
 * original command body unless a detached section is still fighting alone. */
function trackForRoot(reports, root, now) {
    let best, score = -1;
    for (const c of reports) {
        if (c.neutral || (c.root ?? c.id) !== root || now - c.seen > .5)
            continue;
        const rank = (c.assessment === 'armed' ? 4 : c.assessment === 'unknown' ? 2 : 0) + (c.id === root ? 1 : 0);
        if (rank > score || rank === score && c.radius > (best?.radius ?? 0)) {
            best = c;
            score = rank;
        }
    }
    return best;
}
function obscured(w, a, b) { return w.terrain.some(t => t.kind === 'asteroid' && t.x + t.radius >= Math.min(a.x, b.x) && t.x - t.radius <= Math.max(a.x, b.x) && t.y + t.radius >= Math.min(a.y, b.y) && t.y - t.radius <= Math.max(a.y, b.y) && (0, math_1.pointSegment)(t, a, b) < t.radius * .93); }
function sensorFactor(w, p) { return w.terrain.some(t => t.kind === 'nebula' && (0, math_1.dist)(t, p) < t.radius) ? .76 : 1; }
/** Memory images are produced only at an actual observation, never from unseen world state. */
function contactSnapshot(enemy, previous) {
    if (previous?.revision === enemy.revision && previous.snapshot)
        return { ...previous.snapshot, pulse: (enemy.cap.controlledFraction || 0) > 0, shields: enemy.shields.map((v, i) => enemy.cap.shieldMax[i] > 0 ? v / enemy.cap.shieldMax[i] : 0) };
    return { organic: enemy.parts.some(p => p.controlConductor), pulse: (enemy.cap.controlledFraction || 0) > 0, compound: enemy.compound, angle: enemy.angle, radius: enemy.radius, hull: enemy.collisionHull.map(v => ({ ...v })),
        tiles: enemy.parts.filter(p => p.hp > 0).map(p => ({ x: p.x, y: p.y, width: (0, tiles_1.tileWidth)(p), height: (0, tiles_1.tileHeight)(p), shape: p.shape || 'rect', wedgeSide: p.wedgeSide || 0, kind: p.kind, health: Math.ceil(p.hp / p.maxHp * 4) / 4 })),
        shields: enemy.shields.map((v, i) => enemy.cap.shieldMax[i] > 0 ? v / enemy.cap.shieldMax[i] : 0), shieldRadius: enemy.cap.shieldRadius || enemy.radius * 1.08 };
}
/** A report contains estimates and an observed silhouette; no hidden module state. */
function makeContact(enemy, previous, time, quality, collisionThreat = false, snapshot) {
    const uncertainty = quality > .65 ? 3 : quality > .4 ? 18 : 55, emission = time - (enemy.lastFired ?? -100) < 5;
    const assessment = quality > .55 ? (enemy.cap.armed > 0 || (enemy.cap.launchReady || 0) > 0 || (enemy.cap.grappleForce || 0) > 0 || collisionThreat ? 'armed' : 'unarmed') : (previous?.assessment || 'unknown');
    return { id: enemy.id, root: enemy.root, revision: quality > .36 ? enemy.revision : previous?.revision, neutral: enemy.neutral,
        name: quality > .55 ? enemy.name : (previous?.name || 'Unresolved contact'), team: enemy.team,
        x: Math.round(enemy.x / uncertainty) * uncertainty, y: Math.round(enemy.y / uncertainty) * uncertainty,
        vx: Math.round(enemy.vx / 3) * 3, vy: Math.round(enemy.vy / 3) * 3, bearing: quality > .85 ? enemy.angle : Math.round(enemy.angle * (quality > .65 ? 2048 : 200)) / (quality > .65 ? 2048 : 200),
        hull: quality > .45 ? enemy.hull : (previous?.hull || 'unknown'), confidence: quality, seen: time, radius: Math.round(enemy.radius / 5) * 5, quality,
        carrierEstimate: quality > .55 ? enemy.cap.hangars : previous?.carrierEstimate,
        massEstimate: quality > .55 ? Math.round(enemy.cap.mass / 500) * 500 : previous?.massEstimate, mobilityEstimate: quality > .55 ? Math.round(enemy.cap.acceleration * 10) / 10 : previous?.mobilityEstimate,
        threat: quality > .55 ? Math.min(10, enemy.cap.firepower / 4 + (enemy.cap.launchReady || 0) * 1.5 + (collisionThreat ? 2 : 0)) : previous?.threat,
        armedEstimate: quality > .55 ? enemy.cap.armed : previous?.armedEstimate, assessment,
        lastFire: emission ? time : previous?.lastFire, signature: quality < .36 && emission ? 'emission' : 'track',
        snapshot: quality > .36 ? (snapshot ? snapshot() : contactSnapshot(enemy, previous)) : previous?.snapshot };
}
function refreshSensors(w) {
    w.contactCache.clear();
    const open = w.visibility === 'open', civic = w.visibility === 'civic';
    const envelopes = new Map();
    const live = w.ships.filter(s => s.parts.length > 0), byId = new Map(live.map(s => [s.id, s]));
    const index = new spatial_1.BodyIndex(live);
    // One immutable silhouette per actually observed body per refresh. Observers still
    // independently earn detection/quality; sharing the geometry allocation grants no vision.
    const snapshots = new Map();
    const snapshot = (enemy, previous) => () => { if (!snapshots.has(enemy.id))
        snapshots.set(enemy.id, contactSnapshot(enemy, previous)); return snapshots.get(enemy.id); };
    // Compute each observer once. Civic transmitters are physical ships, not a permanent fog cheat.
    for (const s of live) {
        if (s.neutral && !civic && !open || s.cap.sensors <= 0) {
            w.localContacts.delete(s.id);
            continue;
        }
        const prior = new Map((w.localContacts.get(s.id) || []).map(c => [c.id, c])), local = [];
        const candidates = open ? live : index.circle(s.x, s.y, s.cap.sensors * 2.4 * 1.16 * 1.16);
        for (const enemy of candidates) {
            if (enemy === s || !s.neutral && !enemy.neutral && enemy.team === s.team)
                continue;
            const old = prior.get(enemy.id);
            if (open) {
                local.push(makeContact(enemy, old, w.time, 1, false, snapshot(enemy, old)));
                continue;
            }
            const d = (0, math_1.dist)(s, enemy), signal = Math.min(2.4, 1 + Math.sqrt(enemy.radius / 150) * .28);
            let range = s.cap.sensors * Math.min(sensorFactor(w, s), sensorFactor(w, enemy));
            if (enemy.cap.jammer > 0 && d < enemy.radius + 1200)
                range /= 1 + enemy.cap.jammer * .16;
            const emission = w.time - (enemy.lastFired ?? -100) < 5;
            const reach = range * signal * (old && w.time - old.seen < 2 ? 1.16 : 1) * (emission ? 1.16 : 1);
            if (range <= 0 || d > reach + enemy.radius)
                continue;
            let face = { x: enemy.x, y: enemy.y }, surface = d;
            const hull = envelopes.get(enemy.id) || (0, geometry_1.worldHull)(enemy);
            envelopes.set(enemy.id, hull);
            for (let i = 0; i < hull.length; i++) {
                const a = hull[i], b = hull[(i + 1) % hull.length], dx = b.x - a.x, dy = b.y - a.y, t = (0, math_1.clamp)(((s.x - a.x) * dx + (s.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), p = { x: a.x + dx * t, y: a.y + dy * t }, v = (0, math_1.dist)(s, p);
                if (v < surface) {
                    surface = v;
                    face = p;
                }
            }
            if (surface > reach || obscured(w, s, face))
                continue;
            const quality = (0, math_1.clamp)(1 - (surface + enemy.radius * .045) / Math.max(1, range) * .6, .18, 1);
            const closure = ((s.vx - enemy.vx) * (enemy.x - s.x) + (s.vy - enemy.vy) * (enemy.y - s.y)) / Math.max(1, d);
            local.push(makeContact(enemy, old, w.time, quality, closure > 35 && surface < closure * 12, snapshot(enemy, old)));
        }
        const current = new Set(local.map(c => c.id));
        // A newly observed child invalidates one stale WHOLE-parent image in local memory too.
        const revisedRoots = new Set(local.filter(c => c.root && c.id !== c.root).map(c => c.root));
        for (const old of prior.values())
            if (!current.has(old.id) && !revisedRoots.has(old.id) && w.time - old.seen < content_1.CONTACT_TTL)
                local.push(old);
        w.localContacts.set(s.id, local);
    }
    for (const id of w.localContacts.keys())
        if (!byId.has(id))
            w.localContacts.delete(id);
    for (const team of [0, 1]) {
        const seen = new Map();
        for (const s of live) {
            if (!(s.team === team && !s.neutral || civic && s.neutral && s.cap.comms > 100))
                continue;
            for (const c of w.localContacts.get(s.id) || []) {
                if (!c.neutral && c.team === team)
                    continue;
                const old = seen.get(c.id);
                if (!old || c.seen > old.seen || c.seen === old.seen && c.quality > old.quality)
                    seen.set(c.id, c);
            }
        }
        if (open)
            for (const enemy of live)
                if (enemy.team !== team || enemy.neutral)
                    seen.set(enemy.id, makeContact(enemy, w.contacts[team].get(enemy.id), w.time, 1, false, snapshot(enemy, w.contacts[team].get(enemy.id))));
        for (const [id, c] of w.contacts[team])
            if (w.time - c.seen > content_1.CONTACT_TTL || open && !byId.has(id))
                w.contacts[team].delete(id);
        for (const c of seen.values())
            if (c.root && c.id !== c.root) {
                const old = w.contacts[team].get(c.root);
                if (old && old.seen < c.seen && !seen.has(c.root))
                    w.contacts[team].delete(c.root);
            }
        for (const [id, c] of seen)
            w.contacts[team].set(id, c);
    }
}
/** Sandbox administration, not an actor privilege. Both sides receive the same rule. */
function setVisibility(w, mode) {
    if (!['sensors', 'civic', 'open'].includes(mode))
        throw Error('Invalid visibility mode');
    if (mode !== 'open')
        (0, flight_recorder_1.forgetVolleys)(w);
    w.visibility = mode;
    w.omniscient = false;
    w.contacts = [new Map(), new Map()];
    w.localContacts.clear();
    w.contactCache.clear();
    refreshSensors(w);
}
function fullView(w) { return w.omniscient || w.visibility === 'open'; }
function contactsForShip(w, s) {
    if (w.visibility === 'open')
        return Array.from(w.contacts[s.team].values()).filter(c => c.neutral || c.team !== s.team);
    const cached = w.contactCache.get(s.id);
    if (cached)
        return cached.contacts;
    const own = w.localContacts.get(s.id) || [];
    if (s.cap.comms < 100)
        return own;
    // Radio reports are shared only from in-range powered transmitters, not magic faction omniscience.
    const map = new Map(own.map(c => [c.id, c]));
    for (const friend of w.ships) {
        if (friend.cap.comms < 100 || !(friend.neutral ? w.visibility === 'civic' : friend.team === s.team) || (!friend.neutral && (0, math_1.dist)(friend, s) > Math.min(friend.cap.comms, s.cap.comms)))
            continue;
        for (const c of w.localContacts.get(friend.id) || []) {
            if (!c.neutral && c.team === s.team)
                continue;
            if (!map.has(c.id) || map.get(c.id).seen < c.seen || map.get(c.id).seen === c.seen && map.get(c.id).quality < c.quality)
                map.set(c.id, c);
        }
    }
    const result = Array.from(map.values());
    w.contactCache.set(s.id, { tick: w.tick, contacts: result });
    return result;
}
function ownView(s) { return { regeneration: s.regeneration ? { ...s.regeneration } : undefined, support: s.support ? { ...s.support } : undefined, tactical: s.tactical ? { ...s.tactical, alternatives: s.tactical.alternatives.map(o => ({ ...o })), progress: s.tactical.progress ? { ...s.tactical.progress } : undefined } : undefined, growth: s.growth ? { ...s.growth } : undefined, combat: s.combat ? { ...s.combat } : undefined, push: s.pushPlan ? { wreck: s.pushPlan.wreck, goal: { ...s.pushPlan.goal }, phase: s.pushPlan.phase, force: s.grapple?.force || 0, plannedSpeed: s.pushPlan.plannedSpeed, runway: s.pushPlan.runway, flightTime: s.pushPlan.flightTime, miss: s.pushPlan.miss } : undefined, flight: s.flight ? { ...s.flight } : undefined, sortie: s.sortie ? { ...s.sortie } : undefined, id: s.id, name: s.name, hull: s.hull, x: s.x, y: s.y, vx: s.vx, vy: s.vy, heading: s.angle, capabilities: { ...s.cap, shieldMax: s.cap.shieldMax.slice(), shieldRegen: s.cap.shieldRegen.slice() }, power: { ...s.power }, shields: s.shields.slice(), mission: { ...s.currentMission, point: s.currentMission.point ? { ...s.currentMission.point } : undefined }, activeBy: { ...s.activeBy }, trace: s.trace, navigation: { ...s.navigation }, doctrine: s.doctrine }; }
/** Orders and observations must agree about which reports an actor can use. */
function contactsForActor(w, a) {
    if (a.observe === 'fleet')
        return Array.from(w.contacts[a.team].values());
    const byId = new Map();
    for (const s of w.ships) {
        if (s.neutral || s.team !== a.team || !(0, ships_1.inScope)(a, s))
            continue;
        for (const c of contactsForShip(w, s)) {
            const old = byId.get(c.id);
            if (!old || c.seen > old.seen || (c.seen === old.seen && c.quality > old.quality))
                byId.set(c.id, c);
        }
    }
    return Array.from(byId.values());
}
function observe(w, actorId, since = 0) {
    const a = w.actors.find(a => a.id === actorId);
    if (!a || !(0, ships_1.ownsDescendant)(w, a))
        throw Error('Actor unavailable');
    const ships = w.ships.filter(s => s.team === a.team && !s.neutral && (a.observe === 'fleet' || (0, ships_1.inScope)(a, s)));
    const contacts = contactsForActor(w, a);
    const allowed = new Set(ships.map(s => s.id));
    return { bounds: w.bounds ? { ...w.bounds, center: { ...w.bounds.center } } : undefined, siege: w.siege ? { ...w.siege } : undefined, visibility: w.visibility || 'sensors', chart: w.chart ? JSON.parse(JSON.stringify(w.chart)) : undefined, version: 1, tick: w.tick, time: w.time, actor: a.id, permissions: { scope: a.scope === 'all' ? 'all' : a.scope.slice(), channels: a.channels.slice(), priority: a.priority, canDelegate: a.canDelegate, canInstallCode: Boolean(a.canInstallCode), expires: a.expires, observation: a.observe, parent: a.parent }, ships: ships.map(ownView), contacts: contacts.map(c => ({ ...c, snapshot: undefined, confidence: c.confidence * (0, math_1.clamp)(1 - (w.time - c.seen) / content_1.CONTACT_TTL, 0, 1) })), terrain: w.terrain.map(t => ({ ...t })), objective: w.objective ? { ...w.objective, point: { ...w.objective.point }, progress: [...w.objective.progress] } : undefined, events: w.events.filter(e => e.seq > since && e.team === a.team && (a.observe === 'fleet' || e.ship && allowed.has(e.ship))).slice(-60).map(e => ({ ...e })), summary: { controlled: ships.filter(s => (0, ships_1.inScope)(a, s)).length, visibleContacts: contacts.length }, cursor: w.eventSeq };
}
