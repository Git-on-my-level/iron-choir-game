"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.finalePrompt = exports.arcName = exports.arcTitle = exports.arcId = exports.idForSeed = exports.arcIds = exports.endings = exports.signals = void 0;
exports.signalFor = signalFor;
exports.archiveArc = archiveArc;
exports.endingFor = endingFor;
/** Radio conversations are derived from the journal. Looking back at an
 * episode must never reveal a choice made later in the voyage. */
const math_1 = require("./math");
exports.signals = {
    2: { name: 'A little black box', story: '“Rescue dispatch. I’m Inez. You’re the first real voice I’ve heard in nine years.” You ask for her position. “That’s the problem. My screen says I’m on your ship.”',
        take: 'Record her signal', leave: 'Sell the recorder', pattern: 'choir' },
    4: { name: 'The drowned observatory', story: 'Someone has taped a note to the lens. “If you see yourself, wave.” You wave. The captain in the glass holds up two fingers. Inez cuts in. “Two more signals. They know how to get us out.”',
        take: 'Copy the second signal', leave: 'Sell the lens', pattern: 'lance' },
    7: { name: 'The hollow diver', story: 'A diving suit knocks on the airlock. It’s empty except for a radio. “Before you ask,” says Inez, “yes, I tried sending a person. I’m still here. Can you get this last signal to the transmitter?”',
        take: 'Keep the last signal', leave: 'Sell the diving suit', pattern: 'spore' }
};
exports.endings = {
    warn: { name: 'Nine years early', choice: 'Send the warning', story: 'You send the map back nine years. A familiar voice asks if it’s safe. “No,” you tell your younger self. “Take the long way.” One by one, ships change course. For the first time, Inez has an empty rescue queue.' },
    sever: { name: 'A quiet sky', choice: 'Sever the line', story: '“If we shut it down, nobody else gets pulled in,” says Inez. “I know.” She waits until you reach the switch. “Put my name on the rescue boat. A fast one, please.” You cut the line. The next ship makes it across safely.' },
    open: { name: 'The tenth voice', choice: 'Answer in harmony', story: 'You play all three signals. Nine ships answer, each convinced it’s the only survivor. Then a tenth voice cuts through. “This is Inez, rescue dispatch. Please hold.” She laughs. “I’ve wanted to say that for nine years.”' }
};
const bus = {
    name: 'Bus 13',
    prompt: '“I’ve got thirteen kids on this bus,” says Mara. “Thirteen families waiting.” The transmitter can reach your younger self on the morning she took the wrong turn.',
    calls: {
        2: { name: 'Nine years late', take: 'Keep the roll call', leave: 'Sell the bus recorder',
            story: () => '“Bus 13 to dispatch. I missed a turn nine years ago. The kids have finished school. Can somebody please tell me where to drop them off?” Driver Mara starts calling the roll.' },
        4: { name: 'A familiar stop', take: 'Keep the route signal', leave: 'Sell the camera lens',
            story: ([roll]) => roll ?
                '“Hear that kid on your recording yelling ‘Here!’ twice? That’s my son.” Mara patches in the bus camera. “He spotted our old stop in the glass. Can you save the route?”' :
                '“You sold the recorder? Fair. I traded the spare tire for lunch.” Mara taps the bus camera. “That’s our old stop in the glass. Quick, save the route!”' },
        7: { name: 'The last bus pass', take: 'Keep the bell recording', leave: 'Sell the pressure suit',
            story: ([roll, route]) => {
                const message = roll ?
                    route ? '“Names and route, all there. Play the school bell with them and we can follow you home.”' :
                        '“You’ve got the class list. Without the route we can’t follow you. Ring this for the families.”' :
                    route ? '“You saved our route. Without the roll call the gate thinks we’re an empty bus. Ring this for the kids.”' :
                        '“No roll call, no route. I get it. Fuel costs money. Will you save one thing for the kids?”';
                return 'Mara sends over a pressure suit with a school bell on its radio. ' + message;
            } }
    },
    endings: {
        warn: { name: 'The long way to school', story: ([, , bell]) => bell ?
                'You send the school bell back nine years. Your younger self flags Mara down before the turn. “Fine, we’ll take the long way.” From the back row, a small voice asks, “Are we there yet?”' :
                'You sold the bell, so you do your best impression over the radio. Nine years ago, your younger self stops Bus 13. Mara takes the detour. The kids spend the whole trip doing impressions of you.' },
        sever: { name: 'End of the line', story: ([, , bell]) => bell ?
                'You cut the signal that lured the bus off course. Every bus after Mara’s gets home. At graduation each year, the school plays her bell and leaves the front row empty.' :
                'The suit went to a scrapyard. Mara asks for a favor before you cut the line. “Tell them my kids all passed.” No more buses go missing. The school prints thirteen diplomas.' },
        open: { name: 'All present', story: () => 'You play the roll call, the route and the bell together. Bus 13 pulls in behind a convoy of missing ships. A man at the wheel waves. “Mum taught me to drive. She’s asleep in the back.”' }
    }
};
const payroll = {
    name: 'The Payroll Job',
    prompt: '“That’s Dad’s last shift on the screen,” says Bex. “You could call your younger self and stop him clocking in.” The vault starts counting down to payday.',
    calls: {
        2: { name: 'A very hot lockbox', take: 'Keep the vault code', leave: 'Sell the lockbox',
            story: () => '“I’m Bex. I stole the company payroll. Good news, the vault talks. Bad news, that’s my dad in there. We buried him nine years ago.” She sends you the lockbox with the code.' },
        4: { name: 'Still on the clock', take: 'Keep the payroll records', leave: 'Sell the ledger lens',
            story: ([code]) => code ?
                '“Your code got me into the payroll office.” Bex holds up a glass ledger. “Eighty miners trapped in the vault, all clocked in. Dad’s still getting charged for lunch.”' :
                '“You sold the code. I went in through a vent.” Bex holds up a glass ledger. “Dad and his whole shift are trapped in the vault. Guess who’s paying rent on it?”' },
        7: { name: 'The voice key', take: 'Keep Dad’s voice key', leave: 'Sell the mining suit',
            story: ([code, ledger]) => {
                const plan = code ?
                    ledger ? '“You kept the code and the names. Play all three signals and we can break out the whole shift.”' :
                        '“Your code opens the vault. We sold the list of who’s inside. Can we at least get Dad’s testimony out?”' :
                    ledger ? '“We can name every miner, but we sold the code. Help me prove they’re alive.”' :
                        '“We sold the code and the records. This is the only proof I’ve got left.”';
                return 'Bex finds Dad’s voice key in a mining suit. ' + plan;
            } }
    },
    endings: {
        warn: { name: 'An early lunch', story: ([, , key]) => key ?
                'You send Dad’s voice back nine years. Your younger self plays it at the mine gate. The entire shift walks out. The company records a nine-year lunch break.' :
                'Without Dad’s voice key, you send a tip to your younger self. “Tell Bex the vault’s unlocked.” She robs it a day early. The miners get a paid holiday while the company counts the spoons.' },
        sever: { name: 'Off the books', story: ([, , key]) => key ?
                'You cut the line. The vault can’t take another shift. Bex plays Dad’s testimony at the inquiry. Halfway through, the chairman asks for a lawyer.' :
                'You cut the line and the vault stops taking workers. A week later Bex tracks down the suit you sold. “Guess who bought it? The chairman. Guess who kept the receipt?”' },
        open: { name: 'Back pay', story: () => 'The code, the ledger and Dad’s voice open the vault. Eighty miners call home at once. “Dad, I got you out!” Bex shouts. “I know, love. Go back in. You forgot the money.”' }
    }
};
const rescue = {
    name: 'Please Hold',
    prompt: '“Would you like to repeat your last request?” Rescue asks. The transmitter shows your younger self about to make the first distress call. Mo whispers, “Think carefully.”',
    calls: {
        2: { name: 'Your call is important', take: 'Keep the emergency call', leave: 'Sell the call recorder',
            story: () => '“Welcome to Rescue. All our operators are currently inside me.” A man cuts in. “Mo here, tug captain. Whatever you do, don’t say ‘pick me up’!”' },
        4: { name: 'Inside Rescue', take: 'Keep the stomach scan', leave: 'Sell the scanner lens',
            story: ([call]) => call ?
                'You replay Mo’s call through a scanner. Dozens of tugs light up inside a giant stomach. “It’s a living rescue station,” Mo says. “Excellent pickup time. Terrible drop-off.”' :
                '“The scrap dealer played my call on speaker,” Mo says. “He’s here with us now.” His scanner shows a giant stomach full of ships. “Rescue is an animal. It thinks we’re safe in here.”' },
        7: { name: 'Returns department', take: 'Keep the translation', leave: 'Sell the rescue suit',
            story: ([call, scan]) => {
                const request = call ?
                    scan ? '“You kept my call and the scan. Add this translation and we can ask it to put us down.”' :
                        '“We have my call but sold the scan. It can’t tell where we are. Save this so the next crew can talk to it.”' :
                    scan ? '“You have the scan but sold my call. It needs the original request for a return. Save the translation anyway?”' :
                        '“No call, no scan. Our claim’s been denied. Can you keep the translation for the next poor fool?”';
                return 'Mo smuggles a translator out in a rescue suit. ' + request;
            } }
    },
    endings: {
        warn: { name: 'A better greeting', story: ([, , translation]) => translation ?
                'You send Mo’s translation back nine years. Your younger self changes the distress call to “Directions only, please.” Rescue gives every ship a map and asks for a rating.' :
                'You sold the translator, so you warn your younger self in plain language. “If a moon offers you a lift, say no.” The message becomes the first line of the pilot handbook.' },
        sever: { name: 'Do not disturb', story: ([, , translation]) => translation ?
                'You use Mo’s translation to put Rescue to sleep and cut the line. No more ships disappear. Out near the reef, a moon snores once every eleven minutes.' :
                'You cut the line. No more calls, no more pickups. The dealer who bought the rescue suit sends you its last printout. “Your estimated wait time is nine years.”' },
        open: { name: 'Delivery confirmed', story: () => 'You play all three signals. “Put us down, please.” Rescue opens its mouth. The missing ships sail out, engines running. Mo gets one last call. “Did you enjoy your stay?”' }
    }
};
// Keep the order stable. The run seed alone selects the cast in either seat.
exports.arcIds = ['bus', 'payroll', 'hold'];
const arcs = { bus, payroll, hold: rescue };
const idForSeed = (seed) => exports.arcIds[Math.floor((0, math_1.hash)(seed) * exports.arcIds.length)];
exports.idForSeed = idForSeed;
const arcId = (r) => r.remix ? (0, exports.idForSeed)(r.seed) : 'original';
exports.arcId = arcId;
const arcTitle = (id) => arcs[id].name;
exports.arcTitle = arcTitle;
const arcName = (r) => r.remix ? (0, exports.arcTitle)((0, exports.idForSeed)(r.seed)) : 'The Returning Call';
exports.arcName = arcName;
const finalePrompt = (r) => r.remix ? arcs[(0, exports.idForSeed)(r.seed)].prompt :
    '“You’re on rescue dispatch now,” says Inez. The transmitter is set to nine years ago. Your own ship is waiting for an answer.';
exports.finalePrompt = finalePrompt;
function signalFor(r, depth) {
    const original = exports.signals[depth];
    if (!r.remix || (depth !== 2 && depth !== 4 && depth !== 7))
        return original;
    const call = arcs[(0, exports.idForSeed)(r.seed)].calls[depth];
    return { ...call, story: call.story(r.signals), pattern: original.pattern };
}
function archiveArc(id, kept, ending) {
    const finale = arcs[id].endings[ending];
    return { name: finale.name, choice: exports.endings[ending].choice, story: finale.story(kept) };
}
function endingFor(r, id) {
    return r.remix ? archiveArc((0, exports.idForSeed)(r.seed), r.signals, id) : exports.endings[id];
}
