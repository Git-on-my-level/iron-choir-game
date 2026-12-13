"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasStory = void 0;
exports.storyAt = storyAt;
exports.storyChoices = storyChoices;
exports.storyOpportunity = storyOpportunity;
/** Post-battle encounters. The chart can show the stakes before launch, but
 * only surviving ships qualify for the extra choices after a crossing. */
const content_1 = require("./content");
const math_1 = require("./math");
const voyage_fits_1 = require("./voyage-fits");
const equipment = {
    'an escort': (_, i) => i > 0,
    'a flight deck': (b) => b.utility === 'carrier',
    'fighters': (b) => b.utility === 'carrier' && (0, content_1.deckLoadout)(b).interceptors > 0,
    'bombers': (b) => b.utility === 'carrier' && (0, content_1.deckLoadout)(b).bombers > 0,
    'a plasma or ion battery': (b) => b.weapon === 'plasma' || b.weapon === 'ion',
    'a pulse plant': (b) => b.reactorType === 'pulse',
    'shields': (b) => b.defense === 'shield',
    'a beam or lance battery': (b) => b.weapon === 'beam' || b.weapon === 'lance',
    'a repair bay': (b) => !content_1.HULLS[b.hull].anatomy && (b.utility === 'repair' || b.utility === 'ballast' || b.utility === 'nanoforge' || !!b.mods?.includes('mender')),
    'point defense': (b) => b.defense === 'pd' || b.defense === 'flak' || !!b.mods?.includes('screen'),
    'a tuned radio': (b) => b.utility === 'relay' || b.utility === 'lookout' || !!b.mods?.includes('relay'),
    'fast drives': (b) => b.engine >= 1.8 || !!b.mods?.includes('vector'),
    'extra plating': (b) => (b.armorLayers ?? 1) >= 2 || !!b.mods?.includes('plating')
};
const option = (id, label, outcome, deal) => ({ id, label, outcome, deal });
// Positions and option IDs form part of the voyage journal. Keep the order stable.
const wake = [
    { id: 'chain', name: 'A tug in trouble', teaser: 'Risk armor for a bigger payout',
        story: '“Cut me loose!” A wreck is dragging Jo’s tug into the red dust. “Take the chain. Mind the end that’s biting.”',
        options: [
            option('loose', 'Collect the loose links', 'Jo slips free. There are tooth marks in solid steel.', { scrap: 1 }),
            option('tow', 'Pull the whole chain aboard', 'The anchor tears up your bow. Jo whistles. “That’ll fetch a price.”', { wear: 18, scrap: 3 }),
            option('cut', 'Cut the chain with your battery', '“Nice cut.” Jo splits the haul and shows you her private stock.', { needs: 'a beam or lance battery', scrap: 2, redraw: true })
        ] },
    { id: 'ferry', name: 'Last ferry home', teaser: 'Take scrap or cut fitting costs',
        story: '“My ferry’s dead and these welders want to get home.” Sal shows you a packed waiting room. “Their kids are stuck across the bay.”',
        options: [
            option('fare', 'Take the welders home for a fare', 'They scrape together the fare. One leaves you a still-warm lunch.', { scrap: 1 }),
            option('hire', 'Trade the ride for a fitting', 'Sal calls the yard. “Give them my rate. The real one, Vic.”', { discount: true }),
            option('picket', 'Send an escort for the kids', 'Families reunited, the welders stay late to patch your ships and sort parts.', { needs: 'an escort', all: 20, redraw: true })
        ] },
    { id: 'sun', name: 'A reactor for sale', teaser: 'Buy a reactor plan or sell the mold',
        story: '“I’m closing up,” says Inez at the last working foundry. “That reactor mold is worth money. The design is worth more.”',
        options: [
            option('sell', 'Sell the mold to a rival', '“He’s wanted that for years. Wait till he sees the power bill.”', { scrap: 1 }),
            option('study', 'Buy Inez’s reactor plans', 'She circles a tiny part. “That one took me six years. Enjoy.”', { scrap: -1, learn: 'furnace' }),
            option('shield', 'Shield her crew for one last pour', 'The crew patches your worst dents and lets you check the back shelves.', { needs: 'shields', mend: 45, redraw: true })
        ] },
    { id: 'knots', name: 'Nine years of mail', teaser: 'Free redraw or armor repairs',
        story: '“Help!” Mail clerk Kit is buried in parcels. “Nine years of lost mail just turned up. I can pay in parts or get you a deal at the yard.”',
        options: [
            option('sort', 'Sort parcels for a yard discount', 'Kit gets you a fresh pick of parts and a cheap second job. “I owe you one.”', { redraw: true, discount: true }),
            option('return', 'Return the mail for repairs', 'Kit’s mechanics patch your worst dents. The spare metal is yours.', { mend: 40, scrap: 1 }),
            option('fly', 'Fly deliveries with your wing', 'The outposts pay in scrap and patch your ships. One letter is signed by you.', { needs: 'a flight deck', scrap: 2, all: 12 })
        ] },
    { id: 'tide', name: 'Cargo spill', teaser: 'Risk armor for scrap or get repairs',
        story: '“Ten tons of bolts just spilled out of my barge,” says Mel. “They’re headed for the dock. Anyone who helps gets paid.”',
        options: [
            option('brace', 'Block the bolts with your bow', 'Mel hands over scrap and a yard pass. “Sorry about the dimples.”', { wear: 12, scrap: 2, discount: true }),
            option('call', 'Warn the dock and call for help', 'The dock clears in time. A repair crew brings plates and spare parts.', { mend: 25, redraw: true }),
            option('screen', 'Clear the bolts with point defense', '“Every bolt accounted for,” Mel reports. “In much smaller pieces.”', { needs: 'point defense', scrap: 2 })
        ] },
    { id: 'rent', name: 'The last hotel', teaser: 'Buy repairs or sell the sign',
        story: '“Can you get this sign down?” asks the hotel owner. “It keeps flashing VACANCY. The last guest checked out nine years ago.”',
        options: [
            option('strip', 'Take down the sign and sell it', 'A collector buys the sign. On the way out it flashes WELCOME BACK.', { scrap: 1 }),
            option('rest', 'Rent the hotel’s repair dock', '“Breakfast is extra.” Her crew throws in a discount on your second job.', { scrap: -1, all: 38, discount: true }),
            option('fix', 'Fix the sign for yard credit', 'The owner calls her brother at the yard. He saves you a spot on both shifts.', { needs: 'a repair bay', redraw: true, discount: true })
        ] },
    { id: 'freight', name: 'Runaway freight', teaser: 'Siege blueprint or cheaper fitting',
        story: '“A runaway car’s headed for my yard.” Vic pulls up its cargo list. “Save the load and I’ll pay. Or take a copy of those siege plans.”',
        options: [
            option('trace', 'Download the siege plans', 'Vic sends the plans. A note in the margin reads TESTED TOMORROW.', { learn: 'sabot' }),
            option('yard', 'Tow the car back for a reward', '“One car, no dents.” Vic pays in scrap and gives you the staff rate.', { discount: true, scrap: 1 }),
            option('chase', 'Race ahead and switch the track', 'The car rolls safely into storage. Vic opens the bonus locker.', { needs: 'fast drives', scrap: 2, redraw: true })
        ] },
    { id: 'census', name: 'Missing crews', teaser: 'Pay for repairs or claim a bounty',
        story: '“Can you help me check this missing-ship list?” Dispatcher Noor sounds tired. “Three just called in. I was at all three funerals.”',
        options: [
            option('claim', 'Check the names for a fee', 'Only one name is missing from the list now. Yours.', { scrap: 1 }),
            option('fund', 'Hire Noor’s repair tender', 'The crew patches your worst damage and points out a second parts bin.', { scrap: -1, mend: 60, redraw: true }),
            option('relay', 'Radio the missing ships', 'All three answer. Noor pays double and books you a cheap fitting.', { needs: 'a tuned radio', scrap: 2, discount: true })
        ] }
];
const glass = [
    { id: 'twin', name: 'Your ship, twice', teaser: 'Risk armor for a cheaper fitting',
        story: 'A copy of your ship drifts alongside. “My engines quit,” says a voice that sounds just like yours. “Can we swap tools or dock?”',
        options: [
            option('tools', 'Swap tools through the airlock', 'Both crews patch up. Your spare keys work on both ships.', { redraw: true, mend: 20 }),
            option('hatch', 'Cut a docking hatch in your hull', 'Your double pays for the trouble. Both captains sign the same work order.', { wear: 10, discount: true, scrap: 2 }),
            option('bridge', 'Use an escort as a bridge', 'Both crews share repairs and spare metal. Your double waves a second early.', { needs: 'an escort', all: 28, scrap: 1 })
        ] },
    { id: 'comet', name: 'Pilot on ice', teaser: 'Bomber plan or fleet repairs',
        story: '“You found me!” A pilot in a frozen bomber blinks at the date. “I’ve got flight plans and a load of repair foam. Get me off this comet.”',
        options: [
            option('melt', 'Free the pilot for bomber plans', 'She sends the plans. “Tell my squadron I’m only nine years late.”', { learn: 'bombers' }),
            option('mine', 'Tow her out for repair foam', 'The foam seals your dents. You sell the empty tanks.', { all: 25, scrap: 1 }),
            option('nest', 'Land her bomber on your deck', 'The pilot steps out and hands over her cargo. “Where’s the coffee?”', { needs: 'a flight deck', scrap: 3 })
        ] },
    { id: 'orchard', name: 'The glass greenhouse', teaser: 'Buy repairs or take a free redraw',
        story: '“The heaters died. We’ll lose the crop by morning.” Farmer Rui points to an old glass dome. “Help us move, or buy enough repairs to pay for power.”',
        options: [
            option('spring', 'Move the crop for a yard favor', 'Rui calls the yard. “Give them a good deal. They saved the tomatoes.”', { discount: true, redraw: true }),
            option('summer', 'Pay the farmers to repair every ship', 'The heaters kick on. A vine taps a thank-you against the glass.', { scrap: -1, all: 50 }),
            option('winter', 'Break the dome for quick salvage', 'Glass slashes your bow. The farmers get the crop out and give you the frame.', { wear: 20, scrap: 3 })
        ] },
    { id: 'paper', name: 'Double payment', teaser: 'Take scrap or a yard discount',
        story: '“You’ve been paid twice,” says a bank clerk. “Once today, once next week. Cash out now or take credit while I sort this out.”',
        options: [
            option('cash', 'Take today’s pay in scrap', 'The clerk stamps your slip. Next week’s copy already has your thumbprint.', { scrap: 1 }),
            option('credit', 'Take shipyard credit', '“Good choice. Their accounts only run a day ahead.”', { discount: true, redraw: true }),
            option('back', 'Verify both payments by radio', 'Your future self confirms the bonus. “Spend it while you can.”', { needs: 'a tuned radio', scrap: 3 })
        ] },
    { id: 'wells', name: 'A flooded scrapyard', teaser: 'Risk armor for scrap or get repairs',
        story: '“My crane’s stuck,” says diver Paz. “There’s a pile of scrap below the ice. You can dive for it or take the repair kit up here.”',
        options: [
            option('bucket', 'Take the repair kit and spare parts', 'Paz shows you what fits. There’s still a wet glove inside the kit.', { mend: 50, redraw: true }),
            option('dive', 'Dive through the ice for scrap', 'You scrape the hull coming up. Paz weighs your haul. “Worth it?”', { wear: 22, scrap: 3 }),
            option('rig', 'Fix the crane for a share', '“First lift’s yours.” Paz throws in a discount at the yard.', { needs: 'a repair bay', scrap: 2, discount: true })
        ] },
    { id: 'atlas', name: 'Who sank the fleet?', teaser: 'Siege plans or fleet repairs',
        story: '“I need a second opinion.” An inspector shows you a wreck full of holes. “The shots came from inside. Can you help document this?”',
        options: [
            option('pierce', 'Study the hits for siege plans', 'She shares her files and parts list. The firing ship had your call sign.', { learn: 'sabot', redraw: true }),
            option('press', 'Trade scans for armor repairs', 'Your scans confirm it. The inspector sends a repair crew and spare metal.', { all: 32, scrap: 1 }),
            option('etch', 'Cut out a sample for the lab', 'The lab pays and offers a cheap fitting. The sample is still warm.', { needs: 'a beam or lance battery', scrap: 2, discount: true })
        ] },
    { id: 'rain', name: 'Glass storm', teaser: 'Risk armor for valuable glass',
        story: 'A glassblower calls from a cracked dome. “My whole batch just blew into space. I’ll pay for anything you catch. Watch the sharp bits.”',
        options: [
            option('release', 'Guide the crew to safety for credit', 'The crew gets out. The foreman gives you his pick of jobs at the yard.', { discount: true, redraw: true }),
            option('catch', 'Catch the glass against your hull', 'Your plates take a beating. “Beautiful catch,” she says, counting out scrap.', { wear: 15, scrap: 3 }),
            option('wrap', 'Catch the glass in your shield', 'She buys the intact pieces and fills your dents with the leftovers.', { needs: 'shields', scrap: 2, mend: 15 })
        ] },
    { id: 'skater', name: 'Race across the ice', teaser: 'Collect scrap or buy full repairs',
        story: '“Beat my time and the purse is yours.” Champion Jo grins from a battered racer. “Or work the finish line. Our judge just bet on me.”',
        options: [
            option('judge', 'Judge the race for a fee', 'You call a photo finish. Both racers have the same face.', { scrap: 1, redraw: true }),
            option('buy', 'Buy a full repair for one ship', 'Jo’s mechanic fixes the worst hull and books you a cheap second fitting.', { scrap: -1, mend: 60, discount: true }),
            option('race', 'Race Jo for the prize', 'You win by a nose. “Best two out of three?” Jo asks, already turning.', { needs: 'fast drives', scrap: 3 })
        ] }
];
const throat = [
    { id: 'lung', name: 'Something on the hull', teaser: 'Repair a ship or sell the skin',
        story: '“Hold still,” says dock medic Ren. “That thing on your hull is alive. It seals leaks. The ferry captain wants to buy it.”',
        options: [
            option('patch', 'Let it seal the worst hull', 'The leaks close. Ren offers more supplies. “Call me if it starts talking.”', { mend: 60, redraw: true }),
            option('sell', 'Sell it to the ferry captain', 'He pays up. “It likes music,” he says. “I’ve had one before.”', { scrap: 2 }),
            option('listen', 'Listen for its radio signal', 'A rescue crew answers from inside the skin. They remember your ship.', { needs: 'a tuned radio', discount: true, all: 25 })
        ] },
    { id: 'nest', name: 'Empty hangar', teaser: 'Take a bomber plan or fund repairs',
        story: '“No pilots, no planes, and the landing lights keep coming on.” Deck chief Osa needs someone to check an abandoned hangar.',
        options: [
            option('pattern', 'Search the office for bomber plans', 'Osa lets you keep the plans and the contents of the petty cash tin.', { learn: 'bombers', scrap: 1 }),
            option('mend', 'Pay Osa to restart the repair line', 'The machines patch your ships. One asks after a pilot dead for nine years.', { scrap: -1, all: 45, discount: true }),
            option('land', 'Send a wing to test the landing lights', 'A hidden freight lift opens. Osa pays you from the recovered cargo.', { needs: 'a flight deck', scrap: 3 })
        ] },
    { id: 'ivory', name: 'A dock with teeth', teaser: 'Risk armor for scrap and a discount',
        story: '“The dock’s growing teeth,” says the foreman. “We can wait for it to open, or I’ll pay you to hold it while the crew gets out.”',
        options: [
            option('wait', 'Wait and help the crew unload', 'Everyone gets out. The crew shares scrap and gives you first pick of parts.', { redraw: true, scrap: 1 }),
            option('wedge', 'Wedge the door open with your bow', 'The teeth leave deep grooves. The foreman pays up and cuts your yard bill.', { wear: 20, discount: true, scrap: 2 }),
            option('lean', 'Brace the teeth with extra plating', 'The crew slips past, patches your worst dents and books a cheap fitting.', { needs: 'extra plating', mend: 45, discount: true })
        ] },
    { id: 'choirbank', name: 'One minute of silence', teaser: 'Take scrap or a cheaper fitting',
        story: '“Kill your engines for one minute,” asks sound tech Ada. “We hear people calling from inside the rock. I need a clean recording.”',
        options: [
            option('quiet', 'Record the voices for cash', 'Ada pays and plays it back. You hear yourself asking her to stop.', { scrap: 2 }),
            option('hands', 'Trade a recording for yard credit', 'Ada sends a work order. “My brother runs the yard. Tell him I’m still here.”', { discount: true, redraw: true }),
            option('split', 'Post an escort while Ada listens', 'The voices give coordinates for a repair dock. Ada splits the find with you.', { needs: 'an escort', all: 34, scrap: 1 })
        ] },
    { id: 'drummer', name: 'A second heartbeat', teaser: 'Reactor blueprint or scrap',
        story: '“Your engine has two heartbeats,” says engineer Len. “One’s coming from that thing curled around it. Want a scan, or should I peel it off?”',
        options: [
            option('trace', 'Scan it for a reactor design', 'Len patches the access panel. The scan matches a lost reactor prototype.', { learn: 'furnace', mend: 30 }),
            option('harvest', 'Sell the metal shell', 'The shell comes off clean. Inside, someone has written your launch date.', { scrap: 2 }),
            option('sync', 'Use the repair bay to separate it', 'Len saves the creature. His grateful crew patches your ships at the yard.', { needs: 'a repair bay', all: 40, discount: true })
        ] },
    { id: 'pollen', name: 'Lost repair drones', teaser: 'Take scrap or guide repair drones',
        story: '“Those dots are my repair drones,” says mechanic Sol. “They’ve spent nine years trying to fix a ship that isn’t there. Can you bring them back?”',
        options: [
            option('guide', 'Guide the drones to your ships', 'They patch your ships and bring parts. One keeps trying to fix empty space.', { all: 24, redraw: true }),
            option('sweep', 'Collect the broken drones for scrap', 'Sol buys the dead units. Each one recorded a different last message.', { scrap: 2 }),
            option('escort', 'Send your wing to lead them home', 'The drones follow in formation. Sol pays a recovery fee and calls the yard.', { needs: 'a flight deck', discount: true, scrap: 2 })
        ] },
    { id: 'string', name: 'Cable across the channel', teaser: 'Risk armor for a fitting discount',
        story: '“Stop! There’s a cable across your path.” A rigger waves from a skiff. “We’re hauling a wreck up. Something down there keeps hauling back.”',
        options: [
            option('pluck', 'Push through and tow the wreck', 'The cable scores your bow. The rigger pays in scrap and yard credit.', { wear: 15, scrap: 2, discount: true }),
            option('slack', 'Help reel in the cable safely', 'The rigger patches your worst damage. The far end of the cable is chewed.', { mend: 45, scrap: 1 }),
            option('plucklight', 'Cut the cable with your battery', 'The skiff springs free. The rigger pays the rescue bonus with shaking hands.', { needs: 'a beam or lance battery', scrap: 3 })
        ] },
    { id: 'shore', name: 'The last dry dock', teaser: 'Buy fleet repairs or take scrap',
        story: '“Last stop before the big one,” says a dockhand. “You can buy repairs or help us salvage. Keep an eye on those rocks falling off the ceiling.”',
        options: [
            option('raid', 'Salvage the abandoned berths', 'You find spare metal and six fresh cups of tea. No crew.', { scrap: 2 }),
            option('open', 'Buy a full overhaul for every ship', '“That should get you home.” He looks away. “If home’s still there.”', { scrap: -1, all: 60, redraw: true }),
            option('catch', 'Intercept the falling rocks', 'You save the dock. The crew chips in for scrap and a deal on parts.', { needs: 'point defense', discount: true, redraw: true, scrap: 1 })
        ] }
];
// Additional jobs for the second edition. Each sector has a different problem.
const rescues = [
    { id: 'lifeboat', name: 'Lifeboat race', teaser: 'Risk armor or tow the boats to safety',
        story: '“They’re racing again!” A flight instructor tracks two lifeboats heading for a wreck. “I said practice docking. At walking speed.”',
        options: [
            option('tow', 'Tow them back for a fee', 'Both cadets ask who won. The instructor puts them on cleaning duty.', { scrap: 1 }),
            option('stop', 'Catch both boats against your bow', 'The boats bounce off. The school covers the damage and offers a yard deal.', { wear: 14, scrap: 2, discount: true }),
            option('chase', 'Send fighters to guide them in', 'Your pilots lead a perfect landing. The school pays a bonus in parts.', { needs: 'fighters', scrap: 2, redraw: true })
        ] },
    { id: 'coldstore', name: 'Save the ice cream', teaser: 'Haul cargo or buy fleet repairs',
        story: '“A rescue ship took our generator.” Grocer Mae shows you a freezer full of ice cream. “Half this station’s wages are in there.”',
        options: [
            option('haul', 'Move the stock for a yard pass', 'Mae sends you to the head of the repair queue. The crew votes for mint.', { discount: true, redraw: true }),
            option('rent', 'Pay for repairs to fund a generator', 'Mae buys a generator. Her brothers patch your ships and pack you a pint.', { scrap: -1, all: 42 }),
            option('power', 'Run the freezer off your pulse plant', 'Mae pays for every crate you save. One tub is labeled FOR YOUR RETURN.', { needs: 'a pulse plant', scrap: 3 })
        ] },
    { id: 'cargo', name: 'The stolen ambulance', teaser: 'Keep the bounty or claim repairs',
        story: '“My ambulance is on that scrap barge.” Dr. Lin holds up the keys. “I’ve got patients waiting. The thief even took the little siren.”',
        options: [
            option('report', 'Report the barge for a bounty', 'The patrol finds the ambulance. The thief is asleep on the stretcher.', { scrap: 2 }),
            option('swap', 'Trade your towing fee for repairs', 'The doctor gets her ambulance. Her driver repairs your worst hull.', { mend: 55, redraw: true }),
            option('block', 'Send an escort to block the exit', 'The thief gives up. “Fine. Can I at least keep the siren?”', { needs: 'an escort', scrap: 1, all: 18, discount: true })
        ] },
    { id: 'freelunch', name: 'Lunch break lockdown', teaser: 'Get parts or break in for a bonus',
        story: '“The lock thinks we’re all dead,” says a miner trapped in the canteen. “We’ve been eating soup for six days. Please hurry.”',
        options: [
            option('codes', 'Call the yard for an override', 'The door opens. A grateful miner gives you parts and a look at the stockroom.', { scrap: 1, redraw: true }),
            option('ram', 'Force the service door with your bow', 'The door buckles. “I’ll pay double if you take the soup too.”', { wear: 16, scrap: 3 }),
            option('disable', 'Drain the lock’s shield', 'The miners escape through the service door and share their repair supplies.', { needs: 'a plasma or ion battery', all: 25, scrap: 1 })
        ] }
];
const experiments = [
    { id: 'shadow', name: 'A shadow on the scanner', teaser: 'Sell a scan or risk armor for plans',
        story: '“That’s my missing survey plane.” Researcher Bo points at a blank screen. “It only shows up when something flies through it.”',
        options: [
            option('data', 'Sell Bo your flight data', 'He spots a tiny shadow in your scan. “There you are, you little pest.”', { scrap: 1, redraw: true }),
            option('probe', 'Fly through for a copy of the plans', 'The hidden plane clips your bow. Bo shares the plans and covers a yard job.', { wear: 10, learn: 'bombers', discount: true }),
            option('spot', 'Send fighters to map its position', 'The pilots find the plane upside down. Bo pays a finder’s fee.', { needs: 'fighters', scrap: 3 })
        ] },
    { id: 'twins', name: 'Which sister called?', teaser: 'Take scrap or buy a full overhaul',
        story: '“My sister’s trapped in the lab,” says June. A second call comes in. Same face. “I’m her sister. Don’t let her back in.”',
        options: [
            option('wait', 'Take both calls to station security', 'The guard pays you for the recordings. “We only hired one of them.”', { scrap: 2 }),
            option('lock', 'Hire a repair crew to open both labs', 'You get a full overhaul while the crew works. Both labs are empty.', { scrap: -2, all: 60, discount: true }),
            option('trace', 'Trace both calls on your radio', 'One came from inside your radio. Security sends parts and books a fitting.', { needs: 'a tuned radio', scrap: 1, redraw: true, discount: true })
        ] },
    { id: 'clock', name: 'Time trial', teaser: 'Test a drive for scrap or get a refit deal',
        story: '“This engine gets you there a minute early,” says an inventor. His assistant shakes her head. “Last time we arrived in pieces.”',
        options: [
            option('bench', 'Run a bench test for yard credit', 'The engine passes. The assistant sends you a discount and a new parts list.', { discount: true, redraw: true }),
            option('run', 'Test it on your own hull', 'You return with fewer plates and a hefty test fee. Both clocks say noon.', { wear: 24, scrap: 3, redraw: true }),
            option('pace', 'Pace the test ship with fast drives', 'You catch the loose engine before it hits the dock. The assistant tips well.', { needs: 'fast drives', scrap: 2, mend: 28 })
        ] },
    { id: 'core', name: 'The power bill', teaser: 'Buy a reactor plan or recover scrap',
        story: '“Someone’s stealing our power.” A technician points to a glowing cable. “It goes straight through the glass to a lab we closed years ago.”',
        options: [
            option('salvage', 'Recover the abandoned cable', 'The technician pays for the copper. The far end is plugged into a kettle.', { scrap: 2 }),
            option('download', 'Pay to recover the lab’s research', 'You get reactor plans and the last lab report. “It noticed us.”', { scrap: -1, learn: 'furnace', mend: 35 }),
            option('isolate', 'Shield the crew while they disconnect it', 'The crew shares the scrap and patches your ships. The kettle keeps boiling.', { needs: 'shields', all: 16, scrap: 1, redraw: true })
        ] }
];
const homeCalls = [
    { id: 'blackout', name: 'Blackout at Gate Nine', teaser: 'Risk armor to earn emergency pay',
        story: '“The lights went out and the exit moved.” A convoy guide sounds close to tears. “I can pay you to lead us out. Just pick a door.”',
        options: [
            option('songs', 'Guide them by radio for a fee', 'Everyone gets out. One more ship calls to say thanks than went in.', { scrap: 1, discount: true }),
            option('front', 'Lead from the front through debris', 'You take the dents. The guide passes a hat and finds you a second parts bin.', { wear: 18, scrap: 3, redraw: true }),
            option('clear', 'Clear debris with point defense', 'The convoy passes safely. Two repair crews stay behind to help you.', { needs: 'point defense', all: 35, discount: true })
        ] },
    { id: 'letter', name: 'One last delivery', teaser: 'Choose a bounty or a siege blueprint',
        story: '“My dad disappeared here nine years ago,” says a courier. “He just ordered a birthday cake. I need someone to make the delivery.”',
        options: [
            option('cake', 'Deliver the cake for a fee', 'A man in an old pressure suit pays you. “Tell her I made a wish.”', { scrap: 2 }),
            option('file', 'Take his engineering files as payment', 'He gives you siege plans. The cake has nine more candles than he expected.', { learn: 'sabot', discount: true }),
            option('two', 'Send an escort to bring them together', 'The courier hugs him before he can speak. His crew repairs your ships.', { needs: 'an escort', all: 40, scrap: 1 })
        ] },
    { id: 'hatch', name: 'The rescue hatch', teaser: 'Pay for repairs or rescue a trapped crew',
        story: '“Five people behind that hatch,” says the rescue chief. “The rock grew back over it. We need a drill or somebody with a bomber.”',
        options: [
            option('haul', 'Tow in a drill for a fee', 'The drill breaks through. Six people walk out. The chief counts again.', { scrap: 2 }),
            option('fund', 'Hire the drill crew and get repairs', 'The trapped crew gets out. Their mechanics overhaul your worst hull.', { scrap: -1, mend: 60, discount: true, redraw: true }),
            option('wing', 'Send bombers to clear the rock', 'Your pilots clear the entrance. The crew gives you the rescue fund.', { needs: 'bombers', scrap: 3, discount: true })
        ] },
    { id: 'weather', name: 'Tomorrow’s distress call', teaser: 'Take scrap or prepare for hull damage',
        story: '“I’ve got a distress call from you. It’s dated tomorrow.” Operator Nia plays it back. “That’s your voice. Want to hear what hit you?”',
        options: [
            option('sell', 'Sell the recording to the station', 'Nia pays for the tape. In the background you hear her own voice calling back.', { scrap: 2 }),
            option('brace', 'Trade the recording for armor work', 'The crew reinforces your damaged plates. Nia saves a space in the yard.', { all: 30, discount: true }),
            option('decode', 'Use a tuned radio to recover the rest', 'You hear the rescue coordinates. Nia shares the cache hidden there.', { needs: 'a tuned radio', scrap: 2, mend: 35, redraw: true })
        ] }
];
// Use disjoint positions in each seeded sector shuffle. Taking the other
// fork changes the offer without shifting later events or the salvage deck.
const hasStory = (depth) => [1, 3, 5, 6, 8].includes(depth);
exports.hasStory = hasStory;
function draw(mode, seed, depth, fork, edition) {
    if (!(0, exports.hasStory)(depth) || (fork !== 0 && fork !== 1))
        throw Error('No story at this crossing.');
    const sector = Math.floor((depth - 1) / 3);
    // One base-three digit per sector selects its extra four jobs one third
    // of the time. Older tickets always draw from the original eight.
    const extra = edition === 2 && Math.floor((0, math_1.hash)(seed) * 3 ** (sector + 1)) % 3 === 0;
    const deck = extra ? [rescues, experiments, homeCalls][sector] : [wake, glass, throat][sector];
    const salt = seed ^ Math.imul(sector + 1, 0x37ba219b) ^ (mode === 'pilot' ? 0x54f23761 : 0x780a56cb);
    const ranked = deck.map((card, i) => ({ card, rank: (0, math_1.hash)(salt ^ Math.imul(i + 1, 0x9e3779b1)) })).sort((a, b) => a.rank - b.rank);
    return ranked[(depth === 3 || depth === 6 ? 2 : 0) + fork].card;
}
function storyAt(mode, seed, depth, fork, edition) {
    const { id, name, teaser, story } = draw(mode, seed, depth, fork, edition);
    return { id, name, teaser, story };
}
function storyChoices(r) {
    if (!(0, exports.hasStory)(r.depth) || !r.fleet.length)
        return [];
    const card = draw(r.mode, r.seed, r.depth, r.path[r.depth - 1], r.edition);
    const worst = r.armor.indexOf(Math.min(...r.armor));
    return card.options.map(({ id, label, outcome, deal }) => {
        const { needs, scrap = 0, wear = 0, mend = 0, all = 0 } = deal;
        const impact = [];
        let disabled;
        if (needs) {
            const ship = r.fleet.find(equipment[needs]);
            if (ship)
                impact.push(ship.name + ' · ' + needs);
            else
                disabled = 'Requires ' + needs;
        }
        if (scrap)
            impact.push((scrap > 0 ? '+' : '') + scrap + ' scrap');
        if (r.scrap + scrap < 0)
            disabled = 'Need ' + (-scrap) + ' scrap';
        if (r.armor[0] - wear < 40)
            disabled = r.fleet[0].name + ' needs at least ' + (40 + wear) + '% armor';
        const armor = r.armor.map((before, i) => {
            const after = Math.min(100, before + all + (i === worst ? mend : 0) - (i === 0 ? wear : 0));
            if (after < 40)
                impact.push(r.fleet[i].name + ' −' + wear + ' armor points');
            else if (before !== after)
                impact.push(r.fleet[i].name + ' armor ' + before + '% → ' + after + '%');
            return Math.max(40, after);
        });
        if ((mend || all) && r.armor[worst] === 100)
            impact.push('Armor already full');
        // A duplicate is useful even when a route reward just taught the same
        // pattern. No ship is fitted until the player chooses in the yard.
        const duplicate = deal.learn && r.known.includes(deal.learn);
        const learn = duplicate ? undefined : deal.learn;
        if (deal.learn)
            impact.push((duplicate ? 'Already known · ' : 'Unlock ') + voyage_fits_1.upgrades.find(u => u.id === deal.learn).name);
        const redraw = duplicate || deal.redraw, discount = duplicate || deal.discount;
        if (redraw)
            impact.push('First redraw free');
        if (discount)
            impact.push('Second fitting costs 1 scrap');
        return { id: card.id + '-' + id, label, impact: impact.join(' · '), outcome, disabled, scrap, armor, learn, redraw, discount };
    });
}
// A route preview is a possibility, not a promised reward. Recheck the
// surviving fleet when the crew arrives and resolve costs only on selection.
function storyOpportunity(r, fork) {
    if (!r.edition || !(0, exports.hasStory)(r.depth + 1))
        return;
    const card = draw(r.mode, r.seed, r.depth + 1, fork, r.edition);
    const offer = card.options.find(c => c.deal.needs);
    const requirement = offer?.deal.needs;
    if (!requirement || !offer)
        return;
    const ship = r.fleet.find(equipment[requirement]);
    return { ship: ship?.name, requirement, label: offer.label };
}
