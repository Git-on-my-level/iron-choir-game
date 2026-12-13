"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.partGroups = partGroups;
exports.partMap = partMap;
exports.bindPartMaps = bindPartMaps;
const content_1 = require("../core/content");
const carriers_1 = require("../core/carriers");
const fire_control_1 = require("../core/fire-control");
const ships_1 = require("../core/ships");
const dom_1 = require("./dom");
const voyage_diagrams_1 = require("./voyage-diagrams");
const voyage_shields_1 = require("./voyage-shields");
const socket = (p) => p.gx + ',' + p.gy;
const role = (p) => p.kind + ':' + (p.supportMount ?? (p.closeDefense ? 'auxiliary' : p.primary ? 'main' : ''));
const hull = (p) => p.kind === 'armor' || p.kind === 'structure' || p.kind === 'bus';
const title = (p) => p.organ ?? (p.supportMount === 'deck' ? 'Deck ' : p.supportMount === 'defense' ? 'Defensive ' :
    p.closeDefense && (0, content_1.isWeapon)(p.kind) ? 'Auxiliary ' : '') + content_1.PARTS[p.kind].label;
// Compare installed hardware, never transient charge, damage or per-build IDs.
function sameFitting(p, q) {
    return p.maxHp === q.maxHp && p.maxCharge === q.maxCharge && p.material === q.material && p.shape === q.shape &&
        p.spanX === q.spanX && p.spanY === q.spanY && p.output === q.output && p.demand === q.demand &&
        p.weaponScale === q.weaponScale && p.mountHeading === q.mountHeading && p.mountArc === q.mountArc &&
        (p.kind !== 'shield' || p.sector === q.sector) && p.deck?.wing === q.deck?.wing &&
        p.deck?.stock === q.deck?.stock && p.deck?.bombers === q.deck?.bombers && p.deck?.capacity === q.deck?.capacity &&
        p.deck?.activeLimit === q.deck?.activeLimit && p.deck?.cycle === q.deck?.cycle;
}
function partGroups(ship, other, before = false) {
    const live = ship.parts.filter(p => p.hp > 0);
    const peers = new Map(other?.parts.filter(p => p.hp > 0).map(p => [socket(p), p]));
    const matched = new Map();
    // Claim identical sockets first. Extra guns must not borrow the identity of
    // a gun which still exists elsewhere in the same bank.
    if (other?.hull === ship.hull)
        for (const p of live) {
            const q = peers.get(socket(p));
            if (q && role(q) === role(p)) {
                matched.set(p, q);
                peers.delete(socket(p));
            }
        }
    const spare = new Map();
    if (other?.hull === ship.hull)
        for (const q of peers.values()) {
            if (hull(q))
                continue;
            const key = role(q);
            if (!spare.has(key))
                spare.set(key, []);
            spare.get(key).push(q);
        }
    const groups = new Map();
    for (const p of live) {
        const peer = matched.get(p);
        const change = !other ? 'Installed' : peer ? sameFitting(p, peer) ? 'Shared' : 'Changed' :
            spare.get(role(p))?.shift() ? 'Moved' : before ? 'Removed' : 'Added';
        const key = change + ':' + role(p);
        if (!groups.has(key))
            groups.set(key, { change, name: title(p), parts: [] });
        groups.get(key).parts.push(p);
    }
    const rank = ({ parts: [p], change }) => (change === 'Shared' ? 8 : 0) + (hull(p) ? 16 : 0) +
        (change === 'Moved' ? 4 : 0) + (p.primary && !p.supportMount ? 0 : 1);
    return [...groups.values()].sort((a, b) => rank(a) - rank(b));
}
function detail(p) {
    const hp = Math.ceil(p.hp) + ' HP';
    if (p.deck) {
        const { interceptors, bombers } = (0, carriers_1.deckReserve)(p.deck);
        return interceptors + ' fighter' + (interceptors === 1 ? '' : 's') + ' · ' + bombers + ' bomber' + (bombers === 1 ? '' : 's') + ' · ' + hp;
    }
    const trait = (0, content_1.isWeapon)(p.kind) ? Math.round((0, fire_control_1.mountStats)(p).range) + ' m reach' :
        p.kind === 'shield' ? voyage_shields_1.shieldNames[p.sector] + ' arc' :
            p.kind === 'reactor' ? Math.round(p.output) + ' MW output' :
                p.kind === 'capacitor' ? Math.round(p.charge) + ' MJ stored' :
                    p.kind === 'armor' ? p.material ?? 'steel' : p.demand ? Math.round(p.demand) + ' MW draw' : '';
    return trait ? trait + ' · ' + hp : hp;
}
// Same ten units per cell and triangular cut as the underlying plan. A packed
// truss has one selectable outline, while an empty cell has no pointer target.
function outline(p) {
    const x = p.gx * 10, y = p.gy * 10, w = 10 * (p.spanX ?? 1), h = 10 * (p.spanY ?? 1);
    return 'M' + x + ' ' + y + (p.shape === 'wedge' ? (p.wedgeSide === -1 ? 'l10 10h-10Z' : 'h10l-10 10Z') :
        'h' + w + 'v' + h + 'h-' + w + 'Z');
}
function layer(ship, other, before = false) {
    const groups = partGroups(ship, other, before);
    const { svg, viewBox } = (0, voyage_diagrams_1.sectionDiagram)(ship);
    const options = groups.map(({ change, name, parts }, i) => `<option value="${i}">${other ? change + ' · ' : ''}${parts.length} × ${(0, dom_1.esc)(name)}</option>`).join('');
    const targets = groups.map(({ change, name, parts }, i) => `<g data-group="${i}" data-change="${change}" data-name="${(0, dom_1.esc)(name)}">${parts.map(p => `<path data-part="${p.id}" data-info="${(0, dom_1.esc)(detail(p))}" d="${outline(p)}"/>`).join('')}</g>`).join('');
    return `<div class="ic-part-layer" data-side="${before ? 'before' : 'after'}"${before ? ' hidden' : ''}>
        <div class="ic-scheme">${svg}<svg aria-hidden="true" class="ic-part-targets" viewBox="${viewBox}">${targets}</svg></div>
        ${groups.length ? `<div class="ic-part-tools">
            <select class="ic-part-picker" aria-label="Inspect equipment">${options}</select>
            <button type="button" data-step="-1" aria-label="Previous location">‹</button>
            <span class="ic-part-index" aria-live="polite"></span>
            <button type="button" data-step="1" aria-label="Next location">›</button>
        </div><div class="ic-part-detail"></div>` : '<small>No surviving parts</small>'}
    </div>`;
}
function build(input) {
    return 'parts' in input ? input : (0, ships_1.makeShip)(input, 'plan', 0, 0, 0);
}
function partMap(input, previous) {
    const ship = build(input), old = previous && build(previous);
    return `<section class="ic-part-map" aria-label="Inspect ship parts">
        <div class="ic-part-head"><span>Hover or select a part</span>${old ? `
          <button type="button" data-plan="before" aria-pressed="false">Before</button>
          <button type="button" data-plan="after" aria-pressed="true">After</button>` : ''}</div>
        ${layer(ship, old)}${old ? layer(old, ship, true) : ''}</section>`;
}
function bindLayer(layer) {
    const picker = layer.querySelector('.ic-part-picker');
    if (!picker)
        return;
    const groups = layer.querySelectorAll('[data-group]');
    const overlay = layer.querySelector('.ic-part-targets');
    const index = layer.querySelector('.ic-part-index');
    const description = layer.querySelector('.ic-part-detail');
    const arrows = layer.querySelectorAll('[data-step]');
    let pinned = groups[0].firstElementChild, shown;
    function show(part) {
        if (shown === part)
            return;
        shown?.classList.remove('picked');
        shown?.parentElement?.classList.remove('linked');
        shown = part;
        const group = part.parentElement, n = Array.prototype.indexOf.call(group.children, part);
        group.classList.add('linked');
        part.classList.add('picked');
        layer.dataset.change = group.dataset.change;
        picker.value = group.dataset.group;
        index.textContent = (n + 1) + ' / ' + group.childElementCount;
        description.textContent = group.dataset.name + ' · ' + part.getAttribute('data-info');
        for (const arrow of Array.from(arrows))
            arrow.disabled = group.childElementCount === 1;
    }
    function pin(part) { pinned = part; show(part); }
    picker.onchange = () => pin(groups[picker.selectedIndex].firstElementChild);
    for (const arrow of Array.from(arrows))
        arrow.onclick = () => pin(arrow.dataset.step === '1' ?
            pinned.nextElementSibling ?? pinned.parentElement.firstElementChild :
            pinned.previousElementSibling ?? pinned.parentElement.lastElementChild);
    overlay.onpointerover = e => { if (e.target instanceof SVGPathElement)
        show(e.target); };
    overlay.onpointerleave = () => show(pinned);
    overlay.onclick = e => { if (e.target instanceof SVGPathElement)
        pin(e.target); };
    show(pinned);
}
function bindPartMaps(root) {
    for (const map of Array.from(root.querySelectorAll('.ic-part-map'))) {
        if (map.dataset.bound)
            continue;
        map.dataset.bound = 'true';
        const layers = map.querySelectorAll('.ic-part-layer');
        const tabs = map.querySelectorAll('[data-plan]');
        layers.forEach(bindLayer);
        tabs.forEach(tab => tab.onclick = () => {
            layers.forEach(layer => layer.hidden = layer.dataset.side !== tab.dataset.plan);
            tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
        });
    }
}
