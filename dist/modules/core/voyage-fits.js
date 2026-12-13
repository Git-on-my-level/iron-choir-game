"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.modName = exports.fleetPackages = exports.enhancements = exports.upgrades = exports.starters = exports.wingRatio = exports.hasBothWings = void 0;
exports.setWingRatio = setWingRatio;
exports.wingChoices = wingChoices;
exports.wingManifest = wingManifest;
exports.nextUpgrade = nextUpgrade;
exports.canFit = canFit;
exports.fit = fit;
exports.fitDetail = fitDetail;
exports.previewFit = previewFit;
exports.fitHint = fitHint;
/** Voyage rewards author standard shipyard recipes. Only the built hardware acts in battle. */
const content_1 = require("./content");
const hull_mods_1 = require("./hull-mods");
const abilities_1 = require("./abilities");
const ships_1 = require("./ships");
const validation_1 = require("./validation");
// An explicit endpoint remembers both designs. Removing a deck leaves that
// knowledge on the hull, but cannot enable a wing order on a ship without bays.
const hasBothWings = (b) => b.utility === 'carrier' && b.wingMix !== undefined;
exports.hasBothWings = hasBothWings;
const wingRatio = (b) => b.wingMix ?? (b.wing === 'bomber' ? 4 : 0);
exports.wingRatio = wingRatio;
const ratios = [0, 1, 2, 3, 4];
function setWingRatio(b, ratio) {
    if (!(0, exports.hasBothWings)(b) || !ratios.includes(ratio))
        throw Error('Unavailable wing mix.');
    return (0, validation_1.validateBlueprint)({ ...b, wingMix: ratio });
}
function wingChoices(b) {
    if (!(0, exports.hasBothWings)(b))
        return [];
    return ratios.map(ratio => {
        const { interceptors, bombers } = (0, content_1.deckLoadout)(setWingRatio(b, ratio));
        return { ratio, interceptors, bombers };
    });
}
function wingManifest(b) {
    const n = (0, content_1.carrierBayCount)(b), { interceptors, bombers } = (0, content_1.deckLoadout)(b);
    return [interceptors ? n * interceptors + ' fighters' : '', bombers ? n * bombers + ' bombers' : ''].filter(Boolean).join(' + ');
}
function ship(hull, name, changes) {
    return (0, validation_1.validateBlueprint)((0, content_1.blueprint)(hull, { name, ...changes }));
}
const tern = () => ship('cormorant', 'Tern', { reactorType: 'fusion', engine: 1.55, utility: 'repair', armorLayout: 'prow' });
const kite = () => ship('sundog', 'Kite', { batteryLayout: 'recessed', engine: 1.8, reactorType: 'fusion', reactor: 1.2, armorLayout: 'prow' });
const flint = () => ship('talon', 'Flint', { batteryLayout: 'recessed', weapon: 'lance', reactorType: 'fusion', engine: 1.6, utility: 'resonator',
    defense: 'shield', shieldRadius: 1.02, tileStyle: 'bulkheads', doctrine: 'siege' });
// The first two entries in each mode are the starting berths.
exports.starters = [
    { id: 'tern', mode: 'pilot', name: 'Tern', role: 'Rail corvette',
        description: 'Keep the thick bow on target. Four rails punch through plates while a fabricator patches surviving parts.',
        fleet: [tern()] },
    { id: 'rook', mode: 'pilot', name: 'Rook', role: 'Beam racer',
        description: 'Slip inside 510 m and stay on a flank. Four beams fire on sight, but the light frame hates a collision.',
        fleet: [ship('lancer', 'Rook', { weapon: 'beam', engine: 1.9, reactorType: 'fusion', utility: 'firecontrol', armor: 1,
                armorMaterial: 'ceramic', tileStyle: 'plates', doctrine: 'interceptor' })] },
    { id: 'kite', mode: 'pilot', name: 'Kite', role: 'Rocket skirmisher',
        description: 'Four racks throw 12 guided rockets. Strafe during the reload. A reinforced bow leaves the sides of the booms exposed.',
        fleet: [kite()] },
    { id: 'flint', mode: 'pilot', name: 'Flint', role: 'Lance sniper',
        description: 'Hold the forked bow steady for 1.1 s to cut through a distant target. Tight shields protect the lances. A close pass can spoil the shot.',
        fleet: [flint()] },
    { id: 'watch', mode: 'admiral', name: 'Night Watch', role: 'Line patrol',
        description: 'Tern holds the line with four rails. Pip chases stragglers while Lark strips shields at close range.',
        fleet: [tern(), ship('crescent', 'Pip', { weapon: 'beam', engine: 1.6, reactorType: 'fusion', doctrine: 'interceptor' }),
            ship('fulmar', 'Lark', {})] },
    { id: 'hook', mode: 'admiral', name: 'Fishhook', role: 'Flanking pack',
        description: 'Hook takes a crossing shot with plasma. Moss launches torpedoes from behind a beam picket called Wick.',
        fleet: [ship('talon', 'Hook', { batteryLayout: 'recessed', weapon: 'plasma', engine: 1.7, reactorType: 'fusion', utility: 'ballast', doctrine: 'crossfire' }),
            ship('crescent', 'Moss', { weapon: 'torpedo', engine: 1.5, reactorType: 'fusion', doctrine: 'artillery' }),
            ship('needle', 'Wick', { weapon: 'beam', engine: 1.8, reactorType: 'fusion', defense: 'pd', doctrine: 'picket' })] },
    { id: 'procession', mode: 'admiral', name: 'Procession', role: 'Mortar convoy',
        description: 'Cairn braces to lob shells. Two light escorts guard the slow monitor against rushing craft and guided fire.',
        fleet: [ship('cairn', 'Cairn', { engine: 1.35 }),
            ship('needle', 'Rill', { weapon: 'beam', reactorType: 'fusion', engine: 1.65, doctrine: 'escort' }),
            ship('needle', 'Toll', { weapon: 'shard', defense: 'pd', reactorType: 'fusion', engine: 1.65, doctrine: 'picket' })] },
    { id: 'shoal', mode: 'admiral', name: 'Silver Shoal', role: 'Guided salvo',
        description: 'Kite and a relay scout called Minnow flood the screen with rockets. Brine closes with beams during the reload.',
        fleet: [kite(), ship('petrel', 'Minnow', {}), ship('needle', 'Brine', { weapon: 'beam', reactorType: 'fusion', engine: 1.8 })] },
    { id: 'votive', mode: 'pilot', name: 'Votive', role: 'Light carrier',
        description: 'Send fighters ahead and line up two slow siege guns. The first launch takes four seconds. Twelve fighters, no shield.',
        fleet: [ship('censer', 'Votive', { utility: 'carrier', wing: 'interceptor', weapon: 'sabot', batteryLayout: 'axial',
                defense: 'pd', reactorType: 'fusion', engine: 1.6, armor: .85, doctrine: 'carrier' })] },
    { id: 'vigil', mode: 'admiral', name: 'Last Vigil', role: 'Bomber group',
        description: 'Dusk carries sixteen bombers. The first pair needs four seconds of deck work, then seventeen per wave. Keep the pickets ahead.',
        fleet: [ship('leviathan', 'Dusk', { utility: 'carrier', wing: 'bomber', weapon: 'plasma', reactorType: 'fusion',
                armor: .7, engine: 1.15, defense: 'pd', doctrine: 'carrier' }),
            ship('needle', 'Ash', { weapon: 'shard', reactorType: 'fusion', engine: 1.8, defense: 'pd', doctrine: 'picket' }),
            ship('needle', 'Snow', { weapon: 'beam', reactorType: 'fusion', engine: 1.8, defense: 'pd', doctrine: 'picket' })] },
    { id: 'arc', mode: 'pilot', name: 'Arc', role: 'Plasma breaker',
        description: 'Strip shields with six plasma guns. Flak can stop rockets. With no shield of your own, dodge rail fire.',
        fleet: [ship('bulwark', 'Arc', { weapon: 'plasma', defense: 'flak', utility: 'sentinel', reactorType: 'fusion', reactor: 1.4,
                engine: 1.6, armorLayout: 'prow', armorMaterial: 'ablative' })] },
    { id: 'shrike', mode: 'pilot', name: 'Shrike', role: 'Scatter racer',
        description: 'Burst across a flank and fire four shard fans at close range. Tight shields cover a fragile truss ring.',
        fleet: [ship('chime', 'Shrike', { weapon: 'shard', batteryLayout: 'axial', defense: 'shield', shieldRadius: 1.02, utility: 'resonator',
                armor: .75, tileStyle: 'truss', engine: 1.95, doctrine: 'interceptor' })] },
    { id: 'pall', mode: 'pilot', name: 'Pall', role: 'Bomber carrier',
        description: 'Launch up to three of eight bombers at a time. Suppress shields with ion fire. The guns alone barely scratch armor.',
        fleet: [ship('tender', 'Pall', { weapon: 'ion', utility: 'carrier', wing: 'bomber', doctrine: 'carrier',
                reactorType: 'fusion', engine: 1.55, armor: .9 })] },
    { id: 'latch', mode: 'admiral', name: 'Latchkey', role: 'Shield hunters',
        description: 'Pin one target. Key and Ward suppress its shields while Bolt lines up a piercing shot. Guard Bolt during the long reload.',
        fleet: [ship('lancer', 'Bolt', { weapon: 'sabot', reactorType: 'fusion', engine: 1.5, utility: 'ballast', doctrine: 'siege' }),
            ship('petrel', 'Key', { weapon: 'siphon', doctrine: 'interceptor' }),
            ship('needle', 'Ward', { weapon: 'ion', reactorType: 'fusion', engine: 1.7, doctrine: 'crossfire' })] },
    { id: 'loom', mode: 'admiral', name: 'Twin Loom', role: 'Fighter screens',
        description: 'Warp and Weft each carry twelve fighters. Keep their launch lanes clear and Spindle between the slow decks and incoming fire.',
        fleet: [ship('cormorant', 'Warp', { weapon: 'railgun', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', engine: 1.6 }),
            ship('lancer', 'Weft', { weapon: 'plasma', utility: 'carrier', wing: 'interceptor', reactorType: 'fusion', engine: 1.6, defense: 'pd' }),
            ship('needle', 'Spindle', { weapon: 'shard', defense: 'flak', utility: 'sentinel', reactorType: 'fusion', engine: 1.8, doctrine: 'picket' })] },
    { id: 'anchor', mode: 'admiral', name: 'Anchor Song', role: 'Repair convoy',
        description: 'Turn Fathom side-on to fire three rails. Keep Hem close for repairs and Reef on guard. Lost guns stay lost.',
        fleet: [ship('crescent', 'Hem', { weapon: 'beam', utility: 'nanoforge', reactorType: 'fusion', engine: 1.7, doctrine: 'triage' }),
            ship('cormorant', 'Fathom', { batteryLayout: 'broadside', doctrine: 'broadside', armorLayers: 2, reactorType: 'fusion', engine: 1.55 }),
            ship('needle', 'Reef', { weapon: 'plasma', defense: 'pd', reactorType: 'fusion', engine: 1.8, doctrine: 'picket' })] }
];
function refit(group, id, name, summary, detail, patch, rare = false, admiralOnly = false) {
    return { group, id, name, summary, detail, patch, rare, admiralOnly };
}
function recruit(id, vessel, summary, detail, rare = false) {
    return { id, name: vessel.name, summary, detail, group: 'crew', rare, recruit: vessel, admiralOnly: true };
}
exports.upgrades = [
    refit('drive', 'flywheel', 'Flywheel', 'Pulse plant and size 2 drives', 'Banks store 12× standard charge but generation falls to 0.72× fission. Break contact between burns.', { reactorType: 'pulse', engine: 2 }),
    refit('drive', 'keel', 'Deep keel', 'Fusion plant and bulkheads', 'Heavy beams brace the hull. Fusion delivers 3.2× fission output, with more mass and a wider breach.', { reactorType: 'fusion', tileStyle: 'bulkheads' }),
    refit('drive', 'skiff', 'Bare ribs', 'Size 2 drives on a truss frame', 'Strip down the frame to turn faster. Truss links have less than half the health of standard structure.', { engine: 2, tileStyle: 'truss' }),
    refit('drive', 'furnace', 'Red sun', 'Antimatter plant', 'Get 6× fission output from a fragile core. A breach can split the ship and catch nearby allies.', { reactorType: 'volatile' }, true),
    refit('battery', 'rail', 'Rivet gun', 'Rail battery · 770 m', 'Fast rounds pierce up to 4 layers. Lead the target and keep the bank facing it.', { weapon: 'railgun' }),
    refit('battery', 'beam', 'Sunwire', 'Beam emitters · 510 m', 'Instant hits on a 0.68 s base cycle. Close the gap before trying to peel off armor.', { weapon: 'beam' }),
    refit('battery', 'plasma', 'Blue fire', 'Plasma bolts · 640 m', 'Drain shields at 2.2× damage. The slow bolts are easy to dodge and weak against armor.', { weapon: 'plasma' }),
    refit('battery', 'torpedo', 'Undertow', 'Guided torpedoes · 1,150 m', 'Large blasts on a 9 s base cycle. Slow turns and interception make a straight approach risky.', { weapon: 'torpedo' }),
    refit('battery', 'fan', 'Needle rain', 'Flechette fans · 390 m', 'Each mount scatters 7 darts. Catch small craft on a crossing pass. Heavy armor shrugs off the spread.', { weapon: 'flechette' }),
    refit('battery', 'missile', 'Bloodhound', 'Homing missiles · 950 m', 'Keep a fresh track for tight turns. Point defense can pick off single missiles.', { weapon: 'missile' }),
    refit('battery', 'choir', 'Roundelay', 'Triple rocket racks · 1,030 m', 'Three rockets spread from each rack and turn back onto the track. Survive the 5.8 s base reload.', { weapon: 'choir' }, true),
    refit('battery', 'lance', 'Glass needle', 'Focused lances · 1,050 m', 'Hold a narrow line for 1.1 s to fire a penetrating beam. Losing the angle cancels the charge.', { weapon: 'lance' }, true),
    refit('battery', 'sabot', 'Door knocker', 'Siege sabots · 1,320 m', 'Pierce up to 8 layers with one slug. Poor shield damage and an 8.5 s base reload reward careful aim.', { weapon: 'sabot' }, true),
    refit('battery', 'bell', 'Death knell', 'Bell mortars · 885 m', 'Track for 0.8 s to lob a shell with a 48 m blast. Point defense can stop it.', { weapon: 'bell' }, true),
    refit('battery', 'spore', 'Hatchling', 'Guided spore cysts · 730 m', 'Cysts burst in a 22 m splash. Launch often, but expect fast targets to outrun them.', { weapon: 'spore' }, true),
    refit('battery', 'broadside', 'Cross the T', 'Move the main guns to both flanks', 'Fit 50% more mounts and turn side-on to fire. Only one bank bears at a time. Lose the bow salvo.', { batteryLayout: 'broadside' }, false, true),
    refit('battery', 'chase', 'Bow chasers', 'Concentrate the battery forward', 'Give up flank mounts for a single bow volley. Keep the nose on target and the stern out of reach.', { batteryLayout: 'axial' }, false, true),
    refit('armor', 'prow', 'Icebreaker', 'Two belts and a reinforced bow', 'Stack 2 extra layers at the bow. Only one layer guards the engines from behind.', { armorLayout: 'prow', armorLayers: 2 }),
    refit('armor', 'citadel', 'Black box', 'Internal armored citadel', 'Put a second wall around the core and keep one outer belt. The ends stay exposed.', { armorLayout: 'citadel', armorLayers: 1 }),
    refit('armor', 'double', 'Double skin', 'Two full belts of armor', 'Wrap the stern as deeply as the bow. Extra mass slows the turn, but either flank can take a hit.', { armorLayout: 'uniform', armorLayers: 2 }),
    refit('armor', 'ceramic', 'Porcelain', 'Ceramic laminate', 'Kinetic hits deal 0.72× damage to plates. Save mass but lose plate health and take more energy damage.', { armorMaterial: 'ceramic' }),
    refit('armor', 'ablative', 'Cinder coat', 'Ablative plating', 'Energy hits deal 0.65× damage to plates. The thicker coat weighs more and takes extra kinetic damage.', { armorMaterial: 'ablative' }),
    refit('tech', 'ballast', 'Second wind', 'Capacitor and field repairs', 'A spare bank feeds bursts. Spend 220 repair stock on surviving parts. A charged bank can explode.', { utility: 'ballast' }),
    refit('tech', 'repair', 'Stitchers', 'Repair fabricators', 'Each fabricator carries 220 stock. Mend surviving parts under fire, but lost hardware stays lost.', { utility: 'repair' }),
    refit('tech', 'sentinel', 'Cold snap', 'Point defense and Sentinel suite', 'Fit cooled point defense and fire control. No shields remain to stop beams or rails.', { utility: 'sentinel', defense: 'pd' }),
    refit('tech', 'flak', 'Fire curtain', 'Flak screen and tracking computers', 'Replace the defensive fit with guns that intercept first and fire on nearby hulls second. No shields.', { defense: 'flak', utility: 'firecontrol' }),
    refit('tech', 'glass', 'Glass house', 'Tight shields and resonance vanes', 'Wrap shields at 1.02× hull radius. Powered vanes raise local capacity and regeneration but use the utility bay.', { defense: 'shield', shieldRadius: 1.02, utility: 'resonator' }),
    refit('tech', 'halo', 'Wide halo', 'Expand shields to 1.55× hull radius', 'Catch fire farther out at over twice the standard emitter demand. Enemies can slip under the field.', { defense: 'shield', shieldRadius: 1.55 }),
    refit('tech', 'scope', 'Split second', 'Fire control computers', 'Powered computers turn turrets faster on the same electrical island. Short-range weapons benefit most on a flyby.', { utility: 'firecontrol' }),
    refit('wing', 'motes', 'Moth nest', 'Mote fighters', 'Fast beam fighters screen the ship. A full deck carries 12. A new deck replaces the utility bay and some main guns.', { utility: 'carrier', wing: 'interceptor' }),
    refit('wing', 'bombers', 'Widow maker', 'Wraith bombers', 'Bombers dive under shields to drop charges. A full deck carries 8. A new deck replaces the utility bay and some main guns.', { utility: 'carrier', wing: 'bomber' }, true),
    recruit('sable', ship('lancer', 'Sable', { weapon: 'torpedo', engine: 1.5, reactorType: 'fusion', doctrine: 'artillery' }), 'Recruit a torpedo boat', 'Sable kites at range with 4 slow launchers. Draw the screen away before the volley.'),
    recruit('opal', ship('fulmar', 'Opal', {}), 'Recruit a shield cutter', 'Opal rushes in with 2 static fans. Follow the shield disruption with penetrating fire.'),
    recruit('gull', ship('crescent', 'Gull', { weapon: 'beam', utility: 'nanoforge', engine: 1.65, reactorType: 'fusion', doctrine: 'triage' }), 'Recruit a repair tender', 'Two nanoforges mend nearby allies through clear lanes. Guard the thin crescent and its finite stock.'),
    recruit('yew', ship('crescent', 'Yew', { weapon: 'beam', defense: 'pd', utility: 'sentinel', engine: 1.7, reactorType: 'fusion', doctrine: 'picket' }), 'Recruit an interception picket', 'Yew brings 4 cooled defense posts and a pair of beams. No shield covers the wings.'),
    recruit('wisp', ship('needle', 'Wisp', { weapon: 'bomb', engine: 1.95, armor: .75, reactorType: 'fusion', doctrine: 'bomber' }), 'Recruit a breach bomber', 'Wisp dives under shields to drop charges. The light hull has to survive an 18 s reload.'),
    recruit('gnath', ship('gnath', 'Thorn', {}), 'Recruit a living Gnath', 'Pilot Thorn to leap into bite range or sidestep with Q / E + 1. Four claws, no shields. Protect the brain.', true)
];
// Keep the original refit table and its order stable. Released saves rebuild
// their hands from its indices, including the refits left behind at a wreck.
const improvements = {
    caliber: { group: 'battery', name: 'Heavy bore', summary: 'Harder hits at longer range',
        detail: 'Enlarge every main mount. Heavier shots reach farther but take longer to reload and draw more power.' },
    field: { group: 'tech', name: 'Field coils', summary: 'Stronger shields in every arc',
        detail: 'Absorb more damage before a shield breaks. The emitters draw more power. Coils go idle without shields.' },
    plating: { group: 'armor', name: 'Laminate', summary: 'More health on every plate',
        detail: 'Reinforce the existing armor. More mass slows the ship. The crew carries the same wear into the next fight.' },
    vector: { group: 'drive', name: 'Vector jets', summary: 'More thrust and faster turns',
        detail: 'Boost the main engines and turning jets. They draw more power from the same grid.' },
    screen: { group: 'tech', name: 'Picket guns', summary: 'Two extra interception posts',
        detail: 'Shoot down incoming missiles while keeping your defenses. Each new post needs power and can overheat.' },
    mender: { group: 'tech', name: 'Repair bay', summary: 'Extra repairs and fresh stock',
        detail: 'Mend damaged parts during battle. The bay needs power, runs out of stock and cannot rebuild a lost part.' },
    dynamo: { group: 'drive', name: 'Dynamo', summary: 'More power for hungry systems',
        detail: 'Feed more power to every bus. A larger plant adds weight and leaves less speed for a chase.' },
    relay: { group: 'tech', name: 'Quick cycle', summary: 'Shorter cooldown for skill 2',
        detail: 'Use your second skill more often. The radio draws extra power. Lose the radio and the next cooldown returns to normal.' },
    deck: { group: 'wing', name: 'Flight control', summary: 'One more craft in flight per deck',
        detail: 'Coordinate a larger attack at once. The decks need more power and still carry the same number of craft.' }
};
exports.enhancements = hull_mods_1.modKinds.flatMap(mod => ['I', 'II'].map((label, i) => ({
    ...improvements[mod], id: 'mod-' + mod + '-' + (i + 1), mod, name: improvements[mod].name + ' ' + label, rare: false
})));
// Separate from the historical refit and workshop decks. The journal records one
// package id, even when different crews install different ranks of the same job.
const fleetJobs = ['vector', 'plating', 'screen', 'field', 'dynamo', 'mender', 'caliber'];
exports.fleetPackages = fleetJobs.map(fleetMod => ({
    ...improvements[fleetMod], id: 'fleet-' + fleetMod, fleetMod,
    name: 'Fleet · ' + improvements[fleetMod].name, rare: false, admiralOnly: true
}));
const modName = (m) => improvements[m].name;
exports.modName = modName;
function nextUpgrade(b, mod) {
    if (content_1.HULLS[b.hull].station || (mod === 'field' && b.defense !== 'shield'))
        return;
    if (mod === 'deck' && b.utility !== 'carrier')
        return;
    if (content_1.HULLS[b.hull].anatomy && (mod === 'mender' || mod === 'screen' || mod === 'field' || mod === 'deck'))
        return;
    const rank = (0, hull_mods_1.rankOf)(b, mod);
    if (rank < hull_mods_1.maxRank)
        return exports.enhancements.find(u => u.id === 'mod-' + mod + '-' + (rank + 1));
}
function canFit(mode, fleet, pick, history) {
    const lead = fleet[0];
    if (!lead || (pick.admiralOnly && mode !== 'admiral'))
        return false;
    if (pick.mod)
        return nextUpgrade(lead, pick.mod)?.id === pick.id;
    if (history.includes(pick.id))
        return false;
    if (pick.recruit)
        return mode === 'admiral' && fleet.length < 6 && !fleet.some(s => s.name === pick.recruit.name);
    const patch = pick.patch;
    if (!patch || content_1.HULLS[lead.hull].station || content_1.HULLS[lead.hull].anatomy)
        return false;
    // The inner belt would sit in the empty aperture of an open ring.
    if (patch.armorLayout === 'citadel' && content_1.HULLS[lead.hull].shape === 'ring')
        return false;
    if (patch.batteryLayout === 'broadside' && lead.utility === 'carrier')
        return false;
    // Bow chasers replace the flank bank. A recessed pair already bears forward.
    if (patch.batteryLayout === 'axial' && lead.batteryLayout === 'recessed')
        return false;
    if (patch.utility === 'carrier' && lead.batteryLayout === 'broadside')
        return false;
    if (patch.utility === 'carrier' && (0, exports.hasBothWings)(lead))
        return false;
    // A different armor-layer count can be meaningful even if the layout is unchanged.
    return Object.keys(patch).some(key => lead[key] !== patch[key]);
}
function fit(mode, fleet, pick, mixed = true) {
    if (!canFit(mode, fleet, pick, []))
        throw Error('Incompatible voyage fitting.');
    const next = fleet.map(bp => ({ ...bp }));
    if (pick.mod)
        next[0] = (0, validation_1.validateBlueprint)({ ...next[0], mods: [...next[0].mods ?? [], pick.mod] });
    else if (pick.recruit)
        next.push((0, validation_1.validateBlueprint)(pick.recruit));
    else {
        const lead = next[0];
        const wasCarrier = lead.utility === 'carrier';
        Object.assign(lead, pick.patch);
        // A second design shares the existing deck. Old journals record a
        // replacement instead. A returning deck keeps any prior unlocked mix.
        if (mixed && wasCarrier && pick.patch?.utility === 'carrier')
            lead.wingMix = 2;
        if (lead.utility === 'carrier')
            lead.doctrine = 'carrier';
        else if (wasCarrier) {
            lead.wing = 'interceptor';
            lead.flightMode = 'auto';
            lead.doctrine = 'balanced';
        }
        if (pick.patch?.batteryLayout)
            lead.doctrine = lead.batteryLayout === 'broadside' ? 'broadside' : 'balanced';
        next[0] = (0, validation_1.validateBlueprint)(lead);
    }
    return next;
}
const protection = { shield: 'Shields', pd: 'Point defense', flak: 'Flak screen', jammer: 'Jammer', none: '' };
const power = { stable: 'Fission plant', fusion: 'Fusion plant', pulse: 'Pulse plant', volatile: 'Antimatter plant' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function equipment(b) {
    const id = b.utility ?? 'standard';
    if (id === 'standard' || id === 'carrier')
        return [];
    if ((0, content_1.isModulePackage)(id))
        return content_1.MODULE_PACKAGES[id].modules.map(k => k === 'capacitor' ? 'Extra capacitor' : content_1.UTILITIES[k].label);
    return [content_1.UTILITIES[id].label];
}
/** Use the actual post-refit complement, including ships with several decks. */
function fitDetail(before, after, pick) {
    if (pick.recruit || !pick.patch?.utility)
        return pick.detail;
    if (after.utility === 'carrier') {
        const manifest = wingManifest(after);
        if (before.utility === 'carrier')
            return (0, exports.hasBothWings)(after) ?
                'Split deck space evenly for ' + manifest + '. Adjust the mix in ship plans, including all fighters or all bombers.' :
                'Replace ' + wingManifest(before) + ' with ' + manifest + '.';
        const old = equipment(before).map(x => x.toLowerCase()).join(' and ');
        return 'Carry ' + manifest + '. Two deck beams replace some main guns.' + (old ? ' Remove ' + old + '.' : '') +
            ((0, exports.hasBothWings)(after) ? ' Your previous wing mix returns.' : '');
    }
    if (before.utility === 'carrier')
        return 'Remove the flight ' + ((0, content_1.carrierBayCount)(before) === 1 ? 'deck' : 'decks') + ' and ' + wingManifest(before) + '. Restore the main battery. ' + pick.detail;
    return pick.detail;
}
/** Fitting changes, separate from performance. A shared module in two
 * different utility suites is retained, and an empty bay costs no equipment. */
function previewFit(mode, fleet, pick, mixed = true) {
    const old = fleet[0], next = fit(mode, fleet, pick, mixed), ship = next[pick.recruit ? next.length - 1 : 0];
    const removed = [], added = [];
    if (pick.recruit)
        return { ship, removed, added: [ship.name + ' · berth ' + next.length + ' of 6'] };
    if (pick.mod)
        return { ship, removed, added: [pick.name] };
    function swap(before, after) {
        if (before === after)
            return;
        if (before)
            removed.push(before);
        if (after)
            added.push(after);
    }
    swap(content_1.WEAPONS[old.weapon].label, content_1.WEAPONS[ship.weapon].label);
    swap(power[old.reactorType ?? 'stable'], power[ship.reactorType ?? 'stable']);
    const plating = (b) => cap(b.armorLayout ?? 'uniform') + ' ×' + (b.armorLayers ?? 1);
    swap(plating(old), plating(ship));
    swap(cap(old.armorMaterial ?? 'steel') + ' plates', cap(ship.armorMaterial ?? 'steel') + ' plates');
    swap(cap(old.tileStyle ?? 'plates') + ' frame', cap(ship.tileStyle ?? 'plates') + ' frame');
    const bank = (b) => b.batteryLayout === 'broadside' ? 'Flank banks' : b.batteryLayout === 'recessed' ? 'Recessed mounts' : 'Bow mounts';
    swap(bank(old), bank(ship));
    swap('Drive ' + old.engine, 'Drive ' + ship.engine);
    if (old.defense !== ship.defense) {
        swap(protection[old.defense], protection[ship.defense]);
        if ((0, hull_mods_1.rankOf)(old, 'field')) {
            const bow = (0, hull_mods_1.rankOf)(old, 'plating') > 0;
            if (old.defense === 'shield')
                removed.push(bow ? 'Field coils and bow shield go idle' : 'Field coils go idle');
            if (ship.defense === 'shield')
                added.push(bow ? 'Field coils and bow shield active' : 'Field coils active');
        }
    }
    else if (ship.defense === 'shield' && old.shieldRadius !== ship.shieldRadius) {
        swap('Shield radius ×' + old.shieldRadius, 'Shield radius ×' + ship.shieldRadius);
    }
    const a = equipment(old), b = equipment(ship);
    removed.push(...a.filter(x => !b.includes(x)));
    added.push(...b.filter(x => !a.includes(x)));
    if (old.utility === 'carrier' || ship.utility === 'carrier') {
        const prior = (0, content_1.deckLoadout)(old), nextWing = (0, content_1.deckLoadout)(ship);
        for (const kind of ['interceptors', 'bombers']) {
            const delta = (0, content_1.carrierBayCount)(ship) * nextWing[kind] - (0, content_1.carrierBayCount)(old) * prior[kind];
            if (delta)
                (delta > 0 ? added : removed).push(Math.abs(delta) + (kind === 'interceptors' ? ' fighters' : ' bombers'));
        }
        if (!(0, exports.hasBothWings)(old) && (0, exports.hasBothWings)(ship))
            added.push('Adjustable wing mix');
    }
    if (old.utility !== ship.utility && (old.utility === 'carrier' || ship.utility === 'carrier' || a.some(x => b.includes(x)))) {
        // A suite may keep one module but reduce its count on a larger hull.
        // Count the same built sockets used by the live battery and repair grid.
        const previous = (0, ships_1.makeShip)(old, 'before', 0, 0, 0), current = (0, ships_1.makeShip)(ship, 'after', 0, 0, 0);
        const countChange = (delta, label) => {
            if (delta)
                (delta > 0 ? added : removed).push(Math.abs(delta) + ' ' + label + (Math.abs(delta) === 1 ? '' : 's'));
        };
        for (const [kind, label] of [['repair', 'repair fabricator'], ['firecontrol', 'fire-control computer']]) {
            if (a.includes(content_1.UTILITIES[kind].label) && b.includes(content_1.UTILITIES[kind].label)) {
                countChange(current.parts.filter(p => p.kind === kind).length - previous.parts.filter(p => p.kind === kind).length, label);
            }
        }
        countChange(current.parts.filter(p => (0, hull_mods_1.fittedMount)(ship, p)).length - previous.parts.filter(p => (0, hull_mods_1.fittedMount)(old, p)).length, 'main gun');
        countChange((0, content_1.carrierBayCount)(ship) - (0, content_1.carrierBayCount)(old), 'flight deck');
        countChange(current.parts.filter(p => p.supportMount === 'deck').length - previous.parts.filter(p => p.supportMount === 'deck').length, 'deck beam');
    }
    if ((old.utility === 'carrier') !== (ship.utility === 'carrier')) {
        const carrier = ship.utility === 'carrier';
        if ((0, hull_mods_1.rankOf)(old, 'deck')) {
            const gear = (0, hull_mods_1.rankOf)(old, 'dynamo') ? 'Flight control and launch rails' : 'Flight control';
            if (carrier)
                added.push(gear + ' active');
            else
                removed.push(gear + ' idle');
        }
    }
    // Admirals can take the helm of any ship they command.
    const before = (0, abilities_1.pilotLoadout)(old), after = (0, abilities_1.pilotLoadout)(ship);
    for (const i of [0, 1])
        swap(before[i].name, after[i].name);
    return { ship, removed, added };
}
function fitHint(mode, fleet, pick, mixed = true) {
    if (!canFit(mode, fleet, pick, []))
        return 'Unavailable for this fleet.';
    const { removed, added } = previewFit(mode, fleet, pick, mixed);
    return [removed.length ? 'Removes ' + removed.join(' · ') : 'No removals', added.length ? 'Adds ' + added.join(' · ') : ''].filter(Boolean).join(' / ');
}
