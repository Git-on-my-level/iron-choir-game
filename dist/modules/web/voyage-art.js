"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.icon = exports.wordmark = void 0;
exports.chart = chart;
const voyage_encounters_1 = require("../core/voyage-encounters");
const voyage_1 = require("../core/voyage");
const dom_1 = require("./dom");
// Cut from a single grid so the mark can also be printed at store-thumbnail size.
const letter = {
    I: 'M0 0H26V78H0Z',
    R: 'M0 78V0H49L62 13V42L50 53L65 78H42L29 55H21V78ZM21 17V38H39L42 35V20L39 17Z',
    O: 'M0 13L13 0H51L64 13V65L51 78H13L0 65ZM21 20V58L24 61H40L43 58V20L40 17H24Z',
    N: 'M0 0H20L45 41V0H65V78H45L20 37V78H0Z',
    C: 'M0 13L13 0H51L64 13V30H43V20L40 17H24L21 20V58L24 61H40L43 58V48H64V65L51 78H13L0 65Z',
    H: 'M0 0H21V30H43V0H64V78H43V48H21V78H0Z'
};
const glyph = (l, x) => `<path transform="translate(${x})" d="${letter[l]}"/>`;
exports.wordmark = `<svg class="ic-word" role="img" aria-label="Iron Choir" viewBox="0 0 329 168" fill="currentColor" fill-rule="evenodd">
  <g transform="scale(1.2654 1)">${glyph('I', 0) + glyph('R', 39) + glyph('O', 114) + glyph('N', 195)}</g>
  <g transform="translate(0 90)">${glyph('C', 0) + glyph('H', 75) + glyph('O', 151) + glyph('I', 227) + glyph('R', 264)}</g>
</svg>`;
const paths = {
    mark: 'M14 1V24M9 5V18L14 24L19 18V5M4 8V18L14 27L24 18V8M2 13H6M22 13H26M11 10H17',
    arrow: 'M3 14H24M16 6L24 14L16 22', back: 'M25 14H4M12 6L4 14L12 22',
    play: 'M6 3L24 14L6 25Z', lock: 'M6 12H22V24H6ZM9 12V8A5 5 0 0 1 19 8V12M14 17V20',
    archive: 'M3 5H25V10H3ZM5 10V24H23V10M10 15H18', sandbox: 'M14 2L25 8V20L14 26L3 20V8ZM3 8L14 14L25 8M14 14V26M9 5L20 11',
    help: 'M25 14A11 11 0 1 1 3 14A11 11 0 1 1 25 14ZM10 10A4 4 0 1 1 16 13Q14 14 14 16M14 19V20',
    settings: 'M3 7H9M13 7H25M3 14H17M21 14H25M3 21H7M11 21H25M9 5H13V9H9ZM17 12H21V16H17ZM7 19H11V23H7Z',
    sound: 'M3 11H8L14 5V23L8 17H3ZM18 10Q22 14 18 18M21 6Q29 14 21 22',
    mute: 'M3 11H8L14 5V23L8 17H3ZM19 11L25 17M19 17L25 11',
    screen: 'M3 10V4H10M18 4H25V10M25 18V24H18M10 24H3V18',
    pilot: 'M14 2L25 24L14 19L3 24ZM14 19V11', admiral: 'M14 2L20 14L14 11L8 14ZM7 14L12 25L7 22L2 25ZM21 14L26 25L21 22L16 25Z',
    scrap: 'M5 8L11 3H23V15L17 21H5ZM9 11H16V17M16 11L23 3M1 14V25H14',
    check: 'M4 14L11 21L24 7', drive: 'M4 23L14 13L24 23M4 14L14 4L24 14',
    armor: 'M14 2L24 6V14L21 20L14 26L7 20L4 14V6ZM14 8V20', battery: 'M4 20L17 7L21 11L8 24ZM14 4L24 14M20 8L25 3M4 12L10 6M16 24L22 18',
    wing: 'M14 4V24M3 7L14 12L25 7M5 13L14 17L23 13M7 19L14 23L21 19', tech: 'M14 3L24 9V19L14 25L4 19V9ZM14 9L19 14L14 19L9 14Z',
    hunt: 'M3 3L25 25M3 25L25 3M4 10V4H10M18 4H24V10', control: 'M14 2V9M14 19V26M2 14H9M19 14H26M23 14A9 9 0 1 1 5 14A9 9 0 1 1 23 14Z',
    survive: 'M6 3H22M6 25H22M8 3V9L19 19V25M20 3V9L9 19V25', convoy: 'M3 5L12 14L3 23M13 5L22 14L13 23', raid: 'M14 2L25 14L14 26L3 14ZM14 9V16M14 19V20',
    guardian: 'M3 6L8 14L14 4L20 14L25 6L22 21H6ZM8 25H20',
    signal: 'M3 14H6L8 7L12 22L16 3L19 20L22 10L24 14H26', refresh: 'M4 11A10 10 0 0 1 22 8L24 11M24 3V11H16M24 17A10 10 0 0 1 6 20L4 17M4 25V17H12'
};
const icon = (name) => `<svg class="ic-icon" viewBox="0 0 28 28" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name === 'crew' ? 'admiral' : name] || paths.mark}"/></svg>`;
exports.icon = icon;
function chart(r, selected) {
    const first = r.depth - r.depth % 3;
    const nodes = [0, 1, 2].map(i => (0, voyage_encounters_1.encounters)(r.mode, r.seed, first + i));
    const x = [24, 53, 84], y = [29, 71];
    let lines = '', marks = '';
    for (const [i, row] of nodes.entries()) {
        const depth = first + i;
        for (const [fork, site] of row.entries()) {
            const cy = i === 2 ? 50 : y[fork];
            const visited = r.path[depth] === fork, now = r.depth === depth, active = now && selected === fork;
            for (const k of i ? [0, 1] : [0]) {
                const prev = i ? x[i - 1] : 2, py = i ? y[k] : 50;
                const taken = (!i || r.path[depth - 1] === k) && (visited || active);
                lines += `<path d="M${prev} ${py}L${x[i]} ${cy}" class="${taken ? 'ic-taken' : ''}" vector-effect="non-scaling-stroke"/>`;
            }
            const name = site.kind === 'guardian' ? site.title : voyage_1.kindName[site.kind];
            const tag = now ? 'button' : 'div';
            marks += `<${tag} class="ic-node ${visited ? 'visited' : now ? 'now' : first + i < r.depth ? 'missed' : ''} ${i === 2 ? 'gate' : ''}"
                ${now ? `data-fork="${fork}" aria-pressed="${active}"` : ''} title="${(0, dom_1.esc)(site.title + ' · ' + site.objective)}"
                style="left:${x[i]}%;top:${cy}%"><i>${(0, exports.icon)(visited ? 'check' : site.kind)}</i><span>${(0, dom_1.esc)(name)}</span></${tag}>`;
        }
    }
    return `<div class="ic-chart" aria-label="Sector chart">
       <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
       <b class="ic-origin"></b>${marks}</div>`;
}
