"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.diagram = diagram;
exports.stats = stats;
exports.systems = systems;
exports.sectionDiagram = sectionDiagram;
const content_1 = require("../core/content");
const abilities_1 = require("../core/abilities");
const fire_control_1 = require("../core/fire-control");
const hull_mods_1 = require("../core/hull-mods");
const ships_1 = require("../core/ships");
const voyage_shields_1 = require("./voyage-shields");
// Store the small finished plans, never live Ships or a mutable reference to a player's fitting.
const plans = new Map();
function plan(b) {
    const key = JSON.stringify(b), previous = plans.get(key);
    if (previous)
        return previous;
    const ship = (0, ships_1.makeShip)(b, 'plan', 0, 0, 0);
    const drawing = draw(ship);
    if (plans.size >= 48)
        plans.delete(plans.keys().next().value);
    plans.set(key, drawing);
    return drawing;
}
function diagram(b, showScale = false) {
    const drawing = plan(b);
    return showScale ? drawing.scale : drawing.plain;
}
function stats(b) { return { ...plan(b).ratings }; }
function systems(b) { return plan(b).systems; }
/** A live section can be missing material. Never put that changing picture in
 * the blueprint cache. The picker shares the scale drawing's exact viewport. */
function sectionDiagram(ship) {
    const parts = ship.parts.filter(p => p.hp > 0);
    if (!parts.length)
        return { svg: '', viewBox: '0 0 1 1' };
    const { scale, viewBox } = draw(ship, parts);
    return { svg: scale, viewBox };
}
// Nominal per-shot values for the fitted main bank. Side guns and
// interception weapons must not inflate the comparison for a new battery.
function survey(s) {
    const c = s.cap, b = s.initial, plate = content_1.ARMORS[b.armorMaterial ?? 'steel'];
    const mounts = s.parts.filter(p => (0, hull_mods_1.fittedMount)(b, p));
    const primary = mounts[0] && (0, fire_control_1.mountStats)(mounts[0]);
    const decks = s.parts.flatMap(p => p.deck ?? []);
    const total = (values) => values.reduce((a, b) => a + b, 0);
    const armor = total(s.parts.filter(p => p.kind === 'armor').map(p => p.maxHp));
    return Object.freeze({
        special: (0, abilities_1.specialCooldown)(b), speed: c.maxSpeed, turn: Math.min(1.35, Math.sqrt(.8 * c.turn)) * 180 / Math.PI, armor,
        shields: total(c.shieldMax), regen: total(c.shieldRegen), intercepts: s.parts.filter(p => p.kind === 'pd' || p.kind === 'flak').length,
        shieldFaces: Object.freeze(voyage_shields_1.shieldNames.filter((_, i) => c.shieldMax[i] > 0)
            .map((name, i) => i ? name.toLowerCase() : String(name))),
        reserve: c.reserveCraft ?? 0, repair: c.repairRate, stock: c.repairStock,
        active: total(decks.map(d => d.activeLimit)), launchCycle: decks[0]?.cycle ?? 0,
        draw: total(s.parts.map(p => p.demand)), power: c.generation, stored: c.stored, mass: c.mass,
        tracking: c.fireControl ?? 1, cooling: c.cooling ?? 1, kinetic: plate.kinetic, energy: plate.energy,
        guns: mounts.length, shots: mounts.length * (primary?.pattern?.count ?? 1), damage: primary?.damage ?? 0,
        range: primary?.range ?? 0, cycle: primary?.cooldown ?? 0,
        penetration: primary?.penetration ?? 0, splash: primary?.splash ?? 0,
        shieldHit: (primary?.damage ?? 0) * (primary?.shieldFactor ?? 1)
    });
}
/** Factory condition, default power. The helm's steady yaw target comes from moveShip.
 * Count installed primary mounts, including deck beams, and quote the longest nominal
 * reach. Supply, contact quality, line of fire and pilot actions can change delivery. */
function ratings(s) {
    const guns = s.parts.filter(p => p.primary && (0, content_1.isWeapon)(p.kind));
    const range = Math.max(0, ...guns.map(p => (0, fire_control_1.mountStats)(p).range));
    const hp = s.parts.reduce((n, p) => n + (p.kind === 'armor' ? p.maxHp : 0), 0);
    const yaw = Math.min(1.35, Math.sqrt(.8 * s.cap.turn)) * 180 / Math.PI;
    return {
        speed: s.cap.maxSpeed ? Math.round(s.cap.maxSpeed) + ' m/s' : 'Fixed',
        turn: yaw ? yaw.toFixed(1) + '°/s' : 'Fixed',
        range: range ? Math.round(range) + ' m' : '—',
        guns: String(guns.length), armor: Math.round(hp).toLocaleString('en-US') + ' HP'
    };
}
const ink = '#0a202c', navy = '#163847', teal = '#296171', pale = '#f9efce', gold = '#ffb551', cyan = '#7dfaff';
const round = (v) => Math.round(v * 10) / 10;
// One path per ink rather than one DOM node per part. No shared SVG definition IDs.
function draw(s, parts = s.parts) {
    const rows = new Map();
    let wedges = '';
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    // Work in tenths of a cell. Expand packed tiles back to their physical footprints
    // before painting runs so a longer truss cannot hide a slot or fill a hollow hull.
    for (const p of parts)
        for (let j = 0; j < (p.spanY ?? 1); j++) {
            const y = p.gy + j;
            let row = rows.get(y);
            if (!row) {
                row = new Map();
                rows.set(y, row);
            }
            for (let i = 0; i < (p.spanX ?? 1); i++) {
                const x = p.gx + i;
                if (p.shape === 'wedge') {
                    wedges += 'M' + (x * 10) + ' ' + (y * 10) + (p.wedgeSide === -1 ? 'l10 10h-10Z' : 'h10l-10 10Z');
                }
                else
                    row.set(x, p);
                left = Math.min(left, x * 10);
                right = Math.max(right, x * 10 + 10);
            }
            top = Math.min(top, y * 10);
            bottom = Math.max(bottom, y * 10 + 10);
        }
    const width = right - left, height = bottom - top;
    let body = wedges, skin = '', ivory = wedges, shadow = '', edge = '', joints = '', trim = '', lights = '', vents = '', jets = '', cores = '';
    let sockets = '', rings = '', turrets = '', barrels = '', tips = '', sensors = '', hatches = '', beams = '', racks = '', claws = '';
    for (const [gy, row] of rows) {
        const y = gy * 10;
        let start = 0, previous = -Infinity, plate = false;
        const run = () => {
            const x = start * 10, w = (previous - start + 1) * 10;
            const strip = 'M' + x + ' ' + y + 'h' + w + 'v10h-' + w + 'Z';
            body += strip;
            if (plate) {
                ivory += strip;
                shadow += 'M' + x + ' ' + (y + 7) + 'h' + w + 'l-2 3H' + x + 'Z';
                edge += 'M' + (x + 1) + ' ' + (y + 1) + 'h' + (w - 2);
            }
            else {
                const light = gy <= 0;
                if (light)
                    skin += strip;
                // Recessed spine and swept strakes, clipped to this contiguous run.
                if (w >= 19) {
                    const sweep = Math.min(7, w / 4);
                    const panel = 'M' + (x + 1) + ' ' + (y + 8) + 'l' + sweep + ' -7H' + (x + w - 1) + 'l-' + sweep + ' 7Z';
                    if (gy === 0 || Math.abs(gy) % 4 === 3)
                        ivory += panel;
                    else if (gy % 2 === 0)
                        shadow += panel;
                    edge += 'M' + (x + 2 + sweep) + ' ' + (y + 1) + 'H' + (x + w - 2);
                }
            }
            if (w > 15) {
                const step = plate ? 32 : 48;
                for (let a = x + step - (Math.abs(gy) % 2) * 12; a < x + w - 4; a += step)
                    joints += 'M' + a + ' ' + (y + 1) + 'l-4 8';
            }
        };
        for (const [gx, p] of [...row].sort((a, b) => a[0] - b[0])) {
            const armor = p.kind === 'armor';
            if (gx !== previous + 1 || armor !== plate) {
                if (Number.isFinite(previous))
                    run();
                start = gx;
                plate = armor;
            }
            previous = gx;
        }
        if (row.size)
            run();
    }
    for (const p of parts) {
        const x = p.gx * 10 + 5, y = p.gy * 10 + 5;
        const port = 'M' + (x - 5) + ' ' + (y - 4) + 'h9v8h-9Z';
        if (p.kind === 'engine') {
            jets += 'M' + (x - 2) + ' ' + (y - 4) + 'l-27 4 27 4Z';
            cores += 'M' + (x - 3) + ' ' + (y - 2) + 'l-18 2 18 2Z';
            sockets += 'M' + (x - 7) + ' ' + (y - 4) + 'h12l3 4 -3 4h-12Z';
            vents += 'M' + (x - 5) + ' ' + (y - 3) + 'v6m3 -6v6m3 -6v6';
        }
        else if (p.primary && (0, content_1.isWeapon)(p.kind)) {
            // Fixed mount bearing, not a transient turret solution from a running battle.
            const a = p.mountHeading ?? 0, dx = Math.cos(a), dy = Math.sin(a);
            turrets += 'M' + (x - 6) + ' ' + y + 'l3 -5h6l3 5 -3 5h-6Z';
            const point = (along, across) => round(x + along * dx - across * dy) + ' ' + round(y + along * dy + across * dx);
            const delivery = (0, content_1.weaponDelivery)(p.kind);
            if (delivery === 'beam') {
                beams += 'M' + point(-2, 0) + 'L' + point(p.kind === 'lance' ? 14 : 8, 0) + 'M' + point(1, -3) + 'L' + point(1, 3);
            }
            else if (delivery === 'contact') {
                claws += 'M' + point(-2, -3) + 'L' + point(11, 0) + ' ' + point(-2, 3) + ' ' + point(3, 0) + 'Z';
            }
            else if ((0, content_1.isGuided)(p.kind) || p.kind === 'bomb' || content_1.WEAPONS[p.kind].pattern) {
                for (const offset of [-2.5, 0, 2.5])
                    racks += 'M' + point(-3, offset) + 'L' + point(3, offset);
            }
            else {
                barrels += 'M' + point(0, 0) + 'L' + point(p.kind === 'sabot' ? 14 : 10, 0);
                tips += 'M' + (x - 2) + ' ' + (y - 2) + 'h4v4h-4Z';
            }
        }
        else if (p.kind === 'shield' || p.kind === 'sensor' || p.kind === 'scanner') {
            rings += 'M' + (x - 4) + ' ' + y + 'l4 -4 4 4 -4 4Z';
            sensors += 'M' + (x - 2) + ' ' + y + 'h4';
        }
        else if (p.kind === 'brain' || p.kind === 'reactor' || p.kind === 'hangar') {
            sockets += port;
            trim += 'M' + (x - 3) + ' ' + (y + 2) + 'l2 -4m1 4 2 -4';
            if (p.kind === 'hangar')
                hatches += 'M' + (x - 4) + ' ' + (y - 4) + 'h8v8h-8Z';
        }
        else if (p.kind === 'pd' || p.kind === 'thruster' || p.kind === 'repair' || p.kind === 'nanoforge') {
            lights += 'M' + (x - 2) + ' ' + y + 'h4';
        }
    }
    const path = (d, fill, stroke = 'none', weight = 0, opacity = 1) => d ?
        '<path d="' + d + '" fill="' + fill + '"' + (weight ? ' stroke="' + stroke + '" stroke-width="' + weight + '"' : '') +
            (opacity === 1 ? '' : ' opacity="' + opacity + '"') + '/>' : '';
    const line = (d, color, weight, opacity = 1) => path(d, 'none', color, weight, opacity);
    const plate = s.morphology ? '#ffe3be' : s.initial.armorMaterial === 'ablative' ? '#e9ba84' :
        s.initial.armorMaterial === 'ceramic' ? '#d3f2f3' : pale;
    const art = path(body, navy, ink, 3) + path(skin, s.morphology ? '#804945' : teal) + path(ivory, plate) + path(shadow, '#90aaa9') +
        line(edge, '#fff8dd', .8, .67) + line(joints, ink, .8, .65) + path(jets, '#5edbff', 'none', 0, .44) +
        path(cores, cyan) + path(sockets, ink, '#84b5b6', .85) + line(vents, cyan, 1.4) + line(trim, gold, 1.6) +
        line(hatches, pale, 1) + path(rings, ink, '#66c8cd', 1.25) + line(sensors, cyan, 2) + line(lights, cyan, 1.8) +
        path(turrets, ink, gold, 1.3) + line(barrels, ink, 4) + line(barrels, pale, 1.7) + path(tips, gold) +
        line(beams, ink, 4) + line(beams, cyan, 1.8) + line(racks, gold, 1.4) + path(claws, pale, ink, 1);
    const viewBox = (scale) => {
        const margin = scale ? 19 : 11, back = s.cap.engines ? 26 : 11;
        return [left - back, top - margin, width + back + Math.max(13, margin), height + margin * 2].join(' ');
    };
    const svg = (scale) => {
        const back = s.cap.engines ? 26 : 11;
        let guides = '';
        if (scale) {
            let ticks = 'M' + left + ' ' + (bottom + 10) + 'H' + right + 'M' + (right + 12) + ' ' + top + 'V' + bottom;
            for (let a = 0; a <= width; a += 10)
                ticks += 'M' + (left + a) + ' ' + (bottom + 10) + 'v' + (a % 50 ? 2 : 5);
            for (let a = 0; a <= height; a += 10)
                ticks += 'M' + (right + 12) + ' ' + (top + a) + 'h' + (a % 50 ? 2 : 5);
            guides = line(ticks, '#98c6ca', .8, .6) +
                '<path d="M' + (left - back) + ' 5H' + (right + 10) + 'M5 ' + (top - 9) + 'V' + (bottom + 6) +
                '" fill="none" stroke="#9cd4dc" stroke-width=".7" stroke-dasharray="5 4" opacity=".45"/>';
        }
        return '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true" ' +
            'preserveAspectRatio="xMidYMid meet" viewBox="' + viewBox(scale) +
            '" stroke-linejoin="round">' + guides + art + '</svg>';
    };
    return { ratings: ratings(s), systems: survey(s), plain: svg(false), scale: svg(true), viewBox: viewBox(true) };
}
