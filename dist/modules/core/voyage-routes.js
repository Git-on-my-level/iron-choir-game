"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.itinerary = itinerary;
exports.routeChoices = routeChoices;
exports.freshRoute = freshRoute;
/** Route recommendations only. A copied numerical seed always describes
 * the same encounters, regardless of what the player has already seen. */
const voyage_arcs_1 = require("./voyage-arcs");
const voyage_encounters_1 = require("./voyage-encounters");
function itinerary(seed) {
    return { seed, arc: (0, voyage_arcs_1.idForSeed)(seed), guardians: (0, voyage_encounters_1.guardianLineup)(seed) };
}
// Try a different boss in every sector. The search is bounded and uses no
// world draws. Seeds 1, 2 and 3 cover the three stories as a fallback.
function alternate(anchor, arc, avoid) {
    let best, most = -1;
    for (let i = 0; i < 256; i++) {
        const seed = (anchor + Math.imul(i, 0x9e3779b9)) >>> 0;
        if ((0, voyage_arcs_1.idForSeed)(seed) !== arc)
            continue;
        const route = itinerary(seed);
        const score = route.guardians.filter((name, j) => avoid.every(r => r.guardians[j] !== name)).length;
        if (score === 3)
            return route;
        if (score > most) {
            most = score;
            best = route;
        }
    }
    return best ?? itinerary(1 + voyage_arcs_1.arcIds.indexOf(arc));
}
function routeChoices(seed) {
    const first = itinerary(seed), list = [first];
    for (const id of voyage_arcs_1.arcIds)
        if (id !== first.arc)
            list.push(alternate(seed, id, list));
    return list;
}
/** Used for the New route button. Prefer the least-explored other story.
 * The hangar's typed seed and Try this route again both bypass this. */
function freshRoute(seed, last, heard) {
    const prior = itinerary(last);
    const count = (id) => heard.filter(x => (0, voyage_arcs_1.idForSeed)(x.seed) === id).length;
    const next = voyage_arcs_1.arcIds.filter(id => id !== prior.arc);
    if (seed % 2)
        next.reverse();
    next.sort((a, b) => count(a) - count(b));
    return alternate(seed, next[0], [prior]).seed;
}
