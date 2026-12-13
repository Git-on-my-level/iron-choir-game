"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.radioSites = exports.passages = exports.atlasFields = exports.atlasFoes = void 0;
/** The second chart adds two alternatives per lane at ordinary jumps. A row
 * shares its hazards and fleets across both seats, with a separate ship list
 * for each. These are ordinary shipyard recipes, never encounter modifiers. */
const content_1 = require("./content");
exports.atlasFoes = {
    cradle: (0, content_1.blueprint)('tender', { name: 'Cradle', utility: 'carrier', wing: 'bomber', weapon: 'beam', defense: 'pd',
        reactorType: 'fusion', armor: .8, engine: 1.3, doctrine: 'carrier' }),
    rivet: (0, content_1.blueprint)('needle', { name: 'Rivet', weapon: 'flechette', armor: .75, defense: 'pd', engine: 1.55 }),
    kiln: (0, content_1.blueprint)('lancer', { name: 'Kiln', weapon: 'bomb', defense: 'none', armor: .8, engine: 1.55, doctrine: 'bomber' }),
    hulk: (0, content_1.blueprint)('cormorant', { name: 'Breakbulk', weapon: 'railgun', batteryLayout: 'broadside', defense: 'none',
        armor: .85, armorLayout: 'prow', doctrine: 'broadside' }),
    wick: (0, content_1.blueprint)('crescent', { name: 'Fusewire', weapon: 'choir', doctrine: 'artillery', engine: 1.25, armor: .7, defense: 'none' }),
    vane: (0, content_1.blueprint)('bellwether', { name: 'Weather Vane', armor: .7 }),
    gleam: (0, content_1.blueprint)('crescent', { name: 'Afterimage', weapon: 'lance', armor: .7, reactorType: 'fusion', doctrine: 'siege' }),
    ark: (0, content_1.blueprint)('censer', { name: 'Lantern Ark', utility: 'carrier', wing: 'interceptor', weapon: 'ion', batteryLayout: 'axial',
        defense: 'pd', reactorType: 'fusion', armor: .75, doctrine: 'carrier' }),
    halo: (0, content_1.blueprint)('chime', { name: 'Halo', weapon: 'shard', batteryLayout: 'broadside', doctrine: 'broadside', armor: .8 }),
    thorn: (0, content_1.blueprint)('gnath', { name: 'Briar', weapon: 'spore', armor: .7, doctrine: 'stalker' }),
    scale: (0, content_1.blueprint)('gnath', { name: 'Scaleback', weapon: 'shard', armor: .85, doctrine: 'crossfire' }),
    husk: (0, content_1.blueprint)('crescent', { name: 'Cast Skin', weapon: 'spore', utility: 'nanoforge', defense: 'none',
        armor: .7, engine: 1.45, reactorType: 'fusion', doctrine: 'triage' })
};
// Coordinates before the shared mirror, jitter and physical clearance check.
// Convoys use the three long channels. The central islands in Split and Cairn
// deliberately interrupt the first firing solution in hunts and marked raids.
exports.atlasFields = {
    freight: [[-1480, -865, 127], [-1105, 800, 145], [-695, -675, 88], [-265, 750, 97], [60, -615, 104],
        [185, 655, 102], [525, -730, 130], [785, 805, 95], [1290, -620, 92]],
    switch: [[-330, -580, 120], [15, -290, 80], [350, -690, 123], [-190, 525, 130], [245, 425, 108], [700, 745, 120]],
    apron: [[-420, -600, 129], [-20, -360, 108], [310, -520, 107], [-375, 805, 105], [60, 855, 130], [440, 805, 115]],
    cauldron: [[0, 10, 140], [-260, -455, 100], [130, -600, 130], [465, -465, 95], [-210, 585, 115], [200, 485, 89]],
    towpath: [[-860, -795, 110], [-420, -620, 105], [-55, -580, 85], [235, -540, 73], [635, -680, 110], [990, -790, 88],
        [-380, 895, 118], [80, 775, 132], [560, 635, 91], [910, 595, 72]],
    locks: [[-875, -630, 111], [-875, 630, 111], [-170, -695, 155], [-170, 695, 155], [175, -695, 110], [175, 695, 110],
        [865, -625, 121], [865, 625, 121]],
    vertebrae: [[-995, 845, 116], [-650, -810, 126], [-360, 650, 100], [-110, -595, 104], [130, 595, 100], [390, -655, 138],
        [695, 765, 145], [980, -875, 105]],
    split: [[-15, 0, 123], [-60, -545, 115], [265, -665, 97], [170, 520, 80], [-130, 610, 115], [-610, 710, 67]],
    cairn: [[85, -42, 172], [-228, -175, 72], [-275, -455, 93], [-5, -688, 106], [430, 640, 116], [20, 785, 82]],
    elbow: [[-405, -715, 85], [-140, -540, 104], [142, -363, 85], [415, -500, 87], [752, -680, 105],
        [-360, 650, 89], [-30, 525, 142], [278, 690, 80]],
    fan: [[-610, -765, 127], [-310, -595, 76], [0, -505, 125], [310, -595, 76], [610, -765, 127], [-100, 800, 68]],
    throat: [[-410, -555, 106], [-20, -448, 100], [354, -552, 121], [-335, 515, 95], [20, 445, 103], [411, 564, 108],
        [-780, 760, 116], [845, -803, 132]],
    nave: [[-540, -835, 117], [0, -775, 110], [535, -840, 125], [-555, 765, 81], [-205, 380, 76], [140, 430, 95], [520, 695, 128]]
};
// The first pair shares the lower-risk lane, the second the higher-risk lane.
// Keep objective kinds disjoint across lanes, including the first chart's sites.
exports.passages = {
    0: [
        { id: 'tow', title: 'The Towpath', kind: 'convoy', risk: 1, field: 'towpath', approach: 'pincer',
            pilot: ['rivet'], admiral: ['rivet', 'ember', 'nail'],
            story: 'Courier • “They cut our tow cable. We can make the beacon on our own if you get Rivet off our back.”',
            hint: 'Rivet comes in from the side. Meet the flechettes on your shield and leave the middle open for the courier.' },
        { id: 'ash', title: 'Cold Ash', kind: 'survive', risk: 1, field: 'fan', seconds: 28, approach: 'strike',
            pilot: ['kiln'], admiral: ['kiln', 'rivet', 'skiff'],
            story: 'Lastlight • “We’ve got four survivors and a very wet dog in this pod. Guess who’s coming out first?”',
            hint: 'Kiln has to fly close to drop bombs. Follow it back toward Lastlight and fire down its flight path.' },
        { id: 'casting', title: 'Casting Lots', kind: 'control', risk: 2, field: 'elbow', seconds: 12, approach: 'wheel',
            pilot: ['rivet', 'skiff'], admiral: ['rivet', 'skiff', 'rust', 'nail'],
            story: 'Dock clerk • “Rivet rigged the lottery for the last berth. Take the ring and I’ll run the draw again.”',
            hint: 'Rivet heads for the ring while Red Skiff circles. Brake inside and keep your bow toward the skiff.' },
        { id: 'fuse', title: 'The Long Fuse', kind: 'raid', risk: 2, field: 'split', approach: 'screen',
            pilot: ['wick', 'rivet'], admiral: ['wick', 'rivet', 'buoy', 'rust'],
            story: 'Yard foreman • “Fusewire’s using our rescue flares for target practice. Those were the last ones.”',
            hint: 'Use the central rock to break the rocket volley. Slip past Rivet and hit the unshielded Fusewire.' }
    ],
    1: [
        { id: 'debt', title: 'A Debt in Iron', kind: 'hunt', risk: 1, field: 'fan', approach: 'broadside',
            pilot: ['hulk'], admiral: ['hulk', 'buoy', 'rivet'],
            story: 'Breakbulk • “Your account’s overdue.” Purser • “We paid in full. I’m going to enjoy this.”',
            hint: 'Breakbulk turns sideways to fire. Cut across the stern to get away from the rail batteries.' },
        { id: 'whistle', title: 'The Shift Whistle', kind: 'control', risk: 1, field: 'nave', seconds: 12, approach: 'redoubt',
            pilot: ['ember'], admiral: ['ember', 'rivet', 'kiln'],
            story: 'Shift boss • “The whistle’s jammed on. Give me the relay before the whole night shift quits.”',
            hint: 'Cinder heads for the heart of the ring. Shoot through the open side and brake before you pass the beacon.' },
        { id: 'weld', title: 'A Bad Weld', kind: 'survive', risk: 2, field: 'elbow', seconds: 36, approach: 'pincer',
            pilot: ['wick', 'kiln'], admiral: ['wick', 'kiln', 'skiff', 'hook'],
            story: 'Lastlight • “I welded us to the buoy. Yes, I know. Yes, I’m fixing it. Just keep them busy.”',
            hint: 'The raiders split around the rocks. Catch Kiln on its close pass, then chase the rocket ship.' },
        { id: 'flensing', title: 'The Stripping Floor', kind: 'raid', risk: 2, field: 'cairn', approach: 'broadside',
            pilot: ['hulk', 'nail'], admiral: ['hulk', 'nail', 'wick', 'skiff'], withdrawal: { pilot: 55, admiral: 55 },
            story: 'Mechanic • “Breakbulk’s stripping a hospital ship for parts. Stop them before they get to life support.”',
            hint: 'Choose a side of the big rock early. Breakbulk presents a wide target when its rails swing into line.' }
    ],
    3: [
        { id: 'dew', title: 'Dew on the Glass', kind: 'convoy', risk: 1, field: 'locks', approach: 'pincer',
            pilot: ['vane', 'kite'], admiral: ['vane', 'kite', 'mote', 'glint'],
            story: 'Courier • “Weather Vane wants the vault. I hope they like old tax returns. They’re still not getting it.”',
            hint: 'Weather Vane drains shields. Turn across its approach before it has a clear line to the courier.' },
        { id: 'parallax', title: 'Parallax', kind: 'control', risk: 1, field: 'fan', seconds: 15, approach: 'wheel',
            pilot: ['foil', 'mote'], admiral: ['foil', 'mote', 'vane', 'glint'],
            story: 'Tower • “Two beacons are broadcasting the same landing code. Get control of the real one before somebody lands on me.”',
            hint: 'Foil takes the ring. Let Glass Moth circle outside while you work on the ship that stops your clock.' },
        { id: 'sunglint', title: 'Sun Dogs', kind: 'hunt', risk: 2, field: 'split', approach: 'pincer',
            pilot: ['gleam', 'kite'], admiral: ['gleam', 'kite', 'glint', 'foil'],
            story: 'Lookout • “See that glint by the rock? That’s a lance charging. I’d like to be somewhere else when it fires.”',
            hint: 'Afterimage needs a steady line to charge its lances. Keep the rock between you and that crescent.' },
        { id: 'lantern', title: 'The Lantern Fleet', kind: 'raid', risk: 2, field: 'nave', approach: 'screen',
            pilot: ['ark', 'foil'], admiral: ['ark', 'foil', 'glint', 'mote'], withdrawal: { pilot: 65, admiral: 55 },
            story: 'Deck chief • “That’s Lantern Ark. We trained half those pilots. Make the carrier turn back and they’ll go home.”',
            hint: 'Lantern Ark launches fighters. Slip past Foil and hit the rim of the carrier before more craft launch.' }
    ],
    4: [
        { id: 'sundial', title: 'The Broken Sundial', kind: 'hunt', risk: 1, field: 'elbow', approach: 'broadside',
            pilot: ['halo', 'mote'], admiral: ['halo', 'mote', 'kite', 'glint'],
            story: 'Navigator • “Halo’s covering the only safe approach to the dock. I can get us in if you clear the patrol.”',
            hint: 'Halo fires shards from its sides. Aim at a section of rim and move away from the turning bank.' },
        { id: 'silvering', title: 'Behind the Silver', kind: 'raid', risk: 1, field: 'cairn', approach: 'wheel',
            pilot: ['vane', 'glint'], admiral: ['vane', 'glint', 'kite', 'mote'], withdrawal: { pilot: 55, admiral: 50 },
            story: 'Survey boat • “Weather Vane’s jamming the divers’ radios. Get that thing off the air and I can guide them up.”',
            hint: 'Weather Vane has a jammer and no shield. Cut across the crescent’s orbit and hit its thin hull.' },
        { id: 'mourners', title: 'Wake of Lanterns', kind: 'convoy', risk: 2, field: 'towpath', approach: 'strike',
            pilot: ['kiln', 'ark'], admiral: ['kiln', 'split', 'ark', 'foil'],
            story: 'Courier • “The vault’s carrying a pilot’s ashes home. Someone sent an entire fighter escort to stop us.”',
            hint: 'Head off Kiln’s bombing pass. Stay within reach of the courier when Lantern Ark launches fighters.' },
        { id: 'oculus', title: 'The Empty Pupil', kind: 'control', risk: 2, field: 'throat', seconds: 17, approach: 'redoubt',
            pilot: ['iris', 'gleam'], admiral: ['iris', 'gleam', 'halo', 'vane'],
            story: 'Tower • “Iris just parked over the beacon. If you can shift that ring, I can talk the freighters in.”',
            hint: 'Iris holds the ring under lance cover. Move across the beam line as you close on the hollow hull.' }
    ],
    6: [
        { id: 'taste', title: 'A Taste of Iron', kind: 'control', risk: 1, field: 'throat', seconds: 16, approach: 'wheel',
            pilot: ['scale', 'foil'], admiral: ['scale', 'foil', 'tooth', 'husk'],
            story: 'Medic • “We’ve got a distress call but no position. Take back the listening post so I can trace it.”',
            hint: 'Scaleback contests the ring. Keep firing into the same side of its shell while Foil circles.' },
        { id: 'molt', title: 'Soft Cargo', kind: 'convoy', risk: 1, field: 'vertebrae', approach: 'pincer',
            pilot: ['tooth', 'husk'], admiral: ['tooth', 'husk', 'echo', 'bell'],
            story: 'Courier • “The lab wants this skin intact. The thing that shed it seems to want it back.”',
            hint: 'Separate Milk Tooth from Cast Skin. Its tender needs to get close to patch the wounded hunter.' },
        { id: 'bramble', title: 'The Bramble', kind: 'hunt', risk: 2, field: 'split', approach: 'stalk',
            pilot: ['thorn', 'echo'], admiral: ['thorn', 'echo', 'scale', 'husk'],
            story: 'Lookout • “Briar grew back the bit I shot off yesterday. Let’s finish the job while we’ve got a clear shot.”',
            hint: 'Briar can pull away to mend. Pursue it around the central rock before it grows back lost tissue.' },
        { id: 'skin', title: 'A Second Skin', kind: 'raid', risk: 2, field: 'nave', approach: 'screen',
            pilot: ['husk', 'scale'], admiral: ['husk', 'scale', 'gnath', 'thorn'],
            story: 'Medic • “That crescent’s stitching the hunters back together. Take out Cast Skin and we can get clear.”',
            hint: 'Scaleback screens the repair tender. Get around it to reach Cast Skin, the unshielded crescent.' }
    ],
    7: [
        { id: 'hunger', title: 'An Empty Stomach', kind: 'hunt', risk: 2, field: 'cairn', approach: 'stalk',
            pilot: ['scale', 'thorn'], admiral: ['scale', 'thorn', 'echo', 'tooth'],
            story: 'Survey team • “The stone’s big enough to hide us. Unfortunately, it’s also big enough to hide them.”',
            hint: 'Watch both edges of the central stone. Scaleback seeks a flank while Briar can retreat to heal.' },
        { id: 'lull', title: 'Lull Between Beats', kind: 'survive', risk: 2, field: 'throat', seconds: 45, approach: 'pincer',
            pilot: ['echo', 'thorn'], admiral: ['echo', 'thorn', 'scale', 'gnath', 'bell'],
            story: 'Lastlight • “I can get the drive going if someone keeps the spores off the intake. Volunteers?”',
            hint: 'The hunters split across the channel. Protect Lastlight’s core from spores while Echo drains shields.' },
        { id: 'migration', title: 'Against the Flow', kind: 'convoy', risk: 3, field: 'vertebrae', approach: 'pincer',
            pilot: ['gnath', 'scale', 'husk'], admiral: ['gnath', 'scale', 'husk', 'thorn', 'echo'],
            story: 'Courier • “Rend’s coming straight at us. I’m holding course. Please tell me you’ve got a better plan.”',
            hint: 'Intercept Rend before it reaches the vault. Watch for shards coming across the lane from Scaleback.' },
        { id: 'choirmaster', title: 'Missing Downbeat', kind: 'raid', risk: 3, field: 'elbow', approach: 'stalk',
            pilot: ['thorn', 'gnath', 'foil'], admiral: ['thorn', 'gnath', 'foil', 'scale', 'husk'], withdrawal: { pilot: 50, admiral: 45 },
            story: 'Lookout • “Briar’s guiding the pack. Make it break off and I can sneak the rescue boats through.”',
            hint: 'Keep after Briar when it breaks away to mend. Turn wide enough to stay clear of Rend’s claws.' }
    ]
};
// A fifth alternative per lane. The two exits in a relay raid share one
// battlefield. Reaching the hardware never requires killing its defenders.
exports.radioSites = {
    0: [
        { id: 'backpay', title: 'Overtime', kind: 'convoy', risk: 1, field: 'freight', approach: 'tail',
            pilot: ['nail'], admiral: ['nail', 'rivet', 'skiff'],
            story: 'Courier dispatch • “We’ve got the yard payroll. The foreman’s chasing us. Yes, he’s on the payroll.”',
            hint: 'Nail starts behind the courier. Turn back to intercept it, then clear the center lane.' },
        { id: 'switchboard', title: 'Patch Me Through', kind: 'raid', risk: 2, field: 'switch', approach: 'bypass',
            pilot: ['buoy', 'ember'], admiral: ['buoy', 'ember', 'rust', 'rivet'],
            story: 'Dispatch • “Watchfire cut our line to the rescue tugs. Get me a signal and I’ll bring them in.”',
            hint: 'Take down Watchfire or run past its guards to the transmitter east of them. One powered ship can make the call.' }
    ],
    1: [
        { id: 'scales', title: 'False Weight', kind: 'control', risk: 1, field: 'apron', approach: 'offset', seconds: 13,
            pilot: ['skiff'], admiral: ['skiff', 'rake', 'buoy'],
            story: 'Dock clerk • “They billed me for hauling a moon. I fly a tug. Get me on that scale so I can prove it.”',
            hint: 'The ring sits off the main lane. Follow its marker and stop inside before Red Skiff closes.' },
        { id: 'drydock', title: 'No Fly Zone', kind: 'survive', risk: 2, field: 'locks', approach: 'deck', seconds: 35,
            pilot: ['skiff', 'cradle'], admiral: ['skiff', 'cradle', 'rivet', 'rust'],
            story: 'Lastlight • “Someone’s landing bombers on my roof. I’d like to register a complaint. Loudly.”',
            hint: 'Red Skiff is after Lastlight. Break the bomber carrier Cradle if you can, or catch each bomber on its approach.' }
    ],
    3: [
        { id: 'telescope', title: 'Watch Your Six', kind: 'survive', risk: 1, field: 'freight', approach: 'tail', seconds: 34,
            pilot: ['mote', 'foil'], admiral: ['mote', 'foil', 'kite', 'glint'],
            story: 'Lastlight • “We’ve got the telescope pointed at the raiders. Uh, can we borrow a rearview mirror?”',
            hint: 'Glass Moth starts behind Lastlight. Turn back to stop its missiles while Foil closes from the east.' },
        { id: 'airmail', title: 'Special Delivery', kind: 'raid', risk: 2, field: 'switch', approach: 'bypass',
            pilot: ['cradle', 'kite'], admiral: ['cradle', 'kite', 'vane', 'glint'],
            story: 'Courier • “Cradle’s jamming our distress call. Their pilots keep offering to deliver it by hand.”',
            hint: 'Hit Cradle’s flight deck or run for the transmitter beyond it. Bombers need to get close to hit you.' }
    ],
    4: [
        { id: 'tickets', title: 'Group Discount', kind: 'hunt', risk: 1, field: 'fan', approach: 'reserve',
            pilot: ['ark', 'nail', 'rivet'], admiral: ['ark', 'nail', 'rivet', 'kite'],
            story: 'Dispatcher • “They charge a toll for every ship. I’m disputing the bit where my lifeboat counts.”',
            hint: 'Lantern Ark hangs back. You can break the patrol by picking off the smaller ships. Launched fighters don’t count.' },
        { id: 'tower', title: 'Clear to Land', kind: 'control', risk: 2, field: 'apron', approach: 'offset', seconds: 16,
            pilot: ['foil', 'ark'], admiral: ['foil', 'ark', 'mote', 'gleam'],
            story: 'Tower • “We’ve got six shuttles waiting to land. Somebody kindly explain to Foil what a queue is.”',
            hint: 'Drive Foil off the ring. Lantern Ark can send fighters to contest it, so keep an eye on the rim.' }
    ],
    6: [
        { id: 'dental', title: 'Open Wide', kind: 'control', risk: 1, field: 'apron', approach: 'offset', seconds: 16,
            pilot: ['bell', 'tooth'], admiral: ['bell', 'tooth', 'husk', 'echo'],
            story: 'Survey team • “Our probe is stuck between two teeth. Get control of the relay. We can wiggle it loose.”',
            hint: 'Bone Bell guards the ring off the centerline. Keep Milk Tooth at a distance while you contest it.' },
        { id: 'tag', title: 'Catch and Release', kind: 'raid', risk: 2, field: 'switch', approach: 'bypass',
            pilot: ['scale', 'tooth'], admiral: ['scale', 'tooth', 'echo', 'husk'],
            story: 'Field vet • “Scaleback swallowed our tracking tag. Link to the transmitter and I can get a fix from here.”',
            hint: 'One powered hull at the transmitter gets the signal. If the gap closes, disable Scaleback instead.' }
    ],
    7: [
        { id: 'runt', title: 'Pick Your Fights', kind: 'hunt', risk: 2, field: 'cauldron', approach: 'reserve',
            pilot: ['gnath', 'mote', 'bell'], admiral: ['gnath', 'mote', 'bell', 'scale', 'husk'],
            story: 'Lookout • “I count one set of teeth and an awful lot of ammunition. Can we start with the ammunition?”',
            hint: 'The hunters break if you disable the escorts. Leave Rend behind the rock and take out the ranged ships.' },
        { id: 'contraband', title: 'Nothing to Declare', kind: 'convoy', risk: 3, field: 'freight', approach: 'tail',
            pilot: ['echo', 'cradle', 'tooth'], admiral: ['echo', 'cradle', 'tooth', 'thorn', 'foil'],
            story: 'Courier • “Customs asked if we’re carrying live cargo. Before I could say no, the cargo answered.”',
            hint: 'Echo drains shields from behind. Cradle sends bombers from ahead. Stay near the courier and turn to meet each pass.' }
    ]
};
