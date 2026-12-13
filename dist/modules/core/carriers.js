"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTIVE_WING_LIMIT_PER_TEAM = void 0;
exports.deckReserve = deckReserve;
exports.nextWing = nextWing;
exports.deckHasBerth = deckHasBerth;
exports.stageFirstFlight = stageFirstFlight;
exports.usefulSortie = usefulSortie;
exports.wingRepresentatives = wingRepresentatives;
exports.flightMode = flightMode;
exports.sortieHome = sortieHome;
exports.linkedWing = linkedWing;
exports.wingReload = wingReload;
exports.updateCarriers = updateCarriers;
exports.drainLocalEnergy = drainLocalEnergy;
exports.carrierLaunchReach = carrierLaunchReach;
exports.carrierStation = carrierStation;
exports.rallyPoint = rallyPoint;
exports.wingMission = wingMission;
exports.wingPressure = wingPressure;
exports.departureMotion = departureMotion;
const traffic_1 = require("./traffic");
const ships_1 = require("./ships");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const content_1 = require("./content");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const fire_control_1 = require("./fire-control");
const asteroids_1 = require("./asteroids");
const flight_recorder_1 = require("./flight-recorder");
const navigation_1 = require("./navigation");
exports.ACTIVE_WING_LIMIT_PER_TEAM = 36;
/** Mixed stock lives on its physical bay. Pure decks need only their original counter. */
function deckReserve(deck) {
    const bombers = deck.bombers ?? (deck.wing === 'bomber' ? deck.stock : 0);
    return { interceptors: deck.stock - bombers, bombers };
}
/** Only successful releases advance serial. A blocked bomber keeps its place. */
function nextWing(deck) {
    const { interceptors, bombers } = deckReserve(deck);
    return bombers && (!interceptors || deck.serial % 2) ? 'bomber' : 'interceptor';
}
/** A mixed complement can fill the fighter ceiling, including at most the
 * equivalent pure bomber ceiling. Upgrades add one berth to both limits. */
function deckHasBerth(home, bay, active) {
    const deck = bay.deck, flying = active.filter(c => c.sortie.carrierRoot === home.root && c.sortie.bayId === bay.id);
    return flying.length < deck.activeLimit && (deck.bombers === undefined || nextWing(deck) !== 'bomber' ||
        flying.filter(c => c.initial.weapon === 'bomb').length < deck.activeLimit - 1);
}
/** Deployment option for a crew that staged its first craft in transit.
 * It grants no stock, supply or clearance. The live flight controller still
 * owns every launch and resets the deck to an ordinary cycle afterward. */
function stageFirstFlight(w, remaining) {
    if (w.tick !== 0 || !Number.isFinite(remaining) || remaining < 0)
        throw Error('Stage flight decks before departure.');
    for (const s of w.ships)
        for (const p of s.staticParts?.modules || s.parts) {
            const deck = p.deck;
            if (deck && deck.stock && deck.serial === 0 && p.hp > 0)
                deck.progress = Math.max(0, deck.cycle - remaining);
        }
}
function armedSortie(s) { return !!s.sortie && s.parts.length > 0 && s.cap.armed > 0 && (s.cap.generation > 1 || s.cap.stored > 1); }
// Reserve a berth for a craft that can still fly a sortie. Temporary bus
// allocation and cooldowns do not count as hardware losses. A stranded
// hull keeps its momentum, guns and last orders, and yields no refund.
function usefulSortie(s) {
    if (!armedSortie(s))
        return false;
    const modules = s.staticParts?.modules || s.parts;
    return modules.some(p => p.kind === 'engine' && p.hp > 0 && p.connected) &&
        modules.some(p => p.kind === 'thruster' && p.hp > 0 && p.connected);
}
function wingRepresentatives(ships) { const roots = new Map(); for (const s of ships)
    if (usefulSortie(s)) {
        const old = roots.get(s.root);
        if (!old || s.cap.mass > old.cap.mass)
            roots.set(s.root, s);
    } return [...roots.values()]; }
function flightMode(w, s) { return (0, permissions_1.winningIntent)(w, s, 'targeting')?.flightMode || s.initial.flightMode || 'auto'; }
function sortieHome(w, s) {
    if (!s.sortie)
        return;
    return w.ships.find(h => h.root === s.sortie.carrierRoot && h.parts.some(p => p.id === s.sortie.bayId && p.hp > 0 && p.deck));
}
/** A deck can coordinate the reloads of its own deployed wing. This never
 * selects targets or supplies a craft that has lost its own weapons or power. */
function linkedWing(home, craft) {
    const plan = home.wingPlan;
    return plan?.phase === 'attack' && craft.wingAssigned === plan.cycle && !craft.departure &&
        craft.sortie?.carrierRoot === home.root && craft.team === home.team &&
        (home.staticParts?.modules || home.parts).some(p => p.id === craft.sortie.bayId && p.deck &&
            p.hp > 0 && p.connected && p.supplied > .05);
}
function wingReload(w, craft) {
    if (!craft.sortie || !craft.wingAssigned)
        return 1;
    const home = w.ships.find(s => w.tick < (s.scrambleUntil ?? 0) && linkedWing(s, craft));
    if (!home)
        return 1;
    const mode = flightMode(w, home);
    return mode === 'recall' || mode === 'hold' ? 1 : 4;
}
function catapult(mother, craft, speed) {
    craft.vx = mother.vx - mother.omega * (craft.y - mother.y) + Math.cos(craft.angle) * speed;
    craft.vy = mother.vy + mother.omega * (craft.x - mother.x) + Math.sin(craft.angle) * speed;
}
/** Clearance is a safety check, not added sensor intelligence: no hidden positions are returned. */
function clearLaunch(w, mother, p, craft) {
    if (p.deck?.protected && p.deck.launchOffset && p.deck.exitOffset) {
        const local = { x: p.x + p.deck.launchOffset.x, y: p.y + p.deck.launchOffset.y };
        const q = (0, math_1.rotate)(local.x, local.y, mother.angle), exit = (0, math_1.rotate)(p.x + p.deck.exitOffset.x, p.y + p.deck.exitOffset.y, mother.angle);
        craft.x = mother.x + q.x;
        craft.y = mother.y + q.y;
        craft.angle = Math.atan2(exit.y - q.y, exit.x - q.x);
        if (w.terrain.some(t => t.kind === 'asteroid' && (0, math_1.dist)(t, craft) < t.radius + craft.radius + 18))
            return false;
        if (w.ships.some(s => s.parts.length && (0, math_1.dist)(s, craft) < s.radius + craft.radius + 20 && (0, geometry_1.bodyContact)(s, craft)))
            return false;
        const offsets = p.deck.exitPath || [p.deck.exitOffset], points = offsets.map(q => { const z = (0, math_1.rotate)(p.x + q.x, p.y + q.y, mother.angle); return { x: mother.x + z.x, y: mother.y + z.y }; });
        // Validate every leg of the protected departure corridor, including the craft's swept width.
        // A gallery can bend around containment armor; it does not phase through that armor.
        let from = { x: craft.x, y: craft.y };
        for (const end of points) {
            const v = (0, math_1.normalize)(end.x - from.x, end.y - from.y), r = craft.radius + 12;
            const corner = (point, side) => ({ x: point.x - v.y * r * side, y: point.y + v.x * r * side });
            const lane = [corner(from, -1), corner(end, -1), corner(end, 1), corner(from, 1)];
            if (w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.pointSegment)(t, from, end) < t.radius + r && (0, geometry_1.polygonContact)(lane, (0, asteroids_1.rockPolygon)(t))))
                return false;
            for (const hull of w.ships) {
                // Deck traffic knows friendly material. Hidden hostiles cannot veto a
                // distant route. Physical overlap at the spawn was checked above.
                if (hull.team !== mother.team || hull.neutral || !hull.parts.length || (0, math_1.pointSegment)(hull, from, end) > hull.radius + r)
                    continue;
                // Adjacent ports can feed the same gallery in sequence. The lead
                // pilot is already under way, with ordinary traffic separation.
                if ((0, traffic_1.inLaunchLane)(w, mother, hull) && hull.wingLaunchedAt === w.time)
                    continue;
                if ((0, geometry_1.materialPolygonContact)(hull, lane))
                    return false;
            }
            from = end;
        }
        craft.angle = Math.atan2(points[0].y - craft.y, points[0].x - craft.x);
        catapult(mother, craft, 12);
        craft.departure = { carrierRoot: mother.root, bayId: p.id, points: offsets.map(q => ({ ...q })), cursor: 0 };
        return true;
    }
    // An exposed stern deck fans outward across the quarters. A radial
    // launch would leave the pilot directly in the carrier's braking path.
    const offset = (0, math_1.rotate)(p.x, p.y, mother.angle), unit = mother.cellSize || 7;
    const side = Math.sign(p.y) || (p.deck.serial % 2 ? 1 : -1);
    // Try the sharper stern angle only when the carrier's own shoulders
    // prevent a side exit. Outside traffic should wait, not force a rear launch.
    for (const lane of [side, -side]) {
        const fits = [1.95, 2.65].some(angle => {
            craft.angle = mother.angle + lane * angle;
            const distance = unit * 1.7 + craft.radius * 1.4 + 25;
            craft.x = mother.x + offset.x + Math.cos(craft.angle) * distance;
            craft.y = mother.y + offset.y + Math.sin(craft.angle) * distance;
            return !(0, geometry_1.bodyContact)(mother, craft);
        });
        if (!fits)
            continue;
        // Sweep half a second of catapult travel relative to charted rocks
        // and friendly traffic. Only immediate overlap checks see other ships.
        catapult(mother, craft, 100);
        const end = (o) => ({ x: craft.x + (craft.vx - (o.vx ?? 0)) * .5, y: craft.y + (craft.vy - (o.vy ?? 0)) * .5 });
        if (w.terrain.some(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && (0, math_1.pointSegment)(t, craft, end(t)) < t.radius + craft.radius + 18))
            continue;
        if (w.ships.some(s => {
            if (s === mother || !s.parts.length)
                return false;
            if (s.team !== mother.team || s.neutral)
                return (0, math_1.dist)(s, craft) < s.radius + craft.radius + 20 && !!(0, geometry_1.bodyContact)(s, craft);
            const to = end(s);
            if ((0, math_1.pointSegment)(s, craft, to) > s.radius + craft.radius)
                return false;
            const hull = (0, geometry_1.worldHull)(craft);
            return !!(0, geometry_1.materialPolygonContact)(s, (0, geometry_1.convexHull)([...hull, ...hull.map(q => ({ x: q.x + to.x - craft.x, y: q.y + to.y - craft.y }))]));
        }))
            continue;
        if (w.bounds && (0, math_1.dist)(craft, w.bounds.center) > w.bounds.radius)
            continue;
        return true;
    }
    return false;
}
function updateCarriers(w, dt) {
    const active = wingRepresentatives(w.ships), teamActive = [active.filter(s => s.team === 0).length, active.filter(s => s.team === 1).length];
    for (const s of w.ships.slice()) {
        const bays = (s.staticParts?.modules || s.parts).filter(p => p.hp > 0 && p.kind === 'hangar' && p.deck);
        if (!bays.length) {
            s.flight = undefined;
            continue;
        }
        // Scramble accelerates actual deck work and permits a defensive launch without a contact.
        // The normal inventory, power, traffic, recall and active-wing checks remain in force.
        const scrambling = s.scrambleUntil !== undefined && w.tick < s.scrambleUntil;
        const mode = flightMode(w, s), children = active.filter(a => a.sortie.carrierRoot === s.root && bays.some(b => b.id === a.sortie.bayId));
        const status = { bays: bays.length, stock: 0, active: children.length, available: 0, mode, progress: 0, reason: 'Ready / awaiting observed target' };
        const stranded = new Set(w.ships.filter(c => c.sortie?.carrierRoot === s.root && armedSortie(c) &&
            bays.some(b => b.id === c.sortie.bayId) && !children.some(a => a.root === c.root)).map(c => c.root));
        if (stranded.size)
            status.stranded = stranded.size;
        const contacts = (0, observation_1.contactsForShip)(w, s).filter(c => !c.neutral && w.time - c.seen < 2.5 && c.assessment !== 'unarmed' && (0, math_1.dist)(s, (0, fire_control_1.targetSurface)(s, c)) < carrierLaunchReach(s));
        for (const p of bays) {
            const deck = p.deck;
            status.stock += deck.stock;
            status.available += p.connected && p.supplied > .05 ? 1 : 0;
            if (!deck.stock)
                continue;
            if (mode === 'hold' || mode === 'recall') {
                status.reason = mode === 'recall' ? 'Recall · regroup only / no replacement or repair' : 'Reserve held · existing wing keeps its orders';
                continue;
            }
            if (!p.connected || p.supplied <= .05) {
                status.reason = 'Launch work stopped · flight-deck power unavailable';
                continue;
            }
            deck.progress = Math.min(deck.cycle, deck.progress + dt * (scrambling ? 18 : 1) * Math.min(1.65, p.supplied) * (0, math_1.clamp)(p.hp / p.maxHp, .1, 1));
            status.progress = Math.max(status.progress, deck.progress / deck.cycle);
            if (!deckHasBerth(s, p, active)) {
                status.reason = 'Active wing cap · preserving reserve';
                continue;
            }
            if (teamActive[s.team] >= exports.ACTIVE_WING_LIMIT_PER_TEAM) {
                status.reason = 'Side-wide 36-craft deployment cap · reserve preserved';
                continue;
            }
            if (!contacts.length && !scrambling || s.neutral) {
                status.reason = 'Ready / awaiting observed target in launch envelope';
                continue;
            }
            if (deck.progress < deck.cycle) {
                status.reason = 'Flight deck cycling · supplied by weapon bus';
                continue;
            }
            // Retry blocked ports at 2 Hz, not thirty expensive hull constructions per second.
            if (w.tick % 15 !== 1)
                continue;
            const serial = deck.serial + 1, wing = nextWing(deck), craft = (0, ships_1.makeShip)((0, content_1.wingBlueprint)(wing), `wing-${w.nextId + 1}`, s.team, 0, 0);
            if (!clearLaunch(w, s, p, craft)) {
                status.reason = 'Launch lane obstructed · reserve preserved';
                continue;
            }
            ++w.nextId;
            deck.serial = serial;
            deck.stock--;
            deck.progress = 0;
            status.stock--;
            status.active++;
            p.mass = Math.max(deck.dryMass, p.mass - deck.craftMass);
            s.originalMass = Math.max(1, s.originalMass - deck.craftMass);
            s.revision++;
            s.staticParts = undefined;
            (0, geometry_1.rebuildHull)(s);
            if (deck.bombers !== undefined) {
                if (wing === 'bomber')
                    deck.bombers--;
                if (deck.stock) {
                    deck.wing = nextWing(deck);
                    // Retain the installed rail and deep-magazine multipliers.
                    deck.cycle = deck.cycle / content_1.WINGS[wing].cycle * content_1.WINGS[deck.wing].cycle;
                    deck.craftMass = (0, ships_1.carriedMass)(deck.wing);
                }
            }
            craft.name = `${s.initial.name} / ${content_1.WINGS[wing].label.split(' ')[0]} ${p.id}.${serial}`;
            craft.initial.name = craft.name;
            craft.sortie = { carrierRoot: s.root, bayId: p.id, serial, home: s.id };
            craft.desiredVelocity = { x: craft.vx, y: craft.vy };
            craft.wingLaunchedAt = w.time;
            craft.home = { x: s.x, y: s.y };
            craft.desired = { x: craft.x, y: craft.y };
            craft.desiredAngle = craft.angle;
            w.ships.push(craft);
            active.push(craft);
            teamActive[s.team]++;
            // A scope on a parent hull explicitly includes its spawned material descendants, just as splits.
            // Add IDs to every ancestor that already owns this parent, preserving all channel/expiry limits.
            for (const actor of w.actors)
                if (Array.isArray(actor.scope) && (0, ships_1.inScope)(actor, s) && !actor.scope.includes(craft.id))
                    actor.scope.push(craft.id);
            w.metrics.craftLaunched = (w.metrics.craftLaunched || 0) + 1;
            (0, flight_recorder_1.recordWork)(w, s, 'catapult', 1);
            w.effects.push({ kind: 'launch', x: craft.x, y: craft.y, vx: s.vx, vy: s.vy, life: 1.2, maxLife: 1.2, size: Math.max(40, craft.radius * 1.3), team: s.team, angle: craft.angle });
            (0, ships_1.event)(w, 'system', `${s.name}: ${content_1.WINGS[wing].label} launched · ${deck.stock} in this bay`, s.team, s.id);
            (0, ships_1.resolvePower)(s, 0);
            status.reason = 'Wing away · finite reserves';
        }
        // Summarize the whole ship, not whichever empty bay happened to be visited last.
        if (mode === 'hold' || mode === 'recall')
            status.reason = mode === 'recall' ? 'Recall · regroup only / no replacement or repair' : 'Reserve held · existing wing keeps its orders';
        else if (status.stock === 0)
            status.reason = 'Reserve exhausted · survivors remain independent';
        s.flight = status;
        if (w.tick % 6 === 1)
            coordinateWing(w, s, contacts, bays, scrambling);
        status.phase = s.wingPlan?.phase;
        status.sorties = s.wingPlan?.cycle || 0;
        status.mustering = active.filter(a => a.sortie?.carrierRoot === s.root && a.wingAssigned !== s.wingPlan?.cycle).length;
    }
}
/** A hardware impact can drain only its already connected island. Armor/frames insulate it. */
function drainLocalEnergy(w, s, part, budget) {
    if (part.kind === 'armor' || part.kind === 'structure' || !Number.isFinite(budget) || budget <= 0)
        return 0;
    const group = s.powerGroups?.find(g => g.includes(part));
    if (!group)
        return 0;
    let remaining = budget, drained = 0;
    for (const p of group)
        if (p.kind === 'capacitor' && p.hp > 0) {
            const amount = Math.min(remaining, p.charge);
            p.charge -= amount;
            remaining -= amount;
            drained += amount;
            if (remaining <= 0)
                break;
        }
    w.metrics.energyDrained = (w.metrics.energyDrained || 0) + drained;
    return drained;
}
function carrierLaunchReach(s) { return Math.max(9000, Math.min(24000, s.cap.sensors * .95 + s.radius)); }
function wingTarget(w, s, contacts) {
    const pref = (0, permissions_1.winningIntent)(w, s, 'targeting')?.target, mode = flightMode(w, s);
    const active = contacts.filter(c => !c.neutral && c.assessment !== 'unarmed');
    if (pref) {
        const c = active.find(c => c.id === pref);
        if (c)
            return c;
    }
    // A passing escort shouldn't draw the entire sortie off a regenerating field.
    // An explicit priority wins immediately. Defenders still cover the nearest threat.
    if (mode !== 'defend' && s.wingPlan?.phase === 'attack' && s.initial.wing === 'interceptor') {
        const committed = active.find(c => c.id === s.wingPlan.target);
        if (committed?.snapshot?.shields.some(v => v > 0) && w.time - committed.seen < 1)
            return committed;
    }
    return active.filter(c => mode !== 'defend' || (0, math_1.dist)(s, c) < s.radius + 3200 + c.radius).sort((a, b) => {
        const score = (c) => Math.max(100, (0, math_1.dist)(s, c) - c.radius) / (s.initial.wing === 'bomber' ? Math.max(1, c.radius / 150) : 1);
        return score(a) - score(b) || a.id.localeCompare(b.id);
    })[0];
}
/** A safe service point inside the operation envelope, not endless range-kiting into the belt. */
function carrierStation(w, s, target) {
    const home = s.home || s, reference = target || { x: 0, y: 0 }, away = (0, math_1.normalize)(home.x - reference.x, home.y - reference.y);
    // Keep the carrier behind the screen. Do not chase an enemy with the deck itself.
    let point = { x: home.x, y: home.y };
    if (target && target.radius > s.radius * .3 && (0, math_1.dist)(home, target) < s.radius + target.radius + 1500) {
        point = { x: target.x + away.x * (s.radius + target.radius + 1900), y: target.y + away.y * (s.radius + target.radius + 1900) };
    }
    if (target && (0, math_1.dist)(home, target) - target.radius > carrierLaunchReach(s) * .9) {
        const toward = (0, math_1.normalize)(target.x - home.x, target.y - home.y), advance = Math.min(carrierLaunchReach(s) * .45, (0, math_1.dist)(home, target) - target.radius - carrierLaunchReach(s) * .8);
        point = { x: home.x + toward.x * advance, y: home.y + toward.y * advance };
    }
    if (w.bounds) {
        const safe = Math.max(400, w.bounds.radius - s.radius - Math.max(550, s.radius * .25)), d = (0, math_1.dist)(point, w.bounds.center);
        if (d > safe) {
            const n = (0, math_1.normalize)(point.x - w.bounds.center.x, point.y - w.bounds.center.y);
            point = { x: w.bounds.center.x + n.x * safe, y: w.bounds.center.y + n.y * safe };
        }
    }
    return { point, heading: w.ships.some(c => (0, traffic_1.inLaunchLane)(w, s, c)) ? s.angle : target && target.radius > s.radius * .3 ? Math.atan2(target.y - s.y, target.x - s.x) - Math.PI / 2 : s.desiredAngle };
}
/** Individual muster points occupy a broad exterior arc, not a pile of fighters at one coordinate. */
function rallyPoint(w, home, craft, target) {
    const i = (0, traffic_1.trafficSlot)(w, craft, `wing:${home.root}`), lane = (0, traffic_1.signedLane)(i % 15), ring = Math.floor(i / 15);
    const angle = (target ? Math.atan2(target.y - home.y, target.x - home.x) : home.angle) + lane * .17;
    const r = home.radius + Math.max(500, craft.radius * 8) + ring * Math.max(280, craft.radius * 4) + (i % 2) * 180;
    return { x: home.x + Math.cos(angle) * r, y: home.y + Math.sin(angle) * r };
}
/** Finite launches are batched by readiness. Replacement craft muster instead of streaming solo. */
function coordinateWing(w, home, contacts, bays, scrambling) {
    const mode = flightMode(w, home), children = wingRepresentatives(w.ships).filter(s => s.sortie?.carrierRoot === home.root);
    const target = wingTarget(w, home, contacts);
    let plan = home.wingPlan;
    if (!plan)
        plan = home.wingPlan = { phase: 'muster', since: w.time, cycle: 0 };
    if (mode === 'recall') {
        plan.phase = 'recover';
        plan.since = w.time;
        return;
    }
    if (mode === 'hold')
        return;
    if (plan.phase === 'recover' && w.time - plan.since > 5) {
        plan.phase = 'muster';
        plan.since = w.time;
    }
    const deployed = children.filter(s => s.wingAssigned === plan.cycle && plan.cycle > 0);
    // A light deck may have fewer live berths than a standard six-ship wing.
    // A destroyed or unpowered bay cannot fill the remaining places.
    const available = bays.reduce((n, p) => {
        const active = children.filter(c => c.sortie.bayId === p.id).length;
        return n + (p.connected && p.supplied > .05 && deckHasBerth(home, p, children) ? Math.min(p.deck.activeLimit, active + p.deck.stock) : active);
    }, 0);
    const batch = Math.max(1, Math.min(home.initial.wing === 'bomber' ? 3 : 6, available));
    if (plan.phase === 'attack' && (w.time - plan.since > 48 || deployed.length < Math.min(2, batch) || !target)) {
        plan.phase = 'recover';
        plan.since = w.time;
        return;
    }
    if (plan.phase === 'attack') {
        plan.target = target?.id;
        // Scramble commits the whole launch window to this sortie. Reinforcements
        // still clear the actual flight deck before joining, even on a moving hull.
        if (scrambling)
            for (const craft of children)
                if (!craft.departure)
                    craft.wingAssigned = plan.cycle;
        return;
    }
    const fresh = children.filter(s => !s.departure);
    const ready = fresh.filter(s => (0, math_1.dist)(s, rallyPoint(w, home, s, target)) < 1000);
    const emergency = target && (0, math_1.dist)(home, target) - target.radius < home.radius + 1500;
    const minimum = emergency || scrambling ? Math.min(2, batch) : batch;
    if (target && fresh.length >= minimum && (scrambling || ready.length >= minimum || w.time - plan.since > 50)) {
        plan.phase = 'attack';
        plan.since = w.time;
        plan.cycle++;
        plan.target = target.id;
        for (const craft of fresh)
            craft.wingAssigned = plan.cycle;
        w.metrics.wingSorties = (w.metrics.wingSorties || 0) + 1;
        (0, ships_1.event)(w, 'system', `${home.name}: wing sortie ${plan.cycle} · ${fresh.length} craft committed together`, home.team, home.id);
    }
}
/** Returns defaults only. Explicit player/agent movement orders always bypass this helper. */
function wingMission(w, s, home) {
    const reports = (0, observation_1.contactsForShip)(w, home).filter(c => w.time - c.seen < 3), target = wingTarget(w, home, reports), plan = home.wingPlan, mode = flightMode(w, home);
    if (mode === 'recall')
        return { kind: 'escort', target: home.id };
    const assigned = plan?.phase === 'attack' && s.wingAssigned === plan.cycle;
    if (assigned && target) {
        if (mode === 'defend' && (0, math_1.dist)(home, target) - target.radius > home.radius + 3200)
            return { kind: 'move', point: rallyPoint(w, home, s, target) };
        return { kind: s.initial.weapon === 'bomb' || target.radius > s.radius * 7 ? 'strike' : 'engage', target: target.id, point: { x: home.x, y: home.y }, leash: carrierLaunchReach(home) };
    }
    // Keep mustering, but spend any shots already in reach on the pilot's
    // priority. A fighter still needs its own firing solution and clear arc.
    const priority = (0, permissions_1.winningIntent)(w, home, 'targeting')?.target;
    return { kind: 'move', point: rallyPoint(w, home, s, target), target: priority === target?.id ? priority : undefined };
}
/** Fire from the carrier's side instead of orbiting through four independent
 * shield pools. The first two pairs take separate stations inside beam range.
 * Further craft keep circling rather than crowding those firing lanes. */
function wingPressure(w, s, home, target, reach) {
    if (w.time - target.seen > 1 || !target.snapshot?.shields.some(v => v > 0) || (0, math_1.dist)(s, target) > target.radius + reach * 2.5)
        return;
    const slot = (0, traffic_1.trafficSlot)(w, s, 'pressure:' + home.root);
    if (slot >= 4)
        return;
    const lane = (0, traffic_1.signedLane)(slot + 1), r = target.radius + reach * .52;
    // Center the lanes on the reported quadrant facing the carrier. Offsetting
    // from the carrier bearing itself can straddle two independently charging fields.
    const bearing = Math.atan2(home.y - target.y, home.x - target.x), arc = Math.PI / 2;
    const sector = target.bearing + Math.round((bearing - target.bearing) / arc) * arc;
    const angle = sector + Math.sign(lane) * (Math.abs(lane) - .5) * arc / 4;
    const point = { x: target.x + Math.cos(angle) * r, y: target.y + Math.sin(angle) * r };
    const v = (0, navigation_1.arrivalVelocity)(s, point);
    const velocity = (0, navigation_1.limited)({ x: v.x + target.vx, y: v.y + target.vy }, s.cap.maxSpeed);
    return { point, velocity, heading: Math.atan2(target.y - s.y, target.x - s.x), trace: 'Wing attack · concentrating on the near shield sector' };
}
/** Local-frame sheltered launch transit. Ordinary hull/asteroid collision is never disabled.
 * Manual movement wins; recalling a wing does not refund stock or teleport it through plating. */
function departureMotion(w, s, home) {
    const d = s.departure;
    if (!d)
        return;
    const bay = home.parts.find(p => p.id === d.bayId && p.hp > 0 && p.deck);
    if (!bay?.deck?.launchOffset || d.cursor >= d.points.length) {
        s.departure = undefined;
        return;
    }
    const local = d.points[d.cursor], q = (0, math_1.rotate)(bay.x + local.x, bay.y + local.y, home.angle), point = { x: home.x + q.x, y: home.y + q.y };
    if ((0, math_1.dist)(s, point) < Math.max(80, s.radius * 1.5)) {
        d.cursor++;
        return departureMotion(w, s, home);
    }
    // Limit speed relative to the deck. Its translation and the local tangent
    // at the pilot (not the distant exit) are already part of the motion.
    const start = d.cursor ? d.points[d.cursor - 1] : bay.deck.launchOffset;
    const leg = (0, math_1.rotate)(local.x - start.x, local.y - start.y, home.angle), axis = (0, math_1.normalize)(leg.x, leg.y);
    const dx = point.x - s.x, dy = point.y - s.y;
    const cross = -axis.y * dx + axis.x * dy;
    // Correct sideways drift along the entire leg, not just at its far end.
    const approach = (0, navigation_1.arrivalVelocity)(s, point), along = axis.x * approach.x + axis.y * approach.y;
    const v = (0, navigation_1.limited)({ x: along * axis.x - cross * axis.y, y: along * axis.y + cross * axis.x }, 150);
    const velocity = (0, navigation_1.limited)({ x: v.x + home.vx - home.omega * (s.y - home.y), y: v.y + home.vy + home.omega * (s.x - home.x) }, s.cap.maxSpeed);
    return { point, velocity, heading: Math.atan2(point.y - s.y, point.x - s.x) };
}
