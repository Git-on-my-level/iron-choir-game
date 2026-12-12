"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRITICAL_PARTS = exports.INCIDENT_KINDS = void 0;
exports.followVolley = followVolley;
exports.volleyHit = volleyHit;
exports.volleyResult = volleyResult;
exports.startRecorder = startRecorder;
exports.sealIncidents = sealIncidents;
exports.finalIncidents = finalIncidents;
exports.tagBreach = tagBreach;
exports.breachCause = breachCause;
exports.recordDamage = recordDamage;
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
    shot[what] += amount;
    shot.tick = w.tick;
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
            tracks.set(s.root, { rows: [] });
    recorders.set(w, tracks);
}
/** Called at the committed boundary where a command section ceases to exist.
 * Later damage to its drifting wreck must not overwrite what happened before. */
function sealIncidents(w, root) {
    const track = recorders.get(w)?.get(root);
    if (track)
        track.sealedAt ?? (track.sealedAt = w.tick);
}
function finalIncidents(w, root) {
    const track = recorders.get(w)?.get(root);
    if (!track)
        return [];
    const since = (track.sealedAt ?? w.tick) - windowTicks;
    return track.rows.filter(r => r.tick >= since).map(r => ({ ...r, lost: r.lost.slice() }));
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
