import {PARTS,isWeapon} from '../core/content';
import {deckReserve} from '../core/carriers';
import {mountStats} from '../core/fire-control';
import {makeShip} from '../core/ships';
import type {Blueprint,Part,Ship} from '../core/types';
import {esc} from './dom';
import {sectionDiagram} from './voyage-diagrams';
import {shieldNames} from './voyage-shields';

type Change='Added'|'Removed'|'Moved'|'Changed'|'Shared'|'Installed';
interface Group {name:string;change:Change;parts:Part[]}
const socket=(p:Part)=>p.gx+','+p.gy;
const role=(p:Part)=>p.kind+':'+(p.supportMount??(p.closeDefense?'auxiliary':p.primary?'main':''));
const hull=(p:Part)=>p.kind==='armor'||p.kind==='structure'||p.kind==='bus';
const title=(p:Part)=>p.organ??(p.supportMount==='deck'?'Deck ':p.supportMount==='defense'?'Defensive ':
    p.closeDefense&&isWeapon(p.kind)?'Auxiliary ':'')+PARTS[p.kind].label;

// Compare installed hardware, never transient charge, damage or per-build IDs.
function sameFitting(p:Part,q:Part) {
    return p.maxHp===q.maxHp&&p.maxCharge===q.maxCharge&&p.material===q.material&&p.shape===q.shape&&
        p.spanX===q.spanX&&p.spanY===q.spanY&&p.output===q.output&&p.demand===q.demand&&
        p.weaponScale===q.weaponScale&&p.mountHeading===q.mountHeading&&p.mountArc===q.mountArc&&
        (p.kind!=='shield'||p.sector===q.sector)&&p.deck?.wing===q.deck?.wing&&
        p.deck?.stock===q.deck?.stock&&p.deck?.bombers===q.deck?.bombers&&p.deck?.capacity===q.deck?.capacity&&
        p.deck?.activeLimit===q.deck?.activeLimit&&p.deck?.cycle===q.deck?.cycle;
}

export function partGroups(ship:Ship,other?:Ship,before=false):Group[] {
    const live=ship.parts.filter(p=>p.hp>0);
    const peers=new Map(other?.parts.filter(p=>p.hp>0).map(p=>[socket(p),p]));
    const matched=new Map<Part,Part>();
    // Claim identical sockets first. Extra guns must not borrow the identity of
    // a gun which still exists elsewhere in the same bank.
    if(other?.hull===ship.hull)for(const p of live){
        const q=peers.get(socket(p));
        if(q&&role(q)===role(p)){matched.set(p,q);peers.delete(socket(p));}
    }
    const spare=new Map<string,Part[]>();
    if(other?.hull===ship.hull)for(const q of peers.values()){
        if(hull(q))continue;
        const key=role(q);
        if(!spare.has(key))spare.set(key,[]);
        spare.get(key)!.push(q);
    }
    const groups=new Map<string,Group>();
    for(const p of live){
        const peer=matched.get(p);
        const change:Change=!other?'Installed':peer?sameFitting(p,peer)?'Shared':'Changed':
            spare.get(role(p))?.shift()?'Moved':before?'Removed':'Added';
        const key=change+':'+role(p);
        if(!groups.has(key))groups.set(key,{change,name:title(p),parts:[]});
        groups.get(key)!.parts.push(p);
    }
    const rank=({parts:[p],change}:Group)=>(change==='Shared'?8:0)+(hull(p)?16:0)+
        (change==='Moved'?4:0)+(p.primary&&!p.supportMount?0:1);
    return [...groups.values()].sort((a,b)=>rank(a)-rank(b));
}

function detail(p:Part):string {
    const hp=Math.ceil(p.hp)+' HP';
    if(p.deck){
        const {interceptors,bombers}=deckReserve(p.deck);
        return interceptors+' fighter'+(interceptors===1?'':'s')+' · '+bombers+' bomber'+(bombers===1?'':'s')+' · '+hp;
    }
    const trait=isWeapon(p.kind)?Math.round(mountStats(p).range)+' m reach':
        p.kind==='shield'?shieldNames[p.sector]+' arc':
        p.kind==='reactor'?Math.round(p.output)+' MW output':
        p.kind==='capacitor'?Math.round(p.charge)+' MJ stored':
        p.kind==='armor'?p.material??'steel':p.demand?Math.round(p.demand)+' MW draw':'';
    return trait?trait+' · '+hp:hp;
}

// Same ten units per cell and triangular cut as the underlying plan. A packed
// truss has one selectable outline, while an empty cell has no pointer target.
function outline(p:Part) {
    const x=p.gx*10,y=p.gy*10,w=10*(p.spanX??1),h=10*(p.spanY??1);
    return 'M'+x+' '+y+(p.shape==='wedge'?(p.wedgeSide===-1?'l10 10h-10Z':'h10l-10 10Z'):
        'h'+w+'v'+h+'h-'+w+'Z');
}

function layer(ship:Ship,other?:Ship,before=false) {
    const groups=partGroups(ship,other,before);
    const {svg,viewBox}=sectionDiagram(ship);
    const options=groups.map(({change,name,parts},i)=>
        `<option value="${i}">${other?change+' · ':''}${parts.length} × ${esc(name)}</option>`).join('');
    const targets=groups.map(({change,name,parts},i)=>
        `<g data-group="${i}" data-change="${change}" data-name="${esc(name)}">${parts.map(p=>
            `<path data-part="${p.id}" data-info="${esc(detail(p))}" d="${outline(p)}"/>`).join('')}</g>`).join('');
    return `<div class="ic-part-layer" data-side="${before?'before':'after'}"${before?' hidden':''}>
        <div class="ic-scheme">${svg}<svg aria-hidden="true" class="ic-part-targets" viewBox="${viewBox}">${targets}</svg></div>
        ${groups.length?`<div class="ic-part-tools">
            <select class="ic-part-picker" aria-label="Inspect equipment">${options}</select>
            <button type="button" data-step="-1" aria-label="Previous location">‹</button>
            <span class="ic-part-index" aria-live="polite"></span>
            <button type="button" data-step="1" aria-label="Next location">›</button>
        </div><div class="ic-part-detail"></div>`:'<small>No surviving parts</small>'}
    </div>`;
}

function build(input:Ship|Blueprint) {
    return 'parts' in input?input:makeShip(input,'plan',0,0,0);
}

export function partMap(input:Ship|Blueprint,previous?:Ship|Blueprint):string {
    const ship=build(input),old=previous&&build(previous);
    return `<section class="ic-part-map" aria-label="Inspect ship parts">
        <div class="ic-part-head"><span>Hover or select a part</span>${old?`
          <button type="button" data-plan="before" aria-pressed="false">Before</button>
          <button type="button" data-plan="after" aria-pressed="true">After</button>`:''}</div>
        ${layer(ship,old)}${old?layer(old,ship,true):''}</section>`;
}

function bindLayer(layer:HTMLElement) {
    const picker=layer.querySelector<HTMLSelectElement>('.ic-part-picker');
    if(!picker)return;
    const groups=layer.querySelectorAll<SVGGElement>('[data-group]');
    const overlay=layer.querySelector<SVGSVGElement>('.ic-part-targets')!;
    const index=layer.querySelector<HTMLElement>('.ic-part-index')!;
    const description=layer.querySelector<HTMLElement>('.ic-part-detail')!;
    const arrows=layer.querySelectorAll<HTMLButtonElement>('[data-step]');
    let pinned=groups[0].firstElementChild!,shown:Element;
    function show(part:Element) {
        if(shown===part)return;
        shown?.classList.remove('picked');
        shown?.parentElement?.classList.remove('linked');
        shown=part;
        const group=part.parentElement!,n=Array.prototype.indexOf.call(group.children,part);
        group.classList.add('linked');
        part.classList.add('picked');
        layer.dataset.change=group.dataset.change;
        picker!.value=group.dataset.group!;
        index.textContent=(n+1)+' / '+group.childElementCount;
        description.textContent=group.dataset.name+' · '+part.getAttribute('data-info');
        for(const arrow of Array.from(arrows))arrow.disabled=group.childElementCount===1;
    }
    function pin(part:Element){pinned=part;show(part);}
    picker.onchange=()=>pin(groups[picker.selectedIndex].firstElementChild!);
    for(const arrow of Array.from(arrows))arrow.onclick=()=>pin(arrow.dataset.step==='1'?
        pinned.nextElementSibling??pinned.parentElement!.firstElementChild!:
        pinned.previousElementSibling??pinned.parentElement!.lastElementChild!);
    overlay.onpointerover=e=>{if(e.target instanceof SVGPathElement)show(e.target);};
    overlay.onpointerleave=()=>show(pinned);
    overlay.onclick=e=>{if(e.target instanceof SVGPathElement)pin(e.target);};
    show(pinned);
}

export function bindPartMaps(root:ParentNode):void {
    for(const map of Array.from(root.querySelectorAll<HTMLElement>('.ic-part-map'))){
        if(map.dataset.bound)continue;
        map.dataset.bound='true';
        const layers=map.querySelectorAll<HTMLElement>('.ic-part-layer');
        const tabs=map.querySelectorAll<HTMLButtonElement>('[data-plan]');
        layers.forEach(bindLayer);
        tabs.forEach(tab=>tab.onclick=()=>{
            layers.forEach(layer=>layer.hidden=layer.dataset.side!==tab.dataset.plan);
            tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));
        });
    }
}
