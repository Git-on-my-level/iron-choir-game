"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.guardianLineup = guardianLineup;
exports.encounters = encounters;
exports.buildEncounter = buildEncounter;
exports.guardianIntegrity = guardianIntegrity;
exports.hunterDisabled = hunterDisabled;
exports.patrolDisabled = patrolDisabled;
exports.finishEncounter = finishEncounter;
/** A fixed route seed chooses authored forks. No encounter reads a player's fitting,
 * previous victories or damage to decide what the opposition gets. */
const asteroids_1 = require("./asteroids");
const carriers_1 = require("./carriers");
const content_1 = require("./content");
const math_1 = require("./math");
const observation_1 = require("./observation");
const permissions_1 = require("./permissions");
const ships_1 = require("./ships");
const simulation_1 = require("./simulation");
const voyage_atlas_1 = require("./voyage-atlas");
const voyage_guardians_1 = require("./voyage-guardians");
const foes = {
    ...voyage_atlas_1.atlasFoes,
    ...voyage_guardians_1.guardianShips,
    ember: (0, content_1.blueprint)('crescent', { name: 'Cinder', weapon: 'beam', armor: .7, defense: 'none', engine: 1.35, doctrine: 'balanced' }),
    buoy: (0, content_1.blueprint)('needle', { name: 'Watchfire', weapon: 'plasma', defense: 'pd', doctrine: 'picket' }),
    cantor: (0, content_1.blueprint)('crescent', { name: 'Cantor', weapon: 'beam', utility: 'nanoforge', reactorType: 'fusion', engine: 1.3, armor: .7, doctrine: 'triage' }),
    mote: (0, content_1.blueprint)('needle', { name: 'Glass Moth', weapon: 'missile', defense: 'none', engine: 1.6, armor: .8, doctrine: 'artillery' }),
    rust: (0, content_1.blueprint)('lancer', { name: 'Rustjack', weapon: 'plasma', armor: .8 }),
    nail: (0, content_1.blueprint)('needle', { name: 'Nail', weapon: 'beam', engine: 1.35 }),
    rake: (0, content_1.blueprint)('needle', { name: 'Rake', weapon: 'railgun', defense: 'none', armor: .7 }),
    skiff: (0, content_1.blueprint)('fulmar', { name: 'Red Skiff' }),
    hook: (0, content_1.blueprint)('lancer', { name: 'Grapnel', weapon: 'torpedo', armor: .85, doctrine: 'aggressive' }),
    // Old Iron can be worn down over several passes. The next guardian
    // tests a different skill, keeping fire on a single shield sector.
    iron: (0, content_1.blueprint)('cormorant', { name: 'Old Iron', weapon: 'bell', defense: 'none', armorLayout: 'prow',
        armorLayers: 2, armor: 1.4, tileStyle: 'bulkheads', reactorType: 'fusion' }),
    kite: (0, content_1.blueprint)('crescent', { name: 'Shard Kite', weapon: 'shard', armor: .7, engine: 1.45, doctrine: 'interceptor' }),
    glint: (0, content_1.blueprint)('crescent', { name: 'Glint', weapon: 'beam', armor: .75, shieldRadius: 1.4 }),
    foil: (0, content_1.blueprint)('petrel', { name: 'Foil', defense: 'shield', weapon: 'siphon', doctrine: 'interceptor' }),
    split: (0, content_1.blueprint)('talon', { batteryLayout: 'recessed', name: 'Split Light', weapon: 'plasma', armor: .75, reactorType: 'pulse' }),
    iris: (0, content_1.blueprint)('chime', { name: 'Iris', defense: 'shield', shieldRadius: 1.6, doctrine: 'balanced' }),
    facet: (0, content_1.blueprint)('talon', { batteryLayout: 'recessed', name: 'The Facet', weapon: 'shard', utility: 'firecontrol', reactorType: 'fusion', shieldRadius: 1.5, engine: 1.35 }),
    prism: (0, content_1.blueprint)('talon', { batteryLayout: 'recessed', name: 'The Facet', weapon: 'shard', utility: 'resonator', reactorType: 'fusion', shieldRadius: 1.4, engine: 1.45, armorLayers: 1 }),
    tooth: (0, content_1.blueprint)('gnath', { name: 'Milk Tooth', armor: .65, engine: 1 }),
    gnath: (0, content_1.blueprint)('gnath', { name: 'Rend' }),
    echo: (0, content_1.blueprint)('gnath', { name: 'Echo', weapon: 'siphon', armor: .8, doctrine: 'aggressive' }),
    bell: (0, content_1.blueprint)('crescent', { name: 'Bone Bell', weapon: 'spore', armor: .75, doctrine: 'aggressive' }),
    voice: (0, content_1.blueprint)('gnath', { name: 'First Voice', armor: 1.35, reactor: 1.7, engine: 1.8, armorLayers: 2 }),
    chorus: (0, content_1.blueprint)('vesper', { name: 'First Voice', armor: .85, doctrine: 'aggressive' })
};
// Each ordinary jump draws a lower-risk and a higher-risk passage separately.
// Enemy zero is always the marked ship. Other captains can fight on after it breaks.
const routes = [
    [
        { id: 'toll', title: 'The Rust Toll', kind: 'hunt', risk: 1, field: 'cut', pilot: ['rust'], admiral: ['rust', 'nail', 'rake'],
            story: 'Rustjack • “Toll’s a third of your salvage. No salvage? Well, what are you flying?”',
            hint: 'Keep a clear line down the middle. Rustjack’s plasma eats shields up close.' },
        { id: 'ledger', title: 'Stolen Frequencies', kind: 'control', risk: 2, field: 'gate', seconds: 12, pilot: ['nail'], admiral: ['skiff', 'nail', 'rake'],
            story: 'Navigator • “That pirate relay’s selling a list of missing crews. My brother’s on it. Get me a copy.”',
            hint: 'Brake inside the ring. Both clocks stop when the other side gets in.' },
        { id: 'claim', title: 'Jump the Claim', kind: 'raid', risk: 2, field: 'wake', pilot: ['skiff', 'rake'], admiral: ['skiff', 'rust', 'rake', 'nail'],
            story: 'Tug captain • “Red Skiff’s marked us for scrap. I’m still in here! Get that little thief off my hull.”',
            hint: 'Hit Red Skiff first. Its light frame trades armor for speed.' }
    ],
    [
        { id: 'letter', title: 'Dead Letter', kind: 'convoy', risk: 1, field: 'wake', pilot: ['nail', 'rake'], admiral: ['rust', 'skiff', 'hook'],
            story: 'Courier • “That vault’s full of witness statements. If the yard gets to us first, everyone walks.”',
            hint: 'The courier flies east. Pass above or below it to keep the lane clear.' },
        { id: 'shunt', title: 'Breaker Yard', kind: 'raid', risk: 2, field: 'teeth', pilot: ['hook', 'rake'], admiral: ['hook', 'rust', 'nail', 'skiff'],
            story: 'Yard foreman • “Grapnel stole our warning bells. We’ve been yelling ‘duck’ over the radio all week.”',
            hint: 'Grapnel fires slow torpedoes. Move sideways after launch.' },
        { id: 'kindle', title: 'One Warm Light', kind: 'survive', risk: 2, field: 'shoal', seconds: 35, pilot: ['hook', 'nail'], admiral: ['hook', 'rust', 'nail', 'rake'],
            story: 'Lastlight • “The jump drive works. Trouble is, the switch is outside. Cover me while I go push it.”',
            hint: 'Cover Lastlight from the east. Intercept the torpedo ship first.' }
    ],
    [{ id: 'iron', title: 'Old Iron', kind: 'guardian', risk: 3, field: 'gate', pilot: ['iron'], admiral: ['iron', 'rust', 'nail', 'rake'],
            story: 'Old Iron • “I sealed this yard after the rescue boats went missing. You want through, you’ll have to move me.”',
            hint: 'No shields. Dodge the mortars, then cross behind the heavy bow. One layer of steel protects the stern.' }],
    [
        { id: 'shoals', title: 'Silver Shoals', kind: 'control', risk: 1, field: 'shoal', seconds: 15, pilot: ['kite'], admiral: ['kite', 'glint', 'foil'],
            story: 'Navigator • “I’ve got three routes home and two of them hit the same rock. Let’s borrow that relay.”',
            hint: 'Get inside the ring before the crescent settles there. Brake near the center.' },
        { id: 'iris', title: 'Through the Eye', kind: 'raid', risk: 2, field: 'spiral', pilot: ['iris', 'foil'], admiral: ['iris', 'foil', 'kite', 'glint'],
            withdrawal: { pilot: 50, admiral: 50 },
            story: 'Diver • “Iris has my crew pinned behind that shield. Crack it and we can get the skiff out.”',
            hint: 'Iris has an open center. Aim for a rim or get inside its shield.' },
        { id: 'mirrors', title: 'Twin Mirrors', kind: 'hunt', risk: 2, field: 'cut', pilot: ['glint', 'kite'], admiral: ['glint', 'kite', 'split', 'foil'],
            story: 'Lookout • “Glint and Shard Kite have the gap covered. Pick one. I’d rather they didn’t take turns.”',
            hint: 'The crescents guard opposite sides of the gap. Approach one flank at a time.' }
    ],
    [
        { id: 'sleeper', title: 'The Glass Diver', kind: 'survive', risk: 1, field: 'teeth', seconds: 40, pilot: ['split', 'foil'], admiral: ['split', 'foil', 'glint', 'kite'],
            story: 'Lastlight • “We’ve got a diver on the winch. She just asked if we validate parking. I think she’s okay.”',
            hint: 'Keep the shield drain off Lastlight. Run down Foil before the others close.' },
        { id: 'map', title: 'A Map of Sound', kind: 'convoy', risk: 2, field: 'gate', pilot: ['kite', 'glint'], admiral: ['split', 'iris', 'kite', 'foil'],
            story: 'Courier • “We found the missing fleet’s last course. Only copy’s in the vault. Keep us in one piece.”',
            hint: 'Clear the eastern gate. The courier needs room to brake at the beacon.' },
        { id: 'prism', title: 'Prism Lock', kind: 'control', risk: 2, field: 'jaw', seconds: 17, pilot: ['glint', 'foil'], admiral: ['iris', 'split', 'glint', 'foil'],
            story: 'Lock operator • “Both sides keep keying the mic. Clear the ring and I can open the lock for you.”',
            hint: 'Force the other ships outside the circle. Even a working sensor can contest it.' }
    ],
    [{ id: 'facet', title: 'The Facet', kind: 'guardian', risk: 3, field: 'spiral', pilot: ['prism', 'foil'], admiral: ['facet', 'iris', 'kite', 'glint'],
            story: 'The Facet • “We’ve turned back nine rescue crews. I’d like to keep at least one of you alive.”',
            hint: 'The fork has thin joints. Work one side of the shield and shear off a boom.' }],
    [
        { id: 'molars', title: 'Between Teeth', kind: 'survive', risk: 1, field: 'jaw', seconds: 44, pilot: ['tooth', 'bell'], admiral: ['gnath', 'tooth', 'bell', 'foil'],
            story: 'Lastlight • “I thought those were rocks until one chipped a tooth on our engine. Buy us a little time.”',
            hint: 'Draw the claws away from Lastlight. Stay out of reach while the core charges.' },
        { id: 'brood', title: 'Nursery Drift', kind: 'hunt', risk: 2, field: 'teeth', pilot: ['tooth', 'echo'], admiral: ['gnath', 'tooth', 'echo', 'bell'],
            story: 'Lookout • “The little ones follow engine noise. I’d suggest coasting, but they’ve already seen us.”',
            hint: 'Keep moving. Finish one body before it mends and grows new claws.' },
        { id: 'borrowed', title: 'Borrowed Mouth', kind: 'raid', risk: 2, field: 'cut', pilot: ['bell', 'tooth'], admiral: ['bell', 'gnath', 'echo', 'glint'],
            story: 'Medic • “Bone Bell keeps replaying our distress call. Shut it down before another rescue tug takes the bait.”',
            hint: 'Break Bone Bell before the claws reach you. The other bodies can be left behind.' }
    ],
    [
        { id: 'pulse', title: 'Second Pulse', kind: 'control', risk: 2, field: 'spiral', seconds: 18, pilot: ['bell', 'echo'], admiral: ['bell', 'echo', 'gnath', 'foil'],
            story: 'Navigator • “There’s a voice under the static. Hold that relay clear and I can get a location.”',
            hint: 'Drive Bone Bell off the post. Keep the ring between you and Echo.' },
        { id: 'names', title: 'The Names We Carry', kind: 'convoy', risk: 3, field: 'wake', pilot: ['gnath', 'bell'], admiral: ['gnath', 'tooth', 'echo', 'bell', 'kite'],
            story: 'Courier • “Everyone we pulled out is strapped in. One of them’s a pilot. He’s got opinions about my flying.”',
            hint: 'Meet the hunter before it reaches the courier. A severed claw can still drift into its path.' },
        { id: 'refrain', title: 'The Last Refrain', kind: 'raid', risk: 3, field: 'shoal', pilot: ['echo', 'tooth', 'foil'], admiral: ['echo', 'tooth', 'gnath', 'bell', 'foil'],
            story: 'Engineer • “Echo keeps draining our shields. I’d like to fix that by getting rid of Echo.”',
            hint: 'Silence Echo first. Aim for its brain before the tissue closes.' }
    ],
    [{ id: 'voice', title: 'First Voice', kind: 'guardian', risk: 3, field: 'jaw', pilot: ['voice', 'bell'], admiral: ['chorus', 'tooth', 'bell'],
            withdrawal: { pilot: 45, admiral: 80 },
            story: 'First Voice • “Please stop shooting. I sent the call. I just wanted someone to come get me.”',
            hint: 'Track the bright ganglion. Hit it from the flank before tissue regrows. The spore volleys can be intercepted.' }]
];
// The pillars of the story and the encounters that guard them stay put.
// Navigation, enemy composition and the kind of objective can all shift.
const shallows = {
    0: { id: 'cinder', title: 'The False Light', kind: 'hunt', risk: 1, field: 'belfry',
        pilot: ['ember'], admiral: ['ember', 'buoy', 'rust'],
        story: 'Dispatch • “That rescue lamp is tied to a rock. Cinder got two tugs with that trick yesterday.”',
        hint: 'Cinder has no shield. Fire along its approach before the beam mounts come to bear.' },
    1: { id: 'knocks', title: 'Three Long Knocks', kind: 'control', risk: 1, field: 'gate', seconds: 13,
        pilot: ['buoy'], admiral: ['buoy', 'nail', 'ember'],
        story: 'Dockmaster • “Three knocks means the gate’s clear. Watchfire’s sitting on the button. You see the problem.”',
        hint: 'Brake just inside the near edge of the ring. Watchfire has point defense but no shield.' },
    3: { id: 'shadow', title: 'Under the Observatory', kind: 'survive', risk: 1, field: 'fault', seconds: 34,
        pilot: ['mote', 'foil'], admiral: ['mote', 'foil', 'split', 'glint'],
        story: 'Lastlight • “Found the observatory crew. They’ve barricaded the door. Cover us while we talk them out.”',
        hint: 'Follow the missile trails back to Glass Moth. Stopping its volleys buys Lastlight time to jump.' },
    4: { id: 'loft', title: 'The Choir Loft', kind: 'raid', risk: 1, field: 'belfry',
        pilot: ['cantor', 'kite'], admiral: ['cantor', 'kite', 'glint', 'split'],
        withdrawal: { pilot: 60, admiral: 60 },
        story: 'Lookout • “Cantor’s patching every hull we hit. Any chance we can take the mechanic out first?”',
        hint: 'Cantor is the repair tender. Circle past the guards to get a clear shot at its thin crescent.' },
    6: { id: 'ferryman', title: 'The Bone Ferry', kind: 'convoy', risk: 1, field: 'fault',
        pilot: ['tooth', 'bell'], admiral: ['tooth', 'bell', 'echo', 'foil'],
        story: 'Courier • “We’re carrying a tooth to the lab. It grew three inches since breakfast. Please hurry.”',
        hint: 'Get between Milk Tooth and the courier, then draw the hunter off the eastern approach.' },
    7: { id: 'breath', title: 'One Last Breath', kind: 'survive', risk: 2, field: 'jaw', seconds: 48,
        pilot: ['echo', 'mote', 'bell'], admiral: ['gnath', 'echo', 'mote', 'bell', 'tooth'],
        story: 'Lastlight • “Keep that channel open. I’ve got someone talking and she’s been alone a very long time.”',
        hint: 'Keep the hunters away from the core. Interceptors can catch incoming spores and missiles.' }
};
function choices(seed, depth, expanded, edition, remix = false) {
    if (!Number.isInteger(depth) || !routes[depth])
        throw Error('Invalid voyage depth');
    const row = routes[depth];
    if (row.length === 1) {
        if (!remix)
            return row;
        const index = Math.floor((0, math_1.hash)(seed ^ Math.imul(depth + 1, 0x9e3779b9)) * 3);
        return index ? [voyage_guardians_1.alternateGuardians[depth][index - 1]] : row;
    }
    const alternate = shallows[depth];
    const low = alternate && (0, math_1.hash)((seed ^ Math.imul(depth + 1, 0x9e3779b1)) >>> 0) < .5 ? alternate : row[0];
    const classic = [low, row[(0, math_1.hash)(seed + depth * 73) < .5 ? 1 : 2]];
    if (!expanded)
        return classic;
    // A separate draw for each lane leaves battle RNG untouched. Anchor this
    // chart at the published seed 42 so its walkthrough still works end to end.
    return classic.map((site, lane) => {
        // Edition two adds a fifth candidate without renumbering either
        // earlier deck. Draw independently of the battle and the other lane.
        if (edition === 2 && (0, math_1.hash)(seed ^ Math.imul(depth * 2 + lane + 1, 0x9e3779b1)) < .2)
            return voyage_atlas_1.radioSites[depth][lane];
        const draw = (0, math_1.hash)(Math.imul(seed ^ 42, depth * 4 + lane * 2 + 1));
        return draw < .5 ? site : voyage_atlas_1.passages[depth][lane * 2 + (draw < .75 ? 0 : 1)];
    });
}
function guardianLineup(seed) {
    return [2, 5, 8].map(depth => choices(seed, depth, true, 2, true)[0].title);
}
function describe(mode, depth, site, harmony, veteran) {
    const { id, title, kind, risk, hint, story, seconds } = site;
    const enemies = site[mode].map(key => foes[key].name);
    const target = kind === 'raid' || kind === 'guardian' ? enemies[0] : undefined;
    const withdrawal = site.withdrawal?.[mode] ?? (kind === 'guardian' ? 60 : undefined);
    // A patrol of three or more can be routed without chasing its last ship.
    // Single ships and pairs still require a full defeat.
    const quota = (kind === 'hunt' && enemies.length >= 3) || id === 'foreman' ? enemies.length - 1 : undefined;
    const deadline = kind === 'survive' ? seconds : kind === 'convoy' ? 100 : undefined;
    const transmitter = site.approach === 'bypass' ? 1 : harmony && depth === 8 ? (mode === 'admiral' ? 2 : 1) : undefined;
    const hintText = transmitter && id === 'voice'
        ? 'The three signals reveal a transmitter east of the guardian. Slip through the gap between its jaws.'
        : id === 'voice' && mode === 'admiral'
            ? 'Hit the exposed stalk as First Voice turns. Keep firing before it can mend.'
            : hint;
    const hunter = veteran ? voyage_guardians_1.bountyHunters[Math.floor(depth / 3)] : undefined;
    const objective = {
        hunt: quota ? `Break the patrol. Disable ${quota} of ${enemies.length} ships.` + (hunter ? ` ${hunter.ship.name} doesn’t count.` : '') :
            hunter ? `Disable the patrol. ${hunter.ship.name} is optional.` : 'Disable all hostile ships.',
        raid: transmitter ? `Disable ${target} or reach the transmitter with one ship.` :
            withdrawal ? `Break ${target} to ${withdrawal}% integrity or disable it.` : `Disable ${target}. Ignore the escorts.`,
        guardian: quota ? `Break ${target} to ${withdrawal}% or disable ${quota === 2 ? 'both' : 'all ' + quota} escorts.` : transmitter
            ? `Break ${target} to ${withdrawal}% or ${transmitter === 1 ? 'reach the transmitter' : 'bring two ships to the transmitter together'}.`
            : `Break ${target} to ${withdrawal}% integrity or disable it.`,
        convoy: `Escort the vault to the eastern beacon within ${deadline}s.`,
        survive: `Protect Lastlight’s core for ${seconds}s.`,
        control: `Hold the ring uncontested for ${seconds}s.`
    }[kind];
    if (hunter)
        enemies.push(hunter.ship.name);
    const advice = hunter ? `${hunter.warning} ${hintText}` : hintText;
    return { id, title, kind, zone: ['Red Wake', 'Glass Sea', 'The Throat'][Math.floor(depth / 3)], objective,
        hint: advice, story, risk, enemies, target, quota, withdrawal, transmitter, deadline, ...(hunter ? { hunter: hunter.ship.name } : {}) };
}
function encounters(mode, seed, depth, harmony = false, expanded = false, edition, remix = false, veteran = false) {
    return choices(seed, depth, expanded, edition, remix).map(s => describe(mode, depth, s, harmony, veteran));
}
// Mirror the whole pattern across the lane before deterministic rock jitter.
const fields = {
    ...voyage_atlas_1.atlasFields,
    ...voyage_guardians_1.guardianFields,
    cut: [[-245, -420, 113], [120, -540, 72], [300, 370, 128], [-140, 510, 65]],
    gate: [[-40, -515, 145], [40, 515, 145], [310, -750, 58], [-310, 750, 58]],
    teeth: [[-360, -470, 85], [-110, -325, 64], [135, -510, 123], [385, 560, 60], [90, 320, 88], [-205, 480, 95]],
    wake: [[-550, -760, 78], [-220, -550, 122], [85, -410, 62], [420, -290, 74], [660, 600, 142], [-60, 710, 94]],
    shoal: [[-25, -760, 123], [-310, -450, 53], [270, -370, 87], [70, 430, 70], [-140, 565, 85], [380, 735, 150]],
    spiral: [[-520, -650, 66], [-250, -435, 84], [15, -345, 54], [300, -550, 126], [500, 720, 72], [260, 480, 95], [-20, 330, 65], [-320, 490, 139]],
    belfry: [[-450, -530, 92], [-235, -550, 66], [0, -465, 135], [235, -550, 66], [450, -530, 92], [-300, 410, 65], [25, 365, 90], [330, 405, 66]],
    fault: [[-675, -660, 141], [-345, -510, 88], [-60, -325, 83], [270, -465, 125], [560, -680, 111], [-390, 700, 80], [-110, 515, 77], [168, 350, 110], [480, 540, 67]],
    jaw: [[-410, -650, 160], [0, -495, 121], [410, -650, 160], [-410, 650, 160], [0, 495, 121], [410, 650, 160]]
};
function position(s, x, y) {
    s.x = x;
    s.y = y;
    s.home = { x, y };
    s.desired = { x, y };
    s.angle = s.desiredAngle = y === 0 ? (s.team === 0 ? 0 : Math.PI) : Math.atan2(-y, -x);
}
function deploy(fleet, front, formation, mirror) {
    // Leave room for the largest hull on either flank, even after recruiting.
    const spacing = Math.max(235, ...fleet.map(s => s.radius * 2 + 54));
    for (const [i, s] of fleet.entries()) {
        const rank = Math.ceil(i / 2);
        const offset = formation === 'line' ? 0 : formation === 'screen' ? (rank ? -180 : 110) : rank * 145;
        position(s, (s.team === 0 ? -1 : 1) * (front + offset), mirror * (i % 2 ? -1 : 1) * rank * spacing);
    }
}
function command(w, s, mission) {
    const r = (0, permissions_1.issue)(w, s.team === 0 ? 'player' : 'opponent', { type: 'mission', ships: [s.id], mission, priority: 15, note: 'Opening orders' });
    if (!r.ok)
        throw Error(r.message);
}
function buildEncounter(mode, seed, depth, choice, fleet, formation = 'spear', harmony = false, expanded = false, edition, remix = false, veteran = false) {
    const site = choices(seed, depth, expanded, edition, remix)[choice];
    if (!site)
        throw Error('Invalid voyage fork');
    const e = describe(mode, depth, site, harmony, veteran);
    const blue = fleet.slice(), red = site[mode].map(k => foes[k]);
    if (e.hunter)
        red.push(voyage_guardians_1.bountyHunters[Math.floor(depth / 3)].ship);
    if (site.kind === 'convoy')
        blue.push((0, content_1.blueprint)('tender', { name: 'Courier', utility: 'cargo', armor: 1.5, engine: 1.8, weapon: 'beam' }));
    if (site.kind === 'survive')
        blue.push((0, content_1.blueprint)('tender', { name: 'Lastlight', armor: 1.6, utility: 'repair', weapon: 'beam', doctrine: 'sentry' }));
    const single = (blueprint) => ({ blueprint, count: 1 });
    const battleSeed = (seed ^ Math.imul(depth + 1, 0x9e3779b1) ^ Math.imul(choice, 0x85ebca6b)) >>> 0;
    const world = (0, simulation_1.createWorld)({ mode: 'custom', visibility: 'open', seed: battleSeed, blue: blue.map(single), red: red.map(single) });
    // Short crossings can end before a cold bomber deck completes its first
    // cycle. Both crews ready their opening wave during the jump.
    (0, carriers_1.stageFirstFlight)(world, 4);
    const players = world.ships.slice(0, fleet.length), hostiles = world.ships.slice(blue.length, blue.length + site[mode].length);
    const hunter = e.hunter ? world.ships[blue.length + hostiles.length] : undefined;
    const extra = blue.length > fleet.length ? world.ships[fleet.length] : undefined;
    const manifest = [...blue, ...red];
    world.ships.forEach((s, i) => s.name = s.initial.name = manifest[i].name);
    const mirror = (0, math_1.random)(world) < .5 ? 1 : -1;
    if (hunter)
        position(hunter, 0, mirror * 1280);
    const front = site.kind === 'control' ? 510 : site.kind === 'guardian' ? 665 : 560;
    deploy(players, front, formation, mirror);
    const screened = site.kind === 'raid' || site.approach === 'broadside' || site.id === 'tailor';
    deploy(hostiles, front + Math.round((0, math_1.random)(world) * 85), screened ? 'screen' : 'spear', -mirror);
    // Start on opposite shoulders of the lane. The offset scales with actual
    // hulls so the second rank clears the first even in a five-ship patrol.
    if (site.approach === 'pincer' || site.approach === 'stalk') {
        const spacing = Math.max(275, ...hostiles.map(s => s.radius * 2 + 55));
        for (const [i, s] of hostiles.entries()) {
            const side = i % 2 ? 1 : -1;
            position(s, s.x, mirror * side * (Math.floor(i / 2) + 1) * spacing);
        }
    }
    if ((site.approach === 'wheel' && site.kind !== 'control') || site.approach === 'broadside') {
        const lead = hostiles[0];
        position(lead, lead.x, -mirror * 265);
        lead.vy = mirror * 60;
    }
    // A marked hull crossing the lane gives the pilot a shot to line up.
    // These targets previously spawned inside the opening bow salvo.
    if (mode === 'pilot' && ['iron', 'loft', 'iris'].includes(site.id)) {
        const lead = hostiles[0];
        position(lead, lead.x, -mirror * (site.kind === 'guardian' ? 295 : 245));
        lead.angle = lead.desiredAngle = Math.atan2(-lead.y, players[0].x - lead.x);
        lead.vy = mirror * 48;
    }
    if (site.id === 'voice') {
        // The last pair emerges from opposite edges of the jaw. The larger
        // spore bearer exposes its stalk while turning to face the fleet.
        const lead = hostiles[0];
        position(lead, mode === 'admiral' ? 455 : 610, -mirror * 330);
        lead.angle = lead.desiredAngle = mirror * Math.PI / 2;
        position(hostiles[1], 625, mirror * 330);
        if (hostiles[2])
            position(hostiles[2], 1040, -mirror * 205);
    }
    if (site.id === 'sounder') {
        position(hostiles[0], 520, -mirror * 425);
        hostiles[0].vy = mirror * 65;
        if (hostiles[1])
            position(hostiles[1], 490, mirror * 330);
        if (hostiles[2])
            position(hostiles[2], 1040, mirror * 70);
    }
    if (site.id === 'homebound') {
        position(hostiles[0], 970, -mirror * 260);
        position(hostiles[1], 375, mirror * 180);
        if (hostiles[2])
            position(hostiles[2], 845, mirror * 260);
        if (hostiles[3])
            position(hostiles[3], 410, -mirror * 385);
    }
    if (extra)
        position(extra, -1120, 0);
    if (site.approach === 'tail')
        position(hostiles[0], -1650, -mirror * 290);
    if (site.approach === 'reserve') {
        position(hostiles[0], 1020, 0);
        position(hostiles[1], 465, mirror * 315);
        position(hostiles[2], 465, -mirror * 315);
    }
    if (site.kind === 'convoy') {
        // Keep the autopilot's path clear. An escort directly in front forces the
        // tender to choose a side before it can see how the attack will develop.
        for (const [i, s] of players.entries()) {
            const lane = (i % 2 ? -1 : 1) * mirror;
            position(s, s.x, lane * (345 + Math.floor(i / 2) * 330));
            s.angle = s.desiredAngle = Math.atan2(-s.y, hostiles[0].x - s.x);
        }
    }
    for (const [i, [x, y, radius]] of fields[site.field].entries()) {
        const rock = { id: `${site.id}-${i}`, kind: 'asteroid', radius, seed: Math.floor((0, math_1.random)(world) * 100000),
            x: x + ((0, math_1.random)(world) - .5) * 62, y: y * mirror + ((0, math_1.random)(world) - .5) * 52 };
        if (site.kind === 'convoy' && Math.abs(rock.y) - radius < 425)
            continue;
        if (world.ships.some(s => (0, math_1.dist)(s, rock) < s.radius + radius + 70) ||
            world.terrain.some(t => (0, math_1.dist)(t, rock) < t.radius + radius + 18))
            continue;
        (0, asteroids_1.prepareRock)(rock);
        world.terrain.push(rock);
    }
    // Drop observations earned during the temporary custom-scenario deployment.
    (0, observation_1.setVisibility)(world, 'open');
    if (hunter)
        command(world, hunter, { kind: 'engage', target: players[0].id });
    // The opening toll collector keeps its firing order even if disarmed.
    // Later autonomous opponents may switch to a desperate collision course.
    if (site.id === 'toll' || site.id === 'cinder')
        command(world, hostiles[0], { kind: 'engage' });
    // These defenders have a place to protect. A Hold station lets a
    // ship track contacts while braking instead of pursuing a retreating
    // target indefinitely. The living hunters still close under their AI.
    const guard = (s, x, y) => command(world, s, { kind: 'hold', point: { x, y: y * mirror } });
    if (site.id === 'homebound') {
        // The evacuation deck stays on station. The hunter guards its approach
        // rather than sprinting into the flagship from the first tick.
        guard(hostiles[0], 765, -255);
        command(world, hostiles[1], { kind: 'escort', target: hostiles[0].id });
    }
    // Explicit orders cover only the named jobs. Other ships retain their own
    // doctrine, including autonomous deck operations and living recovery.
    if (site.approach === 'screen')
        command(world, hostiles[1], { kind: 'escort', target: hostiles[0].id });
    if (site.approach === 'bypass')
        guard(hostiles[1], 875, 315);
    if (site.approach === 'broadside')
        command(world, hostiles[0], { kind: 'broadside', side: mirror });
    if (site.approach === 'wheel' && site.kind !== 'control')
        command(world, hostiles[0], { kind: 'orbit', side: mirror });
    if (site.approach === 'pincer' && !extra) {
        command(world, hostiles[0], { kind: 'flank', side: -mirror });
        command(world, hostiles[1], { kind: 'flank', side: mirror });
    }
    if (site.id === 'loft') {
        guard(hostiles[0], 310, 50);
        guard(hostiles[1], 135, 120);
        if (hostiles[2])
            guard(hostiles[2], 325, -215);
    }
    if (site.id === 'mirrors') {
        guard(hostiles[0], 135, -175);
        guard(hostiles[1], 135, 175);
        if (hostiles[2])
            guard(hostiles[2], 490, -90);
        if (hostiles[3])
            guard(hostiles[3], 500, 175);
    }
    if (site.id === 'brood') {
        guard(hostiles[site[mode].indexOf('echo')], 235, 145);
        if (hostiles[3])
            guard(hostiles[3], 475, -145);
    }
    if (site.id === 'iris' || site.id === 'shunt')
        guard(hostiles[0], 325, -145);
    const base = { title: e.title, progress: [0, 0], contested: false, deadline: e.deadline };
    if (e.transmitter) {
        // The call reveals another destination. Nothing about the hostile ships
        // changes. The existing rendezvous counts powered roots, never fighters.
        const bypass = site.approach === 'bypass';
        const y = site.id === 'sounder' ? 560 : site.id === 'homebound' ? -570 : 0;
        world.objective = { ...base, kind: 'rendezvous', point: bypass ? { x: 1380, y: mirror * 455 } : { x: 1520, y: y ? mirror * y : 0 }, radius: bypass ? 255 : 350,
            duration: 1, required: e.transmitter, arrived: 0, beacon: bypass ? 'RADIO TRANSMITTER' : 'DISTRESS TRANSMITTER' };
    }
    else if (site.kind === 'control') {
        const offset = site.approach === 'offset' ? 250 : 0;
        world.objective = { ...base, kind: 'control', point: { x: 0, y: offset * mirror }, radius: 300, duration: site.seconds };
        // Preserve each approach lane. A Move would keep the bow pointed at
        // the waypoint and motors prioritized even after the ship had arrived.
        // One attacker occupies the beacon while its wing covers from outside.
        guard(players[0], -160, offset + (players.length > 1 ? 125 : 0));
        if (players[1])
            guard(players[1], -160, offset - 125);
        if (site.approach === 'redoubt')
            guard(hostiles[0], 65, -110);
        else
            guard(hostiles[0], 190, offset - 65);
        if (site.approach === 'wheel')
            command(world, hostiles[1], { kind: 'orbit', side: mirror });
        else if (hostiles[1] && !offset)
            guard(hostiles[1], 430, 175);
    }
    else if (extra) {
        const escort = site.kind === 'convoy';
        const payload = extra.parts.find(p => p.kind === (escort ? 'cargo' : 'reactor'));
        const point = escort ? { x: 1070, y: 0 } : { x: extra.x, y: extra.y };
        world.objective = { ...base, kind: escort ? 'extract' : 'survival', point, radius: escort ? 230 : 145,
            targetRoot: extra.root, payloadId: payload.id, duration: escort ? 1 : site.seconds };
        command(world, extra, escort ? { kind: 'move', point: { ...point } } : { kind: 'hold' });
        // Interception is an ordinary, overridable order on an observed contact.
        for (const [i, s] of hostiles.slice(0, mode === 'admiral' ? 2 : 1).entries()) {
            if (s.initial.utility === 'carrier')
                continue;
            if (i === 0 && site.approach === 'deck')
                command(world, s, { kind: 'orbit', target: extra.id, side: mirror });
            else if (i === 0 && site.approach === 'strike')
                command(world, s, { kind: 'strike', target: extra.id, side: mirror });
            else
                command(world, s, { kind: 'engage', target: extra.id });
        }
    }
    // Organic weak points are recognized by the standard fire-control path.
    // This sets an aim preference only. Tissue in the way still takes the shot.
    if (site.id === 'voice' || site.id === 'sounder')
        (0, permissions_1.issue)(world, 'player', { type: 'target', ships: players.map(s => s.id), focus: 'brain', priority: 15, note: 'Trace the ganglion' });
    (0, ships_1.event)(world, 'system', `${e.title} · ${e.objective}`, 0);
    return { world, roots: players.map(s => s.root) };
}
/** Fraction of the original structure still healthy in a single coherent body.
 * A sister fragment has its own originalMass and cannot reset the boss meter. */
function guardianIntegrity(w) {
    const start = w.ships.find(s => s.id === 'r1')?.originalMass;
    if (!start)
        return 0;
    let largest = 0;
    for (const s of w.ships)
        if (s.root === 'r1') {
            const healthy = s.parts.reduce((v, p) => v + p.mass * Math.max(0, p.hp) / p.maxHp, 0);
            largest = Math.max(largest, healthy);
        }
    return Math.min(1, largest / start);
}
/** Each original ship counts once. A dangerous fragment keeps that ship in
 * the fight. Sorties and loose, powerless material cannot inflate the score. */
function hunterDisabled(w, e) {
    return !!e.hunter && !w.ships.some(s => s.team === 1 && !s.sortie && s.root === 'r' + e.enemies.length && (0, simulation_1.combatPower)(s) > 0);
}
function patrolDisabled(w, e) {
    const active = new Set();
    const escorts = e.kind === 'guardian' && !!e.quota;
    const hunter = e.hunter ? 'r' + e.enemies.length : undefined;
    for (const s of w.ships) {
        if (s.team !== 1 || s.sortie || s.root === hunter || (escorts && s.root === 'r1'))
            continue;
        if ((0, simulation_1.combatPower)(s) > 0)
            active.add(s.root);
    }
    return Math.max(0, e.enemies.length - Number(escorts) - Number(!!hunter) - active.size);
}
/** Call at committed simulation boundaries. No damage, healing or ship removal
 * occurs on withdrawal. The native relay, extraction and reactor checks run first. */
function finishEncounter(w, e) {
    if (w.ended)
        return;
    const finish = (won, reason) => {
        w.ended = true;
        w.winner = won ? 0 : 1;
        if (w.objective)
            w.objective.outcome = won ? 'success' : 'failure';
        (0, ships_1.event)(w, 'system', reason, 0);
    };
    if (e.kind === 'survive') {
        const o = w.objective;
        const body = w.ships.find(s => s.root === o.targetRoot && s.parts.some(p => p.id === o.payloadId && p.hp > 0));
        if (!body)
            return finish(false, 'Lastlight’s core was destroyed.');
        o.point = { x: body.x, y: body.y };
        if (w.time >= o.duration)
            return finish(true, 'Lastlight jumped clear.');
    }
    const required = e.quota ?? (e.hunter && e.kind === 'hunt' ? e.enemies.length - 1 : undefined);
    if (required && w.tick % 30 === 0 && w.time > 4 && patrolDisabled(w, e) >= required) {
        const alive = w.ships.some(s => s.team === 0 && (0, simulation_1.combatPower)(s) > 0);
        const reason = e.kind === 'guardian' ? 'The escorts broke. The carrier is pulling out.' : 'The patrol broke formation. The route is clear.';
        return finish(alive, alive ? reason : 'Both commands went silent.');
    }
    if (e.kind === 'raid' || e.kind === 'guardian') {
        const broken = e.withdrawal !== undefined && guardianIntegrity(w) <= e.withdrawal / 100;
        if (broken || !w.ships.some(s => s.root === 'r1' && (0, simulation_1.combatPower)(s) > 0)) {
            const alive = w.ships.some(s => s.team === 0 && (0, simulation_1.combatPower)(s) > 0);
            if (alive && (e.id === 'voice' || e.id === 'homebound' || e.id === 'sounder')) {
                // Visual coda only. The final pulse does no blast damage, and
                // disconnected bodies, escorts and their stores are left intact.
                const voice = w.ships.find(s => s.id === 'r1');
                const { x, y, vx, vy } = voice;
                const span = Math.max(100, voice.radius);
                for (const scale of [1, 1.8, 3.1]) {
                    const life = .65 + scale * .35;
                    w.effects.push({ kind: 'ion', x, y, vx, vy, life, maxLife: life, size: span * scale, team: 1 });
                }
                w.effects.push({ kind: 'blast', x, y, vx, vy, life: .92, maxLife: .92, size: span * .85, team: 1 });
                return finish(true, e.id === 'homebound' ? 'Homebound breaks off. Rescue dispatch is back on the air.' :
                    e.id === 'sounder' ? 'Sounder turns away. The rescue fleet answers the call.' :
                        'First Voice falls silent. Across the throat, the echoes die away.');
            }
            return finish(alive, alive ? `${e.target} has fallen silent.` : 'Both commands went silent.');
        }
    }
}
