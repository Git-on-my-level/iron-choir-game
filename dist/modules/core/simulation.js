"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SIMULATION_PHASES = void 0;
exports.createWorld = createWorld;
exports.weaponRange = weaponRange;
exports.planCaptain = planCaptain;
exports.traceShot = traceShot;
exports.fireWeapons = fireWeapons;
exports.moveProjectiles = moveProjectiles;
exports.combatPower = combatPower;
exports.step = step;
exports.disableSubsystem = disableSubsystem;
exports.cutShip = cutShip;
exports.exciseTissue = exciseTissue;
const living_helm_1 = require("./living-helm");
const rock_navigation_1 = require("./rock-navigation");
const abilities_1 = require("./abilities");
const shields_1 = require("./shields");
const validation_1 = require("./validation");
const flight_recorder_1 = require("./flight-recorder");
const hull_mods_1 = require("./hull-mods");
const fire_control_1 = require("./fire-control");
const fleet_support_1 = require("./fleet-support");
const specialist_behaviors_1 = require("./specialist-behaviors");
const weapon_primitives_1 = require("./weapon-primitives");
const ai_capabilities_1 = require("./ai-capabilities");
const tactical_planner_1 = require("./tactical-planner");
const engagement_motion_1 = require("./engagement-motion");
const behaviors_1 = require("./behaviors");
const traffic_1 = require("./traffic");
const fire_control_2 = require("./fire-control");
const components_1 = require("./components");
const spatial_1 = require("./spatial");
const close_defense_1 = require("./close-defense");
const salvage_1 = require("./salvage");
const carriers_1 = require("./carriers");
const fire_control_3 = require("./fire-control");
const navigation_1 = require("./navigation");
const assault_navigation_1 = require("./assault-navigation");
const drift_1 = require("./drift");
const asteroids_1 = require("./asteroids");
const carriers_2 = require("./carriers");
const station_navigation_1 = require("./station-navigation");
const strike_runs_1 = require("./strike-runs");
const fire_control_4 = require("./fire-control");
const tiles_1 = require("./tiles");
const scenarios_1 = require("./scenarios");
const navigation_2 = require("./navigation");
const collisions_1 = require("./collisions");
const math_1 = require("./math");
const content_1 = require("./content");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const math_2 = require("./math");
const permissions_2 = require("./permissions");
function createWorld(config) {
    config = (0, validation_1.validateScenario)(config);
    const w = { version: 1, seed: config.seed, rng: config.seed >>> 0, tick: 0, time: 0, nextId: 1, ships: [], projectiles: [], effects: [], terrain: [], actors: [{ id: 'player', name: 'Fleet command', team: 0, scope: 'all', observe: 'fleet', channels: ['movement', 'targeting', 'power', 'doctrine'], priority: 100, canDelegate: true, expires: 86400, enabled: true, kind: 'player', canInstallCode: true }, { id: 'opponent', name: 'Opposing command', team: 1, scope: 'all', observe: 'fleet', channels: ['movement', 'targeting', 'power', 'doctrine'], priority: 100, canDelegate: true, expires: 86400, enabled: true, kind: 'player', canInstallCode: true }], events: [], eventSeq: 0, contacts: [new Map(), new Map()], localContacts: new Map(), mode: config.mode, width: 5200, height: 3800, paused: true, speed: 1, visibility: config.visibility || 'sensors', omniscient: false, commandLog: [], initialConfig: JSON.parse(JSON.stringify(config)), winner: null, ended: false, metrics: { shots: 0, hits: 0, splits: 0, partsLost: 0, rejected: 0, collisions: 0, collisionDamage: 0, intercepted: 0, repaired: 0 }, impactPairs: new Map(), contactCache: new Map(), cachedSpatial: new Map() };
    let counts;
    switch (config.mode) {
        case 'tutorial':
        case 'duel':
        case 'damage':
            counts = [0, 1, 0, 0];
            break;
        case 'collision':
            counts = [0, 0, 0, 1];
            break;
        case 'grand':
            counts = [34, 17, 7, 2];
            break;
        case 'nebula':
            counts = [7, 4, 2, 1];
            break;
        default: counts = [9, 5, 3, 1];
    }
    const hulls = ['needle', 'cormorant', 'bastion', 'leviathan'];
    for (const team of [0, 1]) {
        const authored = (0, scenarios_1.authoredFleets)(config.mode);
        const custom = (team === 0 ? config.blue : config.red) || (team === 0 ? authored?.blue : authored?.red);
        const fleet = custom || hulls.map((h, i) => ({ blueprint: (0, content_1.blueprint)(h, { weapon: h === 'needle' ? 'beam' : h === 'bastion' && team === 1 ? 'missile' : 'railgun', defense: h === 'cormorant' && team === 0 && !['duel', 'damage', 'tutorial'].includes(config.mode) ? 'pd' : 'shield' }), count: counts[i] }));
        let index = 0;
        let depth = 360;
        let previousHalfLength = 0;
        const total = fleet.reduce((v, f) => v + f.count, 0);
        for (const f of fleet) {
            if (f.count <= 0)
                continue;
            const halfLength = content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) / 2;
            if (previousHalfLength)
                depth += previousHalfLength + halfLength + 80;
            const columns = Math.max(1, Math.ceil(f.count / 7));
            for (let i = 0; i < (0, math_1.clamp)(f.count, 0, 70); i++) {
                if (index >= 120)
                    break;
                const rank = Math.max(0, hulls.indexOf(f.blueprint.hull));
                const spread = Math.max(total > 40 ? 145 : total > 8 ? 170 : 200, content_1.HULLS[f.blueprint.hull].ny * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42);
                const column = i % Math.max(1, Math.ceil(f.count / 7));
                const row = Math.floor(i / Math.max(1, Math.ceil(f.count / 7)));
                const rows = Math.ceil(f.count / Math.max(1, Math.ceil(f.count / 7)));
                const x = (team === 0 ? -1 : 1) * (total === 1 ? 470 + halfLength : depth + halfLength + column * (content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42));
                const y = (row - (rows - 1) / 2) * spread + (team === 0 ? -1 : 1) * (rank % 2) * 35;
                const name = custom ? (total === 1 ? f.blueprint.name : `${f.blueprint.name} ${i + 1}`) : total === 1 ? (team === 0 ? 'Resolute' : 'Vesper') : (rank === 3 ? (team === 0 ? 'UNS Cathedral' : 'ISS Black Sun') : `${team === 0 ? 'UNS' : 'ISS'} ${['Wisp', 'Kestrel', 'Bastion', 'Leviathan'][rank]} ${i + 1}`);
                const bp = { ...f.blueprint, name };
                const s = (0, ships_1.makeShip)(bp, `${team === 0 ? 'b' : 'r'}${++index}`, team, x, y, team === 0 ? 0 : Math.PI);
                w.ships.push(s);
            }
            depth += (columns - 1) * (content_1.HULLS[f.blueprint.hull].nx * (content_1.HULLS[f.blueprint.hull].cell || math_1.CELL) + 42);
            previousHalfLength = halfLength;
        }
    }
    if (config.mode === 'collision') {
        for (const s of w.ships) {
            s.x = s.team === 0 ? -350 : 350;
            s.y = s.team === 0 ? -20 : 20;
            disableSubsystem(w, s.id, 'engine');
            disableSubsystem(w, s.id, 'thruster');
            s.vx = s.team === 0 ? 95 : -95;
            s.vy = 0;
            s.doctrine = s.initial.doctrine = 'sentry';
            for (const p of s.parts)
                if ((0, content_1.isWeapon)(p.kind) || p.kind === 'pd')
                    p.cooldown = 86400;
        }
        w.events = [];
        w.eventSeq = 0;
        (0, ships_1.event)(w, 'system', 'Impact range: two drifting dreadnoughts. Drives disabled and weapons safed; shields do not stop hull contact. Restart to repeat.', 0);
    }
    if (config.mode === 'damage') {
        const s = w.ships.find(s => s.team === 0);
        for (const p of s.parts.filter(p => p.kind === 'engine'))
            (0, ships_1.damagePart)(w, s, p, 999);
        (0, ships_1.splitDisconnected)(w, s);
        (0, ships_1.resolvePower)(s, 0);
        s.doctrine = s.initial.doctrine = 'sentry';
        (0, ships_1.event)(w, 'system', 'Damage lab: main drives severed. Rotation and weapons remain independent.', 0, s.id);
    }
    if (config.mode === 'nebula' || config.terrain) {
        w.terrain.push({ id: 'n1', kind: 'nebula', x: 80, y: -330, radius: 490, seed: 4 }, { id: 'n2', kind: 'nebula', x: -120, y: 530, radius: 320, seed: 13 });
        for (let i = 0; i < 9; i++)
            w.terrain.push({ id: `a${i}`, kind: 'asteroid', x: ((0, math_1.random)(w) - .5) * 1100, y: ((0, math_1.random)(w) - .5) * 2100, radius: 35 + (0, math_1.random)(w) * 55, seed: i * 17 + 23 });
    }
    else if (config.mode === 'skirmish' || config.mode === 'grand') {
        w.terrain.push({ id: 'a1', kind: 'asteroid', x: 0, y: -660, radius: 88, seed: 90 }, { id: 'a2', kind: 'asteroid', x: 90, y: 730, radius: 110, seed: 22 });
    }
    (0, scenarios_1.configureOperation)(w);
    const extent = Math.max(2000, ...w.ships.map(s => Math.hypot(s.x, s.y) + s.radius));
    w.width = Math.max(5200, extent * 2.6);
    w.height = w.width * .85;
    w.bounds = { center: { x: 0, y: 0 }, radius: extent + Math.max(1200, extent * .3), band: Math.max(700, extent * .15) };
    (0, asteroids_1.seedOutskirts)(w, extent);
    (0, drift_1.chartStorm)(w);
    for (const s of w.ships)
        s.home = { x: s.x, y: s.y };
    (0, observation_1.refreshSensors)(w);
    // The comparison lab must earn its initial target through the same reports as a player.
    if (w.mode === 'ramming') {
        const station = Array.from(w.contacts[0].values()).find(c => !c.neutral && c.team !== 0);
        if (station)
            (0, permissions_2.issue)(w, 'player', { type: 'mission', ships: w.ships.filter(s => s.team === 0).map(s => s.id),
                mission: { kind: 'ram', target: station.id }, priority: 15, note: 'Scenario starting order; freely overridable' });
    }
    if (w.mode === 'reactorrun') {
        const station = w.ships.find(s => s.team === 1 && s.hull === 'umbra');
        if (station)
            for (const s of w.ships.filter(s => s.team === 0))
                (0, permissions_2.issue)(w, 'player', { type: 'target', ships: [s.id], target: station.id, focus: 'reactors', priority: 15 });
    }
    (0, ships_1.event)(w, 'system', `${w.ships.length} vessels deployed. Captains standing by.`, 0);
    return w;
}
function weaponRange(s) { return Math.max(280, ...s.parts.filter(p => p.hp > 0 && (0, content_1.isWeapon)(p.kind)).map(p => (0, fire_control_4.mountStats)(p).range)); }
function planCaptain(w, s) {
    const dIntent = (0, permissions_1.winningIntent)(w, s, 'doctrine');
    s.doctrine = dIntent?.doctrine || s.initial.doctrine;
    const doctrine = content_1.DOCTRINES[s.doctrine];
    const nav = (0, permissions_1.winningIntent)(w, s, 'movement'), targetOrder = (0, permissions_1.winningIntent)(w, s, 'targeting'), power = (0, permissions_1.winningIntent)(w, s, 'power');
    for (const c of ['movement', 'targeting', 'power', 'doctrine'])
        s.activeBy[c] = (0, permissions_1.winningIntent)(w, s, c)?.actor || 'captain';
    if (s.neutral) {
        s.desired = { x: s.x, y: s.y };
        s.desiredVelocity = { x: 0, y: 0 };
        s.trace = 'Civic infrastructure · broadcasting navigation';
        return;
    }
    const reports = (0, observation_1.contactsForShip)(w, s);
    const contacts = reports.filter(c => !c.neutral && w.time - c.seen < 3);
    const home = (0, carriers_2.sortieHome)(w, s);
    if (s.sortie && home)
        s.sortie.home = home.id;
    let mission = nav?.mission || (home ? (0, carriers_2.wingMission)(w, s, home) : undefined) || { kind: doctrine.id === 'pusher' ? 'push' : doctrine.id === 'sentry' ? 'hold' : doctrine.id === 'broadside' ? 'broadside' : doctrine.id === 'bomber' ? 'strike' : 'engage' };
    s.currentMission = { ...mission };
    if (mission.kind !== 'hold')
        s.holdAt = undefined;
    let target = (0, fire_control_3.chooseTacticalTarget)(w, s, contacts, targetOrder?.targetPolicy || s.initial.targetPolicy || 'threat', targetOrder?.target || (mission.kind === 'push' || mission.kind === 'ram' ? undefined : mission.target));
    if (nav)
        (0, tactical_planner_1.orderedTactic)(w, s, nav);
    else if ((!home || (0, ai_capabilities_1.assessShip)(s).installedWeapons === 0) && dIntent?.doctrine !== 'sentry' && s.doctrine !== 'sentry' && s.doctrine !== 'pusher') {
        const old = s.tactical, plan = (0, tactical_planner_1.selectTactic)(w, s, contacts, doctrine, target, targetOrder?.target);
        if (old?.role !== plan.role || old?.target !== plan.target)
            s.avoidance = undefined;
        if (plan.role === 'ram') {
            target = contacts.find(c => c.id === plan.target);
            mission = { kind: 'ram', target: target?.id };
        }
        s.currentMission = { ...mission };
    }
    else
        s.tactical = undefined;
    s.aim = target?.id;
    // A movement lease cannot redirect fire. Lock steering to this report only,
    // even when an independent targeting lease or the guns select another hull.
    if (nav?.mission?.kind === 'ram')
        target = contacts.find(c => c.id === mission.target && c.team !== s.team);
    const d = target ? (0, math_1.dist)(s, target) : Infinity;
    const surface = target ? (0, fire_control_4.targetSurface)(s, target) : undefined;
    // A long-range auxiliary or disconnected mount must not strand the working
    // main battery outside its envelope. Explicit range orders remain authoritative.
    const fittedRange = mission.kind === 'engage' && mission.range === undefined
        ? (0, ai_capabilities_1.usefulWeaponRange)(s, true) || (0, ai_capabilities_1.usefulWeaponRange)(s) || 280 : weaponRange(s);
    const reach = mission.range ?? (s.doctrine === 'carrier' && (s.cap.launchReady || 0) > 0 ? 4000 : fittedRange) * doctrine.range * .88;
    const offset = target && surface ? Math.max(0, d - (0, math_1.dist)(s, surface)) + s.radius * .45 : 0;
    let range = reach + offset;
    // A close pass sweeps the bearing faster. Leave turning room around the
    // reported hull, and keep an operator's explicit range in the usual units.
    if (target && nav?.mission?.kind === 'orbit' && mission.range === undefined)
        range = Math.max(reach * .58 + offset, target.radius + s.radius + 80);
    const bank = target && mission.kind === 'broadside' ? (0, fire_control_4.broadsideBearing)(s, target, mission.side) : undefined;
    if (target && bank && mission.range === undefined)
        range = (0, fire_control_3.batteryEnvelope)(s, target, bank.heading, doctrine.range * .96).range;
    let desired = { x: s.x, y: s.y };
    let face = mission.facing ?? s.angle;
    let retreating = false;
    s.desiredVelocity = undefined;
    const departure = !nav?.mission && home ? (0, carriers_1.departureMotion)(w, s, home) : undefined;
    const allowPolicy = (!nav?.mission || nav.mission.kind === 'engage' && nav.mission.range === undefined) && !nav?.manual;
    let policy = allowPolicy && (doctrine.behavior === 'melee' || doctrine.behavior === 'guard') ? (0, behaviors_1.behaviorMotion)(w, s, doctrine, target) : undefined;
    if (allowPolicy && target && !doctrine.behavior && mission.kind === 'engage' &&
        (s.tactical?.role === 'melee' || nav && (0, ai_capabilities_1.assessShip)(s).contactBattery))
        policy = (0, engagement_motion_1.meleeMotion)(w, s, target);
    if (!nav && s.tactical && target) {
        if (!['melee', 'guard'].includes(s.tactical.role))
            policy = undefined;
        if (s.tactical?.role === 'recover')
            policy = (0, engagement_motion_1.recoveryMotion)(w, s, target);
        if (s.tactical?.role === 'screen') {
            const ally = w.ships.find(a => a.team === s.team && a.id === s.tactical?.ally);
            if (ally)
                policy = (0, engagement_motion_1.screeningMotion)(w, s, target, ally);
        }
        if (s.tactical?.role === 'fire-support')
            policy = (0, engagement_motion_1.supportBatteryMotion)(w, s, target);
        if (s.tactical?.role === 'withdraw') {
            const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), point = { x: target.x + n.x * (target.radius + s.radius + Math.max(600, weaponRange(s) * .9)), y: target.y + n.y * (target.radius + s.radius + Math.max(600, weaponRange(s) * .9)) };
            policy = { point, velocity: (0, navigation_2.arrivalVelocity)(s, point), heading: Math.atan2(target.y - s.y, target.x - s.x), trace: 'Damaged · opening a bounded firing gap' };
        }
    }
    if (!nav) {
        const specialist = (0, specialist_behaviors_1.specialistMotion)(w, s, target);
        if (specialist)
            policy = specialist;
    }
    if (!nav && !dIntent && !policy && !departure && home && target && mission.kind === 'engage' && mission.target === target.id)
        policy = (0, carriers_1.wingPressure)(w, s, home, target, fittedRange);
    if (departure) {
        desired = departure.point;
        s.desiredVelocity = departure.velocity;
        face = departure.heading;
        s.trace = 'Protected flight gallery · clearing launch aperture';
    }
    else if (policy) {
        desired = policy.point;
        s.desiredVelocity = policy.velocity;
        face = policy.heading;
        s.trace = policy.trace;
    }
    else if (mission.kind === 'push') {
        const push = (0, salvage_1.planPusher)(w, s, reports, mission);
        if (push) {
            desired = push.point;
            s.desiredVelocity = push.velocity;
            face = push.heading;
            s.trace = push.trace;
        }
        else {
            s.pushPlan = undefined;
            s.trace = 'Following assault · seeking observed wreck ammunition';
            if (target) {
                const n = (0, math_1.normalize)(s.x - target.x, s.y - target.y), stand = Math.max(target.radius + 2600, Math.min(9000, range * 1.5));
                desired = { x: target.x + n.x * stand, y: target.y + n.y * stand };
                face = Math.atan2(target.y - s.y, target.x - s.x);
            }
        }
    }
    else if (s.tactical?.role === 'launch-support' && !nav) {
        const station = (0, carriers_2.carrierStation)(w, s, target);
        desired = station.point;
        face = station.heading;
        s.trace = `Carrier station · ${s.wingPlan?.phase || 'preparing wing'}`;
    }
    else if (mission.kind === 'move' && mission.point) {
        desired = { ...mission.point };
        face = Math.atan2(desired.y - s.y, desired.x - s.x);
        s.trace = (0, math_1.dist)(s, desired) < 20 ? 'Waypoint reached; holding' : 'Transiting to assigned waypoint';
    }
    else if (mission.kind === 'hold') {
        desired = mission.point || (s.holdAt ?? (s.holdAt = { x: s.x, y: s.y }));
        face = mission.facing ?? (target ? Math.atan2(target.y - s.y, target.x - s.x) : s.angle);
        s.trace = 'Holding position; weapons autonomous';
    }
    else if (mission.kind === 'retreat') {
        retreating = true;
        desired = mission.point || { x: (s.team === 0 ? -1 : 1) * 2200, y: s.y };
        face = Math.atan2(desired.y - s.y, desired.x - s.x);
        s.trace = 'Withdrawing under available thrust';
    }
    else if (mission.kind === 'escort' && mission.target) {
        const anchor = w.ships.find(x => x.id === mission.target && x.team === s.team);
        if (anchor) {
            const toThreat = target ? (0, math_1.normalize)(target.x - anchor.x, target.y - anchor.y) : { x: s.team === 0 ? 1 : -1, y: 0 };
            const slot = (0, traffic_1.trafficSlot)(w, s, `escort:${anchor.root}`);
            const spacing = Math.max(160, s.radius * 2.8 + 48);
            const lane = (0, traffic_1.signedLane)(slot) * spacing;
            const stand = Math.max(280, anchor.radius + s.radius + 80);
            desired = { x: anchor.x + toThreat.x * stand - toThreat.y * lane, y: anchor.y + toThreat.y * stand + toThreat.x * lane };
            // Escorting a hollow capital is not an instruction to cut through its spars.
            // Route around its public friendly envelope only while the actual segment hits material.
            if (anchor.compound && castPart(anchor, s, desired)) {
                const a = Math.atan2(s.y - anchor.y, s.x - anchor.x), b = Math.atan2(desired.y - anchor.y, desired.x - anchor.x);
                const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a)), next = a + Math.sign(delta || 1) * Math.min(Math.abs(delta), .42);
                const clearance = anchor.radius + s.radius + Math.max(180, s.radius * 2);
                desired = { x: anchor.x + Math.cos(next) * clearance, y: anchor.y + Math.sin(next) * clearance };
            }
            const follow = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: follow.x + anchor.vx, y: follow.y + anchor.vy }, s.cap.maxSpeed);
            face = target ? Math.atan2(target.y - s.y, target.x - s.x) : anchor.angle;
            s.trace = `Screening ${anchor.name}`;
        }
        else
            s.trace = 'Escort reference unavailable; holding';
    }
    else if (mission.kind === 'ram' && !target) {
        s.desiredVelocity = { x: 0, y: 0 };
        s.trace = 'Ram contact lost · braking until reacquired';
    }
    else if (target && mission.kind === 'ram') {
        const point = (0, fire_control_4.interceptPoint)(s, (0, fire_control_4.targetSurface)(s, target), Math.max(30, s.cap.maxSpeed), 150);
        desired = { x: point.x, y: point.y };
        const direction = (0, math_1.normalize)(point.x - s.x, point.y - s.y);
        s.desiredVelocity = { x: direction.x * s.cap.maxSpeed, y: direction.y * s.cap.maxSpeed };
        face = Math.atan2(direction.y, direction.x);
        s.trace = 'Committed collision course · no special impact bonus';
    }
    else if (target && (mission.kind === 'strike' || mission.kind === 'engage' && mission.range === undefined && target.radius > s.radius * 7 && fittedRange < target.radius * .8)) {
        const run = (0, assault_navigation_1.gapRun)(w, s, target, targetOrder?.focus === 'reactors') || (0, strike_runs_1.strikeRun)(w, s, target, mission.side ?? (s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1));
        desired = run.point;
        s.desiredVelocity = run.velocity;
        face = run.heading;
        s.trace = run.trace;
        s.navigation = { phase: run.trace, range: d, desiredRange: range, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else if (target) {
        const toward = (0, math_1.normalize)(target.x - s.x, target.y - s.y);
        // An explicit Engage is face-and-track. Orbit is intentional, never a side effect of range keeping.
        const orbit = mission.kind === 'orbit' ? 1 : !nav?.mission && doctrine.orbit >= .5 ? doctrine.orbit : 0;
        const side = mission.side ?? (s.id.charCodeAt(s.id.length - 1) % 2 ? 1 : -1);
        desired = { x: target.x - toward.x * range, y: target.y - toward.y * range };
        // A high-speed pursuer can cross its entire battery reach in one second.
        // Keep stand-off fits on the conservative approach curve in fleet traffic.
        const pursue = fittedRange < s.cap.maxSpeed && !nav && mission.kind === 'engage' && s.tactical?.role === 'engage' &&
            surface && (0, math_1.dist)(s, surface) > fittedRange && w.time - target.seen < .8;
        s.desiredVelocity = (0, navigation_2.combatVelocity)(s, target, range, orbit, side, !!pursue);
        if (mission.kind === 'flank') {
            const key = `${nav?.id ?? 0}:${target.id}:${side}`;
            if (s.flankAnchor?.key !== key)
                s.flankAnchor = { key, axis: (0, math_1.rotate)(-toward.x, -toward.y, side * Math.PI * .52) };
            desired = { x: target.x + s.flankAnchor.axis.x * range, y: target.y + s.flankAnchor.axis.y * range };
            const v = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: v.x + target.vx, y: v.y + target.vy }, s.cap.maxSpeed);
        }
        face = Math.atan2(target.y - s.y, target.x - s.x);
        let beam;
        if (bank) {
            s.broadside = { target: target.id, side: bank.side };
            if (nav?.mission || d < range * 1.4 || s.cap.anchored) {
                face = bank.heading;
                const turning = Math.abs((0, math_1.normAngle)(face - s.angle)) > .15;
                beam = `${turning ? 'Turning to' : 'Holding'} ${bank.side === -1 ? 'port' : 'starboard'} broadside`;
            }
            else
                beam = 'Closing for broadside';
        }
        if (!nav && mission.kind === 'engage' && s.tactical?.role === 'engage' && d < range * 1.6) {
            const heading = (0, ai_capabilities_1.survivingBatteryHeading)(s, face);
            if (heading !== undefined) {
                face = heading;
                beam = 'Tracking with surviving battery';
            }
        }
        if (mission.point && mission.leash) {
            const le = (0, math_1.dist)(desired, mission.point);
            if (le > mission.leash) {
                const v = (0, math_1.normalize)(desired.x - mission.point.x, desired.y - mission.point.y);
                desired = { x: mission.point.x + v.x * mission.leash, y: mission.point.y + v.y * mission.leash };
                s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            }
        }
        const closing = (s.vx - target.vx) * toward.x + (s.vy - target.vy) * toward.y;
        s.trace = `${beam || (mission.kind === 'flank' ? 'Taking assigned attack bearing' : orbit ? 'Controlled orbit' : d > range * 1.1 ? 'Closing to firing envelope' : d < range * .9 ? 'Opening range' : 'Matching velocity / holding range')} · ${Math.round(range)} m`;
        s.navigation = { phase: s.trace.split(' · ')[0], range: d, desiredRange: range, closingSpeed: closing, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else {
        const last = reports.filter(c => !c.neutral).sort((a, b) => b.seen - a.seen)[0];
        if (last) {
            const age = w.time - last.seen, advance = Math.min(age, 8), sweep = Math.max(0, age - 5) * 30;
            const phase = w.time * .15 + (0, math_2.hash)(s.id.length + s.id.charCodeAt(s.id.length - 1)) * 6.28;
            desired = { x: last.x + last.vx * advance + Math.cos(phase) * Math.min(650, sweep), y: last.y + last.vy * advance + Math.sin(phase) * Math.min(650, sweep) };
            s.trace = 'Searching last report · bounded local sweep';
        }
        else {
            const phase = w.time * .08 + (0, math_2.hash)(s.id.charCodeAt(s.id.length - 1)) * 6.28;
            const reach = Math.min(1000, (w.bounds?.radius || 2400) * .25);
            desired = { x: Math.cos(phase) * reach, y: Math.sin(phase) * reach };
            s.trace = 'Sweeping operation center for contact';
        }
        face = (0, math_1.dist)(desired, s) > 12 ? Math.atan2(desired.y - s.y, desired.x - s.x) : s.angle;
    }
    if (s.sortie && home && !nav?.mission && mission.kind === 'move')
        s.trace = `Wing ${home.wingPlan?.phase || 'muster'} · regrouping with ${home.name}`;
    // An autonomous gunship closing to range needs the same chart as an
    // ordered Engage. Wings and specialist policies have their own approaches.
    let rockWaypoint;
    const autoClose = !nav && !s.sortie && s.tactical?.role === 'engage' && target && surface &&
        (0, math_1.dist)(s, surface) > fittedRange && (!w.bounds || (0, math_1.dist)(target, w.bounds.center) < w.bounds.radius);
    if ((nav?.mission || autoClose) && !s.departure && !s.assault && !w.chart && s.cap.acceleration > 0 &&
        (mission.kind === 'move' || mission.kind === 'engage' && target && !policy && !mission.leash && d > range)) {
        // An Engage station can land inside the rock. Plan along the sight line
        // to the report, then resume ordinary range keeping as soon as it clears.
        const goal = mission.kind === 'engage' && target ? target : desired;
        const leg = (0, rock_navigation_1.rockLeg)(w, s, goal, autoClose ? desired : undefined);
        if (leg) {
            if (leg.point !== goal) {
                desired = leg.point;
                // This is a bend in a through route, not a station to stop at.
                const n = (0, math_1.normalize)(desired.x - s.x, desired.y - s.y);
                const speed = Math.min(s.cap.maxSpeed, Math.sqrt(.4 * s.cap.acceleration * (0, math_1.dist)(s, desired)));
                s.desiredVelocity = { x: n.x * speed, y: n.y * speed };
            }
            rockWaypoint = desired;
            face = leg.extract ? s.angle : Math.atan2(desired.y - s.y, desired.x - s.x);
            s.trace = leg.extract ? 'Clearing rock gap' : 'Routing around charted rocks';
        }
    }
    // A departing wing must go around its carrier, not accelerate through its rear shell.
    // This is ordinary friendly-material routing; it does not grant collision immunity or use foes' hidden state.
    if (!s.departure && !['hold', 'ram', 'push'].includes(mission.kind))
        for (const ally of w.ships) {
            if (ally === s || ally.team !== s.team || ally.radius < s.radius * 1.7 || (0, math_1.dist)(s, ally) > ally.radius + s.radius + 1400)
                continue;
            if (!castPart(ally, s, desired))
                continue;
            const a = Math.atan2(s.y - ally.y, s.x - ally.x), b = Math.atan2(desired.y - ally.y, desired.x - ally.x);
            const clearance = ally.radius + s.radius + Math.max(220, s.radius * 3), delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
            const next = (0, math_1.dist)(s, ally) < clearance * .97 ? a : a + Math.sign(delta || 1) * Math.min(Math.abs(delta), .38);
            desired = { x: ally.x + Math.cos(next) * clearance, y: ally.y + Math.sin(next) * clearance };
            const v = (0, navigation_2.arrivalVelocity)(s, desired);
            s.desiredVelocity = (0, navigation_2.limited)({ x: v.x + ally.vx, y: v.y + ally.vy }, s.cap.maxSpeed);
            face = Math.atan2(desired.y - s.y, desired.x - s.x);
            s.trace = 'Clearing friendly hull · exterior departure lane';
            break;
        }
    // Doctrine pursuit stays within the public operation envelope. Direct player waypoints remain
    // possible outside it, at the cost of traversing the debris belt, not invisible teleport walls.
    if (w.bounds && !['move', 'retreat', 'hold'].includes(mission.kind)) {
        const r = Math.hypot(desired.x - w.bounds.center.x, desired.y - w.bounds.center.y), limit = Math.max(w.bounds.radius * .88, (w.bounds.stormRadius ?? w.bounds.radius) - w.bounds.band * .6 - s.radius);
        if (r > limit) {
            desired = { x: w.bounds.center.x + (desired.x - w.bounds.center.x) / r * limit, y: w.bounds.center.y + (desired.y - w.bounds.center.y) / r * limit };
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            s.trace = 'Returning to operation envelope';
        }
    }
    // Combat orders can carry two opponents into the rim rocks long before
    // the gas. Brake on projected stopping distance, leaving direct courses
    // and intentional contact alone. Keep the intended station visible.
    if (!nav?.manual && !departure && w.bounds?.stormRadius && s.cap.acceleration > 0 &&
        !['move', 'retreat', 'hold', 'ram', 'push'].includes(mission.kind) && s.desiredVelocity) {
        const b = w.bounds, speed = Math.hypot(s.vx, s.vy);
        const span = ((0, navigation_2.reportedStoppingDistance)(s) ?? 0) / Math.max(1, speed) + .8;
        const stop = { x: s.x + s.vx * span, y: s.y + s.vy * span };
        const outward = (s.x - b.center.x) * s.desiredVelocity.x + (s.y - b.center.y) * s.desiredVelocity.y;
        if (outward > 0 && (0, math_1.dist)(stop, b.center) + s.radius > b.radius && (0, math_1.dist)(stop, b.center) > (0, math_1.dist)(s, b.center)) {
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, b.center);
            rockWaypoint = undefined;
            s.trace = 'Braking before the outer belt';
            s.navigation.phase = s.trace;
        }
    }
    if (!nav?.manual && w.chart && !s.assault) {
        const route = (0, station_navigation_1.routeWaypoint)(w, s, desired);
        if (route.routed) {
            desired = route.point;
            s.desiredVelocity = (0, navigation_2.arrivalVelocity)(s, desired);
            face = Math.atan2(desired.y - s.y, desired.x - s.x);
            s.trace = route.blocked ? 'Charted passage too narrow / destination in material' : 'Transiting charted station passage';
        }
    }
    if (policy || !target || ['move', 'hold', 'retreat', 'escort', 'ram'].includes(mission.kind))
        s.navigation = { phase: s.trace, brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    if (rockWaypoint === desired) {
        s.navigation.rockRoute = true;
        s.navigation.phase = s.trace;
    }
    s.navigation.reason = (0, components_1.capabilityReason)(s);
    if (s.cap.acceleration < .02 && (0, math_1.dist)(desired, s) > 40) {
        s.navigation.reason = s.navigation.reason || 'No surviving powered propulsion';
        s.trace = s.navigation.reason + ' · remaining weapon orders continue';
    }
    if (!nav?.manual) {
        // A rock detour supplies velocity and facing only. Keep the operator's
        // Move destination visible, including waypoints beyond the storm front.
        s.desired = s.navigation.rockRoute && mission.kind === 'move' && mission.point ? { ...mission.point } : desired;
        s.desiredAngle = face;
    }
    if (power?.power)
        s.power = { ...power.power };
    else
        s.power = (0, tactical_planner_1.tacticalPower)(s, doctrine, mission, nav, d, range);
    (0, tactical_planner_1.recordProgress)(w, s);
}
function moveShip(w, s, dt) {
    if (!s.parts.length)
        return;
    if (s.springUntil !== undefined && (s.springUntil <= w.tick || s.cap.acceleration <= 0))
        s.springUntil = undefined;
    if (s.driveBurn && (w.tick > s.driveBurn.until || (s.driveBurn.id === 'pivot' ? s.cap.turn : s.cap.acceleration) <= 0)) {
        s.driveBurn = undefined;
        s.boostSide = undefined;
    }
    if (s.pivotBrakeUntil !== undefined && (w.tick > s.pivotBrakeUntil || s.cap.turn <= 0 || s.omega === 0))
        s.pivotBrakeUntil = undefined;
    if (s.cap.anchored) {
        s.vx = 0;
        s.vy = 0;
        s.omega = 0;
        s.controlForce = { x: 0, y: 0 };
        s.throttle = 0;
        return;
    }
    if (s.cap.acceleration <= 0 && s.cap.turn <= 0) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.angle = (0, math_1.normAngle)(s.angle + s.omega * dt);
        s.throttle = 0;
        s.controlForce = { x: 0, y: 0 };
        s.hitFlash = Math.max(0, s.hitFlash - dt);
        return;
    }
    const owner = (0, permissions_1.winningIntent)(w, s, 'movement');
    const manual = owner?.manual;
    if (manual?.brake) {
        // Cut the burn before applying torque. The spent charge still has to recover.
        if (s.driveBurn?.id === 'pivot' && s.omega)
            s.pivotBrakeUntil = s.driveBurn.until;
        s.driveBurn = undefined;
        s.boostUntil = undefined;
        s.boostSide = undefined;
        s.reverseUntil = undefined;
    }
    const burn = s.driveBurn;
    const charging = burn?.id === 'breach' && burn.until - w.tick >= abilities_1.BREACH_BRAKE_TICKS;
    // Contractile drives trade sustained forward thrust for vectoring.
    // Only a live helm uses the pilot response curve. Captains keep their
    // existing station and braking model. A neutral stick still coasts.
    const flex = !!(manual && s.morphology && s.cap.brains);
    const lateral = flex ? 1.2 : .4, reverse = flex ? 1.35 : .78;
    const cruise = s.cap.maxSpeed * (flex ? .78 : 1);
    const yaw = manual?.turn;
    const direct = yaw !== undefined;
    let desired, face = s.desiredAngle;
    if (manual) {
        face = direct ? s.angle : manual.heading;
        desired = direct ? { x: s.vx, y: s.vy } : (0, math_1.rotate)(manual.throttle * cruise, manual.strafe * cruise * lateral, face);
        s.trace = 'Manual helm · persistent mission resumes on release';
        s.activeBy.movement = owner.actor;
        s.navigation = { phase: 'Manual helm', brakingDistance: (0, navigation_2.reportedStoppingDistance)(s) };
    }
    else {
        // Stationary intentions refresh arrival continuously instead of holding a stale full-speed setpoint.
        desired = s.desiredVelocity ? { ...s.desiredVelocity } : (0, navigation_2.arrivalVelocity)(s, s.desired);
        if (!s.avoidance || w.tick - s.avoidance.tick >= 3) {
            const spread = s.currentMission.kind === 'ram' || s.currentMission.kind === 'push' || s.departure ? desired : (0, navigation_1.spreadVelocity)(w, s, desired);
            const avoid = (0, navigation_2.avoidTraffic)(w, s, spread, nearby(w, s.x, s.y, s.radius + Math.max(950, ((0, navigation_2.reportedStoppingDistance)(s) ?? 5000) * 2 + 300)));
            s.avoidance = { tick: w.tick, ...avoid };
        }
        desired = s.avoidance.velocity;
        s.navigation.avoiding = s.avoidance.turnBlocked ? 'turn held for friendly clearance' : s.avoidance.obstacle;
    }
    // Brake angular velocity before the required bearing, with no turn authority invented for damage.
    const error = (0, math_1.normAngle)(face - s.angle);
    // Direct turn requests a rate, never a future bearing. Key-up arrests rotation
    // with available torque, so holding a turn cannot queue revolutions on a carrier.
    // A short contraction takes up slack quickly in either direction.
    // Separate that initial response from the lower sustained turning rate.
    const steering = s.cap.turn * (flex ? 8 : 1);
    const torque = s.cap.turn * (flex ? 18 : burn?.id === 'pivot' || s.pivotBrakeUntil !== undefined ? 10 : 1);
    let omega = direct ? yaw * Math.min(1.35, Math.sqrt(.8 * steering)) :
        (!owner?.manual && s.avoidance?.turnBlocked) ? 0 : Math.sign(error) * Math.min(1.35, Math.abs(error) * 2, Math.sqrt(2 * steering * Math.abs(error)) * .86);
    // A cancelled turn spends only its remaining counter-thrust to arrest the spin.
    if (s.pivotBrakeUntil !== undefined)
        omega = 0;
    else if (burn?.id === 'pivot') {
        const side = s.boostSide === 'port' ? -1 : 1;
        let remaining = (0, math_1.normAngle)((burn.heading - s.angle) * side);
        // Resolve the half-turn tie in the requested direction even when already spinning.
        if (remaining < -Math.PI / 2)
            remaining += Math.PI * 2;
        // A slower bank may only turn partway. Reserve torque to arrest the spin before expiry.
        const stopRate = torque * (burn.until - w.tick) * math_1.DT;
        omega = side * Math.sign(remaining) * Math.min(2.8, stopRate, Math.abs(remaining) * 7, Math.sqrt(2 * torque * Math.abs(remaining)) * .9);
    }
    else if (charging)
        omega *= .2;
    s.omega += (0, math_1.clamp)(omega - s.omega, -torque * dt, torque * dt);
    s.angle = (0, math_1.normAngle)(s.angle + s.omega * dt);
    let dv;
    if (direct && manual) {
        // Apply thrust in the current hull frame. Unpowered axes coast in world space.
        const local = (0, math_1.rotate)(s.vx, s.vy, -s.angle);
        if (manual.brake) {
            dv = { x: -local.x / dt, y: -local.y / dt };
        }
        else {
            const force = (0, navigation_2.limited)({ x: manual.throttle, y: manual.strafe }, 1);
            dv = { x: force.x * s.cap.acceleration * (force.x < 0 ? reverse : 1), y: force.y * s.cap.acceleration * lateral };
            if (flex && force.x > 0 && !force.y && yaw) {
                // Bend a powered stroke into the turn. Q/E always has priority.
                const bend = (0, math_1.clamp)(-local.y * 2, -s.cap.acceleration, s.cap.acceleration) * Math.abs(yaw);
                dv.y = bend;
                dv.x = Math.sqrt(Math.max(0, dv.x * dv.x - bend * bend));
            }
            // Project the next velocity onto the speed limit. Keep the sideways
            // impulse at cruise and allow a faster drifting hull to redirect.
            const ceiling = Math.max(cruise, Math.hypot(local.x, local.y));
            const next = { x: local.x + dv.x * dt, y: local.y + dv.y * dt };
            if (Math.hypot(next.x, next.y) > ceiling && s.cap.acceleration > 0) {
                const goal = (0, navigation_2.limited)(next, ceiling);
                const x = (goal.x - local.x) / dt, y = (goal.y - local.y) / dt;
                // Scale the complete correction to fit the weaker jet, preserving
                // its direction so component clipping cannot add excess speed.
                const load = Math.max(1, Math.abs(x) / (s.cap.acceleration * (x < 0 ? reverse : 1)), Math.abs(y) / (s.cap.acceleration * lateral));
                dv = { x: x / load, y: y / load };
            }
        }
    }
    else
        dv = (0, math_1.rotate)((desired.x - s.vx) * 1.6, (desired.y - s.vy) * 1.6, -s.angle);
    // Recompute from live acceleration every substep so damage and power loss cut thrust.
    let ax = (0, math_1.clamp)(dv.x, -s.cap.acceleration * reverse, s.cap.acceleration);
    let ay = (0, math_1.clamp)(dv.y, -s.cap.acceleration * lateral, s.cap.acceleration * lateral);
    if (flex && manual?.brake) {
        const stop = (0, navigation_2.limited)(dv, s.cap.acceleration * 2.4);
        ax = stop.x;
        ay = stop.y;
    }
    if (s.boostUntil !== undefined && w.tick <= s.boostUntil) {
        if (s.boostSide) {
            // An equal counter-burn takes out the side kick on a steady
            // heading. Turning, damage or a collision still affects the exit.
            const outward = s.boostUntil - w.tick >= Math.round(.4 / math_1.DT);
            ay = (s.boostSide === 'port' ? -1 : 1) * (outward ? 1 : -1) * s.cap.acceleration * 6;
        }
        else {
            const forward = s.vx * Math.cos(s.angle) + s.vy * Math.sin(s.angle);
            ax = (0, math_1.clamp)((s.cap.maxSpeed * 1.45 - forward) / dt, 0, s.cap.acceleration * 5);
        }
    }
    else if (s.reverseUntil !== undefined && w.tick <= s.reverseUntil) {
        // Brake the closing axis first, then spend the rest of the burn backing out.
        // Never pull an already faster retreat forward or erase lateral momentum.
        const forward = s.vx * Math.cos(s.angle) + s.vy * Math.sin(s.angle);
        ax = forward > 0 ? -Math.min(forward / dt, s.cap.acceleration * 16)
            : -(0, math_1.clamp)((s.cap.maxSpeed * .5 + forward) / dt, 0, s.cap.acceleration * 5);
    }
    else if (burn && burn.id !== 'pivot') {
        const local = (0, math_1.rotate)(s.vx, s.vy, -s.angle), a = s.cap.acceleration;
        if (burn.id === 'pounce') {
            const stroke = (0, living_helm_1.pounceForce)(w, s, dt, burn.until - w.tick);
            ax = stroke.x;
            ay = stroke.y;
        }
        else if (burn.id === 'brake') {
            const stop = (0, navigation_2.limited)({ x: -local.x / dt, y: -local.y / dt }, a * 8);
            ax = stop.x;
            ay = stop.y;
        }
        else if (burn.id === 'slide') {
            const side = s.boostSide === 'port' ? -1 : 1;
            ay = side * (0, math_1.clamp)((s.cap.maxSpeed * .65 - side * local.y) / dt, 0, a * 4);
        }
        else {
            // A breach commits the bow. Counter-thrust arrests only forward motion.
            ax = charging ? (0, math_1.clamp)((s.cap.maxSpeed - local.x) / dt, 0, a * 6) : -(0, math_1.clamp)(local.x / dt, 0, a * 12);
            ay = 0;
        }
    }
    if (manual && owner.actor === s.barrageActor && !manual.brake && s.cap.acceleration > 0 && w.tick <= (s.barrageUntil ?? -1) &&
        (0, content_1.weaponDelivery)(s.initial.weapon) === 'contact' && (!burn || burn.id === 'pounce' && !burn.returning && !s.boostSide) &&
        (s.staticParts?.modules ?? s.parts).some(p => (0, abilities_1.liveMount)(s, p))) {
        const limitedAx = (0, living_helm_1.feedingForce)(w, s, dt, ax);
        if (limitedAx < ax - .01)
            s.navigation.phase = 'Matching bite range';
        ax = limitedAx;
    }
    const acc = (0, math_1.rotate)(ax, ay, s.angle);
    s.controlForce = { x: (0, math_1.clamp)(ax / Math.max(.01, s.cap.acceleration), -1, 1), y: (0, math_1.clamp)(ay / Math.max(.01, s.cap.acceleration * lateral), -1, 1) };
    s.vx += acc.x * dt;
    s.vy += acc.y * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.throttle = (0, math_1.clamp)(ax / Math.max(.01, s.cap.acceleration), 0, 1);
    s.hitFlash = Math.max(0, s.hitFlash - dt);
    s.navigation.brakingDistance = (0, navigation_2.reportedStoppingDistance)(s);
}
function rebuildSpatial(w, sweepSeconds = 0) { (0, spatial_1.indexPhase)(w, sweepSeconds); }
function nearby(w, x, y, r) { return (0, spatial_1.queryBodies)(w, x, y, r); }
const castPart = tiles_1.raycastTile;
function shieldSector(s, point) { const p = (0, math_1.rotate)(point.x - s.x, point.y - s.y, -s.angle); return ((Math.round(Math.atan2(p.y, p.x) / (Math.PI / 2)) % 4) + 4) % 4; }
function traceShot(w, p, a, b) {
    let hit;
    const rockHit = (0, asteroids_1.firstRockHit)(w, a, b);
    let terrainHit = rockHit?.t ?? Infinity, hitRock = rockHit?.rock;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const candidates = nearby(w, mid.x, mid.y, (0, math_1.dist)(a, b) / 2 + 230);
    for (const s of candidates) {
        if (s.id === p.source || !s.parts.length)
            continue;
        if (!s.neutral && s.team === p.team) {
            // Contact tools cannot reach THROUGH a friendly hull. Preserve the game's
            // no-friendly-weapon-damage rule while stopping at actual allied material.
            if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
                const blocker = castPart(s, a, b);
                if (blocker && blocker.t < terrainHit) {
                    terrainHit = blocker.t;
                    hitRock = undefined;
                }
            }
            continue;
        }
        const circle = (0, math_1.segmentCircle)(a, b, s, (s.cap.shieldRadius || s.radius * 1.08));
        if (circle === null)
            continue;
        const cp = { x: a.x + (b.x - a.x) * circle, y: a.y + (b.y - a.y) * circle };
        const sector = shieldSector(s, cp);
        if (s.shields[sector] > shields_1.SHIELD_DOWN_MJ && (0, math_1.dist)(a, s) > (s.cap.shieldRadius || s.radius * 1.08) + .01) {
            if (!hit || circle < hit.t)
                hit = { s, t: circle, point: cp, sector };
            continue;
        }
        const part = castPart(s, a, b);
        if (part && (!hit || part.t < hit.t))
            hit = { s, t: part.t, point: part.point, part: part.part };
    }
    if (terrainHit <= (hit?.t ?? Infinity) && terrainHit !== Infinity) {
        p.x = a.x + (b.x - a.x) * terrainHit;
        p.y = a.y + (b.y - a.y) * terrainHit;
        if (hitRock)
            (0, asteroids_1.strikeRock)(w, hitRock, p.damage, undefined, { x: p.vx, y: p.vy });
        if (p.salvo && hitRock)
            (0, flight_recorder_1.volleyHit)(w, p, 'cover', 1);
        w.effects.push({ kind: 'spark', x: p.x, y: p.y, vx: 0, vy: 0, life: .35, maxLife: .35, size: 15, team: p.team });
        return true;
    }
    if (!hit)
        return false;
    p.x = hit.point.x;
    p.y = hit.point.y;
    const s = hit.s, source = w.ships.find(s => s.id === p.source);
    w.metrics.hits++;
    if (hit.sector !== undefined) {
        const factor = content_1.WEAPONS[p.kind].shieldFactor;
        const i = hit.sector, absorbed = (0, shields_1.absorbShield)(s, i, p.damage * factor);
        (0, flight_recorder_1.recordWork)(w, s, 'field', absorbed);
        if (i === 0)
            (0, flight_recorder_1.recordWork)(w, s, 'shield', absorbed);
        if (p.salvo)
            (0, flight_recorder_1.volleyHit)(w, p, 'shield', absorbed);
        if (p.kind === 'claw' && absorbed > 0)
            (0, living_helm_1.landedBite)(w, source, s);
        if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
            w.metrics.meleeShieldDamage = (w.metrics.meleeShieldDamage || 0) + absorbed;
            if (source?.combat)
                source.combat.contactShieldDamage = (source.combat.contactShieldDamage || 0) + absorbed;
        }
        s.flash[i] = 1;
        p.damage = Math.max(0, p.damage - absorbed / factor);
        if (source) {
            source.damageDealt += absorbed;
            const stats = source.combat ?? (source.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
            stats.shieldDamage += absorbed;
        }
        if (content_1.WEAPONS[p.kind].shieldDisruption && absorbed > 0) {
            s.shieldDisruption ?? (s.shieldDisruption = [0, 0, 0, 0]);
            s.shieldDisruption[hit.sector] = Math.max(s.shieldDisruption[hit.sector], content_1.WEAPONS[p.kind].shieldDisruption || 0);
            w.metrics.shieldSuppressed = (w.metrics.shieldSuppressed || 0) + 1;
        }
        s.damageTaken += absorbed;
        if (s.tactical?.role === 'screen' && absorbed > 0)
            w.metrics.screenAbsorbed = (w.metrics.screenAbsorbed || 0) + absorbed;
        if (p.damage > 1) {
            // A nearly empty shield must not erase the rest of a heavy shell just because
            // the hull lies beyond THIS tick's segment. Residual energy keeps travelling.
            const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y), inside = { x: hit.point.x + dir.x * .03, y: hit.point.y + dir.y * .03 };
            p.x = inside.x;
            p.y = inside.y;
            return (0, math_1.dist)(inside, b) > .03 ? traceShot(w, p, inside, b) : false;
        }
        return true;
    }
    if (hit.part) {
        const taken = s.damageTaken;
        if ((0, math_1.dist)(a, s) < (s.cap.shieldRadius || s.radius) && s.shields.some(v => v > shields_1.SHIELD_DOWN_MJ))
            w.metrics.underShieldHits = (w.metrics.underShieldHits || 0) + 1;
        let damage = p.damage;
        if (content_1.WEAPONS[p.kind].drainFactor) {
            const drained = (0, carriers_2.drainLocalEnergy)(w, s, hit.part, p.damage * (content_1.WEAPONS[p.kind].drainFactor || 0));
            if (source?.combat)
                source.combat.ionDrain += drained;
            if (drained > 0)
                w.effects.push({ kind: 'ion', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: .5, maxLife: .5, size: Math.max(30, (s.cellSize || 7) * 2), team: s.team });
        }
        const material = content_1.ARMORS[hit.part.material || 'steel'];
        const resistance = (hit.part.kind === 'armor' || hit.part.armored) ? content_1.WEAPONS[p.kind].armorFactor * (content_1.WEAPONS[p.kind].damageType === 'energy' ? material.energy : material.kinetic) : 1;
        const hpBefore = hit.part.hp;
        const burst = (0, weapon_primitives_1.splitImpact)(p.kind, s.parts, hit.part, damage, p.splashScale || 1);
        (0, ships_1.damagePart)(w, s, hit.part, (burst?.direct ?? damage) * resistance, source, 'fire');
        if ((0, content_1.weaponDelivery)(p.kind) === 'contact') {
            const dealt = hpBefore - hit.part.hp;
            w.metrics.meleeHits = (w.metrics.meleeHits || 0) + 1;
            w.metrics.meleeHullDamage = (w.metrics.meleeHullDamage || 0) + dealt;
            if (p.kind === 'claw' && dealt > 0)
                (0, living_helm_1.landedBite)(w, source, s);
            (0, flight_recorder_1.recordBattery)(w, source, s, p, dealt);
            if (source?.combat) {
                source.combat.contactHits = (source.combat.contactHits || 0) + 1;
                source.combat.contactDamage = (source.combat.contactDamage || 0) + dealt;
            }
            const residual = Math.max(0, damage - dealt / Math.max(.0001, resistance));
            if (hit.part.hp <= 0 && p.penetration > 0 && residual > 1e-7) {
                const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y), next = { x: hit.point.x + dir.x * .05, y: hit.point.y + dir.y * .05 };
                if ((b.x - next.x) * dir.x + (b.y - next.y) * dir.y > 0) {
                    p.damage = residual;
                    p.penetration--;
                    traceShot(w, p, next, b);
                }
            }
            w.effects.push({ kind: s.cap.brains !== undefined ? 'blood' : 'spark', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: .4, maxLife: .4, size: 12 * Math.sqrt(p.caliber || 1), team: s.team });
            return true;
        }
        if (burst) {
            const profile = content_1.WEAPONS[p.kind];
            for (const [part, amount] of burst.neighbors) {
                const armor = content_1.ARMORS[part.material || 'steel'];
                const factor = part.kind === 'armor' || part.armored ? profile.armorFactor * (profile.damageType === 'energy' ? armor.energy : armor.kinetic) : 1;
                (0, ships_1.damagePart)(w, s, part, amount * factor, source, 'fire');
            }
        }
        else if (content_1.WEAPONS[p.kind].splash > 0) {
            for (const part of s.parts) {
                if (part === hit.part || part.hp <= 0)
                    continue;
                const d = Math.hypot(part.x - hit.part.x, part.y - hit.part.y);
                if (d < content_1.WEAPONS[p.kind].splash * (p.splashScale || 1))
                    (0, ships_1.damagePart)(w, s, part, damage * .5 * (1 - d / (content_1.WEAPONS[p.kind].splash * (p.splashScale || 1))) * (part.kind === 'armor' || part.armored ? content_1.WEAPONS[p.kind].armorFactor : 1), source, 'fire');
            }
        }
        else if (p.penetration > 0 && hit.part.hp <= 0) {
            const dir = (0, math_1.normalize)(b.x - a.x, b.y - a.y);
            let start = { x: hit.point.x + dir.x * (s.cellSize || math_1.CELL) * .1, y: hit.point.y + dir.y * (s.cellSize || math_1.CELL) * .1 };
            for (let i = 0; i < p.penetration; i++) {
                damage *= .67;
                if ((0, content_1.weaponDelivery)(p.kind) === 'contact' && (b.x - start.x) * dir.x + (b.y - start.y) * dir.y <= 0)
                    break;
                const extra = castPart(s, start, (0, content_1.weaponDelivery)(p.kind) === 'contact' ? b : { x: start.x + dir.x * (s.cellSize || math_1.CELL) * 8, y: start.y + dir.y * (s.cellSize || math_1.CELL) * 8 });
                if (!extra || damage < 4)
                    break;
                (0, ships_1.damagePart)(w, s, extra.part, damage, source, 'fire');
                start = { x: extra.point.x + dir.x * (s.cellSize || math_1.CELL) * .1, y: extra.point.y + dir.y * (s.cellSize || math_1.CELL) * .1 };
                if (extra.part.hp > 0)
                    break;
            }
        }
        if (p.salvo && !s.neutral)
            (0, flight_recorder_1.volleyHit)(w, p, 'hull', s.damageTaken - taken);
        (0, flight_recorder_1.recordBattery)(w, source, s, p, s.damageTaken - taken);
        w.effects.push({ kind: (0, content_1.isInterceptable)(p.kind) || (p.caliber || 1) > 4 ? 'blast' : 'spark', x: p.x, y: p.y, vx: s.vx, vy: s.vy, life: (0, content_1.isGuided)(p.kind) ? .8 : .32, maxLife: (0, content_1.isGuided)(p.kind) ? .8 : .32, size: ((0, content_1.isInterceptable)(p.kind) ? 45 : 12) * Math.sqrt(p.caliber || 1), team: s.team });
    }
    return true;
}
function fireWeapons(w, s) {
    // An earlier instantaneous volley may have severed this ship in this same phase.
    if (s.dirty)
        (0, ships_1.resolvePower)(s, 0);
    if (s.neutral || s.cap.firepower <= 0 && !(s.staticParts?.modules || s.parts).some(p => p.kind === 'pd' && p.supplied > .03))
        return;
    const telemetry = s.combat ?? (s.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
    telemetry.coolingMounts = 0;
    telemetry.acquiringMounts = 0;
    const reports = (0, observation_1.contactsForShip)(w, s).map(c => (0, fire_control_1.predictedContact)(c, w.time));
    const pref = (0, permissions_1.winningIntent)(w, s, 'targeting'), focused = pref?.target;
    const orderedRock = (0, asteroids_1.liveRock)(w, focused);
    // A salvage captain preserves its ammunition. Explicit firing commands remain possible.
    const contacts = reports.filter(c => focused === c.id || s.doctrine !== 'pusher' || c.assessment !== 'unarmed');
    const primeTarget = contacts.find(c => c.id === s.aim);
    const focus = pref?.focus || content_1.DOCTRINES[s.doctrine].focus;
    // Rank the same observation set once, lazily. Sorting every candidate for every gun
    // made large mixed fleets quadratic in mounts × contacts × structural parts.
    // Stable sort preserves report-order ties; this does not decimate AI or alter physics.
    let rankedContacts;
    const heavyBank = (0, fire_control_2.hasHeavyBank)(s);
    const intruders = contacts.filter(c => !c.neutral && c.assessment !== 'unarmed' && w.time - c.seen < 1 && c.radius < s.radius * .25 && (0, math_1.dist)(s, c) < (s.cap.shieldRadius || s.radius) + 500);
    const candidates = () => rankedContacts ?? (rankedContacts = contacts.map(c => ({ c, score: (0, fire_control_4.targetScore)(s, c, pref?.targetPolicy || s.initial.targetPolicy, heavyBank) }))
        .sort((a, b) => a.score - b.score).map(v => v.c));
    const reload = (0, carriers_2.wingReload)(w, s);
    for (const part of s.staticParts?.modules || s.parts) {
        if (part.hp <= 0)
            continue;
        // A barrage spends its window even without a line of fire. It never
        // grants a target, turn authority, power or extra reach.
        const barrage = w.tick <= (s.barrageUntil ?? -1) && (0, hull_mods_1.fittedMount)(s.initial, part) && (0, components_1.systemEnabled)(part) && part.connected;
        const cycle = barrage && part.supplied >= .03 ? Math.max(reload, 3) : part.primary && part.supplied > .03 ? reload : 1;
        part.cooldown = Math.max(0, part.cooldown - math_1.DT * cycle);
        (0, close_defense_1.coolDefense)(part, math_1.DT);
        if (part.defenseCooling) {
            telemetry.coolingMounts++;
            continue;
        }
        if (part.supplied < .03) {
            (0, weapon_primitives_1.resetCharge)(part);
            continue;
        }
        const offset = (0, math_1.rotate)(part.x, part.y, s.angle), pos = { x: s.x + offset.x, y: s.y + offset.y };
        if (part.kind === 'pd' || part.kind === 'flak') {
            const flak = part.kind === 'flak', tracking = s.cap.tracking || .25, reach = (flak ? 270 : 200) * (1 + Math.log2(Math.max(1, part.weaponScale || 1)) * .4) * (.55 + tracking * .65);
            const missile = part.cooldown <= 0 ? w.projectiles.find((p) => (0, content_1.isInterceptable)(p.kind) && p.team !== s.team && p.life > 0 && (0, math_1.dist)(p, pos) < reach && !(0, observation_1.obscured)(w, pos, p) && (0, fire_control_3.mountHasLine)(s, part, p)) : undefined;
            if (missile && part.cooldown <= 0) {
                const intercept = flak ? w.projectiles.filter((p) => p.team !== s.team && (0, content_1.isInterceptable)(p.kind) && p.life > 0 && (0, math_1.dist)(p, missile) < 58 && (0, math_1.dist)(p, pos) < reach && !(0, observation_1.obscured)(w, pos, p) && (0, fire_control_3.mountHasLine)(s, part, p)) : [missile];
                for (const p of intercept)
                    if ((0, math_1.random)(w) < (flak ? .65 : .7) * (.45 + (s.cap.tracking || .25) * .65)) {
                        p.life = 0;
                        w.metrics.intercepted++;
                        (0, flight_recorder_1.recordWork)(w, s, 'screen', 1);
                        if (part.pairedMount === 'flak')
                            (0, flight_recorder_1.recordWork)(w, s, 'flak', 1);
                    }
                (0, close_defense_1.heatDefense)(part);
                part.cooldown = (flak ? 1.8 : .6) / Math.max(.1, part.supplied);
                w.effects.push({ kind: flak ? 'flak' : 'beam', x: flak ? missile.x : pos.x, y: flak ? missile.y : pos.y, vx: 0, vy: 0, life: flak ? .35 : .1, maxLife: flak ? .35 : .1, size: flak ? 58 : 1, team: s.team, to: { x: missile.x, y: missile.y } });
                continue;
            }
            if (part.kind === 'pd')
                continue;
        }
        if (!(0, content_1.isWeapon)(part.kind))
            continue;
        const weapon = (0, fire_control_4.mountStats)(part);
        const solutions = new Map();
        const faceFor = (c) => { let face = solutions.get(c.id); if (!face) {
            face = (0, content_1.weaponDelivery)(part.kind) === 'contact' ? (0, fire_control_1.contactSurface)(pos, c) : (0, assault_navigation_1.weakpointAim)(s, c) || (0, fire_control_4.targetSurface)(pos, c, focus);
            solutions.set(c.id, face);
        } return face; };
        // Prefer clear lanes. A fresh, otherwise trainable report can justify opening
        // a blocked one. Only charted terrain is used for the temporary mount track.
        let obstruction, lane;
        const canTrain = (c) => {
            if (c.neutral || w.time - c.seen > 1)
                return false;
            if ((0, math_1.dist)(pos, c) - c.radius > weapon.range && (c !== primeTarget || (0, content_1.weaponDelivery)(part.kind) !== 'contact'))
                return false;
            const face = faceFor(c), d = (0, math_1.dist)(pos, face);
            if (!(0, fire_control_4.inMountArc)(s, part, Math.atan2(face.y - pos.y, face.x - pos.x)))
                return false;
            const hit = (0, asteroids_1.firstRockHit)(w, pos, face);
            if (!hit)
                return d <= weapon.range && (0, fire_control_3.mountHasLine)(s, part, face);
            if (!obstruction && hit.t * d <= weapon.range) {
                obstruction = hit;
                lane = face;
            }
            return false;
        };
        // An explicit focus binds the primary bank. Close defenses can still protect the hull.
        let target = !part.primary ? intruders.slice().sort((a, b) => (0, math_1.dist)(pos, a) - (0, math_1.dist)(pos, b) || a.id.localeCompare(b.id)).find(canTrain) : undefined;
        if (!target && orderedRock) {
            if ((orderedRock.hp ?? 1) > 0) {
                obstruction = (0, asteroids_1.firstRockHit)(w, pos, orderedRock);
                lane = orderedRock;
            }
        }
        else if (!target) {
            target = primeTarget && canTrain(primeTarget) ? primeTarget : pref?.target && part.primary ? undefined : candidates().find(canTrain);
        }
        if (!target && obstruction && lane) {
            const { rock, t } = obstruction;
            const face = { x: pos.x + (lane.x - pos.x) * t, y: pos.y + (lane.y - pos.y) * t, vx: rock.vx ?? 0, vy: rock.vy ?? 0 };
            if ((0, math_1.dist)(pos, face) <= weapon.range && (0, fire_control_4.inMountArc)(s, part, Math.atan2(face.y - pos.y, face.x - pos.x)) && (0, fire_control_3.mountHasLine)(s, part, face)) {
                target = { id: rock.id, name: 'Drifting rock', neutral: true, team: s.team, hull: 'unknown', seen: w.time,
                    x: rock.x, y: rock.y, vx: face.vx, vy: face.vy, bearing: rock.angle ?? 0, radius: rock.radius, confidence: 1, quality: 1 };
                solutions.set(rock.id, face);
            }
        }
        // A terrain order reserves only mounts with a real firing solution.
        // Other banks remain available to fight observed contacts as we move.
        if (!target && orderedRock)
            target = primeTarget && canTrain(primeTarget) ? primeTarget : candidates().find(canTrain);
        if (!target) {
            (0, weapon_primitives_1.resetCharge)(part);
            telemetry.blocked = 'No observed contact in an unobstructed mount arc';
            continue;
        }
        if (!(0, close_defense_1.defenseReady)(s, part, target, math_1.DT)) {
            telemetry.acquiringMounts++;
            continue;
        }
        const surface = faceFor(target), d = (0, math_1.dist)(pos, surface);
        if (part.kind === 'bomb' && (s.assault ? s.assault.phase !== 'release' : s.attackRun && s.attackRun.phase !== 'release'))
            continue;
        if (d > weapon.range || d < 2)
            continue;
        const relative = part.kind === 'bomb' ? { ...surface, vx: surface.vx - s.vx, vy: surface.vy - s.vy } : surface;
        const solution = (0, fire_control_4.interceptPoint)(pos, relative, (0, content_1.isGuided)(part.kind) ? 0 : weapon.speed, weapon.range / Math.max(1, weapon.speed) + 1);
        // Good sensors improve the solution continuously rather than switching weapons off.
        const tracking = Math.min(target.quality, s.cap.tracking || .25);
        const spread = (0, content_1.weaponDelivery)(part.kind) === 'contact' ? 0 : (1 - tracking) * Math.min(120, target.radius) * .35 + (part.kind === 'railgun' ? 3 : 1.5);
        const tx = solution.x + ((0, math_1.random)(w) - .5) * spread, ty = solution.y + ((0, math_1.random)(w) - .5) * spread;
        let angle = Math.atan2(ty - pos.y, tx - pos.x);
        if (!(0, fire_control_4.inMountArc)(s, part, angle))
            continue;
        if ((part.weaponScale || 1) > 2) {
            const local = (0, math_1.normAngle)(angle - s.angle), current = part.aimHeading ?? part.mountHeading ?? 0;
            part.aimHeading = current + (0, math_1.clamp)((0, math_1.normAngle)(local - current), -weapon.turretRate * (part.fireControl || 1) * math_1.DT, weapon.turretRate * (part.fireControl || 1) * math_1.DT);
            const tolerance = Math.min(part.primary ? .14 : .28, .025 + target.radius * .65 / Math.max(30, d));
            if (Math.abs((0, math_1.normAngle)(local - part.aimHeading)) > tolerance) {
                telemetry.blocked = 'Battery traversing to observed firing solution';
                continue;
            }
            angle = s.angle + part.aimHeading;
        }
        else
            part.aimHeading = (0, math_1.normAngle)(angle - s.angle);
        if (part.cooldown > 0)
            continue;
        if (!(0, fire_control_3.mountHasLine)(s, part, { x: pos.x + Math.cos(angle) * Math.max(d, part.width || 7), y: pos.y + Math.sin(angle) * Math.max(d, part.height || 7) })) {
            telemetry.blocked = 'Own structure blocks the firing lane';
            continue;
        }
        if (!(0, weapon_primitives_1.chargeReady)(part, target.id, w.time, math_1.DT)) {
            telemetry.blocked = weapon.label + ' winding up on a continuous powered track';
            continue;
        }
        s.aimQuality = tracking;
        s.lastFired = w.time;
        part.lastShot = w.time;
        if (part.kind === 'bomb')
            s.lastBombRelease = w.time;
        (0, close_defense_1.heatDefense)(part);
        if (part.closeDefense) {
            telemetry.defenseShots = (telemetry.defenseShots || 0) + 1;
            w.metrics.defenseShots = (w.metrics.defenseShots || 0) + 1;
        }
        part.cooldown = weapon.cooldown / Math.max(.15, part.supplied * (0, math_1.clamp)(part.hp / part.maxHp, .2, 1));
        w.metrics.shots++;
        telemetry.shots++;
        if (part.primary)
            telemetry.primaryShots++;
        else
            telemetry.secondaryShots++;
        telemetry.lastVolley = w.time;
        telemetry.blocked = undefined;
        const p = { id: ++w.nextId, kind: part.kind, team: s.team, source: s.id, x: pos.x, y: pos.y, px: pos.x, py: pos.y, vx: Math.cos(angle) * weapon.speed + (part.kind === 'bomb' ? s.vx : 0), vy: Math.sin(angle) * weapon.speed + (part.kind === 'bomb' ? s.vy : 0), damage: weapon.damage, life: weapon.range / Math.max(1, weapon.speed) + 1, target: target.id, penetration: weapon.penetration, splashScale: Math.sqrt(part.weaponScale || 1), caliber: part.weaponScale || 1, guidanceAim: (0, content_1.isGuided)(part.kind) ? (0, math_1.rotate)(surface.x - target.x, surface.y - target.y, -target.bearing) : undefined, guidanceTurn: weapon.turnRate, trail: [] };
        if (part.pairedMount === 'main')
            p.bank = 'extra';
        else if (!(0, hull_mods_1.fittedMount)(s.initial, part))
            p.bank = 'auxiliary';
        if ((part.weaponScale || 1) > 2)
            w.effects.push({ kind: 'muzzle', x: pos.x, y: pos.y, vx: s.vx, vy: s.vy, life: .3, maxLife: .3, size: Math.max(15, (s.cellSize || 7) * 3), team: s.team, angle });
        if ((0, content_1.weaponDelivery)(part.kind) === 'beam' || (0, content_1.weaponDelivery)(part.kind) === 'contact') {
            const sweep = weapon.contactSweep, rays = sweep?.rays || 1;
            for (let i = 0; i < rays; i++) {
                const theta = angle + (rays > 1 ? (i / (rays - 1) - .5) * (sweep?.arc || 0) : 0);
                const end = { x: pos.x + Math.cos(theta) * weapon.range, y: pos.y + Math.sin(theta) * weapon.range };
                const ray = { ...p, damage: p.damage / rays }, hit = traceShot(w, ray, pos, end);
                w.effects.push({ kind: (0, content_1.weaponDelivery)(part.kind) === 'contact' ? 'bite' : 'beam', weapon: part.kind, x: pos.x, y: pos.y, vx: 0, vy: 0, life: .26, maxLife: .26, size: Math.max(2.5, Math.sqrt(part.weaponScale || 1) * 2), team: s.team, to: hit ? { x: ray.x, y: ray.y } : end });
            }
        }
        else if (weapon.pattern) {
            const pattern = weapon.pattern;
            for (let i = 0; i < pattern.count; i++) {
                const a = angle + (i - (pattern.count - 1) / 2) * pattern.spacing + ((0, math_1.random)(w) - .5) * pattern.jitter;
                w.projectiles.push({ ...p, id: i === 0 ? p.id : ++w.nextId, vx: Math.cos(a) * weapon.speed, vy: Math.sin(a) * weapon.speed, trail: [] });
            }
            const extra = pattern.count - 1;
            w.metrics.shots += extra;
            telemetry.shots += extra;
            if (part.primary)
                telemetry.primaryShots += extra;
            else
                telemetry.secondaryShots += extra;
        }
        else
            w.projectiles.push(p);
    }
}
function moveProjectiles(w) {
    for (const p of w.projectiles) {
        if (p.life <= 0)
            continue;
        p.life -= math_1.DT;
        if ((0, content_1.isGuided)(p.kind) && p.target) {
            const source = w.ships.find(s => s.id === p.source);
            const target = source && source.cap.comms > 100 ? (0, observation_1.contactsForShip)(w, source).find(c => c.id === p.target) : undefined;
            if (target && w.time - target.seen < 2) {
                (0, fire_control_4.guideProjectile)(p, target, math_1.DT);
            }
        }
        const old = { x: p.x, y: p.y };
        p.px = p.x;
        p.py = p.y;
        p.x += p.vx * math_1.DT;
        p.y += p.vy * math_1.DT;
        if (traceShot(w, p, old, { x: p.x, y: p.y }))
            p.life = 0;
        // A discharged lance spans its full reach on the first physics
        // step. Queue it like other salvos so firing on pause never hits early.
        if (p.salvo && content_1.WEAPONS[p.kind].windup && (0, content_1.weaponDelivery)(p.kind) === 'beam') {
            w.effects.push({ kind: 'beam', weapon: p.kind, ...old, vx: 0, vy: 0, life: .44, maxLife: .44,
                size: 4.8, team: p.team, to: { x: p.x, y: p.y } });
            p.life = 0;
        }
        if ((0, content_1.isGuided)(p.kind) && w.tick % 2 === 0) {
            p.trail.push(old);
            if (p.trail.length > 12)
                p.trail.shift();
        }
    }
    w.projectiles = w.projectiles.filter(p => p.life > 0);
}
function combatPower(s) {
    const gunThreat = s.cap.armed > 0 && (s.cap.generation > 1 || s.cap.stored > 1);
    const kineticThreat = s.currentMission.kind === 'ram' && s.cap.mass > 25 && (s.cap.acceleration > .1 || Math.hypot(s.vx, s.vy) > 30);
    const pushThreat = (s.cap.grappleForce || 0) > 0 && s.cap.acceleration > .1;
    const launchThreat = (s.cap.launchReady || 0) > 0 && (s.cap.reserveCraft || 0) > 0;
    return !s.neutral && (gunThreat || kineticThreat || launchThreat || pushThreat || (0, ai_capabilities_1.canRecoverOffense)(s)) ? s.cap.mass : 0;
}
/** Public phase order is both a diagnostic and a contract for extension systems. */
exports.SIMULATION_PHASES = ['arrivals', 'sensors-intent', 'resources', 'motion-contact', 'weapons', 'structure', 'telemetry'];
function commitStructure(w) {
    for (const s of w.ships.slice())
        if (s.dirty) {
            (0, ships_1.splitDisconnected)(w, s);
            (0, ships_1.resolvePower)(s, 0);
        }
}
function step(w, steps = 1) {
    if (!Number.isSafeInteger(steps) || steps < 0)
        throw Error('Step count must be a nonnegative safe integer');
    for (let n = 0; n < steps; n++) {
        w.tick++;
        w.time = w.tick * math_1.DT;
        w.diagnostics = { phase: 'arrivals', phases: [], activeBodies: 0, passiveBodies: 0, spatialQueries: 0, spatialCandidates: 0, bruteCandidates: 0 };
        const phase = (value) => { w.diagnostics.phase = value; w.diagnostics.phases.push(value); };
        try {
            phase('arrivals');
            (0, scenarios_1.updateReinforcements)(w);
            rebuildSpatial(w);
            phase('sensors-intent');
            if (w.tick % 6 === 1) {
                (0, observation_1.refreshSensors)(w);
                for (const s of w.ships)
                    if (s.parts.length) {
                        if ((0, components_1.canAct)(s))
                            planCaptain(w, s);
                        else {
                            s.trace = (0, components_1.capabilityReason)(s) || 'No motion or weapon capability';
                            s.navigation.reason = s.trace;
                        }
                    }
            }
            phase('resources');
            for (const s of w.ships) {
                if ((0, components_1.needsControlRecovery)(s))
                    s.power = { ...((0, permissions_1.winningIntent)(w, s, 'power')?.power || content_1.DOCTRINES[s.initial.doctrine].approach) };
                if ((0, components_1.hasActiveSystems)(s) || (0, components_1.needsControlRecovery)(s) || s.dirty || !s.staticParts) {
                    (0, ships_1.resolvePower)(s, math_1.DT);
                    if (s.cap.repairRate > 0)
                        (0, ships_1.repairSurvivors)(w, s, math_1.DT);
                }
                if ((0, components_1.hasActiveSystems)(s))
                    w.diagnostics.activeBodies++;
                else
                    w.diagnostics.passiveBodies++;
            }
            (0, fleet_support_1.updateFleetSupport)(w, math_1.DT);
            (0, carriers_2.updateCarriers)(w, math_1.DT);
            (0, salvage_1.updateGrapples)(w, math_1.DT);
            phase('motion-contact');
            // A fast fragment can close on a stationary hull. Include rock travel in the
            // same bounded motion budget even when every ship is holding still.
            let rockSteps = 2;
            for (const t of w.terrain)
                if (t.kind === 'asteroid' && (t.hp ?? 1) > 0)
                    rockSteps = Math.max(rockSteps, Math.ceil(Math.hypot(t.vx ?? 0, t.vy ?? 0) * math_1.DT / Math.max(1, t.radius * .5)));
            const substeps = Math.min(12, Math.max(rockSteps, ...w.ships.filter(s => !s.cap.anchored).map(s => Math.ceil(Math.hypot(s.vx, s.vy) * math_1.DT / Math.max(10, Math.min(s.radius * .25, (s.cellSize || 7) * 3))))));
            for (let sub = 0; sub < substeps; sub++) {
                (0, asteroids_1.advanceRocks)(w, math_1.DT / substeps);
                // A common pre-integration index is conservative for the bounded substep movement.
                rebuildSpatial(w, math_1.DT / substeps);
                for (const s of w.ships)
                    moveShip(w, s, math_1.DT / substeps);
                (0, collisions_1.collideHulls)(w);
                commitStructure(w);
            }
            phase('weapons');
            rebuildSpatial(w);
            for (const s of w.ships)
                if (s.parts.length && (0, components_1.hasActiveSystems)(s))
                    fireWeapons(w, s);
            moveProjectiles(w);
            phase('structure');
            (0, drift_1.erodeOutskirts)(w);
            (0, ships_1.processBreaches)(w);
            (0, asteroids_1.fractureRocks)(w);
            commitStructure(w);
            phase('telemetry');
            for (const e of w.effects) {
                e.life -= math_1.DT;
                e.x += e.vx * math_1.DT;
                e.y += e.vy * math_1.DT;
            }
            w.effects = w.effects.filter(e => e.life > 0).slice(-1200);
            (0, scenarios_1.updateObjective)(w);
            if (!w.objective && w.tick % 30 === 0) {
                const powers = [0, 0];
                for (const s of w.ships)
                    powers[s.team] += combatPower(s);
                if (w.time > 4 && !w.ended && (powers[0] === 0 || powers[1] === 0)) {
                    w.ended = true;
                    w.winner = powers[0] === powers[1] ? null : powers[0] > powers[1] ? 0 : 1;
                    (0, ships_1.event)(w, 'system', w.winner === 0 ? 'Battle won: opposing offensive capability neutralized.' : w.winner === 1 ? 'Battle lost: fleet offensive capability neutralized.' : 'Battle ended: no offensive capability remains.', 0);
                }
            }
        }
        finally {
            (0, spatial_1.endIndexPhase)(w);
        }
    }
}
function disableSubsystem(w, shipId, kind) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s)
        return;
    for (const p of s.parts.filter(p => (kind === 'weapons' ? (0, content_1.isWeapon)(p.kind) : p.kind === kind) && p.hp > 0))
        (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    for (const body of w.ships.slice()) {
        if (body.dirty)
            (0, ships_1.splitDisconnected)(w, body);
        (0, ships_1.resolvePower)(body, 0);
    }
    (0, ships_1.event)(w, 'system', `Sandbox intervention: ${kind} modules removed from ${s.name}`, s.team, s.id);
}
function cutShip(w, shipId) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s)
        return;
    for (const p of s.parts.filter(p => p.hp > 0 && p.x - (0, tiles_1.tileWidth)(p) / 2 <= 0 && p.x + (0, tiles_1.tileWidth)(p) / 2 >= 0))
        (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    (0, ships_1.splitDisconnected)(w, s);
    (0, ships_1.resolvePower)(s, 0);
    (0, ships_1.event)(w, 'system', `Sandbox intervention: transverse structural cut in ${s.name}`, s.team, s.id);
}
/** Explicit sandbox wound: remove a visible distal patch, leaving a real growth frontier. */
function exciseTissue(w, shipId) {
    const s = w.ships.find(s => s.id === shipId);
    if (!s?.morphology)
        return;
    const candidates = s.parts.filter(p => p.hp > 0 && !p.controlSource);
    if (!candidates.length)
        return;
    const front = Math.max(...candidates.map(p => p.x));
    const u = s.cellSize || 7, center = { x: front - u * 1.5, y: Math.min(...candidates.filter(p => p.x > front - u * 5).map(p => p.y)) + u * 2 };
    for (const p of candidates)
        if (Math.abs(p.x - center.x) < u * 4 && Math.abs(p.y - center.y) < u * 4)
            (0, ships_1.damagePart)(w, s, p, p.maxHp * 2);
    (0, ships_1.processBreaches)(w);
    (0, ships_1.splitDisconnected)(w, s);
    (0, ships_1.resolvePower)(s, 0);
    (0, ships_1.event)(w, 'system', `Sandbox intervention: distal tissue excised from ${s.name}. Resume to observe finite regrowth.`, s.team, s.id);
}
