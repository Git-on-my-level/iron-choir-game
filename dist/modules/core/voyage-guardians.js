"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bountyHunters = exports.alternateGuardians = exports.guardianFields = exports.guardianShips = void 0;
/** The first ship is the marked root. Shipyard fittings, formation, starting
 * positions and ordinary orders account for the differences between captains. */
const content_1 = require("./content");
exports.guardianShips = {
    foreman: (0, content_1.blueprint)('tender', { name: 'The Foreman', utility: 'carrier', wing: 'interceptor', defense: 'pd',
        reactorType: 'fusion', weapon: 'ion', armor: 1.15, armorLayout: 'prow', doctrine: 'carrier' }),
    sidewinder: (0, content_1.blueprint)('bastion', { name: 'Sidewinder', weapon: 'flechette', batteryLayout: 'broadside',
        defense: 'none', armorLayout: 'prow', armorLayers: 2, engine: 1.5, reactorType: 'fusion', doctrine: 'broadside' }),
    turnstile: (0, content_1.blueprint)('chime', { name: 'Turnstile', weapon: 'lance', defense: 'shield', shieldRadius: 1.4,
        batteryLayout: 'axial', utility: 'firecontrol', armor: .9, doctrine: 'siege' }),
    tailor: (0, content_1.blueprint)('sundog', { name: 'The Tailor', weapon: 'choir', engine: 1.8, defense: 'shield',
        shieldRadius: 1.15, batteryLayout: 'recessed', utility: 'resonator', armor: .75 }),
    sounder: (0, content_1.blueprint)('veilfin', { name: 'Sounder', armor: .7, engine: 1.4, utility: 'standard' }),
    homebound: (0, content_1.blueprint)('leviathan', { name: 'Homebound', utility: 'carrier', wingMix: 2, weapon: 'ion', defense: 'none',
        armor: .8, tileStyle: 'truss', reactorType: 'fusion', engine: 1.25, doctrine: 'carrier' })
};
// Keep the rendezvous beyond the last rock. The same layout applies whether
// the signals are aboard or not, including the side left open for a flank.
exports.guardianFields = {
    cranes: [[-355, -545, 108], [-60, -305, 64], [310, -715, 118], [690, -760, 88],
        [-220, 725, 101], [165, 405, 109], [515, 645, 90]],
    customs: [[-460, -730, 106], [-120, -490, 133], [245, -605, 81], [585, -850, 128],
        [-135, 420, 90], [180, 625, 116], [640, 900, 77]],
    spindle: [[-235, -645, 120], [55, -335, 85], [290, -570, 112], [590, -790, 95],
        [-120, 90, 103], [-230, 575, 115], [225, 670, 135], [475, 470, 67]],
    shelf: [[-525, -710, 96], [-155, -530, 119], [235, -665, 80], [710, -835, 135],
        [-320, 670, 115], [30, 430, 89], [475, 750, 92], [815, 620, 108]],
    harbor: [[-540, -740, 98], [-150, -440, 74], [205, -590, 118], [675, -835, 95],
        [-350, 805, 95], [-15, 465, 104], [315, 650, 127], [735, 890, 84]]
};
exports.alternateGuardians = {
    2: [
        { id: 'foreman', title: 'The Foreman', kind: 'guardian', risk: 3, field: 'cranes', approach: 'reserve',
            pilot: ['foreman', 'rivet', 'ember'], admiral: ['foreman', 'rivet', 'ember', 'nail'], withdrawal: { pilot: 65, admiral: 55 },
            story: 'The Foreman • “The union says I need an escort out here. Nobody said they had to like me.”',
            hint: 'Break the carrier or knock out its escorts. The little fighters it launches don’t count.' },
        { id: 'sidewinder', title: 'Sidewinder', kind: 'guardian', risk: 3, field: 'fan', approach: 'broadside',
            pilot: ['sidewinder'], admiral: ['sidewinder', 'hook', 'skiff', 'rake'], withdrawal: { pilot: 62, admiral: 52 },
            story: 'Yard pilot • “I served on Sidewinder. Half the guns point left. Guess where the other half point.”',
            hint: 'Stay off the gunship’s flanks. Cross its stern as it turns. The bow has heavier armor.' }
    ],
    5: [
        { id: 'turnstile', title: 'Turnstile', kind: 'guardian', risk: 3, field: 'customs', approach: 'bypass',
            pilot: ['turnstile', 'foil'], admiral: ['turnstile', 'foil', 'mote', 'kite'], withdrawal: { pilot: 55, admiral: 50 },
            story: 'Gate clerk • “The manual override is behind that gun ring. Take my badge. It still works on weekends.”',
            hint: 'Sidestep the charging lances. Hit the rim, or send one powered hull past Foil to the gate transmitter.' },
        { id: 'tailor', title: 'The Tailor', kind: 'guardian', risk: 3, field: 'spindle', approach: 'wheel',
            pilot: ['tailor', 'cantor'], admiral: ['tailor', 'cantor', 'glint', 'vane'], withdrawal: { pilot: 62, admiral: 55 },
            story: 'Cantor • “Can you hold still for one second? I’ve fixed that same wing three times today.”',
            hint: 'Draw the rocket ship away from Cantor’s repairs. Chase it between volleys and cut off a launch boom.' }
    ],
    8: [
        { id: 'sounder', title: 'Sounder', kind: 'guardian', risk: 3, field: 'shelf',
            pilot: ['sounder'], admiral: ['sounder', 'tooth', 'bell'], withdrawal: { pilot: 90, admiral: 80 },
            story: 'Inez • “Sounder’s been keeping the wrecks warm all these years. She thinks you’re here to scrap them.”',
            hint: 'The ray drains shields but can’t regrow lost parts. Turn into its pass and focus fire just behind the wings.' },
        { id: 'homebound', title: 'Homebound', kind: 'guardian', risk: 3, field: 'harbor',
            pilot: ['homebound', 'tooth'], admiral: ['homebound', 'tooth', 'husk', 'foil'], withdrawal: { pilot: 85, admiral: 70 },
            story: 'Inez • “That’s our rescue ship. Her flight computer still thinks we’re under attack. I’m starting to see its point.”',
            hint: 'Go around Milk Tooth and close on the carrier. Its two decks launch fighters and bombers from the stern.' }
    ]
};
// Veteran contracts add one independent pursuer. This last root is never a
// patrol credit or a required target, even if it breaks up or loses power.
exports.bountyHunters = [
    { ship: (0, content_1.blueprint)('needle', { name: 'Repo', weapon: 'beam', engine: 1.8, armor: .8, defense: 'pd', doctrine: 'interceptor' }),
        warning: 'Repo is on your flank with beams.' },
    { ship: (0, content_1.blueprint)('crescent', { name: 'Cutglass', weapon: 'siphon', engine: 1.7, armor: .75, reactorType: 'fusion', doctrine: 'crossfire' }),
        warning: 'Cutglass is after your shields.' },
    { ship: (0, content_1.blueprint)('petrel', { name: 'Sawbuck', weapon: 'choir', engine: 1.65, armor: .8, doctrine: 'artillery' }),
        warning: 'Sawbuck is firing rockets from the flank.' }
];
