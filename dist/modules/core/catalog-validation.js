"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTENT_CATALOG = void 0;
exports.inspectCatalog = inspectCatalog;
exports.assertCatalog = assertCatalog;
/** Build-time content contracts. These checks do not run inside the combat tick.
 * TypeScript checks shapes; this validator checks finite ranges and cross-table references.
 */
const content_1 = require("./content");
const operation_packs_1 = require("./operation-packs");
const scenarios_1 = require("./scenarios");
const validation_1 = require("./validation");
const drift_pack_1 = require("./drift-pack");
exports.CONTENT_CATALOG = { hulls: content_1.HULLS, parts: content_1.PARTS, weapons: content_1.WEAPONS, doctrines: content_1.DOCTRINES, utilities: content_1.UTILITIES, maps: operation_packs_1.MAPS, packs: operation_packs_1.OPERATION_PACKS, scenarios: scenarios_1.SCENARIOS, fittings: content_1.FITTINGS };
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function inspectCatalog(c = exports.CONTENT_CATALOG) {
    const issues = [];
    const fail = (path, message) => { issues.push({ path, message }); };
    const obj = (x, path) => {
        if (!x || typeof x !== 'object' || Array.isArray(x)) {
            fail(path, 'Expected an object');
            return;
        }
        return x;
    };
    const num = (x, path, min = 0, max = Number.MAX_SAFE_INTEGER, integer = false) => {
        if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max || (integer && !Number.isInteger(x)))
            fail(path, `Expected ${integer ? 'integer' : 'finite number'} in [${min}, ${max}]`);
    };
    const text = (x, path) => { if (typeof x !== 'string' || !x.trim())
        fail(path, 'Expected nonempty text'); };
    const ref = (table, x, path) => { if (!own(table, x))
        fail(path, 'Unknown reference: ' + String(x)); };
    const power = (x, path) => { const p = obj(x, path); if (!p)
        return; for (const k of ['engines', 'weapons', 'shields'])
        num(p[k], path + '.' + k, 0, 1); if (Number(p.engines) + Number(p.weapons) + Number(p.shields) < .01)
        fail(path, 'Power weights cannot all be zero'); };
    const fitting = (x, path) => { try {
        (0, validation_1.validateBlueprint)(x);
    }
    catch (e) {
        fail(path, e instanceof Error ? e.message : String(e));
    } };
    const fleet = (x, path) => {
        if (!Array.isArray(x) || !x.length || x.length > 12) {
            fail(path, 'Expected 1–12 fleet entries');
            return;
        }
        let total = 0;
        for (const [i, v] of x.entries()) {
            const f = obj(v, `${path}[${i}]`);
            if (!f)
                continue;
            num(f.count, `${path}[${i}].count`, 0, 70, true);
            total += Number(f.count);
            fitting(f.blueprint, `${path}[${i}].blueprint`);
        }
        num(total, path + '.total', 1, 120, true);
    };
    for (const [table, values] of Object.entries(c))
        if (table !== 'fittings' && (!values || typeof values !== 'object' || !Object.keys(values).length))
            fail(table, 'Registry must not be empty');
    for (const [id, v] of Object.entries(c.parts)) {
        const path = 'parts.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.label, path + '.label');
        for (const k of ['hp', 'mass'])
            num(p[k], path + '.' + k, Number.MIN_VALUE);
        for (const k of ['demand', 'output'])
            num(p[k], path + '.' + k);
    }
    for (const [id, v] of Object.entries(c.weapons)) {
        const path = 'weapons.' + id, p = obj(v, path);
        if (!p)
            continue;
        ref(c.parts, id, path);
        text(p.label, path + '.label');
        for (const k of ['range', 'damage', 'cooldown'])
            num(p[k], path + '.' + k, Number.MIN_VALUE);
        for (const k of ['speed', 'penetration', 'shieldFactor', 'armorFactor', 'splash', 'turnRate'])
            num(p[k], path + '.' + k);
        num(p.arc, path + '.arc', Number.MIN_VALUE, Math.PI * 2);
        for (const k of ['windup', 'drainFactor', 'shieldDisruption', 'premium', 'traverse', 'traverseScaling'])
            if (p[k] !== undefined)
                num(p[k], path + '.' + k);
        const delivery = p.delivery ?? 'projectile';
        if (!['projectile', 'beam', 'contact'].includes(String(delivery)))
            fail(path + '.delivery', 'Unknown delivery');
        if (p.splashShare !== undefined) {
            num(p.splashShare, path + '.splashShare', Number.MIN_VALUE, 1);
            if (delivery !== 'projectile' || !(Number(p.splash) > 0) || p.penetration !== 0)
                fail(path + '.splashShare', 'Shared splash requires a positive-radius, nonpenetrating projectile');
        }
        if (delivery === 'projectile' && !(Number(p.speed) > 0))
            fail(path + '.speed', 'Projectiles need positive speed');
        if (p.guided && (delivery !== 'projectile' || !(Number(p.turnRate) > 0)))
            fail(path + '.guided', 'Guidance requires a projectile with positive turn rate');
        if (p.interceptable && delivery !== 'projectile')
            fail(path + '.interceptable', 'Only projectiles can be intercepted');
        for (const k of ['guided', 'interceptable'])
            if (p[k] !== undefined && typeof p[k] !== 'boolean')
                fail(path + '.' + k, 'Expected boolean');
        if (p.pattern !== undefined) {
            const a = obj(p.pattern, path + '.pattern');
            if (a) {
                num(a.count, path + '.pattern.count', 1, 64, true);
                num(a.spacing, path + '.pattern.spacing', 0, Math.PI);
                num(a.jitter, path + '.pattern.jitter', 0, Math.PI);
            }
            if (delivery !== 'projectile')
                fail(path + '.pattern', 'Projectile patterns require projectile delivery');
        }
        if (p.contactSweep !== undefined) {
            const a = obj(p.contactSweep, path + '.contactSweep');
            if (a) {
                num(a.rays, path + '.contactSweep.rays', 1, 16, true);
                num(a.arc, path + '.contactSweep.arc', 0, Math.PI);
            }
            if (delivery !== 'contact')
                fail(path + '.contactSweep', 'Cutting sweeps require contact delivery');
        }
    }
    for (const [id, v] of Object.entries(c.doctrines)) {
        const path = 'doctrines.' + id, p = obj(v, path);
        if (!p)
            continue;
        if (p.id !== id)
            fail(path + '.id', 'Must match registry key');
        text(p.name, path + '.name');
        for (const k of ['range', 'aggression', 'retreat'])
            num(p[k], path + '.' + k, 0, 1);
        num(p.leash, path + '.leash');
        num(p.orbit, path + '.orbit', 0, 1);
        for (const k of ['approach', 'attack', 'withdraw'])
            power(p[k], path + '.' + k);
        if (!['center', 'engines', 'weapons', 'reactors', 'brain'].includes(String(p.focus)))
            fail(path + '.focus', 'Unknown aim focus');
        if (p.behavior !== undefined && !['melee', 'regenerate', 'guard', 'triage', 'picket', 'crossfire', 'siege'].includes(String(p.behavior)))
            fail(path + '.behavior', 'Unknown behavior adapter');
        if (p.recovery !== undefined) {
            const a = obj(p.recovery, path + '.recovery');
            if (a) {
                for (const k of ['enter', 'exit', 'reserveLow', 'reserveReady'])
                    num(a[k], path + '.recovery.' + k, 0, 1);
                for (const k of ['min', 'max', 'cooldown'])
                    num(a[k], path + '.recovery.' + k);
                if (Number(a.enter) > Number(a.exit) || Number(a.reserveLow) > Number(a.reserveReady) || Number(a.min) > Number(a.max))
                    fail(path + '.recovery', 'Recovery thresholds/deadlines must be ordered');
            }
        }
    }
    for (const [id, v] of Object.entries(c.hulls)) {
        const path = 'hulls.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.name, path + '.name');
        for (const k of ['nx', 'ny'])
            num(p[k], path + '.' + k, 1, 2048, true);
        num(p.bays, path + '.bays', 0, 128, true);
        num(p.engine, path + '.engine');
        num(p.cost, path + '.cost', Number.MIN_VALUE);
        if (p.cell !== undefined)
            num(p.cell, path + '.cell', Number.MIN_VALUE, 10000);
        if (p.drive !== undefined) {
            const d = obj(p.drive, path + '.drive');
            if (d)
                for (const k of ['thrust', 'turn', 'demand', 'mass'])
                    num(d[k], path + '.drive.' + k, Number.MIN_VALUE);
        }
        if (p.defaults !== undefined) {
            const d = obj(p.defaults, path + '.defaults');
            if (d) {
                if (d.weapon !== undefined)
                    ref(c.weapons, d.weapon, path + '.defaults.weapon');
                if (d.utility !== undefined)
                    ref(c.utilities, d.utility, path + '.defaults.utility');
                if (d.doctrine !== undefined)
                    ref(c.doctrines, d.doctrine, path + '.defaults.doctrine');
            }
        }
        if (p.anatomy !== undefined) {
            const a = obj(p.anatomy, path + '.anatomy');
            if (a) {
                num(a.biomass, path + '.anatomy.biomass', Number.MIN_VALUE);
                num(a.repairMultiplier, path + '.anatomy.repairMultiplier', Number.MIN_VALUE);
                const brain = obj(a.brain, path + '.anatomy.brain');
                if (brain) {
                    num(brain.x, path + '.anatomy.brain.x', -1, 1);
                    num(brain.y, path + '.anatomy.brain.y', -1, 1);
                }
            }
        }
        if (c === exports.CONTENT_CATALOG) {
            try {
                fitting((0, content_1.blueprint)(id), path + '.defaultFitting');
            }
            catch (e) {
                fail(path, String(e));
            }
        }
    }
    for (const [id, v] of Object.entries(c.utilities)) {
        const path = 'utilities.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.label, path + '.label');
        text(p.description, path + '.description');
        num(p.cost, path + '.cost');
        if (p.modules !== undefined && !own(drift_pack_1.MODULE_PACKAGES, id))
            fail(path + '.modules', 'Register paired hardware in MODULE_PACKAGES');
        if (own(drift_pack_1.MODULE_PACKAGES, id)) {
            const modules = p.modules;
            if (!Array.isArray(modules) || modules.length !== 2 || modules[0] === modules[1])
                fail(path + '.modules', 'Choose two distinct hardware sockets');
            else
                for (const [i, kind] of modules.entries()) {
                    const slot = path + '.modules[' + i + ']';
                    ref(c.parts, kind, slot);
                    if (!drift_pack_1.PACKAGE_PARTS.some(allowed => allowed === kind))
                        fail(slot, 'Module needs a specialized placement rule');
                }
        }
    }
    for (const [id, v] of Object.entries(c.maps)) {
        const path = 'maps.' + id, p = obj(v, path);
        if (!p)
            continue;
        text(p.name, path + '.name');
        num(p.front, path + '.front', 1, 250000);
        if (!Array.isArray(p.terrain))
            fail(path + '.terrain', 'Expected terrain array');
        else
            for (const [i, t] of p.terrain.entries()) {
                const q = obj(t, `${path}.terrain[${i}]`);
                if (q) {
                    if (!['asteroid', 'nebula'].includes(String(q.kind)))
                        fail(`${path}.terrain[${i}].kind`, 'Unknown terrain');
                    num(q.x, `${path}.terrain[${i}].x`, -250000, 250000);
                    num(q.y, `${path}.terrain[${i}].y`, -250000, 250000);
                    num(q.radius, `${path}.terrain[${i}].radius`, Number.MIN_VALUE, 100000);
                }
            }
        if (!Array.isArray(p.labels))
            fail(path + '.labels', 'Expected label array');
        else
            for (const [i, l] of p.labels.entries()) {
                const q = obj(l, `${path}.labels[${i}]`);
                if (q) {
                    text(q.text, `${path}.labels[${i}].text`);
                    const point = obj(q.point, `${path}.labels[${i}].point`);
                    if (point) {
                        num(point.x, `${path}.labels[${i}].point.x`, -250000, 250000);
                        num(point.y, `${path}.labels[${i}].point.y`, -250000, 250000);
                    }
                }
            }
    }
    const numbers = new Set();
    for (const [id, v] of Object.entries(c.scenarios)) {
        const path = 'scenarios.' + id, p = obj(v, path);
        if (!p)
            continue;
        for (const k of ['number', 'title', 'description', 'detail', 'count', 'tactic'])
            text(p[k], path + '.' + k);
        if (numbers.has(String(p.number)))
            fail(path + '.number', 'Scenario number must be unique');
        numbers.add(String(p.number));
    }
    for (const [id, v] of Object.entries(c.packs)) {
        const path = 'packs.' + id, p = obj(v, path);
        if (!p)
            continue;
        ref(c.maps, p.map, path + '.map');
        ref(c.scenarios, id, path + '.scenario');
        if (!['sensors', 'civic', 'open'].includes(String(p.visibility)))
            fail(path + '.visibility', 'Invalid visibility');
        fleet(p.blue, path + '.blue');
        fleet(p.red, path + '.red');
    }
    c.fittings.forEach((v, i) => { const p = obj(v, `fittings[${i}]`); if (p)
        fitting(p.blueprint, `fittings[${i}].blueprint`); });
    if (c === exports.CONTENT_CATALOG)
        for (const id of Object.keys(scenarios_1.SCENARIOS)) {
            const f = (0, scenarios_1.authoredFleets)(id);
            if (f) {
                fleet(f.blue, `authoredFleets.${id}.blue`);
                fleet(f.red, `authoredFleets.${id}.red`);
            }
        }
    return issues;
}
function assertCatalog() {
    const errors = inspectCatalog();
    if (errors.length)
        throw Error('Content validation failed:\n' + errors.map(e => e.path + ': ' + e.message).join('\n'));
    return { hulls: Object.keys(content_1.HULLS).length, weapons: Object.keys(content_1.WEAPONS).length, utilities: Object.keys(content_1.UTILITIES).length, doctrines: Object.keys(content_1.DOCTRINES).length, scenarios: Object.keys(scenarios_1.SCENARIOS).filter(k => k !== 'custom').length, fittings: content_1.FITTINGS.length };
}
