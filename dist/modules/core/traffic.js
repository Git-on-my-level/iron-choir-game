"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signedLane = void 0;
exports.trafficSlot = trafficSlot;
const reservations = new WeakMap();
function trafficSlot(w, s, anchor) {
    let anchors = reservations.get(w);
    if (!anchors) {
        anchors = new Map();
        reservations.set(w, anchors);
    }
    let slots = anchors.get(anchor);
    if (!slots) {
        slots = new Map();
        anchors.set(anchor, slots);
    }
    let index = slots.get(s.root);
    if (index === undefined) {
        // Reuse vacated reservations without ever renumbering a surviving root.
        const live = new Set(w.ships.filter(s => s.parts.length).map(s => s.root));
        for (const root of slots.keys())
            if (!live.has(root))
                slots.delete(root);
        const used = new Set(slots.values());
        index = 0;
        while (used.has(index))
            index++;
        slots.set(s.root, index);
    }
    s.trafficSlot = { anchor, index };
    return index;
}
/** 0, -1, +1, -2, +2... Fixed spacing avoids roster-size-dependent lane changes. */
const signedLane = (slot) => slot === 0 ? 0 : (slot % 2 ? -1 : 1) * Math.ceil(slot / 2);
exports.signedLane = signedLane;
