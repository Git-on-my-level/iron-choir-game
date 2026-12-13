"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRITICAL_PARTS = exports.INCIDENT_KINDS = void 0;
exports.followVolley = followVolley;
exports.volleyHit = volleyHit;
exports.forgetVolleys = forgetVolleys;
exports.volleyResult = volleyResult;
exports.startRecorder = startRecorder;
exports.recordWork = recordWork;
exports.recordBattery = recordBattery;
exports.recordPeak = recordPeak;
exports.fittingHighlight = fittingHighlight;
exports.sealIncidents = sealIncidents;
exports.recordImpact = recordImpact;
exports.finalIncidents = finalIncidents;
exports.tagBreach = tagBreach;
exports.breachCause = breachCause;
exports.recordDamage = recordDamage;
const hull_mods_1 = require("./hull-mods");
exports.INCIDENT_KINDS = ['impact', 'rock', 'fire', 'own-reactor', 'nearby-reactor', 'own-capacitor', 'nearby-capacitor', 'breach', 'storm', 'other'];
exports.CRITICAL_PARTS = ['reactor', 'capacitor', 'brain', 'hangar', 'engine', 'shield', 'battery'];
const recorders = new WeakMap();
const maxRows = 6, windowTicks = 30 * 12;
const fired = new WeakMap();
function followVolley(w, s, name, first) {
    const track = recorders.get(w)?.get(s.root);
    if (!track || w.visibility !== 'open' || first >= w.projectiles.length)
        return;
    const volley = { name, rounds: w.projectiles.slice(first), hull: 0, shield: 0, cover: 0, tick: w.tick };
    track.volley = volley;
    for (const p of volley.rounds)
        fired.set(p, volley);
}
function volleyHit(w, p, what, amount) {
    const shot = fired.get(p);
    if (!shot)
        return;
    if (w.visibility !== 'open') {
        forgetVolleys(w);
        return;
    }
    shot[what] += amount;
    shot.tick = w.tick;
}
function forgetVolleys(w) {
    for (const t of recorders.get(w)?.values() ?? []) {
        for (const p of t.volley?.rounds ?? [])
            fired.delete(p);
        t.volley = undefined;
    }
}
function volleyResult(w, root) {
    const v = recorders.get(w)?.get(root)?.volley;
    if (!v || w.visibility !== 'open' || (!w.ended && v.rounds.some(p => p.life > 0)))
        return;
    const { name, hull, shield, cover, tick } = v;
    return { name, hull, shield, cover, tick, shots: v.rounds.length, id: v.rounds[0].id };
}
/** Arm after fitting and starting wear. Only the original player hulls are eligible. */
function startRecorder(w, roots) {
    const tracks = new Map();
    for (const s of w.ships)
        if (!s.team && !s.neutral && !s.sortie && s.id === s.root && roots.includes(s.root))
            tracks.set(s.root, { rows: [], hull: s.initial, activity: {} });
    recorders.set(w, tracks);
}
// Show one measured result from an upgraded system at the end of the fight.
// A total belongs to the whole system, never a guess at the extra HP a mod
// "saved". A sortie's own guns belong to its home wing, not the main bank.
function recordWork(w, s, id, amount) {
    if (s.team || s.neutral || amount <= 0 || w.visibility !== 'open')
        return;
    if (s.sortie && id !== 'caliber')
        return;
    const track = recorders.get(w)?.get(s.sortie?.carrierRoot ?? s.root);
    if (!track)
        return;
    const key = s.sortie ? 'deck' : id;
    track.activity[key] = (track.activity[key] ?? 0) + amount;
}
function recordBattery(w, source, target, p, damage) {
    if (!source || target.neutral || target.team === source.team)
        return;
    if (!source.sortie && (p.bank === 'auxiliary' || p.kind !== source.initial.weapon))
        return;
    recordWork(w, source, 'caliber', damage);
    if (p.bank === 'extra')
        recordWork(w, source, 'main', damage);
}
function recordPeak(w, s) {
    const track = recorders.get(w)?.get(s.root);
    if (!track?.hull.mods?.length)
        return;
    const a = track.activity;
    a.vector = Math.max(a.vector ?? 0, Math.hypot(s.vx, s.vy));
    a.dynamo = Math.max(a.dynamo ?? 0, s.cap.powerUse);
}
function fittingHighlight(w) {
    if (w.visibility !== 'open')
        return;
    for (const { hull, activity } of recorders.get(w)?.values() ?? []) {
        const mods = hull.mods ?? [];
        // Only the original four systems have dedicated measured events.
        const paired = (0, hull_mods_1.activePairs)(hull).filter((p) => !('aRank' in p));
        for (let i = mods.length - 1; i >= 0; i--) {
            const id = mods[i], pair = paired.find(p => p.a === id || p.b === id);
            const bonus = pair && activity[pair.part];
            if (bonus && bonus >= 1)
                return { hull, id, amount: bonus, pair };
            const amount = activity[id];
            if (amount && amount >= 1)
                return { hull, id, amount, pair: undefined };
        }
    }
}
/** Called at the committed boundary where a command section ceases to exist.
 * Later damage to its drifting wreck must not overwrite what happened before. */
function sealIncidents(w, root) {
    const track = recorders.get(w)?.get(root);
    if (track)
        track.sealedAt ?? (track.sealedAt = w.tick);
}
// Called after local damage, before the impulse changes either velocity.
// A burst may include several partners. Identify only its first damaging contact.
function recordImpact(w, s, other, closure) {
    if (s.team || s.neutral || s.sortie)
        return;
    const track = recorders.get(w)?.get(s.root);
    if (!track || track.sealedAt !== undefined)
        return;
    const row = track.rows[track.rows.length - 1];
    if (!row || row.tick !== w.tick || row.contact || (row.kind !== 'impact' && row.kind !== 'rock'))
        return;
    const contact = { tick: w.tick, id: s.id, speed: Math.hypot(s.vx, s.vy) };
    if (other && (w.visibility === 'open' || !other.team && !other.neutral || row.kind === 'rock')) {
        contact.other = other.id;
        contact.closure = closure;
    }
    row.contact = contact;
}
function finalIncidents(w, root, details = false) {
    const track = recorders.get(w)?.get(root);
    if (!track)
        return [];
    const since = (track.sealedAt ?? w.tick) - windowTicks;
    return track.rows.filter(r => r.tick >= since).map(({ contact, ...r }) => {
        const copy = { ...r, lost: r.lost.slice() };
        if (details && contact)
            copy.contact = { ...contact };
        return copy;
    });
}
const origins = new WeakMap();
function tagBreach(w, blast, s, kind) {
    if (recorders.has(w))
        origins.set(blast, { root: s.root, kind });
}
function breachCause(blast) { return origins.get(blast) ?? 'breach'; }
/** Group a burst for up to half a second. A spray of fragments shouldn't
 * erase the impact that started it. Changes of cause always break a group. */
function recordDamage(w, s, p, dealt, cause) {
    if (s.team !== 0 || s.neutral || s.sortie || !(dealt > 0))
        return;
    const track = recorders.get(w)?.get(s.root);
    if (!track || track.sealedAt !== undefined)
        return;
    if (p.kind === 'armor')
        track.activity.plating = (track.activity.plating ?? 0) + dealt;
    const kind = typeof cause === 'string' ? cause :
        cause.root === s.root ? `own-${cause.kind}` : `nearby-${cause.kind}`;
    const rows = track.rows;
    let row = rows[rows.length - 1];
    if (!row || row.kind !== kind || w.tick - (track.groupStart ?? w.tick) > 15) {
        if (rows.length === maxRows)
            rows.shift();
        track.groupStart = w.tick;
        row = { tick: w.tick, kind, damage: 0, lost: [] };
        rows.push(row);
    }
    row.tick = w.tick;
    row.damage += dealt;
    if (p.hp <= 0) {
        const critical = p.primary ? 'battery' : exports.CRITICAL_PARTS.find(k => k === p.kind);
        if (critical && !row.lost.includes(critical))
            row.lost.push(critical);
    }
}
