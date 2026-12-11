import {
    ARMORS, ARMOR_LAYOUTS, BATTERY_LAYOUTS, DOCTRINES, DRIFT_FITTINGS, DRIFT_WEAPONS,
    FITTINGS, HULLS, MODULE_PACKAGES, PARTS, REACTORS, TILE_STYLES, UTILITIES, WEAPONS,
    WINGS, blueprint, cost,
} from '../core/content';
import { mountStats } from '../core/fire-control';
import { Blueprint, Ship } from '../core/types';
import { $, esc } from './dom';

const driftHulls = new Set<string>(DRIFT_FITTINGS.map(f => f.blueprint.hull));
const named = (catalog: Record<string,{label:string}>) =>
    Object.entries(catalog).map(([id, item]) => [id, item.label] as const);
const titled = (catalog: Record<string,unknown>) =>
    Object.keys(catalog).map(id => [id, id[0].toUpperCase()+id.slice(1)] as const);

type Choice = readonly [string, string];
function select(id: string, label: string, value: string, choices: Choice[], featured?: Set<string>) {
    const options = (items: Choice[]) => items.map(([key, name]) =>
        `<option value="${esc(key)}" ${key===value?'selected':''}>${esc(name)}</option>`).join('');
    const list = featured
        ? `<optgroup label="Drift · new">${options(choices.filter(([key])=>featured.has(key)))}</optgroup>
           <optgroup label="Fleet archive">${options(choices.filter(([key])=>!featured.has(key)))}</optgroup>`
        : options(choices);
    return `<div class="field"><label for="design-${id}">${label}</label><select id="design-${id}">${list}</select></div>`;
}

export function foundryForm(bp: Blueprint, count: number, preset: number) {
    const featured = DRIFT_FITTINGS.map(f => {
        const hull = HULLS[f.blueprint.hull];
        return `<button data-design-hull="${f.blueprint.hull}" title="${esc(f.hint)}">
            <b>${esc(hull.name)}</b><span>${esc(hull.tag.toLowerCase())}</span></button>`;
    }).join('');
    const presets = FITTINGS.map((f,i) => [String(i), `${f.name} / ${WEAPONS[f.blueprint.weapon].label}`] as const);
    const scales = (['armor','reactor','engine'] as const).map(k => `<div class="field">
        <div class="range-label"><label for="design-${k}">${k==='armor'?'Armor thickness':k==='reactor'?'Reactor density':'Engine sizing'}</label>
        <span id="design-${k}-value" class="subtle"></span></div>
        <input id="design-${k}" type="range" min="0.5" max="2" step="0.05" value="${bp[k]}"></div>`).join('');
    return `<div class="modal-body foundry">
        <div class="foundry-head"><h2>Foundry</h2><span class="eyebrow">SANDBOX / SHIP DESIGN</span>
            <button class="mini-button" id="save-design">Export blueprint</button>
            <button class="mini-button" id="load-design">Import blueprint</button>
            <input type="file" id="design-file" accept=".json" hidden></div>
        <div class="foundry-grid">
          <div class="foundry-fields">
            <h3>Drift <span>New fittings · load a complete design</span></h3>
            <div class="design-picks">${featured}</div>
            <p id="design-hint" class="note"></p>
            ${select('preset','Starting fitting',preset<0?'':String(preset),[['','Current selection'],...presets])}
            <div class="field-inline">
              <div class="field"><label for="design-name">Vessel name</label>
                <input id="design-name" maxlength="64" value="${esc(bp.name)}"></div>
              ${select('doctrine','Captain doctrine',bp.doctrine,Object.values(DOCTRINES).map(d=>[d.id,d.name]))}
            </div>
            ${select('hull','Hull template · keep fitted systems',bp.hull,Object.entries(HULLS).map(([id,h])=>[id,h.name+' / '+h.tag.toLowerCase()]),driftHulls)}
            <div class="field-inline">
              ${select('weapon','Weapon family',bp.weapon,named(WEAPONS),new Set(Object.keys(DRIFT_WEAPONS)))}
              ${select('defense','Defensive fitting',bp.defense,[['none','Unshielded'],['shield','Directional shields'],['pd','Point defense'],['jammer','Sensor jammer'],['flak','Flak screen']])}
            </div>
            <p class="note" id="weapon-description"></p>
            ${select('utility','Utility package',bp.utility||'standard',named(UTILITIES),new Set(Object.keys(MODULE_PACKAGES)))}
            <p class="note" id="utility-description"></p>
            <div id="wing-fitting">${select('wing','Loaded flight wing',bp.wing||'interceptor',named(WINGS))}
              <p class="note" id="wing-description"></p></div>
            ${select('battery','Main-battery layout',bp.batteryLayout||blueprint(bp.hull).batteryLayout!,named(BATTERY_LAYOUTS))}
            <p class="note" id="battery-description"></p>
            <h3>Structure &amp; power</h3>
            <p class="note" id="hull-description"></p>
            ${select('plant','Reactor architecture',bp.reactorType||'stable',named(REACTORS))}
            <p class="note" id="plant-description"></p>
            <div class="field-inline">
              ${select('layout','Armor layout',bp.armorLayout||'uniform',titled(ARMOR_LAYOUTS))}
              ${select('material','Armor material',bp.armorMaterial||'steel',named(ARMORS))}
              ${select('layers','Armor layers',String(bp.armorLayers||1),[1,2,3,4].map(n=>[String(n),n+' where space allows']))}
              ${select('tiles','Construction pieces',bp.tileStyle||'plates',titled(TILE_STYLES))}
            </div>
            <p class="note" id="armor-description"></p>
            <div class="field"><label for="design-shield-size">Shield expansion / radius multiplier</label>
              <input id="design-shield-size" type="range" min="1.02" max="1.85" step=".01" value="${bp.shieldRadius||1.08}">
              <p class="note" id="shield-description"></p></div>
            ${scales}
            <div class="field"><label><input id="design-redundancy" type="checkbox" ${bp.redundancy?'checked':''}> Redundant power backbone</label></div>
            <p class="note">Gold lines show bus connections. A broken bus can isolate healthy modules. Reference costs are for comparison only.</p>
          </div>
          <div class="design-sheet">
            <div class="preview-box">
              <canvas id="design-preview" aria-label="Fitted hull and internal systems"></canvas>
              <div id="design-legend" class="module-legend"></div>
              <div class="design-baseline"><span id="design-compare"></span>
                <button class="mini-button" id="pin-design" title="Keep this fitting as the opponent when changing designs">Pin current</button>
                <button class="mini-button" id="stock-design">Use stock</button></div>
              <div class="stat-grid" id="design-stats"></div>
            </div>
            <div id="design-fleet"></div>
            <div class="fitting-actions">
              <button class="primary" id="test-design">Test in a duel →</button>
              <button class="secondary" id="apply-design" ${count?'':'disabled'}>Refit selected${count?' · '+count:''}</button>
              <button class="secondary" id="deploy-design">Add to fleet</button>
            </div>
          </div>
        </div></div>`;
}

const num = (value:number, digits=0) => value.toLocaleString('en-US',{maximumFractionDigits:digits,minimumFractionDigits:digits});
function delta(value:number, base:number, digits=0) {
    const change = Math.round(value*10**digits)-Math.round(base*10**digits);
    return change ? (change>0?'+':'−')+num(Math.abs(change)/10**digits,digits) : '';
}

// Compare actual constructed ships at the same pre-launch power allocation.
export function fittingMetrics(ship:Ship) {
    const c=ship.cap;
    const reach=Math.max(0,...ship.parts.filter(p=>p.primary && p.kind===ship.initial.weapon).map(p=>mountStats(p).range));
    return {
        'Acceleration': [c.acceleration,'m/s²',1],
        'Primary reach': [reach,'m',0],
        'Sensor range': [c.sensors,'m',0],
        'Mass': [c.mass,'t',0],
        'Armor HP': [ship.parts.reduce((n,p)=>n+(p.kind==='armor'?p.maxHp:0),0),'',0],
        'Shield capacity': [c.shieldMax.reduce((n,v)=>n+v,0),'',0],
        'Generation': [c.generation,'MW',0],
        'Stored energy': [c.stored,'MJ',0],
        'Reference cost': [cost(ship.initial),'',0],
    } as const;
}

export function renderComparison(ship: Ship, rival: Ship, pinned: boolean, selected: Ship[]) {
    const bp=ship.initial, c=ship.cap, hull=HULLS[bp.hull];
    const base=fittingMetrics(rival), current=fittingMetrics(ship);
    const primary=ship.parts.filter(p=>p.primary && p.kind===bp.weapon);
    const demand=primary.reduce((n,p)=>n+p.demand,0);
    const power=primary.reduce((n,p)=>n+p.demand*p.supplied,0);
    const supply=primary.length
        ? `${primary.length} fitted · ${num(power)} of ${num(demand)} MW supplied at launch.`
        : 'No primary mount of this family on this hull.';
    $('weapon-description').textContent=`${supply} ${WEAPONS[bp.weapon].description}`;
    $('design-compare').textContent=`Duel vs ${pinned?'pinned':'stock'} ${rival.name}`;
    $('design-compare').title=`${$('design-compare').textContent}. Signed values compare your design to this opponent.`;
    $<HTMLButtonElement>('stock-design').disabled=!pinned;
    $('design-legend').innerHTML=([ 'armor','reactor','engine',bp.weapon,'shield','bus'] as const)
        .filter(kind=>ship.parts.some(p=>p.kind===kind))
        .map(k=>`<span class="legend-item"><i style="background:${PARTS[k].color}"></i>${esc(PARTS[k].label)}</span>`).join('');
    const cells=(Object.keys(current) as Array<keyof typeof current>).map(label=>{
        const [v,unit,digits]=current[label], prior=base[label][0], change=delta(v,prior,digits);
        return `<div title="Opponent · ${num(prior,digits)} ${unit}"><span>${label.toUpperCase()}</span>
            <b>${num(v,digits)} ${unit}</b> ${change?`<em>${change}</em>`:''}</div>`;
    });
    const details = [
        ['OPEN PLANFORM',num((c.openness||0)*100)+'%'],['SHIELD COUPLING',num((c.shieldCoupling||0)*100)+'%'],
        ['GUNS LINKED / FITTED',c.armed+' / '+c.weapons],['PHYSICAL PIECES',ship.parts.length],
        ['HULL LENGTH',num(hull.nx*(hull.cell||7))+' m'],['CRAFT / READY DECKS',(c.reserveCraft||0)+' / '+(c.launchReady||0)]
    ];
    $('design-stats').innerHTML=cells.join('')+details.map(([k,v])=>`<div class="design-detail"><span>${k}</span><b>${v}</b></div>`).join('');
    const n=selected.length;
    const massChange=delta(n*c.mass,selected.reduce((sum,s)=>sum+s.cap.mass,0));
    const total=n*cost(bp);
    $('design-fleet').textContent=n
        ? `Refit restores ${n} selected ${n===1?'ship':'ships'} · ${num(total)} reference cost · ${num(c.mass*n)} t${massChange?' ('+massChange+' t)':''}`
        : 'Select ships before opening Foundry to refit them together. Add to fleet deploys one ship.';
}
