"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPERATION_PACKS = exports.MAPS = void 0;
exports.operationPack = operationPack;
exports.configurePack = configurePack;
const content_1 = require("./content");
const math_1 = require("./math");
const ships_1 = require("./ships");
exports.MAPS = {
    breakwater: { name: 'BREAKWATER', front: 620, briefing: 'Right-click a boulder to break cover. Keep the fleet inside the violet front. Exposed material corrodes faster deeper in the gas.', terrain: [
            { kind: 'asteroid', x: -70, y: -355, radius: 116 }, { kind: 'asteroid', x: 55, y: 315, radius: 132 },
            { kind: 'asteroid', x: 32, y: -820, radius: 147 }, { kind: 'asteroid', x: -15, y: 850, radius: 92 },
            { kind: 'nebula', x: 180, y: 1250, radius: 310 }, { kind: 'nebula', x: -105, y: -1280, radius: 275 }
        ],
        labels: [{ text: 'BREAKWATER  /  NORTH CUT', point: { x: 0, y: -568 } }, { text: 'SOUTH PASS', point: { x: 0, y: 592 } }] },
    narrows: { name: 'THE NARROWS', front: 470, briefing: 'One boat, one line of fire. Use the rocks as cover between salvos or shoot a passage through them.', terrain: [
            { kind: 'asteroid', x: 0, y: 0, radius: 82 }, { kind: 'asteroid', x: 220, y: -510, radius: 92 }, { kind: 'asteroid', x: -210, y: 460, radius: 65 }
        ],
        labels: [{ text: 'THE NARROWS', point: { x: 0, y: -780 } }] },
    ebbReach: { name: 'EBB REACH', front: 700, briefing: 'A living reserve replenishes work, never fabrication mass. Break contact to recharge; rejoin before support is overwhelmed. Shields remain real intercepting fields.', terrain: [
            { kind: 'nebula', x: -1300, y: -2600, radius: 700 }, { kind: 'nebula', x: 1600, y: 2700, radius: 700 }, { kind: 'asteroid', x: 100, y: -2400, radius: 160 }, { kind: 'asteroid', x: -100, y: 2400, radius: 160 }
        ],
        labels: [{ text: 'EBB REACH / PRESSURE AND RECOVERY', point: { x: 0, y: -3400 } }, { text: 'OPEN CONTACT CHANNEL', point: { x: 0, y: 1300 } }] },
    glassRange: { name: 'GLASS RANGE', front: 900, briefing: 'Two equipped Lyras cost 80,944; three identically equipped Atlases cost 81,984. No scripted damage, reinforcements or class bonuses.', terrain: [],
        labels: [{ text: 'GLASS RANGE / HOLLOW FIELDS, SOLID PLATE', point: { x: 0, y: -2100 } }] },
    counterpointReach: { name: 'COUNTERPOINT REACH', front: 720, briefing: 'Complementary captains, local-island support hardware and finite allied maintenance. No scripted casualties, repairs or victories.', terrain: [
            { kind: 'asteroid', x: 0, y: -1280, radius: 170 }, { kind: 'asteroid', x: 40, y: 1450, radius: 185 }, { kind: 'nebula', x: 200, y: -2200, radius: 650 }
        ],
        labels: [{ text: 'COUNTERPOINT / SIX ROLES, ONE FLEET', point: { x: 0, y: -2700 } }, { text: 'SERVICE LANES / KEEP CLEAR', point: { x: -1600, y: 2100 } }] },
    mercySound: { name: 'MERCY SOUND', front: 620, briefing: 'Repair is earned surface delivery. Kill a service mast, drain its reserves, or block its lane and support stops.', terrain: [
            { kind: 'asteroid', x: 10, y: -650, radius: 120 }, { kind: 'asteroid', x: -30, y: 800, radius: 130 }, { kind: 'asteroid', x: 120, y: 1600, radius: 150 }
        ],
        labels: [{ text: 'MERCY SOUND / A FLEET IS MORE THAN ITS GUNS', point: { x: 0, y: -1900 } }] },
    obliqueGarden: { name: 'OBLIQUE GARDEN', front: 850, briefing: 'Living predators commit observed flanks. Reports still need sensors or communications; weak sectors are not hidden-state knowledge.', terrain: [
            { kind: 'nebula', x: 0, y: 100, radius: 640 }, { kind: 'nebula', x: 130, y: -1550, radius: 700 }, { kind: 'asteroid', x: 50, y: 950, radius: 120 }, { kind: 'asteroid', x: -140, y: -780, radius: 105 }
        ],
        labels: [{ text: 'OBLIQUE GARDEN / EARN THE ANGLE', point: { x: 0, y: -2700 } }] },
    chorusRift: { name: 'CHORUS RIFT', front: 1000, terrain: [
            { kind: 'nebula', x: 0, y: -1800, radius: 850 }, { kind: 'nebula', x: 250, y: 1850, radius: 750 },
            { kind: 'asteroid', x: -80, y: -1150, radius: 190 }, { kind: 'asteroid', x: 100, y: 1280, radius: 210 },
            { kind: 'asteroid', x: 0, y: -2050, radius: 140 }, { kind: 'asteroid', x: 60, y: 2270, radius: 160 }
        ],
        labels: [{ text: 'THE CHORUS RIFT / LIVING MATERIAL', point: { x: 0, y: -2850 } }, { text: 'CLEAR CENTRAL CHANNEL', point: { x: 0, y: 450 } }] },
    nerveReef: { name: 'NERVE REEF', front: 950, terrain: [
            { kind: 'asteroid', x: 0, y: -740, radius: 110 }, { kind: 'asteroid', x: 110, y: 820, radius: 150 }, { kind: 'asteroid', x: -200, y: 1280, radius: 90 }
        ],
        labels: [{ text: 'NERVE REEF / CUT THE LIMB, NOT THE SILHOUETTE', point: { x: 0, y: -1500 } }] },
    sporeGarden: { name: 'SPORE GARDEN', front: 900, terrain: [
            { kind: 'nebula', x: -100, y: -650, radius: 720 }, { kind: 'nebula', x: 140, y: 750, radius: 760 },
            { kind: 'asteroid', x: 20, y: 0, radius: 130 }, { kind: 'asteroid', x: -160, y: -1150, radius: 130 }, { kind: 'asteroid', x: 140, y: 1350, radius: 170 }
        ],
        labels: [{ text: 'SPORE GARDEN / SENSORS DO NOT SEE THROUGH ROCK', point: { x: 0, y: -2200 } }] }
};
const fit = (h, count, patch = {}) => ({ blueprint: (0, content_1.blueprint)(h, patch), count });
exports.OPERATION_PACKS = {
    breakwater: { map: 'breakwater', visibility: 'open', meta: { number: '36', title: 'BREAKWATER', description: 'Make your own firing lane.',
            detail: 'Six new designs face a shield wall. Send a Fulmar through the gap to strip a sector, then bring the mortars to bear. The center rocks can take only so many hits.',
            count: 'DRIFT / FLEET ACTION', tactic: 'Right-click a rock to fire at it without changing course. Watch for the gold rocket salvos and the orange mortar windup. The violet gas beyond the belt eats exposed hull.' },
        blue: [fit('mooring', 1), fit('cairn', 1), fit('sundog', 1), fit('chime', 1), fit('petrel', 1), fit('fulmar', 2)],
        red: [fit('atlas', 1, { name: 'Long Watch', weapon: 'plasma', reactorType: 'fusion' }), fit('bulwark', 2, { weapon: 'ion', defense: 'shield' }), fit('lancer', 2, { weapon: 'torpedo' }), fit('needle', 3)] },
    narrows: { map: 'narrows', visibility: 'open', meta: { number: '37', title: 'THE NARROWS', description: 'Outrun the mortar.',
            detail: 'Your Sundog against a heavier Cairn. Use the center rock to cover your reload. Watch the orange windup before you cross.',
            count: 'DRIFT / SINGLE SHIP', tactic: 'Press P for direct helm control. Use WASD to steer, 1 to burst forward and 2 for a bow volley. C switches to Classic. Right-click a boulder to break it. A molten crack means cover is failing.' },
        blue: [fit('sundog', 1)], red: [fit('cairn', 1)] },
    ebbandrend: { map: 'ebbReach', visibility: 'open', meta: { number: '34', title: 'EBB AND REND', description: 'Hunger returns with the tide.', detail: 'Command a Myriarch, spore stalkers and mandible hunters against a hollow shield fleet. Intrinsic tissue repair never spends biomass; regenerative surges recharge between pressure windows. Fabricating missing anatomy still costs finite carried material.', count: 'NEW / LIVING AGAINST HOLLOW', tactic: 'Watch the green surge reserve in the inspector. Hold reserve for a slow recovery or use Mend now. Stalkers and depleted, wounded maulers make bounded withdrawals and rejoin. Get mandibles onto actual material; inside a field, a shield is not body armor. Severed brainless limbs never recover.' },
        blue: [fit('myriarch', 1, { name: 'The Returning Hunger' }), fit('vesper', 2, { name: 'Second Breath' }), fit('gnath', 6, { name: 'Tide Tooth' })],
        red: [fit('seraph', 1, { name: 'Glass Cathedral' }), fit('lyra', 1, { name: 'Rimlight' }), fit('talon', 4, { name: 'Splinter' }), fit('crescent', 4, { name: 'Silver Eye', weapon: 'ion' })] },
    glassandiron: { map: 'glassRange', visibility: 'open', meta: { number: '35', title: 'GLASS AND IRON', description: 'Fields and frames against mass and plate.', detail: 'Two fusion-powered resonant Lyras meet three equivalently fitted Atlases, with fleet budgets within 1.3 percent. The map is open: power routing, emitter placement, maneuver and real impacts decide the exchange.', count: 'NEW / NEAR-EQUAL-BUDGET STUDY', tactic: 'The Lyras have stronger projected reserves and armored conduits, but exposed field hardware and open firing courts remain real weaknesses. Focus a face or use shield-disrupting fittings in the Foundry. This is a reproducible matchup, not a guaranteed winner.' },
        blue: [fit('lyra', 2, { name: 'Glass Measure', weapon: 'railgun', utility: 'resonator', reactorType: 'fusion' })],
        red: [fit('atlas', 3, { name: 'Iron Measure', weapon: 'railgun', utility: 'resonator', reactorType: 'fusion' })] },
    counterpoint: { map: 'counterpointReach', visibility: 'open', meta: { number: '31', title: 'COUNTERPOINT', description: 'Different instruments. One fleet.', detail: 'Lance destroyers, siege guns, finite repair tenders, relay pickets, cooled interception rings and living flank predators meet a mixed industrial–Threnody force. Every contribution comes from ordinary hardware.', count: 'NEW / COMBINED ARMS', tactic: 'Watch Saros brace and wind up its lances. Hospice follows useful casualties and spends maintenance stock; Censer intercepts while Bellwether shares earned reports. Veilfin holds a committed flank. Inspect captain decisions and service telemetry. Orders still override autonomous movement.' },
        blue: [fit('moraine', 1, { name: 'Weight of Silence' }), fit('saros', 2, { name: 'Silver Interval' }), fit('hospice', 2, { name: 'Open Hand' }), fit('bellwether', 2, { name: 'Far Listener' }), fit('censer', 3, { name: 'Candle Guard' }), fit('veilfin', 2, { name: 'The Other Voice' })],
        red: [fit('regent', 1, { name: 'Iron Refrain', weapon: 'plasma', reactorType: 'fusion' }), fit('bastionleaf', 1), fit('vesper', 2), fit('atlas', 2, { weapon: 'torpedo', reactorType: 'fusion', doctrine: 'aggressive' }), fit('gnath', 5)] },
    manyhands: { map: 'mercySound', visibility: 'open', meta: { number: '32', title: 'MANY HANDS', description: 'A maintenance ship needs a fleet.', detail: 'Two tenders, a lance ship and an interception screen hold against torpedo and plasma attackers. No damage is pre-scripted: tenders must find real casualties, get a clear delivery lane and spend finite stock.', count: 'NEW / SUPPORT DOGFOOD', tactic: 'A tender does not replace missing parts, refill magazines or grow a dead brain. Hold or move one manually to test range and obstruction. Destroy its nanoforges in Systems Lab to remove support physically. Multiple tenders distribute work rather than copying health.' },
        blue: [fit('saros', 1, { name: 'Last Candle' }), fit('hospice', 2, { name: 'Many Hands' }), fit('censer', 3, { name: 'Spare Breath' })],
        red: [fit('atlas', 1, { name: 'The Invoice', weapon: 'plasma', reactorType: 'fusion', doctrine: 'aggressive' }), fit('talon', 3, { weapon: 'torpedo', doctrine: 'aggressive' }), fit('cormorant', 3, { weapon: 'missile', doctrine: 'aggressive' })] },
    oblique: { map: 'obliqueGarden', visibility: 'sensors', meta: { number: '33', title: 'THE OBLIQUE HUNGER', description: 'The shortest path is not the best angle.', detail: 'Command Veilfin predators and hunting kin in a sensor-limited garden against a protected siege line. Flanking uses earned geometry; suppression hits a real shield sector or capacitor island.', count: 'NEW / LIVING CROSSFIRE', tactic: 'Living ships have no shields and finite biomass. Veilfin can weaken a field but does not steal power. Attack bearings stay committed instead of endlessly orbiting. Enemy cold spots influence decisions only when visible in a sufficiently detailed report.' },
        blue: [fit('veilfin', 4, { name: 'Whispering Fin' }), fit('vesper', 1), fit('gnath', 5)],
        red: [fit('moraine', 1, { name: 'Closed Answer' }), fit('saros', 1), fit('censer', 3), fit('bellwether', 2)] },
    secondnature: { map: 'nerveReef', visibility: 'open', meta: { number: '30', title: 'SECOND NATURE', description: 'Lose a weapon. Find another purpose.', detail: 'A living titan and an industrial carrier fight alongside shield escorts. Captains re-evaluate damaged hardware, commit an approach and explain their choices. Use the Systems Lab to disarm an escort or excise a living limb.', count: 'NEW / ADAPTIVE CAPTAINS', tactic: 'Select the Myriarch to see real mandible engagement. Move the carrier while it launches; depleted decks transition to supporting fire. Destroy all weapons on a shield escort to provoke interposition, or on an unshielded mobile ship to provoke a physical ram. Player movement and power orders always win.' },
        blue: [fit('myriarch', 1, { name: 'Memory of Teeth' }), fit('eidolon', 1, { name: 'After the Launch', utility: 'carrier', weapon: 'beam', reactorType: 'fusion', doctrine: 'carrier' }), fit('bulwark', 2, { name: 'Last Shelter', weapon: 'railgun', defense: 'shield', utility: 'standard' }), fit('lancer', 2, { name: 'Last Argument', weapon: 'torpedo', defense: 'none', engine: 1.7, doctrine: 'aggressive' })],
        red: [fit('atlas', 2, { name: 'Counterpoint', weapon: 'plasma', reactorType: 'fusion', doctrine: 'aggressive' }), fit('bastion', 3, { weapon: 'plasma' }), fit('cormorant', 4, { weapon: 'beam' })] },
    firsthunger: { map: 'chorusRift', visibility: 'open', meta: { number: '27', title: 'THE FIRST HUNGER', description: 'They have no shields. They have nerves.', detail: 'The Threnody enters the Chorus Rift: a ganglion titan, chitin guards, spore stalkers and mandible hunters. Tissue mends and regrows; limbs can be cut from their brain. Every creature has its own vulnerable nervous system.', count: 'NEW / LIVING FLEET', tactic: 'Keep range from mandibles. Intercept spore cysts. Cut narrow neural bridges or destroy the visible brain in a high-quality track. Surviving brainless tissue keeps drifting; it cannot fight or heal. Independent creatures do not die with the titan.' },
        blue: [fit('atlas', 2, { name: 'Riftwatch', weapon: 'railgun', reactorType: 'fusion', doctrine: 'balanced' }), fit('atlas', 1, { name: 'Lantern Deck', utility: 'carrier', weapon: 'beam', reactorType: 'fusion', doctrine: 'carrier' }), fit('bulwark', 3, { name: 'Hearthguard', weapon: 'flak', defense: 'flak', utility: 'repair' }), fit('lancer', 4, { name: 'Needle of Glass', weapon: 'torpedo', engine: 1.5, doctrine: 'artillery' }), fit('needle', 4, { name: 'Watchfire', weapon: 'beam', engine: 1.4 })],
        red: [fit('myriarch', 1, { name: 'She Who Remembers Hunger' }), fit('bastionleaf', 2, { name: 'Hands of the Choir' }), fit('vesper', 3, { name: 'Breathing Cyst' }), fit('gnath', 8, { name: 'Little Hunger' })] },
    nervecut: { map: 'nerveReef', visibility: 'open', meta: { number: '28', title: 'A THOUGHT SEVERED', description: 'A living anatomy laboratory.', detail: 'Command a Myriarch and its hunting kin against a conventional patrol. Open Systems view to see neural paths. Use the sandbox brain intervention or physically cut a limb; compare with an industrial power island.', count: 'NEW / ANATOMY LAB', tactic: 'The brain is a destructible component, not the vessel ID. A brain-bearing fragment remains alive. A brainless fragment has no thrust, sensors, weapons or regeneration, even with intact metabolic organs.' },
        blue: [fit('myriarch', 1, { name: 'Anatomy of Want' }), fit('vesper', 1), fit('gnath', 2)],
        red: [fit('atlas', 1, { name: 'Dissection', weapon: 'railgun', reactorType: 'fusion' }), fit('cormorant', 2, { name: 'Scalpel', weapon: 'beam' })] },
    sporegarden: { map: 'sporeGarden', visibility: 'sensors', meta: { number: '29', title: 'WHERE THE SPORES SLEEP', description: 'Withdraw. Mend. Return.', detail: 'Command living stalkers among nebulae and finite rock bodies. Guided spores need earned tracks; wounded stalkers mend and recharge their surge reserve while withdrawing, then rejoin the fight.', count: 'NEW / LIVING SKIRMISH', tactic: 'Watch the separate surge reserve and finite fabrication mass. Regrowth consumes finite biomass and spreads from surviving, controlled tissue. A destroyed brain stays destroyed. A severed sensory crown cannot acquire targets for the rest of a brainless limb.' },
        blue: [fit('bastionleaf', 1), fit('vesper', 3), fit('gnath', 4)],
        red: [fit('atlas', 1, { weapon: 'beam', reactorType: 'fusion' }), fit('cormorant', 3, { weapon: 'plasma' }), fit('needle', 5, { weapon: 'beam' })] }
};
function operationPack(mode) { return Object.prototype.hasOwnProperty.call(exports.OPERATION_PACKS, mode) ? exports.OPERATION_PACKS[mode] : undefined; }
function configurePack(w) {
    const pack = operationPack(w.mode);
    if (!pack)
        return;
    const map = exports.MAPS[pack.map];
    if (!w.initialConfig.visibility)
        w.visibility = pack.visibility;
    w.terrain = [];
    for (const team of [0, 1]) {
        const sign = team === 0 ? -1 : 1, placed = [];
        const fleet = w.ships.filter(s => s.team === team).sort((a, b) => b.radius - a.radius || a.id.localeCompare(b.id));
        for (const s of fleet) {
            // Circle clearance is conservative at deployment only; all runtime interaction is material.
            const rear = (s.cap.launchReady || 0) > 0 ? 1400 : 0;
            for (let slot = 0; slot < 150; slot++) {
                const lane = slot === 0 ? 0 : (slot % 2 ? -1 : 1) * Math.ceil(slot / 2);
                const candidate = { x: sign * (map.front + s.radius + rear + Math.floor(slot / 30) * 450), y: lane * Math.max(230, s.radius * .8 + 160) };
                if (placed.some(a => (0, math_1.dist)(a, candidate) < a.radius + s.radius + 130))
                    continue;
                s.x = candidate.x;
                s.y = candidate.y;
                break;
            }
            s.angle = team === 0 ? 0 : Math.PI;
            s.vx = 0;
            s.vy = 0;
            s.omega = 0;
            s.desired = { x: s.x, y: s.y };
            s.desiredAngle = s.angle;
            s.home = { x: s.x, y: s.y };
            placed.push(s);
        }
    }
    for (const [i, t] of map.terrain.entries())
        if (t.kind === 'nebula' || !w.ships.some(s => (0, math_1.dist)(s, t) < s.radius + t.radius + 100))
            w.terrain.push({ ...t, id: `${pack.map}-${i}`, seed: i * 37 + 19 });
    w.chart = { name: map.name, structures: [], nodes: [], labels: map.labels.map(l => ({ text: l.text, point: { ...l.point } })) };
    (0, ships_1.event)(w, 'system', `${map.name}: ${map.briefing || 'Living systems use physical brains, rechargeable mending, finite fabrication and ordinary collision. No faction-wide death trigger.'}`, 0);
}
