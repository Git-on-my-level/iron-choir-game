"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoyageLog = void 0;
/** Local, sampled voyage diagnostics. Never consumed by the simulation or profile reader. */
const voyage_1 = require("../core/voyage");
const flight_recorder_1 = require("../core/flight-recorder");
const permissions_1 = require("../core/permissions");
const shields_1 = require("../core/shields");
const prefix = 'iron-choir.voyage-log.v1.', slots = 6, maxChars = 220000, tickRate = 30;
const meta = (key) => typeof document === 'undefined' ? 'development' :
    document.querySelector('meta[name="iron-choir-' + key + '"]')?.getAttribute('content') || 'development';
const round = (n) => Math.round(n * 100) / 100;
const total = (arcs) => round(arcs.reduce((n, q) => n + q, 0));
// Imported profile objects may contain extra properties. Only retain the inputs
// needed to rebuild this deployment. Earlier, cleared fights have no loss log.
function journal(t) {
    const orders = t.orders.map((a) => {
        switch (a.type) {
            case 'launch': return { type: a.type, fork: a.fork, formation: a.formation };
            case 'result': return { type: a.type, ticks: a.ticks, plates: a.plates.slice(), cause: a.cause, recovery: a.recovery, hunterDown: a.hunterDown };
            case 'buy':
            case 'draft': return { type: a.type, id: a.id, index: a.index };
            case 'wing': return { type: a.type, index: a.index, ratio: a.ratio };
            case 'repair':
            case 'lead': return { type: a.type, index: a.index };
            case 'story': return { type: a.type, id: a.id };
            case 'ending': return { type: a.type, id: a.id };
            case 'signal': return { type: a.type, listen: a.listen };
            case 'reroll':
            case 'abandon': return { type: a.type };
        }
    });
    return { starter: t.starter, seed: t.seed, known: t.known.slice(), expanded: t.expanded, edition: t.edition,
        remix: t.remix, contract: t.contract, veteran: t.veteran, orders };
}
function snapshot(w, s, selected) {
    let rock;
    for (const t of w.terrain) {
        if (t.kind !== 'asteroid' || (t.hp ?? 1) <= 0)
            continue;
        const distance = Math.hypot(t.x - s.x, t.y - s.y), clearance = distance - s.radius - t.radius;
        if (!rock || clearance < rock.clearance)
            rock = { id: t.id, distance: round(distance), clearance: round(clearance), x: round(t.x), y: round(t.y) };
    }
    const b = w.bounds, helm = (0, permissions_1.winningIntent)(w, s, 'movement'), owner = s.activeBy.movement;
    const v = helm?.manual ? undefined : s.desiredVelocity;
    return { root: s.root, id: s.id, x: round(s.x), y: round(s.y), vx: round(s.vx), vy: round(s.vy), angle: Math.round(s.angle * 10000) / 10000,
        shields: s.shields.map(round), shieldMax: s.cap.shieldMax.map(round),
        selected: !!selected?.has(s.id), integrity: Math.round(s.cap.integrity * 1000) / 1000, engines: s.cap.engines, armed: s.cap.armed,
        mission: { ...s.currentMission, point: s.currentMission.point && { ...s.currentMission.point } },
        requested: helm?.manual ? 'manual' : helm?.mission?.kind, requestedAt: helm?.issued,
        owner: owner === 'player' || owner === 'captain' ? owner : 'delegated', role: s.tactical?.role, phase: s.navigation.phase,
        burn: s.driveBurn && s.driveBurn.until > w.tick ? s.driveBurn.id : (s.boostUntil ?? 0) > w.tick ? 'boost' : (s.reverseUntil ?? 0) > w.tick ? 'reverse' : undefined,
        target: s.aim, desiredVelocity: v && { x: round(v.x), y: round(v.y) }, rock,
        stormClearance: b?.stormRadius === undefined ? undefined : round(b.stormRadius - Math.hypot(s.x - b.center.x, s.y - b.center.y) - s.radius) };
}
// The fixed-size slots are independent of the save. Serialize one slot per
// checkpoint. Preserve deployment and final approach even on open-ended fights.
function encode(b) {
    let raw = JSON.stringify(b);
    while (raw.length > maxChars) {
        const rows = [b.samples, b.commands, b.incidents].filter(r => r.length >= 3)
            .map(r => ({ rows: r, size: JSON.stringify(r).length })).sort((a, c) => c.size - a.size)[0]?.rows;
        if (!rows)
            break;
        rows.splice(rows === b.samples ? 1 : 0, Math.ceil(rows.length / 5));
        b.truncated = true;
        raw = JSON.stringify(b);
    }
    return raw;
}
function envelope(battles) {
    return JSON.stringify({ kind: 'iron-choir-voyage-log', version: 1, tickRate,
        description: 'Sampled diagnostics. Exact replay is unavailable. Distances in metres, angles in radians. Clearances use outer radii. Damage bursts span firstTick to tick. Contact describes only the first damaging collision in a burst, with pre-impulse ship speed and normal closure in m/s. Commands are player requests with at least one accepted subject. Shield samples are MJ clockwise from bow, starboard, stern, port. Shield events compare committed ticks. A hit marks a shield flash that tick.',
        battles });
}
class VoyageLog {
    constructor(storage) {
        this.storage = storage;
        this.recording = true;
        this.memoryOnly = false;
        this.history = [];
        this.lastDamage = new Map();
        this.faces = new Map();
        this.lastTick = -1;
        try {
            this.recording = this.port.getItem(prefix + 'enabled') !== '0';
            for (let slot = 0; slot < slots; slot++) {
                const raw = this.port.getItem(prefix + slot);
                if (raw === null)
                    continue;
                if (raw.length > maxChars)
                    throw Error();
                const b = JSON.parse(raw);
                if (typeof b?.startedAt !== 'string' || !b.ticket || !Array.isArray(b.samples) || !Array.isArray(b.commands) || !Array.isArray(b.incidents))
                    throw Error();
                this.history.push({ slot, raw, b });
            }
            this.history.sort((a, b) => a.b.startedAt.localeCompare(b.b.startedAt));
        }
        catch {
            this.memoryOnly = true;
        }
    }
    get port() { return this.storage ?? localStorage; }
    get enabled() { return this.recording; }
    get count() { return this.history.length; }
    get temporary() { return this.memoryOnly; }
    setEnabled(value) {
        this.recording = value;
        if (!value) {
            this.stop();
            this.completed = undefined;
        }
        try {
            this.port.setItem(prefix + 'enabled', value ? '1' : '0');
        }
        catch {
            this.memoryOnly = true;
        }
    }
    export() {
        if (this.active)
            this.capture();
        return envelope(this.history.map(h => h.b));
    }
    latest() { return this.completed && envelope([this.completed]); }
    get current() { return this.history[this.history.length - 1]; }
    capture() {
        // Orders can be accepted while paused, with no subsequent tick.
        if (this.active)
            this.commands(this.active.world, this.current.b);
        return encode(this.current.b);
    }
    checkpoint() {
        const h = this.current, raw = this.capture();
        if (this.memoryOnly)
            return;
        try {
            const key = prefix + h.slot;
            if (raw.length > maxChars || this.port.getItem(key) !== h.raw) {
                this.memoryOnly = true;
                return;
            }
            this.port.setItem(key, raw);
            h.raw = raw;
        }
        catch {
            this.memoryOnly = true;
        }
    }
    // Leaving the battle for the chart or menu is not an encounter result.
    flush() { if (this.active)
        this.checkpoint(); }
    stop() {
        if (!this.active)
            return;
        this.checkpoint();
        this.active = undefined;
    }
    start(d, ticket, selected) {
        this.stop();
        this.completed = undefined;
        if (!this.enabled)
            return;
        const w = d.world;
        const fleet = d.roots.map(root => {
            const { hull, weapon, mods, defense } = w.ships.find(s => s.id === root).initial;
            return { root, hull, weapon, defense, mods: mods?.slice() };
        });
        const b = { startedAt: new Date().toISOString(), build: { version: meta('version'), sourceHash: meta('source') },
            ticket: journal(ticket), mode: d.mode, site: d.site.id, worldSeed: w.seed, roots: d.roots.slice(), fleet, samples: [], commands: [], incidents: [], shieldEvents: [] };
        const old = this.history.length === slots ? this.history.shift() : undefined;
        let slot = 0;
        while (this.history.some(h => h.slot === slot))
            slot++;
        this.history.push({ b, slot, raw: old?.raw ?? null });
        this.active = d;
        this.helm = undefined;
        this.lastDamage.clear();
        this.faces.clear();
        this.lastTick = -1;
        // Exclude authored opening orders, even where they use the player actor.
        this.cursor = w.commandLog[w.commandLog.length - 1];
        this.step(d, selected);
        this.checkpoint();
    }
    commands(w, b) {
        // Cursor by identity also works when the core's full command ring shifts.
        const log = w.commandLog;
        let first = log.length;
        while (first && log[first - 1] !== this.cursor)
            first--;
        this.cursor = log[log.length - 1];
        for (let i = first; i < log.length; i++) {
            const { actor, tick, order } = log[i];
            if (actor !== 'player')
                continue;
            // Partially accepted requests can contain arbitrary rejected IDs.
            const ships = order.ships.filter(id => b.roots.includes(id) || w.ships.some(s => s.id === id && s.team === 0));
            if (!ships.length)
                continue;
            const { note, manual, ...rest } = order;
            const input = manual && { ...manual, heading: manual.turn === undefined ? manual.heading : undefined };
            const prev = this.helm;
            if (input && prev && (prev.throughTick ?? prev.tick) + 1 === tick &&
                JSON.stringify(input) === JSON.stringify(prev.order.manual) && ships.join() === prev.order.ships.join()) {
                prev.throughTick = tick;
                continue;
            }
            const entry = { tick, order: { ...rest, ships, manual: input } };
            if (input)
                this.helm = entry;
            b.commands.push(entry);
        }
    }
    // Resolve changes against the same physical section only. The first
    // observation includes route wear and never implies a hit during launch.
    shields(w, b, root, section) {
        const prev = this.faces.get(root);
        if (!section)
            this.faces.delete(root);
        else if (prev?.id !== section.id)
            this.faces.set(root, { id: section.id, charge: section.shields.slice(), max: section.cap.shieldMax.slice() });
        if (!prev)
            return;
        // The original section can go dark on the same tick as the hit.
        // Measure its last state once, then follow the new command section.
        const s = section?.id === prev.id ? section : w.ships.find(ship => ship.id === prev.id);
        if (!s)
            return;
        for (let sector = 0; sector < 4; sector++) {
            const before = prev.charge[sector], charge = s.shields[sector], maxBefore = prev.max[sector], max = s.cap.shieldMax[sector];
            if (!maxBefore)
                continue;
            const kind = !max ? 'offline' :
                before > shields_1.SHIELD_DOWN_MJ && charge <= shields_1.SHIELD_DOWN_MJ ? 'break' :
                    before <= shields_1.SHIELD_DOWN_MJ && charge > shields_1.SHIELD_DOWN_MJ ? 'restored' :
                        before > maxBefore * shields_1.SHIELD_LOW_FRACTION && charge <= max * shields_1.SHIELD_LOW_FRACTION ? 'low' : undefined;
            if (!kind)
                continue;
            // Rapid recharge and repeated hits may cross the threshold every
            // tick. Bound these independently so they cannot evict the flight.
            if (b.shieldEvents.length === 256) {
                b.shieldEvents.splice(0, 64);
                b.truncated = true;
            }
            b.shieldEvents.push({ root, id: s.id, tick: w.tick, sector, kind, before: round(before), charge: round(charge),
                maxBefore: round(maxBefore), max: round(max), totalBefore: total(prev.charge), totalMaxBefore: total(prev.max),
                total: total(s.shields), totalMax: total(s.cap.shieldMax), hit: s.flash[sector] === 1 });
        }
        for (let i = 0; i < 4; i++) {
            prev.charge[i] = s.shields[i];
            prev.max[i] = s.cap.shieldMax[i];
        }
    }
    step(d, selected) {
        if (this.active !== d)
            return;
        const w = d.world, b = this.current.b;
        this.commands(w, b);
        if (this.lastTick === w.tick)
            return;
        this.lastTick = w.tick;
        const sample = w.tick % tickRate === 0 || w.ended, ships = [];
        for (const root of d.roots) {
            const s = (0, voyage_1.commandSection)(w, root);
            this.shields(w, b, root, s);
            if (sample && s)
                ships.push(snapshot(w, s, selected));
            const rows = (0, flight_recorder_1.finalIncidents)(w, root, true);
            for (const row of rows) {
                if (row.tick !== w.tick)
                    continue;
                const prev = this.lastDamage.get(root);
                // The recorder updates the same burst for half a second from
                // its first hit. Changing causes starts a new row immediately.
                if (prev && row.tick - prev.firstTick <= 15 && prev.kind === row.kind) {
                    Object.assign(prev, row);
                }
                else {
                    const item = { root, firstTick: row.tick, ...row };
                    this.lastDamage.set(root, item);
                    b.incidents.push(item);
                }
            }
        }
        if (sample)
            b.samples.push({ tick: w.tick, ships });
        if (w.tick > 0 && w.tick % (10 * tickRate) === 0 && !w.ended)
            this.checkpoint();
    }
    finish(d, result, selected) {
        if (this.active !== d)
            return;
        this.step(d, selected);
        const b = this.current.b;
        b.finishedAt = new Date().toISOString();
        b.result = result;
        this.stop();
        this.completed = b;
    }
}
exports.VoyageLog = VoyageLog;
