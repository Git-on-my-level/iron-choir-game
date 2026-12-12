"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRITICAL_PARTS = exports.INCIDENT_KINDS = void 0;
exports.startRecorder = startRecorder;
exports.sealIncidents = sealIncidents;
exports.finalIncidents = finalIncidents;
exports.tagBreach = tagBreach;
exports.breachCause = breachCause;
exports.recordDamage = recordDamage;
exports.INCIDENT_KINDS = ['impact', 'rock', 'fire', 'own-reactor', 'nearby-reactor', 'own-capacitor', 'nearby-capacitor', 'breach', 'storm', 'other'];
exports.CRITICAL_PARTS = ['reactor', 'capacitor', 'brain', 'hangar', 'engine', 'shield'];
const recorders = new WeakMap();
const maxRows = 6, windowTicks = 30 * 12;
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
/** Only actual material HP lost enters the log. Contiguous same-tick hits
 * coalesce without reordering a chain such as fire → breach → fire. */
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
    if (!row || row.tick !== w.tick || row.kind !== kind) {
        if (rows.length === maxRows)
            rows.shift();
        row = { tick: w.tick, kind, damage: 0, lost: [] };
        rows.push(row);
    }
    row.damage += dealt;
    if (p.hp <= 0) {
        const critical = exports.CRITICAL_PARTS.find(k => k === p.kind);
        if (critical && !row.lost.includes(critical))
            row.lost.push(critical);
    }
}
