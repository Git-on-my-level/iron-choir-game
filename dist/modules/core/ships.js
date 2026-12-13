"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyCapabilities = void 0;
exports.rebuildGrid = rebuildGrid;
exports.carriedMass = carriedMass;
exports.makeShip = makeShip;
exports.resolvePower = resolvePower;
exports.event = event;
exports.damagePart = damagePart;
exports.processBreaches = processBreaches;
exports.splitDisconnected = splitDisconnected;
exports.inScope = inScope;
exports.ownsDescendant = ownsDescendant;
exports.repairSurvivors = repairSurvivors;
const flight_recorder_1 = require("./flight-recorder");
const lifecycle_1 = require("./lifecycle");
var lifecycle_2 = require("./lifecycle");
Object.defineProperty(exports, "emptyCapabilities", { enumerable: true, get: function () { return lifecycle_2.emptyCapabilities; } });
const resources_1 = require("./resources");
const metabolism_1 = require("./metabolism");
const spatial_1 = require("./spatial");
const regeneration_1 = require("./regeneration");
const power_allocation_1 = require("./power-allocation");
const components_1 = require("./components");
const spatial_2 = require("./spatial");
const asteroids_1 = require("./asteroids");
const alien_hulls_1 = require("./alien-hulls");
const content_1 = require("./content");
const tiles_1 = require("./tiles");
const geometry_1 = require("./geometry");
const math_1 = require("./math");
const content_2 = require("./content");
const hull_mods_1 = require("./hull-mods");
function rebuildGrid(s) { (0, tiles_1.populateGrid)(s); s.radius = Math.max(5, ...s.parts.filter(p => p.hp > 0).map(p => Math.hypot(p.x, p.y) + Math.hypot((0, tiles_1.tileWidth)(p), (0, tiles_1.tileHeight)(p)) * .5)); (0, geometry_1.rebuildHull)(s); s.powerGroups = undefined; s.staticParts = undefined; }
// Starter wings have immutable blueprints. Caching only their dry physical mass avoids
// reconstructing the same fighter once per magazine in every fitting/scenario permutation.
const carriedMassCache = new Map();
function carriedMass(wing) {
    let mass = carriedMassCache.get(wing);
    if (mass === undefined) {
        mass = makeShip((0, content_1.wingBlueprint)(wing), 'stored', 0, 0, 0).cap.mass;
        carriedMassCache.set(wing, mass);
    }
    return mass;
}
function makeShip(input, id, team, x, y, angle = 0) {
    const bp = (0, content_2.blueprint)(input.hull, input), h = content_2.HULLS[bp.hull], unit = h.cell ?? math_1.CELL, scale = unit / math_1.CELL;
    const hx = (h.nx - 1) / 2, hy = (h.ny - 1) / 2, layers = bp.armorLayers ?? 1, layout = bp.armorLayout ?? 'uniform', style = bp.tileStyle ?? 'plates';
    const material = content_2.ARMORS[bp.armorMaterial ?? 'steel'], plant = content_2.REACTORS[bp.reactorType ?? 'stable'];
    let n = 0;
    let parts = [];
    const occupied = new Set();
    for (let gx = -hx; gx <= hx; gx++) {
        const q = (gx + hx) / (2 * hx);
        let width = Math.max(1, Math.floor(hy * (q < .16 ? .54 + q * 2.5 : q > .68 ? 1 - (q - .68) * 2.55 : .96)));
        if (bp.hull === 'needle' || bp.hull === 'lancer')
            width = Math.max(1, Math.floor(hy * (1 - q * .86)));
        if (bp.hull === 'bulwark')
            width = Math.max(2, Math.floor(hy * (.70 + .28 * q)));
        if (bp.hull === 'tender')
            width = Math.max(2, Math.floor(hy * (q < .15 || q > .85 ? .58 : .94)));
        if (h.station)
            width = Math.max(2, Math.floor(hy * Math.min(1, 1.35 - Math.abs(gx / hx) * .5)));
        if (bp.hull === 'orison' || h.shape)
            width = hy;
        for (let gy = -width; gy <= width; gy++) {
            if (h.shape) {
                if ((0, alien_hulls_1.shapeContains)(h.shape, gx, gy, hx, hy))
                    occupied.add((0, math_1.key)(gx, gy));
            }
            else if (bp.hull === 'orison') {
                // A single C-shaped structural graph. The western mouth leads into a 22 km nave.
                const shell = Math.abs(gx) >= hx - 5 || Math.abs(gy) >= hy - 5;
                const gate = gx < -hx + 8 && Math.abs(gy) < 11;
                const piers = (Math.abs(gx + 18) < 3 || Math.abs(gx - 23) < 3) && Math.abs(gy) >= 17;
                if ((shell || piers) && !gate)
                    occupied.add((0, math_1.key)(gx, gy));
            }
            else
                occupied.add((0, math_1.key)(gx, gy));
        }
    }
    const depth = new Map(), queue = [];
    for (const k of occupied) {
        const [gx, gy] = k.split(',').map(Number);
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !occupied.has((0, math_1.key)(gx + dx, gy + dy)))) {
            depth.set(k, 0);
            queue.push(k);
        }
    }
    for (let i = 0; i < queue.length; i++) {
        const k = queue[i], d = depth.get(k);
        if (d > 6)
            continue;
        const [gx, gy] = k.split(',').map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = (0, math_1.key)(gx + dx, gy + dy);
            if (occupied.has(a) && !depth.has(a)) {
                depth.set(a, d + 1);
                queue.push(a);
            }
        }
    }
    for (const cell of occupied) {
        const [gx, gy] = cell.split(',').map(Number), d = depth.get(cell) ?? 99;
        if (!h.shape && layout === 'spaced' && d === 1 && Math.abs(gx) % 6 !== 0 && Math.abs(gy) % 6 !== 0)
            continue;
        let armored = d < layers;
        if (layout === 'prow')
            armored = d < (gx > hx * .5 ? layers + 2 : gx < -hx * .55 ? 1 : layers);
        if (layout === 'spaced')
            armored = d === 0 || d >= 2 && d < 2 + layers;
        if (layout === 'citadel' && Math.abs(gx) < hx * .69 && Math.abs(gy) <= hy * .4 && (Math.abs(gy) >= Math.floor(hy * .4) - 1 || Math.abs(gx) > hx * .62))
            armored = true;
        const kind = armored ? 'armor' : 'structure', v = content_2.PARTS[kind];
        const structuralMass = style === 'truss' ? .56 : style === 'bulkheads' ? 1.18 : 1, structuralHp = style === 'truss' ? .48 : style === 'bulkheads' ? 1.25 : 1;
        const wedge = scale > 1 && armored && d === 0 && gx > hx * .72 && gy !== 0 && !h.station && !h.shape;
        const hp = v.hp * Math.pow(scale, 1.35) * (armored ? bp.armor * material.hp : structuralHp) * (wedge ? .6 : 1);
        const mass = v.mass * scale * scale * (armored ? bp.armor * material.mass : structuralMass) * (wedge ? .5 : 1);
        parts.push({ id: ++n, gx, gy, x: gx * unit, y: gy * unit, width: unit, height: unit, spanX: 1, spanY: 1, shape: wedge ? 'wedge' : 'rect', wedgeSide: gy > 0 ? 1 : -1, material: armored ? bp.armorMaterial : undefined, layer: armored ? d : undefined, kind, hp, maxHp: hp, mass, demand: 0, output: 0, charge: 0, maxCharge: 0, supplied: 0, cooldown: (n % 13) / 20, sector: 0, links: [], bus: -1, connected: false });
    }
    const place = (kind, gx, gy, surface = false, interior = false) => {
        const choices = parts.filter(p => p.kind === 'armor' || p.kind === 'structure');
        let p = choices[0], best = Infinity;
        for (const q of choices) {
            const score = Math.hypot(q.gx - gx, q.gy - gy) + (interior && q.kind === 'armor' ? h.nx + h.ny : !surface && scale > 1 && q.kind === 'armor' && kind !== 'engine' && kind !== 'hangar' && !(0, content_2.isWeapon)(kind) ? 2 : 0);
            if (score < best) {
                best = score;
                p = q;
            }
        }
        if (!p)
            throw Error('Hull has no remaining hardware sockets');
        const v = content_2.PARTS[kind];
        p.kind = kind;
        p.shape = 'rect';
        p.layer = undefined;
        p.material = undefined;
        p.hp = p.maxHp = v.hp * Math.pow(scale, 1.35);
        p.mass = v.mass * scale * scale;
        const outputScale = Math.pow(scale, 1.25);
        p.demand = v.demand * outputScale;
        p.output = v.output * outputScale;
        p.sector = Math.abs(gy) > Math.abs(gx) * .65 ? (gy > 0 ? 1 : 3) : (gx > 0 ? 0 : 2);
        if (kind === 'reactor') {
            p.output *= bp.reactor * plant.output;
            p.mass *= plant.mass * (.7 + .3 * bp.reactor);
            p.hp = p.maxHp = p.maxHp * plant.hp;
            p.breachEnergy = 65 * plant.breach * Math.pow(scale, 1.8);
            p.breachRadius = unit * 3.8 * plant.radius;
        }
        if (kind === 'engine') {
            p.output = 550 * bp.engine * Math.sqrt(scale);
            p.mass *= bp.engine;
            p.demand *= bp.engine;
        }
        if (kind === 'thruster') {
            p.output = 140 * bp.engine * Math.sqrt(scale);
            p.demand *= bp.engine;
        }
        if (h.drive && (kind === 'engine' || kind === 'thruster')) {
            p.output *= kind === 'engine' ? h.drive.thrust : h.drive.turn;
            p.demand *= h.drive.demand;
            p.mass *= h.drive.mass;
        }
        if (kind === 'capacitor') {
            p.charge = p.maxCharge = 180 * outputScale * plant.storage;
            p.dischargeRate = 45 * outputScale * plant.discharge;
            p.mass *= plant.mass * .7 + .3;
            p.breachRadius = unit * 2.8;
            p.breachEnergy = 0;
        }
        if (kind === 'repair')
            p.charge = p.maxCharge = 220 * Math.pow(scale, 1.4);
        if (kind === 'nanoforge') {
            p.charge = p.maxCharge = 2400 * Math.pow(scale, 1.4);
            p.serviceRate = 55 * Math.sqrt(scale);
            p.serviceRange = 850 + unit * 12;
        }
        if (kind === 'shield') {
            p.mass *= 1.35;
            p.demand *= 1.3 * Math.pow((bp.shieldRadius ?? 1.08) / 1.08, 2);
            p.output = 285 * (1 + Math.hypot(hx, hy) * unit / 160) * Math.pow(scale, .65);
        }
        if (kind === 'hangar') {
            const spec = (0, content_1.deckSpecification)(bp), wing = spec.interceptors ? 'interceptor' : 'bomber';
            p.deck = { stock: spec.stock, capacity: spec.stock, activeLimit: spec.active, progress: 0, cycle: spec.cycle,
                wing, dryMass: p.mass, craftMass: carriedMass(wing), serial: 0 };
            if (spec.interceptors && spec.bombers)
                p.deck.bombers = spec.bombers;
            p.mass += (spec.interceptors && spec.interceptors * carriedMass('interceptor')) + (spec.bombers && spec.bombers * carriedMass('bomber'));
            p.output = 1;
        }
        if (kind === 'resonator') {
            p.demand *= 1.3;
            p.output = 1;
        }
        if ((0, content_2.isWeapon)(kind)) {
            p.weaponScale = bp.hull === 'orison' ? 8 : Math.pow(scale, 1.12);
            p.mountHeading = h.station ? Math.atan2(gy, gx) : undefined;
            p.primary = true;
        }
        return p;
    };
    // Surface sockets expose one actual face in the requested firing direction. Moving a
    // mount is a construction decision; damaged guns never teleport to a new location.
    const surface = (kind, gx, gy, heading) => {
        const dx = Math.cos(heading), dy = Math.sin(heading);
        let best, score = Infinity;
        for (const q of parts) {
            if (q.kind !== 'armor' && q.kind !== 'structure')
                continue;
            let free = true;
            for (const t of [1.2, 2.2, 3.2]) {
                if (occupied.has((0, math_1.key)(Math.round(q.gx + dx * t), Math.round(q.gy + dy * t)))) {
                    free = false;
                    break;
                }
            }
            if (!free)
                continue;
            const d = Math.hypot(q.gx - gx, q.gy - gy);
            if (d < score) {
                score = d;
                best = q;
            }
        }
        return place(kind, best?.gx ?? gx, best?.gy ?? gy, true);
    };
    const buses = [], bx = [];
    if (bp.hull === 'umbra') {
        const core = place('reactor', -3, 0, true);
        core.hp = core.maxHp = Math.max(650, core.maxHp);
        core.output *= 4;
        core.breachEnergy *= 3;
        core.breachRadius = unit * 22;
        place('capacitor', 2, 0);
        place('anchor', hx * .32, 0);
        // Independent service plants keep local perimeter guns/decks useful after a trunk cut.
        // These are ordinary reactors with the fitting's real mass and breach consequences.
        for (const side of [-1, 1])
            for (const gy of [-.32, .32]) {
                place('reactor', side * hx * .82, hy * gy);
                place('capacitor', side * hx * .82, hy * (gy + .06));
            }
        // Breachable near-core intercept posts, deliberately offset from the maintenance gate.
        for (const gy of [-.15, .15]) {
            const p = surface('flak', hx * .045, hy * gy, gy > 0 ? Math.PI / 2 : -Math.PI / 2);
            p.weaponScale = 1.6;
            p.primary = false;
            p.mountHeading = gy > 0 ? Math.PI / 2 : -Math.PI / 2;
            p.mountArc = 1.6;
        }
        for (let i = 0; i < 12; i++) {
            const a = (i + .5) / 12 * Math.PI * 2, gx = Math.cos(a) * hx * .86, gy = Math.sin(a) * hy * .86;
            buses.push(place('bus', gx, gy));
            const gun = surface(bp.weapon, gx * 1.1, gy * 1.1, a);
            gun.mountHeading = a;
            gun.mountArc = 1.12;
            const shield = place('shield', gx, gy);
            shield.sector = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
            if (i % 3 === 0) {
                place('capacitor', gx * .94, gy * .94);
                const pd = surface('flak', gx * .80, gy * .80, a + Math.PI);
                pd.weaponScale = 2.6;
                pd.primary = false;
                pd.mountArc = 1.65;
                pd.mountHeading = a + Math.PI;
            }
        }
        // Inward/outward dual-purpose batteries: exposed hardware with real arcs and power cost.
        for (let i = 0; i < 16; i++) {
            const a = (i + .5) / 16 * Math.PI * 2, inside = i % 2 === 0, heading = a + (inside ? Math.PI : 0);
            const p = surface(i % 3 === 0 ? 'flak' : 'beam', Math.cos(a) * hx * (inside ? .72 : .98), Math.sin(a) * hy * (inside ? .72 : .98), heading);
            p.weaponScale = 3.3;
            p.primary = false;
            p.mountHeading = heading;
            p.mountArc = 1.55;
            p.demand = content_2.PARTS[p.kind].demand * 3.0;
        }
        // The exposed eastern backbone has real point-defense posts covering the nave.
        for (const gx of [8, 22, 34])
            for (const side of [-1, 1]) {
                const p = surface(gx === 22 ? 'flak' : 'beam', gx, side * 2, side * Math.PI / 2);
                p.weaponScale = 2.8;
                p.primary = false;
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = 1.7;
                p.demand = content_2.PARTS[p.kind].demand * 2.8;
            }
        for (const gy of [-9, 9]) {
            const h = gy > 0 ? -Math.PI / 2 : Math.PI / 2, p = surface('beam', -hx * .72, gy, h);
            p.weaponScale = 3.2;
            p.primary = false;
            p.mountHeading = h;
            p.mountArc = 1.55;
            p.demand = content_2.PARTS.beam.demand * 3.0;
        }
        // Forward-canted plasma towers suppress the actual approach to the aperture.
        // They stand on exposed lips, cannot fire through the moon, and consume ordinary power.
        for (const gy of [-18, -11, 11, 18]) {
            const p = surface('plasma', -hx * .97, gy, Math.PI);
            p.weaponScale = 4;
            p.primary = true;
            p.mountHeading = Math.PI;
            p.mountArc = 1.7;
            p.demand = content_2.PARTS.plasma.demand * 5;
        }
    }
    else if (bp.hull === 'orison') {
        // The power trunk follows solid ring material, never an invisible wire through the nave.
        const positions = [];
        for (let i = 0; i < 5; i++)
            positions.push({ x: -hx + 10 + i * (hx * 2 - 20) / 4, y: -hy + 2 });
        positions.push({ x: hx - 2, y: -hy / 2 }, { x: hx - 2, y: 0 }, { x: hx - 2, y: hy / 2 });
        for (let i = 4; i >= 0; i--)
            positions.push({ x: -hx + 10 + i * (hx * 2 - 20) / 4, y: hy - 2 });
        const link = (a, b) => { a.links.push(b.id); b.links.push(a.id); };
        for (let i = 0; i < positions.length; i++) {
            const pos = positions[i], b = place('bus', pos.x, pos.y);
            buses.push(b);
            if (i)
                link(buses[i - 1], b);
            place('reactor', pos.x + 2, pos.y);
            place('capacitor', pos.x - 2, pos.y);
            if (i % 3 === 0)
                place('anchor', pos.x, pos.y + 1);
        }
        for (const side of [-1, 1])
            for (let i = 0; i < 9; i++) {
                const gx = -hx + 9 + i * (hx * 2 - 18) / 8;
                const outer = place(bp.weapon, gx, side * (hy - 1));
                outer.mountHeading = side * Math.PI / 2;
                outer.mountArc = .95;
                const inner = place(i % 3 === 0 ? 'flak' : bp.weapon, gx, side * (hy - 6));
                inner.mountHeading = -side * Math.PI / 2;
                inner.mountArc = 1.05;
                inner.weaponScale = i % 3 === 0 ? 2.2 : 5;
            }
        for (const side of [-1, 1])
            for (const gy of [-22, 0, 22]) {
                if (side === -1 && gy === 0)
                    continue;
                const p = place(bp.weapon, side * (hx - 1), gy);
                p.mountHeading = side === 1 ? 0 : Math.PI;
                p.mountArc = 1.1;
            }
        for (const side of [-1, 1])
            for (const gx of [-18, 23]) {
                const p = place('beam', gx, side * 17);
                p.mountHeading = -side * Math.PI / 2;
                p.weaponScale = 2;
                p.primary = false;
            }
        // Point-defense and navigation sensors are actual replaceable bays in the perimeter.
        for (let i = 0; i < positions.length; i++) {
            const q = positions[i];
            const p = place(bp.defense === 'shield' ? 'shield' : bp.defense === 'jammer' ? 'jammer' : 'flak', q.x + 4, q.y);
            if ((0, content_2.isWeapon)(p.kind)) {
                p.weaponScale = 2;
                p.primary = false;
            }
            if (i % 3 === 0) {
                place('sensor', q.x - 4, q.y);
                place('comms', q.x - 5, q.y);
            }
        }
    }
    else {
        for (let i = 0; i < h.bays; i++)
            bx.push(Math.round(-hx * .58 + i * (hx * 1.12) / Math.max(1, h.bays - 1)));
        for (let i = 0; i < bx.length; i++) {
            const px = bx[i];
            if (h.shape === 'ring') {
                const a = (i + .5) / bx.length * Math.PI * 2;
                buses.push(place('bus', Math.cos(a) * hx * .86, Math.sin(a) * hy * .86));
                place('reactor', Math.cos(a) * hx * .88, Math.sin(a) * hy * .88);
                place('capacitor', Math.cos(a + .075) * hx * .84, Math.sin(a + .075) * hy * .84);
            }
            else {
                buses.push(place('bus', px, 0));
                if (bp.redundancy && h.bays > 1)
                    buses.push(place('bus', px, 2));
                place('reactor', px, scale > 1 ? -Math.max(2, Math.floor(hy * .22)) : -1);
                place('capacitor', px, scale > 1 ? Math.max(3, Math.floor(hy * .3)) : 1);
            }
        }
        const link = (a, b) => { if (!a.links.includes(b.id))
            a.links.push(b.id); if (!b.links.includes(a.id))
            b.links.push(a.id); };
        for (let i = 0; i < buses.length; i++)
            for (let j = i + 1; j < buses.length; j++) {
                const a = buses[i], b = buses[j];
                if (a.gx === b.gx || a.gy === b.gy && Math.abs(bx.indexOf(a.gx) - bx.indexOf(b.gx)) === 1)
                    link(a, b);
            }
        for (let i = 0; i < h.engine; i++)
            place('engine', -hx + 1, Math.round((i - (h.engine - 1) / 2) * Math.max(1, hy * .9 / h.engine)));
        if (h.engine) {
            place('thruster', hx * .25, -hy * .6);
            place('thruster', hx * .25, hy * .6);
            if (h.bays > 2) {
                place('thruster', -hx * .6, -hy * .6);
                place('thruster', -hx * .6, hy * .6);
            }
        }
        else
            place('anchor', -hx * .35, 0);
        const broadside = bp.batteryLayout === 'broadside' && !h.station;
        const guns = Math.round((h.guns ?? (bp.hull === 'needle' ? 2 : h.bays * 2)) * (broadside ? 1.5 : 1) * (bp.utility === 'carrier' ? .55 : 1));
        for (let i = 0; i < guns; i++) {
            const side = i % 2 ? 1 : -1;
            if (h.shape && bp.batteryLayout === 'distributed') {
                const a = i / guns * Math.PI * 2, p = surface(bp.weapon, Math.cos(a) * hx * .9, Math.sin(a) * hy * .9, a);
                p.mountHeading = a;
                p.mountArc = 1.1;
            }
            else if (h.station) {
                const a = i / guns * Math.PI * 2;
                const p = surface(bp.weapon, Math.cos(a) * hx * .95, Math.sin(a) * hy * .95, a);
                p.mountHeading = a;
                p.mountArc = 1.1;
            }
            else if (broadside) {
                const p = surface(bp.weapon, hx * .56 - Math.floor(i / 2) * hx * 1.25 / Math.max(1, Math.ceil(guns / 2) - 1), side * hy * .78, side * Math.PI / 2);
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = .92;
            }
            else if (h.shape === 'fork' && bp.batteryLayout === 'recessed' && i >= guns - 2) {
                // The last pair gets a shorter, narrower lane down the central
                // channel. A two-gun carrier has no exposed pair on the tips.
                surface(bp.weapon, -hx * .15, side * Math.max(1, Math.floor(hy * .18)), 0);
            }
            else {
                const p = (h.shape || bp.weapon === 'claw') ? surface(bp.weapon, hx * .99, side * hy * .62, 0) : place(bp.weapon, hx * .68 - Math.floor(i / 2) * Math.max(3, hx * .9 / Math.max(1, guns / 2)), side * Math.max(1, hy * .38));
                if (bp.batteryLayout === 'distributed')
                    p.mountHeading = (i % 4) * Math.PI / 2;
            }
        }
        if (bp.defense === 'shield' && h.shape) {
            for (let i = 0; i < (scale > 1 ? 8 : 4); i++) {
                const a = i / (scale > 1 ? 8 : 4) * Math.PI * 2;
                const p = place('shield', Math.cos(a) * hx * .92, Math.sin(a) * hy * .92);
                p.sector = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
            }
        }
        else if (bp.defense === 'shield') {
            place('shield', hx * .43, 0);
            place('shield', -hx * .65, 0);
            if (h.bays > 1) {
                place('shield', 0, hy * .65);
                place('shield', 0, -hy * .65);
            }
        }
        else if (bp.defense !== 'none')
            for (let i = 0; i < (bp.defense === 'pd' || bp.defense === 'flak' ? Math.max(2, h.bays * 2) : Math.max(1, h.bays)); i++) {
                const post = place(bp.defense, -hx * .55 + Math.floor(i / 2) * hx / Math.max(1, h.bays), (i % 2 ? 1 : -1) * hy * .68);
                // Preserve the original automatic dual-purpose bank. Its socket, not its
                // calibre or weapon type, excludes it from manual fire and bore changes.
                if ((0, content_2.isWeapon)(post.kind))
                    post.supportMount = 'defense';
            }
        if (h.bays > 2 && bp.defense !== 'pd' && bp.defense !== 'flak') {
            place('pd', -hx * .3, hy * .6);
            place('pd', -hx * .3, -hy * .6);
        }
        if (scale > 1)
            for (let i = 0; i < Math.min(16, h.bays * 2); i++) {
                const heading = (i % 2 ? 1 : -1) * Math.PI / 2;
                const p = surface(i % 3 === 0 ? 'flak' : 'beam', -hx * .6 + Math.floor(i / 2) * hx * 1.3 / Math.max(1, h.bays - 1), (i % 2 ? 1 : -1) * hy * .92, heading);
                p.weaponScale = Math.min(3.2, Math.pow(scale, .5));
                p.demand = content_2.PARTS[p.kind].demand * Math.pow(scale, .65);
                p.mountHeading = (i % 2 ? 1 : -1) * Math.PI / 2;
                p.primary = false;
            }
    }
    if (h.shape && h.shape !== 'core' && scale > 1) {
        const count = Math.min(10, Math.max(4, h.bays));
        for (let i = 0; i < count; i++) {
            const a = (i + .5) / count * Math.PI * 2, heading = a + Math.PI;
            const p = surface(i % 3 === 0 ? 'beam' : 'flak', Math.cos(a) * hx * .64, Math.sin(a) * hy * .64, heading);
            p.primary = false;
            p.weaponScale = 1.6;
            p.mountHeading = heading;
            p.mountArc = 1.45;
            p.demand = content_2.PARTS[p.kind].demand * 1.8;
        }
    }
    // Deck ships retain a modest surface-mounted dual-purpose battery. These are ordinary
    // destructible, powered guns with modest caliber, not a carrier-class damage multiplier.
    if (bp.utility === 'carrier' && !h.station) {
        for (const side of [-1, 1])
            for (const t of [.25]) {
                const p = surface('beam', hx * t, side * hy * .90, side * Math.PI / 2);
                p.primary = true;
                p.supportMount = 'deck';
                p.mountHeading = side * Math.PI / 2;
                p.mountArc = 1.75;
                p.weaponScale = Math.min(3.4, Math.sqrt(scale) * 1.25);
                p.demand = content_2.PARTS.beam.demand * Math.pow(scale, .8);
            }
    }
    // Inner and outer close-defense mounts share bounded pulse/heat behavior. Increasing hull
    // size buys coverage sites, not map-wide hitscan fighter deletion. Lost posts stay lost.
    for (const p of parts)
        if (p.kind === 'pd' || (0, content_2.isWeapon)(p.kind) && !p.primary) {
            p.closeDefense = true;
            p.defenseHeat = 0;
        }
    if (bp.utility === 'carrier') {
        for (let i = 0; i < (0, content_1.carrierBayCount)(bp); i++) {
            if (h.shape === 'carrier' || h.shape === 'core') {
                const sign = i % 2 ? 1 : -1, along = (i - .5 * ((0, content_1.carrierBayCount)(bp) - 1)) * .18;
                const p = h.shape === 'carrier' ? surface('hangar', hx * (.18 + Math.abs(along) * .3), sign * hy * .62, -sign * Math.PI / 2) : surface('hangar', hx * .45, sign * hy * .63, -sign * Math.PI / 2);
                const lane = (i - ((0, content_1.carrierBayCount)(bp) - 1) / 2) * Math.max(170, unit * 3.8);
                const spawn = h.shape === 'carrier' ? { x: hx * unit * .30, y: lane } : { x: unit * hx * (.20 + Math.floor(i / 2) * .10), y: sign * unit * hy * .30 };
                const exit = h.shape === 'carrier' ? { x: hx * unit + 250, y: lane } : { x: -unit * hx - 400, y: sign * (250 + Math.floor(i / 2) * 90) };
                p.deck.protected = true;
                p.deck.launchOffset = { x: spawn.x - p.x, y: spawn.y - p.y };
                p.deck.exitOffset = { x: exit.x - p.x, y: exit.y - p.y };
                if (h.shape === 'core')
                    p.deck.exitPath = [{ x: -unit * hx * .45, y: sign * unit * hy * .30 }, { x: -unit * hx * .60, y: sign * unit * hy * .085 }, exit].map(q => ({ x: q.x - p.x, y: q.y - p.y }));
            }
            else {
                const a = Math.PI + (i - ((0, content_1.carrierBayCount)(bp) - 1) / 2) * .65;
                place('hangar', Math.cos(a) * hx * 1.045, Math.sin(a) * hy * 1.045);
            }
        }
    }
    else if (bp.utility === 'nanoforge') {
        for (const side of [-1, 1])
            surface('nanoforge', hx * .05, side * hy * .98, side * Math.PI / 2);
    }
    else if (bp.utility === 'grapple') {
        for (const sign of [-1, 1]) {
            const p = surface('grapple', hx * .96, sign * hy * .65, 0);
            p.output = content_2.PARTS.grapple.output * Math.pow(scale, 1.5);
        }
    }
    else if (bp.utility === 'resonator') {
        for (let i = 0; i < Math.max(2, Math.min(4, h.bays)); i++) {
            const a = (i + .5) / Math.max(2, Math.min(4, h.bays)) * Math.PI * 2;
            place('resonator', Math.cos(a) * hx * .83, Math.sin(a) * hy * .83);
        }
    }
    else if (bp.utility && (0, content_1.isModulePackage)(bp.utility)) {
        // Opposite sockets make each member independently vulnerable. Use ordinary
        // placement so stores, mass, power links and neural eligibility follow the part.
        const [port, starboard] = content_1.MODULE_PACKAGES[bp.utility].modules;
        place(port, -hx * .27, -hy * .48);
        place(starboard, -hx * .27, hy * .48);
    }
    else if (bp.utility && bp.utility !== 'standard')
        for (let i = 0; i < (bp.utility === 'cargo' ? 1 : Math.max(1, Math.ceil(h.bays / 2))); i++)
            place(bp.utility, -hx * .27 + i * 3, hy * .48);
    place('sensor', hx * .25, -hy * .35);
    place('comms', -hx * .18, -hy * .5);
    if (scale > 1) {
        place('sensor', -hx * .5, hy * .35);
        place('comms', hx * .4, hy * .4);
    }
    if (bp.mods?.length)
        (0, hull_mods_1.installMods)(bp, parts, (kind, x, y, heading) => h.shape && heading !== undefined ?
            surface(kind, x, y, heading) : place(kind, x, y, false, true), hx, hy);
    if (h.anatomy) {
        const brain = place('brain', hx * h.anatomy.brain.x, hy * h.anatomy.brain.y);
        brain.controlSource = true;
        // Tissue conducts a separate control graph. Power still follows real routed buses.
        // Metabolic reserves and healing biomass are finite module state, not faction auras.
        const repairs = parts.filter(p => p.kind === 'repair');
        for (const p of parts) {
            p.controlConductor = true;
            p.controlRequired = !p.controlSource;
            if (p.kind === 'reactor') {
                p.breachEnergy = (p.breachEnergy || 0) * .035;
                p.breachRadius = unit * 2;
                p.organ = 'Metabolic heart';
            }
            if (p.kind === 'capacitor')
                p.organ = 'Nutrient capacitor';
            if (p.kind === 'engine' || p.kind === 'thruster')
                p.organ = 'Contractile drive';
            if (p.kind === 'sensor' || p.kind === 'scanner')
                p.organ = 'Sensory crown';
            if (p.kind === 'repair') {
                p.charge = p.maxCharge = h.anatomy.biomass / Math.max(1, repairs.length);
                p.repairMultiplier = h.anatomy.repairMultiplier;
                p.organ = 'Mending gland';
                p.dryMass = p.mass;
                p.biomassDensity = .12;
                p.mass += p.charge * p.biomassDensity;
            }
            if ((0, content_2.isWeapon)(p.kind) && !p.primary) {
                p.kind = 'spore';
                p.weaponScale = Math.min(1.8, p.weaponScale || 1);
                p.closeDefense = false;
            }
            if (p.kind === 'brain')
                p.organ = 'Ganglion brain';
        }
    }
    const link = (a, b) => { if (!a.links.includes(b.id))
        a.links.push(b.id); if (!b.links.includes(a.id))
        b.links.push(a.id); };
    for (const p of parts) {
        if (p.kind === 'armor' || p.kind === 'structure' || p.kind === 'bus')
            continue;
        const b = buses.reduce((a, b) => Math.hypot(p.gx - a.gx, p.gy - a.gy) < Math.hypot(p.gx - b.gx, p.gy - b.gy) ? a : b);
        p.bus = b.id;
        link(p, b);
    }
    if (h.shape)
        (0, alien_hulls_1.routeMaterialPower)(parts, unit, bp.redundancy);
    parts = (0, tiles_1.mergeMundane)(parts, unit, style);
    const mass = parts.reduce((v, p) => v + p.mass, 0);
    const s = { id, root: id, compound: bp.hull === 'orison' || !!h.shape, name: bp.name, hull: bp.hull, team, x, y, vx: 0, vy: 0, angle, omega: 0, parts, grid: new Map(), cellSize: unit, offsetX: 0, offsetY: 0, radius: 0, collisionHull: [], inertia: 1, collisionGraceUntil: 0, navigation: { phase: 'Standing by', brakingDistance: 0 }, originalMass: mass, originalParts: parts.length, cap: (0, lifecycle_1.emptyCapabilities)(), shields: [0, 0, 0, 0], flash: [0, 0, 0, 0], power: { ...content_2.DEFAULT_POWER }, doctrine: bp.doctrine, intents: [], currentMission: { kind: 'engage' }, activeBy: { movement: 'captain', power: 'captain', targeting: 'captain', doctrine: 'captain' }, trace: 'Awaiting contact', desired: { x, y }, desiredAngle: angle, throttle: 0, dirty: false, revision: 0, hitFlash: 0, initial: bp, damageDealt: 0, damageTaken: 0, captainMemory: null, home: { x, y } };
    if (h.anatomy) {
        for (const p of s.parts) {
            p.passiveRepair = p.maxHp * metabolism_1.REGENERATION.passiveFraction;
            if (p.kind === 'repair') {
                const rate = 7 * (p.repairMultiplier || 1) * Math.sqrt(scale) * metabolism_1.REGENERATION.workMultiplier;
                p.regenCapacity = rate * metabolism_1.REGENERATION.reserveSeconds;
                p.regenCharge = p.regenCapacity;
                p.regenRecharge = p.regenCapacity / metabolism_1.REGENERATION.rechargeSeconds;
            }
        }
    }
    rebuildGrid(s);
    if (h.anatomy)
        (0, regeneration_1.initializeMorphology)(s);
    resolvePower(s, 0);
    s.shields = s.cap.shieldMax.slice();
    return s;
}
/** Power topology is cached until a module/link changes. Storage obeys finite energy and discharge rate. */
function resolvePower(s, dt) {
    if (!Number.isFinite(dt) || dt < 0)
        throw Error('Power interval must be finite and nonnegative');
    let cache = s.staticParts;
    if (!cache || cache.revision !== s.revision || cache.alive.length !== s.parts.length || cache.modules.some(p => p.hp <= 0)) {
        const alive = s.parts.filter(p => p.hp > 0), modules = alive.filter(p => p.kind !== 'armor' && p.kind !== 'structure');
        let mass = 0, integrity = 0;
        for (const p of alive) {
            mass += p.mass;
            integrity += p.mass * p.hp / p.maxHp;
        }
        let envelopeArea = 0;
        for (let i = 0; i < s.collisionHull.length; i++) {
            const a = s.collisionHull[i], b = s.collisionHull[(i + 1) % s.collisionHull.length];
            envelopeArea += a.x * b.y - a.y * b.x;
        }
        const openness = (0, math_1.clamp)(1 - alive.reduce((v, p) => v + (0, tiles_1.tileWidth)(p) * (0, tiles_1.tileHeight)(p) * (p.shape === 'wedge' ? .5 : 1), 0) / Math.max(1, Math.abs(envelopeArea) / 2), 0, 1);
        cache = s.staticParts = { revision: s.revision, alive, modules, mass, integrity: integrity / Math.max(1, s.originalMass), openness };
    }
    const { alive, modules } = cache, cap = (0, lifecycle_1.emptyCapabilities)(), scale = (s.cellSize ?? math_1.CELL) / math_1.CELL;
    cap.mass = cache.mass;
    cap.integrity = cache.integrity;
    cap.sections = alive.length;
    cap.discharge = 0;
    cap.hangars = 0;
    cap.reserveCraft = 0;
    cap.launchReady = 0;
    cap.shieldCoupling = 0;
    cap.openness = cache.openness;
    if (!s.powerGroups || s.powerGroups.some(g => g.some(p => p.hp <= 0))) {
        const nodes = new Map(modules.map(p => [p.id, p])), seen = new Set();
        s.powerGroups = [];
        for (const start of modules) {
            if (seen.has(start.id))
                continue;
            const group = [], stack = [start];
            seen.add(start.id);
            while (stack.length) {
                const p = stack.pop();
                group.push(p);
                for (const id of p.links) {
                    const q = nodes.get(id);
                    if (q && !seen.has(id)) {
                        seen.add(id);
                        stack.push(q);
                    }
                }
            }
            s.powerGroups.push(group);
        }
    }
    (0, components_1.resolveControl)(s, dt);
    for (const p of modules) {
        p.supplied = 0;
        p.connected = false;
    }
    const shares = s.power, denom = Math.max(.001, shares.engines + shares.weapons + shares.shields), chargeMode = shares.mode === 'charge', burst = shares.mode === 'burst' ? 1.65 : 1;
    for (const group of s.powerGroups) {
        const generation = group.reduce((v, p) => v + (p.kind === 'reactor' && (0, components_1.systemEnabled)(p) ? p.output * (0, math_1.clamp)(p.hp / p.maxHp, .15, 1) : 0), 0), caps = group.filter(p => p.kind === 'capacitor');
        const activeLoad = (p) => p.kind !== 'hangar' || (p.deck?.stock || 0) > 0;
        const charge = caps.reduce((v, p) => v + p.charge, 0), demand = group.reduce((v, p) => v + (activeLoad(p) ? p.demand * burst : 0), 0);
        const discharge = dt > 0 && !chargeMode ? Math.min(Math.max(0, demand - generation), (0, resources_1.dischargePower)(caps, dt)) : 0;
        const supply = chargeMode ? generation * .32 : generation + discharge;
        if (supply > 0) {
            cap.networks++;
            for (const p of group)
                p.connected = (0, components_1.systemEnabled)(p);
        }
        const operational = group.filter(components_1.systemEnabled);
        const groups = { engines: operational.filter(p => p.kind === 'engine' || p.kind === 'thruster'), weapons: operational.filter(p => ((0, content_2.isWeapon)(p.kind) || p.kind === 'pd' || p.kind === 'hangar' || p.kind === 'grapple') && activeLoad(p)), shields: operational.filter(p => p.kind === 'shield') };
        // Brains are life-support loads, paid before discretionary buses. A nominal
        // power path without actual energy cannot keep the control graph operational.
        const brains = operational.filter(p => p.controlSource), brainDemand = brains.reduce((v, p) => v + p.demand, 0), brainBudget = Math.min(supply, brainDemand);
        for (const p of brains)
            p.supplied = brainDemand ? brainBudget / brainDemand : 0;
        const afterBrain = Math.max(0, supply - brainBudget);
        const utility = operational.filter(p => !p.controlSource && ['sensor', 'comms', 'jammer', 'scanner', 'repair', 'resonator', 'nanoforge', 'firecontrol', 'heatsink', 'relay'].includes(p.kind)), utilityDemand = utility.reduce((v, p) => v + p.demand, 0);
        const utilityBudget = Math.min(afterBrain * .20, utilityDemand);
        let used = brainBudget + utilityBudget;
        for (const p of utility)
            p.supplied = utilityDemand ? utilityBudget / utilityDemand : 0;
        const available = Math.max(0, afterBrain - utilityBudget);
        const delivered = (0, power_allocation_1.allocatePower)(available, { engines: groups.engines.reduce((n, p) => n + p.demand * burst, 0), weapons: groups.weapons.reduce((n, p) => n + p.demand * burst, 0), shields: groups.shields.reduce((n, p) => n + p.demand * burst, 0) }, shares);
        for (const category of ['engines', 'weapons', 'shields']) {
            const list = groups[category], requested = list.reduce((v, p) => v + p.demand, 0), provided = delivered[category];
            used += provided;
            for (const p of list)
                p.supplied = requested ? provided / requested : 0;
        }
        const resonance = Math.min(1, group.filter(p => p.kind === 'resonator').reduce((v, p) => v + p.supplied * (p.hp / p.maxHp), 0));
        for (const p of group)
            if (p.kind === 'shield')
                p.shieldBoost = 1 + .5 * resonance;
        const control = Math.min(.75, group.filter(p => p.kind === 'firecontrol').reduce((n, p) => n + p.supplied * (p.hp / p.maxHp) * content_2.PARTS.firecontrol.output, 0));
        const cooling = Math.min(1.2, group.filter(p => p.kind === 'heatsink').reduce((n, p) => n + p.supplied * (p.hp / p.maxHp) * content_2.PARTS.heatsink.output, 0));
        for (const p of group) {
            p.fireControl = 1 + control;
            p.coolingMultiplier = 1 + cooling;
        }
        cap.fireControl = Math.max(cap.fireControl || 1, 1 + control);
        cap.cooling = Math.max(cap.cooling || 1, 1 + cooling);
        const net = generation - used;
        if (dt > 0) {
            if (net >= 0) {
                let spare = net * dt;
                for (const p of caps) {
                    const n = Math.min(spare, p.maxCharge - p.charge);
                    p.charge += n;
                    spare -= n;
                }
            }
            else {
                (0, resources_1.drawCapacitors)(caps, -net * dt, dt);
            }
        }
        cap.generation += generation;
        cap.powerUse += used;
        cap.stored += caps.reduce((v, p) => v + p.charge, 0);
        cap.discharge += Math.max(0, used - generation);
    }
    cap.anchored = modules.some(p => p.kind === 'anchor');
    cap.tracking = 0;
    if (alive.some(p => p.controlRequired)) {
        cap.brains = modules.filter(p => p.controlSource && p.connected && p.supplied >= .999).length;
        cap.controlledFraction = alive.filter(p => p.controlRequired && p.controlled).length / Math.max(1, alive.filter(p => p.controlRequired).length);
    }
    for (const p of modules) {
        const health = (0, math_1.clamp)(p.hp / p.maxHp, .1, 1), f = p.supplied * health;
        if ((0, content_2.isWeapon)(p.kind)) {
            cap.weapons++;
            if (p.connected)
                cap.armed++;
            cap.firepower += f * (p.weaponScale ?? 1);
            cap.sensors = Math.max(cap.sensors, (650 + s.radius) * Math.sqrt(Math.min(1, f)));
            cap.tracking = Math.max(cap.tracking, .25 * Math.min(f, 1));
            continue;
        }
        switch (p.kind) {
            case 'nanoforge':
                if (p.connected) {
                    cap.serviceRate = (cap.serviceRate || 0) + (p.charge > 0 ? (p.serviceRate || 0) * f : 0);
                    cap.serviceStock = (cap.serviceStock || 0) + p.charge;
                    cap.serviceRange = Math.max(cap.serviceRange || 0, p.serviceRange || 0);
                }
                break;
            case 'relay':
                cap.relay = Math.max(cap.relay || 0, f);
                cap.comms = Math.max(cap.comms, (14000 + s.radius * 18) * f);
                break;
            case 'grapple':
                cap.grappleForce = (cap.grappleForce || 0) + p.output * f;
                cap.grappleRange = Math.max(cap.grappleRange || 0, (s.cellSize || 7) * 8 + 200);
                break;
            case 'engine':
                cap.thrust += p.output * f;
                cap.engines++;
                break;
            case 'thruster':
                cap.turn += p.output * f / Math.max(1, cap.mass) * .22 / Math.sqrt(scale);
                break;
            case 'sensor':
                cap.sensors = Math.max(cap.sensors, (1900 + s.radius * 6.5) * Math.sqrt(f));
                cap.tracking = Math.max(cap.tracking, Math.min(1, f));
                break;
            case 'comms':
                cap.comms = Math.max(cap.comms, (6000 + s.radius * 12) * f);
                break;
            case 'jammer':
                cap.jammer += f;
                break;
            case 'scanner':
                cap.scanBoost = Math.max(cap.scanBoost, f);
                cap.sensors = Math.max(cap.sensors, (3000 + s.radius * 8.5) * Math.sqrt(f));
                cap.tracking = Math.max(cap.tracking, Math.min(1, f) * 1.2);
                break;
            case 'repair': {
                const living = p.regenCapacity !== undefined, rate = 7 * f * Math.sqrt(scale) * (p.repairMultiplier || 1);
                cap.repairRate += living ? rate * metabolism_1.REGENERATION.workMultiplier : p.charge > 0 ? rate : 0;
                cap.repairStock += p.charge;
                if (living && p.connected) {
                    cap.burstRepairRate = (cap.burstRepairRate || 0) + rate * metabolism_1.REGENERATION.workMultiplier;
                    cap.regenCharge = (cap.regenCharge || 0) + (p.regenCharge || 0);
                    cap.regenCapacity = (cap.regenCapacity || 0) + (p.regenCapacity || 0);
                    cap.regenRecharge = (cap.regenRecharge || 0) + (p.regenRecharge || 0) * f;
                }
                break;
            }
            case 'hangar':
                cap.hangars++;
                cap.reserveCraft += p.deck?.stock || 0;
                if (p.connected && p.supplied > .05 && p.deck?.stock)
                    cap.launchReady++;
                break;
            case 'shield':
                if (p.connected && p.supplied > .01) {
                    const expansion = (s.initial.shieldRadius ?? 1.08) / 1.08;
                    const coupling = (0, math_1.clamp)(.50 + 1.15 * Math.pow(Math.hypot(p.x, p.y) / Math.max(1, s.radius * (s.initial.shieldRadius || 1.08)), 1.5), .50, 1.50), boost = p.shieldBoost || 1;
                    cap.shieldMax[p.sector] += (p.output || 95 * (1 + s.radius / 160) * Math.pow(scale, .65)) * health * Math.pow(expansion, 1.2) * coupling * boost;
                    cap.shieldRegen[p.sector] += 25 * f * Math.pow(scale, .8) * coupling * boost / Math.pow(expansion, 1.2);
                    cap.shieldCoupling = Math.max(cap.shieldCoupling || 0, coupling);
                }
                break;
        }
    }
    if (s.morphology) {
        cap.passiveRepairRate = cap.brains ? alive.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) ? (p.passiveRepair || 0) * Math.sqrt(p.hp / p.maxHp) : 0), 0) : 0;
        cap.repairRate += cap.passiveRepairRate;
        const present = new Set(alive.map(p => p.anatomySlot));
        cap.missingTissue = s.morphology.slots.filter(q => !q.part.controlSource && !present.has(q.part.id)).length;
        cap.regrowthMass = modules.reduce((n, p) => n + ((0, components_1.systemEnabled)(p) && p.connected && p.supplied > .01 ? (p.biomassDensity || 0) * p.charge : 0), 0);
    }
    cap.acceleration = cap.anchored ? 0 : cap.thrust / Math.max(1, cap.mass) * 18;
    cap.maxSpeed = cap.anchored ? 0 : (0, math_1.clamp)((65 + Math.sqrt(Math.max(0, cap.acceleration)) * 58) / Math.pow(scale, .65), 8, 1500);
    if (cap.anchored)
        cap.turn = 0;
    cap.shieldRadius = s.radius * (s.initial.shieldRadius ?? 1.08);
    s.cap = cap;
    if (s.regeneration && cap.brains === 0) {
        s.regeneration.active = false;
        s.regeneration.phase = 'inert';
        s.regeneration.reason = 'No powered brain; living systems are inert';
        s.regeneration.passiveRate = 0;
        s.regeneration.burstRate = 0;
        s.regeneration.rechargeRate = 0;
    }
    for (let i = 0; i < 4; i++) {
        if (s.shieldDisruption) {
            s.shieldDisruption[i] = Math.max(0, s.shieldDisruption[i] - dt);
            if (s.shieldDisruption[i] > 0)
                cap.shieldRegen[i] *= .25;
        }
        s.shields[i] = Math.min(cap.shieldMax[i], s.shields[i] + cap.shieldRegen[i] * dt);
        s.flash[i] = Math.max(0, s.flash[i] - dt * 2.5);
    }
}
function event(w, kind, text, team, ship, actor) {
    w.events.push({ seq: ++w.eventSeq, tick: w.tick, time: w.time, kind, text, team, ship, actor });
    if (w.events.length > 500)
        w.events.splice(0, w.events.length - 500);
}
function damagePart(w, s, p, amount, source, cause = 'other') {
    if (p.hp <= 0 || amount <= 0 || !Number.isFinite(amount))
        return;
    const dealt = Math.min(p.hp, amount);
    p.hp = Math.max(0, p.hp - amount);
    s.damageTaken += dealt;
    if (dealt > 0)
        s.lastHullDamage = w.time;
    if (source) {
        source.damageDealt += dealt;
        const stats = source.combat ?? (source.combat = { shots: 0, shieldDamage: 0, hullDamage: 0, ionDrain: 0, supportSeconds: 0, primaryShots: 0, secondaryShots: 0 });
        stats.hullDamage += dealt;
    }
    s.hitFlash = .35;
    s.revision++;
    (0, flight_recorder_1.recordDamage)(w, s, p, dealt, cause);
    if (p.hp > 0)
        return;
    s.dirty = true;
    s.powerGroups = undefined;
    w.metrics.partsLost++;
    if (p.deck) {
        w.metrics.reserveLost = (w.metrics.reserveLost || 0) + p.deck.stock;
        p.deck.stock = 0;
        if (p.deck.bombers !== undefined)
            p.deck.bombers = 0;
        p.mass = p.deck.dryMass;
    }
    if (!['armor', 'structure'].includes(p.kind))
        event(w, 'damage', `${s.name}: ${content_2.PARTS[p.kind].label} lost`, s.team, s.id);
    const v = (0, math_1.rotate)(p.x, p.y, s.angle), pos = { x: s.x + v.x, y: s.y + v.y };
    w.effects.push({ kind: p.controlConductor ? 'blood' : 'spark', ...pos, vx: s.vx, vy: s.vy, life: .45, maxLife: .45, size: Math.max(9, (s.cellSize ?? math_1.CELL) * 1.3), team: s.team });
    if (p.kind === 'reactor' || p.kind === 'capacitor' && p.charge > 1) {
        const energy = p.kind === 'reactor' ? (p.breachEnergy ?? 65) * 7 : p.charge * .45;
        const blast = { owner: s.id, source: source?.id, ...pos, energy, radius: p.breachRadius ?? math_1.CELL * 3.8 };
        (0, flight_recorder_1.tagBreach)(w, blast, s, p.kind);
        (w.breachQueue ?? (w.breachQueue = [])).push(blast);
        p.charge = 0;
    }
}
/** Explicit queue prevents recursive explosions or duplicate stored-energy detonation.
 * The budget is shared across impacted pieces, never multiplied by the number of nearby ships. */
function processBreaches(w, limit = 32) {
    const queue = w.breachQueue ?? (w.breachQueue = []);
    for (let count = 0; queue.length && count < limit; count++) {
        const blast = queue.shift(), source = w.ships.find(s => s.id === blast.source), owner = w.ships.find(s => s.id === blast.owner);
        const candidates = [];
        for (const ship of (0, spatial_2.queryBodies)(w, blast.x, blast.y, blast.radius)) {
            if (Math.hypot(ship.x - blast.x, ship.y - blast.y) > ship.radius + blast.radius)
                continue;
            const local = (0, math_1.rotate)(blast.x - ship.x, blast.y - ship.y, -ship.angle);
            for (const part of ship.parts) {
                if (part.hp <= 0)
                    continue;
                const d = Math.max(0, Math.hypot(part.x - local.x, part.y - local.y) - Math.min((0, tiles_1.tileWidth)(part), (0, tiles_1.tileHeight)(part)) * .35);
                if (d < blast.radius)
                    candidates.push({ ship, part, distance: d, weight: (1 - d / blast.radius) ** 2 * Math.sqrt((0, tiles_1.tileWidth)(part) * (0, tiles_1.tileHeight)(part)) / math_1.CELL });
            }
        }
        const rocks = w.terrain.filter(t => t.kind === 'asteroid' && (t.hp ?? 1) > 0 && Math.hypot(t.x - blast.x, t.y - blast.y) < t.radius + blast.radius);
        for (const t of rocks) {
            const ship = (0, asteroids_1.rockBody)(w, t), d = Math.max(0, Math.hypot(t.x - blast.x, t.y - blast.y) - t.radius * .75);
            if (d < blast.radius)
                candidates.push({ ship, part: ship.parts[0], distance: d, weight: (1 - d / blast.radius) ** 2 * t.radius * 2 / math_1.CELL });
        }
        const total = candidates.reduce((n, c) => n + c.weight, 0);
        let remaining = blast.energy;
        // Surface-to-interior ordering makes destruction reproducible. Surplus is dissipated, not teleported.
        candidates.sort((a, b) => a.distance - b.distance || a.ship.id.localeCompare(b.ship.id) || a.part.id - b.part.id);
        const cause = (0, flight_recorder_1.breachCause)(blast);
        for (const c of candidates) {
            const share = Math.min(remaining, blast.energy * c.weight / Math.max(.001, total));
            remaining -= share;
            damagePart(w, c.ship, c.part, share, source, cause);
        }
        for (const t of rocks) {
            const c = candidates.find(c => c.ship.id === t.id);
            if (c) {
                w.metrics.rockDamage = (w.metrics.rockDamage || 0) + Math.max(0, (t.hp ?? 0) - c.part.hp);
                (0, asteroids_1.saveRock)(t, c.ship);
            }
        }
        w.effects.push({ kind: 'breach', x: blast.x, y: blast.y, vx: 0, vy: 0, life: 2.6, maxLife: 2.6, size: blast.radius, team: owner?.team ?? 0, strength: Math.min(1, blast.energy / 8000) });
        if (owner)
            event(w, 'damage', `${owner.name}: containment breach`, owner.team, owner.id);
    }
}
function splitDisconnected(w, s) {
    if (!s.dirty)
        return;
    s.dirty = false;
    s.parts = s.parts.filter(p => p.hp > 0);
    rebuildGrid(s);
    const partMap = new Map(s.parts.map(p => [p.id, p]));
    const seen = new Set();
    const components = [];
    for (const start of s.parts) {
        if (seen.has(start.id))
            continue;
        const group = [], stack = [start];
        seen.add(start.id);
        while (stack.length) {
            const p = stack.pop();
            group.push(p);
            for (const neighbor of s.structuralGraph?.get(p.id) || []) {
                const n = partMap.get(neighbor);
                if (n && !seen.has(n.id)) {
                    seen.add(n.id);
                    stack.push(n);
                }
            }
        }
        components.push(group);
    }
    if (components.length < 2)
        return;
    components.sort((a, b) => b.reduce((v, p) => v + p.mass, 0) - a.reduce((v, p) => v + p.mass, 0));
    const shieldBefore = s.shields.slice();
    const pieces = [s];
    const all = components.slice();
    s.parts = components[0];
    rebuildGrid(s);
    s.revision++;
    for (const group of all.slice(1)) {
        if (group.length < 3 && group.every(p => ['armor', 'structure'].includes(p.kind)) && group.reduce((m, p) => m + p.mass, 0) < 1000) {
            for (const p of group) {
                const v = (0, math_1.rotate)(p.x, p.y, s.angle);
                w.effects.push({ kind: 'debris', x: s.x + v.x, y: s.y + v.y, vx: s.vx + v.x * .15, vy: s.vy + v.y * .15, life: 12, maxLife: 12, size: math_1.CELL * .5, team: s.team, angle: s.angle });
            }
            continue;
        }
        const mass = group.reduce((v, p) => v + p.mass, 0);
        const cx = group.reduce((v, p) => v + p.x * p.mass, 0) / mass, cy = group.reduce((v, p) => v + p.y * p.mass, 0) / mass;
        const v = (0, math_1.rotate)(cx, cy, s.angle);
        const id = `${s.root}-f${++w.nextId}`;
        const fragment = (0, lifecycle_1.fragmentBody)(s, group, { id, x: s.x + v.x, y: s.y + v.y, vx: s.vx - s.omega * v.y, vy: s.vy + s.omega * v.x, offsetX: s.offsetX + cx, offsetY: s.offsetY + cy, mass, time: w.time });
        for (const p of group) {
            p.x -= cx;
            p.y -= cy;
        }
        if (fragment.morphology && group.some(p => p.controlSource))
            fragment.originalMass = fragment.morphology.originalMass;
        fragment.collisionGraceUntil = w.time + .8;
        fragment.desiredVelocity = undefined;
        fragment.navigation = { phase: 'Reassessing separated section', brakingDistance: 0 };
        s.collisionGraceUntil = w.time + .8;
        rebuildGrid(fragment);
        resolvePower(fragment, 0);
        w.ships.push(fragment);
        pieces.push(fragment);
        for (const a of w.actors)
            if (Array.isArray(a.scope) && a.scope.includes(s.id))
                a.scope.push(id);
        w.metrics.splits++;
        event(w, 'split', `${s.name}: ${group.length}-section fragment separated`, s.team, s.id);
    }
    resolvePower(s, 0);
    for (let i = 0; i < 4; i++) {
        const capacity = pieces.reduce((sum, piece) => sum + piece.cap.shieldMax[i], 0);
        const available = Math.min(shieldBefore[i], capacity);
        for (const piece of pieces)
            piece.shields[i] = capacity ? available * piece.cap.shieldMax[i] / capacity : 0;
    }
}
function inScope(a, s) { return !s.neutral && a.team === s.team && (a.scope === 'all' || a.scope.includes(s.id) || a.scope.includes(s.root)); }
function ownsDescendant(w, actor) {
    let a = actor;
    const seen = new Set();
    while (a) {
        if (!a.enabled || a.expires <= w.time || seen.has(a.id))
            return false;
        seen.add(a.id);
        if (!a.parent)
            return true;
        a = w.actors.find(x => x.id === a.parent);
        if (!a)
            return false;
    }
    return false;
}
/** Passive mending, rechargeable catalytic work, and finite fabrication substrate are distinct. */
/** Mechanical fabricators mend only; morphology-equipped glands can also build new material. */
function repairSurvivors(w, s, dt) {
    if (s.dirty)
        resolvePower(s, 0);
    const structural = (0, regeneration_1.repairAndRegrow)(w, s, dt);
    if (structural) {
        rebuildGrid(s);
        resolvePower(s, 0);
        (0, spatial_1.endIndexPhase)(w);
    }
}
