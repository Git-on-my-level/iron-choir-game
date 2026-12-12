"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionReview = void 0;
const components_1 = require("./components");
const math_1 = require("./math");
// Count the opening fleet once per root. A powered fragment still counts, a passive wreck does not.
function fleet(w, roots, flagship) {
    const active = new Set();
    let armed = 0, engines = 0, brains = 0, bodies = 0, fired = false, lastDamage = -1;
    for (const s of w.ships) {
        if (s.team !== 0 || s.neutral || !roots.has(s.root) || !s.parts.length)
            continue;
        if ((0, components_1.hasActiveSystems)(s))
            active.add(s.root);
        if (s.root !== flagship)
            continue;
        bodies++;
        armed += s.cap.armed;
        engines += s.cap.engines;
        brains += s.cap.brains || 0;
        fired || (fired = s.lastFired !== undefined);
        lastDamage = Math.max(lastDamage, s.lastHullDamage ?? -1);
    }
    return { active, armed, engines, brains, bodies, fired, lastDamage };
}
function cargoRange(w) {
    const o = w.objective;
    if (o?.kind !== 'extract')
        return;
    const carrier = w.ships.find(s => s.team === 0 && s.root === o.targetRoot &&
        s.parts.some(p => p.id === o.payloadId && p.hp > 0));
    if (carrier)
        return Math.max(0, (0, math_1.dist)(carrier, o.point) - o.radius);
}
function result(w) {
    const o = w.objective, won = w.winner === 0;
    switch (o?.kind) {
        case 'extract':
            if (won)
                return ['Cargo extracted', 'The vault crossed into the extraction zone.'];
            if (cargoRange(w) === undefined)
                return ['Cargo destroyed', 'The fleet lost the cargo vault.'];
            return ['Extraction missed', 'Time ran out with the vault outside the zone.'];
        case 'control':
            if (won)
                return ['Relay secured', o.progress[0] < o.duration - 1e-8 ? 'Your fleet held the relay longer.' : 'Your fleet completed the control window.'];
            if (o.progress[1] >= o.duration - 1e-8)
                return ['Relay lost', 'The opposition completed its control window.'];
            return ['Relay timed out', 'Neither fleet secured the relay before the deadline.'];
        case 'rendezvous':
            if (o.beacon)
                return won ? ['Passage secured', (o.arrived || 0) >= (o.required || 1) ? 'Your ships reached the transmitter.' : 'The guardian fell silent.'] :
                    ['Passage closed', 'The distress call faded before your ships could answer.'];
            return won ? ['Escort assembled', 'The relay is secure and the convoy has its escort.']
                : ['Rendezvous missed', `The relay was secured, but only ${o.arrived} of ${o.required} ships were in position at the deadline.`];
        case 'reactor':
            return won ? ['Core breached', 'The target reactor was destroyed.']
                : ['Strike window closed', 'The target reactor survived the attack.'];
        case 'survival':
            return ['Bastion breached', 'The station lost its containment core.'];
        default:
            if (w.winner === null)
                return ['Draw', 'Neither fleet could continue the attack.'];
            return won ? ['Victory', 'The opposing fleet lost its last offensive capability.']
                : ['Defeat', 'Your fleet lost its last offensive capability.'];
    }
}
/** A player-side log of sampled changes. No world references, event-log parsing or enemy telemetry. */
class ActionReview {
    constructor(w, flagship) {
        this.roots = new Map();
        this.highlights = new Map();
        this.root = flagship.root;
        for (const s of w.ships) {
            if (s.team === 0 && !s.neutral && !s.sortie && !this.roots.has(s.root))
                this.roots.set(s.root, s.name);
        }
        this.previous = fleet(w, this.roots, this.root);
        this.nextTick = w.tick + 15;
        this.initialRange = this.closest = cargoRange(w);
        this.record(w, 'start', 0, `${flagship.name} took the lead.`);
    }
    record(w, key, priority, text) {
        if (!this.highlights.has(key))
            this.highlights.set(key, { time: w.time, priority, text });
    }
    sample(w) {
        if (w.objective?.kind === 'rendezvous')
            this.record(w, 'relay', 7, 'Relay secured. The rendezvous window opened.');
        if (!w.ended && w.tick < this.nextTick)
            return;
        this.nextTick = w.tick + 15;
        const before = this.previous, now = fleet(w, this.roots, this.root);
        this.previous = now;
        const note = (key, priority, text) => this.record(w, key, priority, text);
        if (now.fired)
            note('fire', 1, 'The flagship opened fire.');
        if (now.lastDamage > before.lastDamage)
            note('hit', 2, 'The flagship took hull damage.');
        if (now.bodies > before.bodies)
            note('split', 3, 'The flagship broke into separate hull sections.');
        if (before.brains && !now.brains)
            note('brain', 6, 'The flagship lost neural control.');
        else if (before.active.has(this.root) && !now.active.has(this.root))
            note('offline', 5, 'The flagship fell silent. No active systems remained.');
        else if (before.armed && !now.armed)
            note('guns', 5, 'The flagship had no connected weapons left.');
        else if (before.engines && !now.engines)
            note('drive', 4, 'The flagship lost its last engine.');
        if (!before.active.has(this.root) && now.active.has(this.root))
            note('return', 6, 'Flagship systems came back online.');
        if (!before.armed && now.armed && this.highlights.has('guns'))
            note('rearm', 5, 'The flagship regained a connected weapon.');
        for (const root of before.active) {
            if (root !== this.root && !now.active.has(root)) {
                note('ally', 3, `${this.roots.get(root)} went silent. No active systems remained.`);
                break;
            }
        }
        const range = cargoRange(w);
        if (range !== undefined && this.initialRange !== undefined && this.closest !== undefined) {
            this.closest = Math.min(range, this.closest);
            if (range > 0 && range <= this.initialRange / 2)
                note('half', 4, 'The vault closed half the distance to extraction.');
            if (range > this.closest + 200)
                note('away', 5, 'The vault moved over 200 m farther from extraction.');
        }
        const o = w.objective;
        if (o?.kind === 'control') {
            if (o.contested)
                note('contest', 4, 'Both fleets contested the relay. Control stopped building.');
            if (o.progress[0] >= o.duration / 2)
                note('control', 4, 'Your fleet reached half the required relay time.');
        }
    }
    finish(w) {
        this.sample(w);
        const [headline, ending] = result(w);
        const ranked = [...this.highlights.values()].sort((a, b) => b.priority - a.priority);
        const moments = ranked.slice(0, 3).sort((a, b) => a.time - b.time).map(({ time, text }) => ({ time, text }));
        moments.push({ time: w.time, text: ending });
        const { active, armed } = this.previous;
        const summary = !active.has(this.root) ? 'Flagship offline.'
            : armed ? `Flagship active with ${armed} connected weapon${armed === 1 ? '' : 's'}.`
                : 'Flagship active without connected weapons.';
        return { headline, moments, summary, tip: this.tip(w), surviving: active.size, deployed: this.roots.size };
    }
    tip(w) {
        switch (w.objective?.kind) {
            case 'extract': return 'Send the vault straight to extraction. Use escorts to draw fire off its route.';
            case 'rendezvous': return 'Send powered ships to the rendezvous together. Fragments of the same ship count once.';
            case 'control': return 'Keep a powered ship with sensors or weapons inside the ring. Push rivals outside to score.';
            case 'reactor': return 'Focus on the marked reactor. Damage elsewhere won’t finish the strike.';
            case 'survival': return 'Keep a mobile reserve near the core to intercept ships that slip through.';
        }
        if (this.highlights.has('brain'))
            return 'Protect the brain and its power supply. Missing brains cannot regrow.';
        if (this.highlights.has('guns'))
            return 'A disarmed ship can still screen an ally. Check its engines before sending it forward.';
        return 'Focus fire on one contact at a time. Check your flagship’s firing arcs before committing.';
    }
}
exports.ActionReview = ActionReview;
