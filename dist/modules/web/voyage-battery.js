"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readBatteries = readBatteries;
exports.paintBatteries = paintBatteries;
const components_1 = require("../core/components");
const content_1 = require("../core/content");
const fire_control_1 = require("../core/fire-control");
const math_1 = require("../core/math");
// Show the condition of the player's actual guns. Loaded means ready for a
// firing solution. The gunners still check the target, arc and intervening hull.
function readBatteries(ship, time) {
    const banks = new Map();
    for (const p of ship.staticParts?.modules ?? ship.parts) {
        if (!p.primary || p.hp <= 0 || !(0, content_1.isWeapon)(p.kind))
            continue;
        const stats = (0, fire_control_1.mountStats)(p), meters = Math.round(stats.range);
        const key = p.kind + ':' + meters + ':' + (p.supportMount ?? '');
        let bank = banks.get(key);
        if (!bank) {
            const name = p.supportMount === 'defense' ? 'Defensive flak' : p.supportMount === 'deck' ? 'Deck beams' : stats.label;
            bank = { name, meters, state: '', lamps: [] };
            banks.set(key, bank);
        }
        if (!(0, components_1.systemEnabled)(p) || !p.connected || p.supplied < .03 || p.defenseCooling) {
            bank.lamps.push({ state: 'offline', fill: 0 });
        }
        else if (p.cooldown > 0) {
            const elapsed = Math.max(0, time - (p.lastShot ?? 0));
            bank.lamps.push({ state: 'loading', fill: elapsed / (p.cooldown + elapsed) });
        }
        else if (stats.windup && p.fireWarmup && time - p.fireWarmup.lastValid <= math_1.DT * 1.6) {
            bank.lamps.push({ state: 'charging', fill: (0, math_1.clamp)(p.fireWarmup.progress / stats.windup, 0, 1) });
        }
        else
            bank.lamps.push({ state: 'loaded', fill: 1 });
    }
    const result = Array.from(banks.values());
    for (const b of result) {
        const loaded = b.lamps.filter(l => l.state === 'loaded').length;
        const warm = Math.max(0, ...b.lamps.map(l => l.state === 'charging' ? l.fill : 0));
        b.state = warm ? 'Charge ' + Math.floor(warm * 100) + '%' : loaded ? loaded + ' loaded' :
            b.lamps.some(l => l.state === 'loading') ? 'Reloading' : 'Offline';
    }
    return result;
}
/** One lamp per primary mount. Only rebuild the rows when a bank changes. */
function paintBatteries(node, banks) {
    while (node.children.length > banks.length)
        node.lastElementChild.remove();
    banks.forEach((b, i) => {
        let row = node.children[i];
        if (!row) {
            row = document.createElement('div');
            row.innerHTML = '<div><span></span><strong></strong></div><div><i></i><small></small></div>';
            node.append(row);
        }
        const name = row.querySelector('span'), reach = row.querySelector('strong'), status = row.querySelector('small');
        if (name.textContent !== b.name)
            name.textContent = b.name;
        const label = b.meters + ' m';
        if (reach.textContent !== label)
            reach.textContent = label;
        if (status.textContent !== b.state)
            status.textContent = b.state;
        const lamps = row.querySelector('i');
        while (lamps.children.length > b.lamps.length)
            lamps.lastElementChild.remove();
        b.lamps.forEach((l, j) => {
            const bulb = lamps.children[j] ?? lamps.appendChild(document.createElement('em'));
            if (bulb.className !== l.state)
                bulb.className = l.state;
            const fill = Math.round(l.fill * 100) + '%';
            if (bulb.style.getPropertyValue('--fill') !== fill)
                bulb.style.setProperty('--fill', fill);
        });
    });
}
