import { HULLS, WEAPONS, UTILITIES, DOCTRINES, WINGS, carrierBayCount } from '../core/content';
import { Mode, Formation } from '../core/voyage-encounters';
import { fit, previewFit, modName, starters, Starter, Upgrade, upgrades } from '../core/voyage-fits';
import { pilotLoadout } from '../core/abilities';
import { activePairs, modKinds, rankOf, newPair } from '../core/hull-mods';
import type { Incident, IncidentKind } from '../core/flight-recorder';
import { Profile, Run, title, patterns, patternName, signals, endings, Ending, endingAvailable,
    sectors, kindName, salvage, formations, reason, offers, spares, spareCost, crewCost, secondPrice, redraw, workshop, hasSecondPick, finished, readRun, chartSites } from '../core/voyage';
import { diagram, stats, systems } from './voyage-diagrams';
import { trial, combination, gridLine, performanceRows, bestChange, voyageGains } from './fitting-preview';
import { chart, icon, wordmark } from './voyage-art';
import { esc, clock } from './dom';
import type { Blueprint } from '../core/types';

export const arrow=icon('arrow');
const note=(s:string)=>`<div class="ic-label">${s}</div>`;
const pad=(n:number)=>String(n).padStart(2,'0');
export const act=(key:string,label:string,style='',extra='')=>`<button type="button" data-action="${key}" class="ic-btn ${style}" ${extra}>${label}</button>`;
const go=(key:string,label:string,extra='')=>act(key,label+arrow,'ic-main',extra);
const muted=(label:string)=>`<small>${label}</small>`;
const active=(yes:boolean)=>`aria-pressed="${yes}"`;
const spareLock=(r:Run,cost:number)=>r.scrap<cost?`disabled title="Requires ${cost} scrap"`:'';
const links=(names:string[])=>names.map(esc).join(' &middot; ');
export const artAt=(depth:number)=>['wake','glass','throat'][Math.min(2,Math.floor(depth/3))];
const actions=(sound:boolean)=>`<div class="ic-utilities">
    ${act('sound',icon(sound?'sound':'mute')+`<span>Sound ${sound?'on':'off'}</span>`,'ic-plain',`aria-label="Sound" ${active(sound)}`)}
    ${act('settings',icon('settings')+'<span>Settings</span>','ic-plain','aria-label="Settings"')}
    ${document.fullscreenEnabled?act('full',icon('screen'),'ic-plain','title="Toggle fullscreen" aria-label="Toggle fullscreen"'):''}</div>`;

export function cover(p:Profile,sound:boolean) {
    const runs=([p.last,p.last==='pilot'?'admiral':'pilot'] as const).map(m=>m&&readRun(p,m)).filter((r):r is Run=>!!r&&!finished(r));
    const run=runs[0];
    return `<div class="ic-cover">
        <div class="ic-cover-copy">
         <h1>${wordmark}</h1>
         <p>Your distress call arrived nine years<br>before you sent it.</p>
         <div class="ic-title-menu">
           ${run?go('continue:'+run.mode,`<span>Continue voyage<small>${title(run.mode)} &nbsp;·&nbsp; ${esc(run.starter.name)} &nbsp;·&nbsp; ${run.depth} / 9 clear</small></span>`):go('modes','New voyage')}
           ${run?act('modes',icon('pilot')+'Voyages','ic-link'):''}
           ${act('archive',icon('archive')+'Archive'+muted(`${p.patterns.length} / ${Object.keys(patterns).length}`),'ic-link')}
           ${act('sandbox',icon('sandbox')+'Sandbox','ic-link')}
           ${act('guide',icon('help')+'How to play','ic-link')}
         </div>
        </div>
        <div class="ic-bottom">${actions(sound)}<div class="ic-release">${act('credits','Credits','ic-plain')}<span>V1.1.0</span></div></div>
        </div>`;
}

export function top(label:string,back:string,sound:boolean){
    return `<div class="ic-top"><div class="ic-breadcrumb">${act('home',icon('mark')+'IRON CHOIR','ic-stamp','aria-label="Main menu"')}
     <i></i>${back?act('back',icon('back')+back,'ic-plain'):''}</div>
     <div class="ic-page-label">${label}</div>${actions(sound)}</div>`;
}

export function modes(p:Profile){
    return `<div class="ic-wrap ic-mode-wrap"><div class="ic-heading"><h2>Choose your command</h2>
      <p>Nine jumps. One life. A separate voyage for each seat.</p></div>
      <div class="ic-modes">${(['pilot','admiral'] as Mode[]).map((m,i)=>{
        const r=readRun(p,m),live=r&&!finished(r);
        return `<div class="ic-role ic-${m}">
        <button data-action="${live?'continue':'hangar'}:${m}" class="ic-role-art">
          <span class="ic-role-corner">${icon(m)} &nbsp; 0${i+1}</span>
          <span class="ic-role-text">${note(m==='pilot'?'One ship &nbsp; / &nbsp; Direct flight':'A fleet &nbsp; / &nbsp; Tactical command')}
            <strong>${title(m)}</strong>
            <span>${m==='pilot'?'Fly by hand. Dodge fire, master two ship skills and build up your hull after every fight.':
             'Pause to give orders. Recruit escorts, refit any flagship and keep the surviving crews together.'}</span>
            <b>${live?`Continue ${esc(r.starter.name)} · ${r.depth}/9`:'Choose '+(i?'a fleet':'a ship')} ${arrow}</b>
          </span></button>
         ${live&&r.phase!=='choice'?act('abandon:'+m,'End voyage','ic-abandon'):''}</div>`;
      }).join('')}</div>
      <p class="ic-center">Parts and ships you discover stay in the archive. Each new crew starts at full strength.</p></div>`;
}

const weapon=(b:Blueprint)=>WEAPONS[b.weapon]?.label??b.weapon;
function skillList(b:Blueprint,admiral=false){
    return `<div class="ic-skill-list">${admiral?'<span><kbd>P</kbd> Take helm</span>':''}${pilotLoadout(b).map((a,i)=>
        `<span title="${esc(a.detail)}"><kbd>${i+1}</kbd> ${esc(a.name)}</span>`).join('')}</div>`;
}
function ratings(b:Blueprint,compare?:Blueprint) {
    const s=stats(b),old=compare&&stats(compare);
    const keys=['speed','turn','range','guns','armor'] as const;
    return `<div class="ic-stats">${keys.map(k=>{
        const changed=old&&s[k]!==old[k];
        return `<div>${muted(k==='range'?'Reach':k)}<b${changed?' class="ic-changed"':''}>${esc(s[k])}</b>
            ${changed?`<span>was ${esc(old[k])}</span>`:''}</div>`;
    }).join('')}</div>`;
}

export function hangar(p:Profile,s:Starter,seed:number) {
    const single=s.mode==='pilot', lead=s.fleet[0];
    return `<div class="ic-wrap ic-hangar">
       <div class="ic-heading"><h2>Choose your ${single?'ship':'fleet'}</h2><p>${single?'Your gunners fire automatically. You fly the ship and trigger its skills.':'Your captains fight on their own. Give an order whenever you want to take charge.'}</p></div>
       <div class="ic-hangar-grid">
          <div class="ic-berths">${starters.filter(x=>x.mode===s.mode).map(b=>{
              const locked=patterns[b.id]&&!p.patterns.includes(b.id);
              return `<button class="ic-berth" data-action="berth:${b.id}" ${active(b===s)} ${locked?'disabled':''}>
                   <span class="ic-mini">${diagram(b.fleet[0])}</span>
                   <span><strong>${esc(b.name)}</strong>${muted(locked?patterns[b.id]:b.role)}</span>${locked?icon('lock'):b===s?icon('check'):''}</button>`;
          }).join('')}</div>
          <div class="ic-blueprint">
            <div class="ic-plan"><div>${note(s.role)}<h3>${esc(s.name)}</h3></div><span>${esc(HULLS[lead.hull].name)} &nbsp; / &nbsp; ${esc(weapon(lead))}</span></div>
            <div class="ic-scheme">${diagram(lead,true)}</div>
            ${!single?`<div class="ic-wingmen">${s.fleet.slice(1).map(b=>`<div><i>${diagram(b)}</i>${esc(b.name)}<small>${esc(weapon(b))}</small></div>`).join('')}</div>`:''}
            ${ratings(lead)}
            ${single?skillList(lead):''}
            <p>${esc(s.description)}</p>
          </div>
       </div>
       <div class="ic-foot"><div class="ic-seed"><label for="ic-seed">Route seed</label>
         <input id="ic-seed" inputmode="numeric" pattern="[0-9]+" maxlength="10" value="${seed}" aria-describedby="ic-seed-error">
         ${act('random',icon('refresh'),'ic-plain','aria-label="Random seed"')}<span id="ic-seed-error" role="status"></span></div>
         ${go('start','Begin voyage')}</div></div>`;
}

function loadout(b:Blueprint) {
    return links([weapon(b),b.defense==='pd'?'Point defense':b.defense==='shield'?'Shields':b.defense==='none'?'No shields':b.defense,
        b.utility&&b.utility!=='standard'?UTILITIES[b.utility].label:b.reactorType||'fission']);
}

function machinery(b:Blueprint){
    const organic=!!HULLS[b.hull].anatomy;
    const power={stable:'Fission',fusion:'Fusion',volatile:'Antimatter',pulse:'Pulse banks'};
    const defense={shield:'Shields',pd:'Point defense',flak:'Flak screen',jammer:'Jammer',none:'Unshielded'};
    const plates=b.armorLayers??1;
    const wing=WINGS[b.wing??'interceptor'];
    return [
        ['Battery',weapon(b)+' · '+(organic?'living':b.batteryLayout??'axial')],
        ['Plating',organic?'Living tissue':plates+' × '+(b.armorMaterial??'steel')+' · '+(b.armorLayout??'uniform')],
        ['Power',organic?'Neural network':power[b.reactorType??'stable']+' · drive '+b.engine],
        ['Defense',defense[b.defense]+(b.defense==='shield'?' · '+b.shieldRadius+'× radius':'')],
        [b.utility==='carrier'?'Flight deck':'Systems',organic?'Regrowth':b.utility==='carrier'?
            carrierBayCount(b)*wing.stock+' '+wing.label+'s':b.utility&&b.utility!=='standard'?UTILITIES[b.utility].label:'Standard'],
        ['Captain',DOCTRINES[b.doctrine].name]
    ];
}

function originalFit(r:Run,b:Blueprint) {
    const same=(ship?:Blueprint)=>ship?.name===b.name&&ship.hull===b.hull;
    return r.starter.fleet.find(same)??upgrades.find(u=>same(u.recruit))?.recruit;
}

// Resolve previews against the same filtered hand and validated blueprint as
// the actual purchase. Browsing a plan never changes the fleet or its journal.
export function plans(r:Run,index:number,yard:boolean,lane:Lane='refit'){
    const compare=yard||r.phase==='draft',base=r.fleet[0];
    const cards=rewardDeck(r,lane).visible;
    const items=compare?[base,...cards.map(u=>u.recruit??fit(r.mode,r.fleet,u)[0])]:r.fleet;
    const b=items[index],u=compare&&index?cards[index-1]:undefined;
    const original=!compare?originalFit(r,b):undefined;
    const gains=original&&items.length===1?voyageGains(original,b):'';
    const condition=u?.recruit?100:r.armor[compare?0:index];
    const heading=compare?(cards[0]?.mod?'Compare upgrades':'Compare fittings'):r.mode==='pilot'?'Ship plans':'Fleet plans';
    const back=yard?'Second pick':compare?'Salvage':'Chart';
    const submit=u?go((yard?'buy:':'take:')+u.id,(yard?'Buy ':u.mod?'Install ':u.recruit?'Recruit ':'Take ')+esc(u.name)+(yard?' · '+secondPrice(r,u)+' scrap':''),yard?spareLock(r,secondPrice(r,u)):''):
        !compare&&index?go('lead:'+index,'Promote '+esc(b.name)):'';
    return `<div class="ic-wrap ic-hangar ic-plans">
        <div class="ic-spread"><h2>${heading}</h2>${resources(r)}</div>
        <div class="ic-hangar-grid">
          <div class="ic-berths${!compare&&items.length===1?' ic-solo-plan':''}">${items.map((bp,i)=>{
              const item=compare&&i?cards[i-1]:undefined;
              const sub=item?summary(bp,item):compare?'Current fitting':(i?'Escort':'In command')+' · '+r.armor[i]+'% armor';
              return `<button data-action="plan:${i}" class="ic-berth" ${active(index===i)}>
                <span class="ic-mini">${diagram(bp)}</span>
                <span><strong>${esc(item?.name??bp.name)}</strong>${muted(esc(sub))}</span>
                ${index===i?icon('check'):''}</button>`;
          }).join('')}
          ${!compare&&items.length===1?`<div class="ic-ship-log">
             ${note('Ship’s log')}<strong>${r.depth} / 9 clear &nbsp; · &nbsp; ${clock(r.ticks/30)} in battle</strong>
             ${r.last?muted('Last crossing &nbsp; / &nbsp; '+esc(r.last.encounter.title)):''}
             ${gains?`<div class="ic-growth">${note('Since launch')}${gains}</div>`:''}
             ${r.picks.length?`<p>Salvage history</p>${muted(links(r.picks.map(patternName)))}`:
               '<p>Each victory brings a choice of salvage. Look for a fitting that works with the hardware you want to keep.</p>'}
          </div>`:''}</div>
          <div class="ic-blueprint${u?' ic-comparison':''}">
            <div class="ic-plan"><div>${note(u?u.recruit?'Recruit':u.mod?'Upgrade · keeps all gear':'Proposed refit':'Current fitting')}
              <h3>${esc(u?.name??b.name)}</h3></div>
              <span>${esc(b.name)} &nbsp; / &nbsp; ${esc(HULLS[b.hull].name)} &nbsp; / &nbsp; ${condition}% armor</span></div>
            ${u?comparison(r,u):`
            <div class="ic-scheme">${diagram(b,true)}</div>
            ${ratings(b,items.length>1?original:undefined)}
            <div class="ic-machinery">${machinery(b).map(([key,value])=>
                `<div>${muted(key)}<b>${esc(value)}</b></div>`).join('')}</div>
            ${equipmentList(b)}
            <div class="ic-spread">${gridLine(b)}${skillList(b,r.mode==='admiral')}</div>`}
          </div>
        </div>
        <div class="ic-foot">${act('back',icon('back')+back)}
          <small>Ratings show the undamaged fitting. Armor wear carries over.</small>${submit}</div>
      </div>`;
}
export function resources(r:Run){
    return `<div class="ic-purse" title="Spend scrap on spare fittings, armor repairs and new reward choices.">${icon('scrap')} ${r.scrap} scrap
      <i></i> ${icon('signal')} ${r.signals.filter(Boolean).length} / 3</div>`;
}
function berth(r:Run){
    return `<div class="ic-crew">
        ${r.fleet.map((b,i)=>`<div class="ic-mate">
           <button class="ic-flag" data-action="lead:${i}" ${i?'title="Make flagship"':'disabled'}>
            <span class="ic-thumb">${diagram(b)}</span>
            <span><strong>${esc(b.name)}</strong><em>${i?'Promote':r.mode==='admiral'?'Flagship':''}</em>
            ${muted(loadout(b))}${equipmentList(b)}</span></button>
           <div class="ic-plate"><span>${r.armor[i]}% armor</span><i><b style="width:${r.armor[i]}%"></b></i></div>
           ${r.armor[i]<100?act('repair:'+i,'Repair · 2','ic-repair',r.scrap<2?'disabled title="Requires 2 scrap"':'title="Restore all armor for 2 scrap"'):''}
        </div>`).join('')}
    </div>`;
}

function dockReport(r:Run){
    const fits=r.last?.fitted;
    if(!fits?.length)return '';
    const {before,ship,pick}=fits[fits.length-1];
    const pair=newPair(before,ship);
    const title=pick.recruit?ship.name+' joined the fleet':ship.name+' · '+pick.name+' installed';
    const gear=pick.mod?combination(before,pick):'';
    return `<div class="ic-fitted${pair?' ic-combo':''}" role="status">${icon('check')}<b>${esc(title)}</b>
        <span>${esc(bestChange(before,ship,pick))}</span>
        ${pair?`<strong>+ ${esc(pair.label)} online</strong>`:gear}
        ${gridLine(ship)}</div>`;
}

// Match by hull and captain so promoting an escort after shopping cannot
// put the previous flagship’s equipment on the new helm display.
export function launchChanges(r:Run){
    return r.fleet.map(b=>{
        const fits=r.last?.fitted?.filter(f=>f.ship.name===b.name&&f.ship.hull===b.hull);
        if(!fits?.length)return;
        const first=fits.find(f=>!f.pick.recruit);
        const pair=first&&newPair(first.before,b);
        return {items:fits.map(f=>f.pick.recruit?'Joined the fleet':f.pick.name).join(' · '),pair:pair?.label};
    });
}

export function route(r:Run,fork:number,shape:Formation){
    const sites=chartSites(r), site=sites[fork], sector=Math.floor(r.depth/3);
    const prices=[...spares(r),...workshop(r)].map(u=>secondPrice(r,u));
    const price=Math.min(...prices,spareCost);
    return `<div class="ic-wrap ic-route">
      <div class="ic-spread"><div class="ic-heading">
        ${note(`Sector &nbsp; 0${sector+1} / 03 &nbsp; · &nbsp; Jump ${pad(r.depth+1)} / 09`)}
        <h2>${esc(sectors[sector])}</h2>
      </div>${resources(r)}</div>
      ${dockReport(r)}
      <div class="ic-map">
        <div class="ic-navigator">
          ${chart(r,fork)}
          <div class="ic-forks">${sites.map((s,i)=>`<button class="ic-fork" data-fork="${i}" ${active(i===fork)}>
             ${icon(s.kind)}<span>${esc(s.title)}${muted(`${kindName[s.kind]} · ${s.enemies.length} hostile${s.enemies.length===1?'':'s'} · +${salvage(s)} scrap`)}</span></button>`).join('')}</div>
        </div>
        <article class="ic-brief">
            ${note(kindName[site.kind]+' &nbsp; / &nbsp; '+['Low','High','Severe'][site.risk-1]+' risk')}
            <h3>${esc(site.title)}</h3><p class="ic-flavor">${esc(site.story)}</p>
            <div class="ic-goal"><strong>${esc(site.objective)}</strong>
            ${muted(site.deadline+'s &nbsp; · &nbsp; '+links(site.enemies))}</div>
            <p>${esc(site.hint)}</p>
            ${go('launch','Jump to battle')}
        </article>
      </div>
      <div class="ic-ready">
        <div class="ic-mast">${note(r.mode==='pilot'?'Your ship':'Your fleet')}
         ${r.mode==='admiral'?`<div class="ic-formation">${(Object.keys(formations) as Formation[]).map(f=>act('formation:'+f,f,'ic-chip',active(f===shape)+` title="${formations[f]}"`)).join('')}</div>`:''}
         ${hasSecondPick(r)?act('yard',icon('scrap')+'Second pick · '+(prices.some(p=>p>price)?'from ':'')+price+' scrap','ic-chip ic-yard',
            spareLock(r,price)||'title="Pick another item before leaving this wreck."'):''}
         ${act('plans',r.mode==='pilot'?'Ship plans':'Fleet plans','ic-plain')}
         ${act('guide',icon('help')+'Controls','ic-plain')}</div>
         ${berth(r)}
        <div class="ic-spread ic-footnotes"><span>${r.mode==='admiral'?formations[shape]:'W thrusts forward · A / D turn · Q / E strafe · Shift brakes · 1 / 2 skills'}</span>
        <span>Seed ${r.seed} &nbsp; · &nbsp; ${act('abandon:'+r.mode,'End voyage','ic-plain')}</span></div>
      </div></div>`;
}

export type Lane='upgrade'|'refit';
function rewardDeck(r:Run,prefer:Lane){
    const refits=r.phase==='draft'?offers(r):spares(r),jobs=workshop(r);
    const improve=!!jobs.length&&(prefer==='upgrade'||!refits.length);
    return {refits,jobs,improve,visible:improve?jobs:refits};
}
function equipmentList(b:Blueprint){
    if(!b.mods?.length)return '';
    const upgrades=modKinds.flatMap(m=>rankOf(b,m)?[modName(m)+(rankOf(b,m)>1?' II':' I')+
        ((m==='field'&&b.defense!=='shield'||m==='deck'&&b.utility!=='carrier')?' (idle)':'')]:[]);
    const paired=activePairs(b);
    return `<span class="ic-installed"><b>${modCount(b)}</b> ${links(upgrades)}
        ${paired.length?`<span>+ ${links(paired.map(p=>p.label))}</span>`:''}</span>`;
}
function summary(b:Blueprint,u:Upgrade){
    // The base recipe may already have bigger mounts fitted in this run.
    return u.mod||u.group!=='battery'||!u.patch?.weapon?u.summary:
        u.summary.split(' · ')[0]+' · '+Math.round(systems(b).range).toLocaleString('en-US')+' m';
}
function gridWarning(b:Blueprint){
    const s=systems(b);
    return s.draw>s.power?'Full demand exceeds output. Batteries can cover a shortfall until they drain.':'';
}
function comparison(r:Run,u:Upgrade){
    const old=r.fleet[0],{ship,removed,added}=previewFit(r.mode,r.fleet,u),job=!!u.mod;
    const side=(b:Blueprint,proposed:boolean,caption:string,parts:string[])=>`<div class="ic-side ${proposed?'ic-proposal':job||!parts.length?'':'ic-removal'}">
        <span class="ic-label">${caption}</span>
        <strong>${parts.length?links(parts):'Nothing removed'}</strong>
        ${trial(b,u,proposed)}
        ${gridLine(b)}</div>`;
    const kept=u.mod?combination(old,u):'';
    return `<div class="ic-sides${u.recruit?' ic-join':''}">
        ${u.recruit?'':side(old,false,job?'On board':removed.length?'− Removes':'Current',job?[old.name+' · '+modCount(old)]:removed)}
        ${side(ship,true,u.recruit?'+ Joins the fleet':job?'+ Keeps all gear':'+ Installs',job?[u.summary]:added)}
      </div>
      <div class="ic-summary-diff">
        ${performanceRows(old,ship,u,5)}
        <div class="ic-impact-note"><p>${esc(u.detail)}</p>${kept}
          ${skillList(ship,r.mode==='admiral')}
          ${gridWarning(ship)?`<small class="ic-minus">${gridWarning(ship)}</small>`:''}
        </div>
      </div>
      <details class="ic-particulars"><summary>Full ship plan and equipment</summary>
        <div class="ic-scheme">${diagram(ship,true)}</div>
        ${ratings(ship,u.recruit?undefined:old)}
        <div class="ic-machinery">${machinery(ship).map(([key,value])=>`<div>${muted(key)}<b>${esc(value)}</b></div>`).join('')}</div>
        ${equipmentList(ship)}
      </details>`;
}
function modCount(b:Blueprint){
    const n=b.mods?.length??0;
    return n?n+' upgrade'+(n===1?'':'s'):'Base fitting';
}
function rewardCards(r:Run,visible:Upgrade[],buy:boolean){
    const b=r.fleet[0];
    return `<div class="ic-cards">${visible.map((u,i)=>{
        const {ship,removed,added}=previewFit(r.mode,r.fleet,u);
        const cost=secondPrice(r,u);
        const label=buy?(u.recruit?'Recruit':u.mod?'Install':'Buy')+' · '+cost+' scrap':u.mod?'Install upgrade':u.recruit?'Recruit ship':'Apply refit';
        const change=removed.length?`<span class="ic-loss"><b>− Removes</b> ${links(removed)}</span>`:
            `<span class="ic-keeps"><b>+ ${u.recruit?'Joins':u.mod?'Keeps all gear':'Adds'}</b> ${u.mod?'':links(added)}</span>`;
        const benefit=combination(b,u);
        const combo=!u.recruit&&newPair(b,ship);
        const group=combo?'Pair ready':(u.rare?'Alien · ':'')+u.group;
        return `<article class="ic-offer ${u.rare?'ic-rare':u.mod?'ic-mod':''}${combo?' ic-combo':''}" data-pick="${u.id}">
          <button class="ic-inspect" data-action="inspect:${i+1}" type="button">
           <span class="ic-offer-heading"><span class="ic-card-cap">${icon(u.group)}
              <span class="ic-label">${group}${u.mod&&!combo?' · '+(rankOf(b,u.mod)+1)+' / 2':''}</span></span>
              <span class="ic-caption">Preview ${arrow}</span></span>
           <strong>${esc(u.name)}</strong>
           <span class="ic-sub">${esc(summary(ship,u))}</span>
           ${trial(ship,u)}
           ${change}
           ${performanceRows(b,ship,u)}
           ${u.mod?benefit||`<span class="ic-linkage">${esc(u.detail)}</span>`:`<span class="ic-card-text">${esc(u.detail)}</span>`}
           ${systems(ship).draw>systems(ship).power?gridLine(ship):''}
          </button>
          ${act((buy?'buy:':'take:')+u.id,label+arrow,'ic-card',`aria-label="${esc(label+' · '+u.name)}" ${buy?spareLock(r,cost):''}`)}
        </article>`;
    }).join('')||(buy?'<p>No spare fits this ship. Promote another flagship or return to the chart.</p>':'<p>No new equipment fits this hull. Take the scrap or promote another ship.</p>')}</div>`;
}

function rewards(r:Run,buy:boolean,lane:Lane) {
    const last=r.last!,{refits,jobs,improve,visible}=rewardDeck(r,lane),lead=r.fleet[0];
    const other=refits.some(u=>u.recruit)?'Refits & crew':'Refits';
    const tab=(key:Lane,label:string,count:number,on:boolean)=>act('lane:'+key,label+' <span>'+count+'</span>','ic-choice',
        active(on)+(count?'':' disabled'));
    const crewDeal=buy?[...refits,...jobs].some(u=>secondPrice(r,u)===crewCost):jobs.length&&refits.some(u=>u.recruit);
    const explanation=crewDeal?`${buy?'Second pick':'One free pick'}. Pair a recruit with an upgrade for ${crewCost} scrap total.`:
        buy?`Pick one more for ${spareCost} scrap before jumping.`:improve?'One free pick. Upgrades stay on this ship for the run.':'One free pick. Check what leaves your ship.';
    const reroll=redraw(r);
    const current=`<span><strong>${esc(lead.name)}${lead.mods?.length?' · '+modCount(lead):''}</strong> &nbsp; · &nbsp; ${loadout(lead)}</span>
       ${gridLine(lead)}
       ${!buy&&last.lost.length?`<b class="ic-danger">Lost &nbsp; ${links(last.lost)}</b>`:''}
       ${!buy&&last.gains.length?`<b>Unlocked &nbsp; ${links(last.gains.map(patternName))}</b>`:''}`;
    return `<div class="ic-wrap ic-rewards${buy?' ic-spares':''}">
      <div class="ic-spread"><div class="ic-heading">
        ${note(esc(last.encounter.title)+(buy?' &nbsp; / &nbsp; Last chance':` clear &nbsp; · &nbsp; ${clock(last.ticks/30)} &nbsp; · &nbsp; +${last.bounty} scrap`))}
        <h2>${buy?'Second pick':'Choose your salvage'}</h2>
      </div>${resources(r)}</div>
      ${r.mode==='admiral'&&r.fleet.length>1?`<details class="ic-draft-crew">
        <summary class="ic-summary">${current}<span class="ic-manage">Change flagship &amp; repair ${arrow}</span></summary>
        ${berth(r)}</details>`:`<div class="ic-summary">${current}</div>`}
      <div class="ic-selector"><div class="ic-lanes" role="group" aria-label="Salvage type">
        ${tab('upgrade','Upgrades',jobs.length,improve)}
        ${tab('refit',other,refits.length,!improve)}
      </div><span>${buy&&!jobs.length&&lead.mods?.length?'One upgrade per wreck. ':''}${explanation}</span></div>
      ${rewardCards(r,visible,buy)}
      <div class="ic-foot">
        ${buy?act('back',icon('back')+'Return to chart'):
            act('reroll',icon('refresh')+reroll.label+' · 1 scrap','',reroll.allowed?'':'disabled')}
        ${visible.length?act('plans',improve?'Compare upgrades':'Compare fittings'):''}
        ${buy?'':act('take:scrap','Take 2 scrap instead '+arrow,'ic-skip')}
      </div>
    </div>`;
}
export const draft=(r:Run,lane:Lane='upgrade')=>rewards(r,false,lane);
export const yard=(r:Run,lane:Lane='refit')=>rewards(r,true,lane);

export function mystery(r:Run) {
    if(r.phase==='choice'){
        return scene('ending','First Voice &nbsp; / &nbsp; The last transmission','The call is yours',
            'A transmitter hangs in the dark. The brass is warm where your hand will rest. Its needle points nine years into the past.',
            `<div class="ic-responses">${(Object.keys(endings) as Ending[]).map(id=>act('ending:'+id,
                endings[id].choice+(endingAvailable(r,id)?arrow:muted('Needs all three signals')),'',endingAvailable(r,id)?'':'disabled')).join('')}</div>`);
    }
    const s=signals[r.depth], index=r.signals.length;
    return scene(['box','lens','diver'][index],`Signal 0${index+1} / 03 &nbsp; · &nbsp; ${esc(r.last!.encounter.title)} clear`,s.name,s.story,
        `<div class="ic-responses">
        ${act('listen',`<span>${s.take}${muted(`Keep the signal · ${r.known.includes(s.pattern)?'Recovered':'Discover'} ${patternName(s.pattern)}`)}
           ${r.signals.every(Boolean)?muted(index===2?'Complete the chord · Reveal the transmitter':'Collect all three to locate the transmitter'):''}</span>`+icon('signal'))}
        ${act('leave',`<span>${s.leave}${muted('Gain 2 scrap · Repair 20% armor on every ship')}</span>`+icon('scrap'))}
        </div>`);
}

export function scene(image:string,label:string,headline:string,text:string,footer:string,record=''){
    return `<div class="ic-wrap ic-scene${record?' ic-result':''}"><div class="ic-illustration" style="background-image:var(--art-${image})">${record}</div>
        <div class="ic-story">${note(label)}<h2>${esc(headline)}</h2><p>${esc(text)}</p>${footer}</div></div>`;
}

const incidentName:Record<IncidentKind,string>={
    impact:'Hull collision',rock:'Rock impact',fire:'Weapon hit',storm:'Storm damage',other:'Hull damage',
    'own-reactor':'Own reactor breached','nearby-reactor':'Nearby reactor blast',
    'own-capacitor':'Own capacitor burst','nearby-capacitor':'Nearby capacitor blast',breach:'Containment blast'
};
function incidentLines(ship:Blueprint,rows:Incident[]){
    const timeline:Incident[]=[];
    // Collapse a sustained stream for display without losing the order of
    // events such as a collision, a ruptured core and a second blast.
    for(const hit of rows){
        const last=timeline[timeline.length-1];
        if(last&&last.kind===hit.kind&&hit.tick-last.tick<=15){
            last.tick=hit.tick;
            last.damage+=hit.damage;
            last.lost=[...new Set([...last.lost,...hit.lost])];
        } else timeline.push({...hit});
    }
    return `<div class="ic-blackbox">${note('Last damage &nbsp; / &nbsp; '+esc(ship.name))}
        ${timeline.map(hit=>`<div><time>${clock(hit.tick/30)}.${Math.floor(hit.tick%30/3)}</time>
        <span>${incidentName[hit.kind]}${hit.lost.length?muted('Lost '+links(hit.lost)):''}</span>
        <b>−${hit.damage<1?'&lt;1':Math.round(hit.damage).toLocaleString('en-US')} HP</b></div>`).join('')}</div>`;
}
function finalFitting(r:Run){
    const log=r.last?.log,b=log?.ship??r.fleet[0];
    if(!b)return '';
    const original=originalFit(r,b);
    const gains=original?voyageGains(original,b):'';
    return `<div class="ic-final">
        <div class="ic-built"><div class="ic-scheme">${diagram(b)}</div>
            <div>${note('Final fitting &nbsp; / &nbsp; '+esc(b.name))}
            <strong>${loadout(b)}</strong>${equipmentList(b)}</div></div>
        ${gains?`<div class="ic-growth">${note('Rated change since launch')}${gains}</div>`:''}
        ${log?incidentLines(b,log.rows):''}</div>`;
}
export function endPage(r:Run) {
    const ending=r.ending&&endings[r.ending];
    const label=`${title(r.mode)} &nbsp; / &nbsp; ${ending?'Voyage complete':'Voyage lost'}`;
    const site=r.last?.encounter;
    const log=r.last?.log;
    const hits=log?.rows.map(h=>h.kind)??[];
    const collision=hits.includes('impact')||hits.includes('rock');
    const tip=collision||hits.includes('nearby-reactor')||hits.includes('nearby-capacitor')?
        r.mode==='pilot'?pilotLoadout(log!.ship)[0].id==='reverse'?
            'Press 1 for Crash reverse to brake and back away. Keep your bow on target. Even a shattered hull can still hit you.':
            'Hold Q or E and tap 1 to dodge sideways. Shift brakes. A drifting wreck can still hit you.':
            'Pull the flagship out before contact. A wreck can still drift into your formation.':
        hits.includes('own-reactor')?'A reactor on your ship ruptured. Keep a fresh belt of armor between the core and incoming fire.':
        hits.includes('storm')?'The outer storm ate into your hull. Turn back inside the ring before you lose propulsion.':'';
    const advice=r.cause==='scuttled'?'The crew made it back to port. Your discoveries are safe.':
        tip&&(r.cause==='adrift'||r.cause==='lost')?tip:
        r.cause==='disarmed'?'Your last battery went silent. Turn the damaged side away to protect the guns that can still fire.':
        r.cause==='cargo'?'Fly ahead of the courier to draw fire. Keep its path to the beacon open.':
        site?.kind==='control'?'Hold the ring alone to run up your clock. If time runs out you need a lead. A tie closes the passage.':
        r.cause==='clock'&&site?.kind==='convoy'?'The vault missed the beacon. Clear the eastern lane and keep your own ships off its course.':
        r.cause==='clock'&&site?.kind==='hunt'?'Concentrate fire on a damaged ship. A powered fragment with a working gun can still fight.':
        r.cause==='clock'&&site?.kind==='raid'?'Slip past the escorts and focus on '+site.target+'. The guards can be left behind.':
        site?.hint??'A fresh route waits on the chart.';
    return scene(ending?'ending':artAt(r.depth),label,ending?ending.name:log&&r.cause==='adrift'?log.ship.name+' went dark':reason[r.cause],ending?ending.story:advice,
        `<div class="ic-run-stats">
            <strong>${esc(r.starter.name)} · ${r.depth} / 9 clear · ${clock(r.ticks/30)} in battle</strong>
            ${muted(`Route ${r.seed}${r.last?' &nbsp; / &nbsp; '+esc(r.last.encounter.title):''}`)}
            ${r.picks.length?`<details><summary>Salvage history · ${r.picks.length} ${r.picks.length===1?'pick':'picks'}</summary>
                ${muted(links(r.picks.map(patternName)))}</details>`:''}
            ${r.lost.length?muted('Lost &nbsp; '+links(r.lost)):''}
            ${r.unlocks.length?`<b>Unlocked &nbsp; ${links(r.unlocks.map(patternName))}</b>`:''}
        </div>
        <div class="ic-responses">${go('retry',ending?'Another voyage':'Fly again')}
          ${act('hangar:'+r.mode,'Change '+(r.mode==='pilot'?'ship':'fleet'))}</div>`,finalFitting(r));
}

export function archive(p:Profile,tab:string){
    const menu=[['patterns','Blueprints'],['log','Voyages'],['echoes','Transmissions']];
    const index=Object.keys(patterns);
    const rows=tab==='patterns'?`<div class="ic-patterns">${index.map(id=>{
        const on=p.patterns.includes(id),b=starters.find(s=>s.id===id),u=upgrades.find(u=>u.id===id);
        return `<article class="${on?'found':''}"><div class="ic-pattern-mark">${b?diagram(b.fleet[0]):icon(u!.group)}</div>
        <div>${note(b?title(b.mode)+' · '+b.role:u!.group+(u!.admiralOnly?' · Admiral':''))}
            <strong>${esc(patternName(id))}</strong><p>${esc(on?(b?b.description:u!.detail):patterns[id])}</p></div>${icon(on?'check':'lock')}</article>`;
    }).join('')}</div>`:tab==='log'?`<div class="ic-records">${p.records.map(e=>{
        const starter=starters.find(s=>s.id===e.starter)!;
        return `<article>${icon(starter.mode)}<div><strong>${esc(starter.name)} &nbsp; · &nbsp; ${e.ending?endings[e.ending].name:reason[e.cause]}</strong>
            ${muted(links(e.build.map(patternName))||'Original fitting')}</div>
            ${muted('Seed '+e.seed)}<b>${e.cleared} / 9</b><span>${clock(e.ticks/30)}</span></article>`;
    }).join('')||'<p>The log keeps your last twelve journeys. No ship has yet made the crossing.</p>'}</div>`:
    `<div class="ic-echoes">${(Object.keys(endings) as Ending[]).map(id=>{
        const on=p.endings.includes(id);
        return `<article>${icon(on?'signal':'lock')}<h3>${on?endings[id].name:'Unheard'}</h3>
        <p>${on?endings[id].story:id==='open'?'Carry all three signals to First Voice.':'Decide what becomes of the distress call.'}</p></article>`;
    }).join('')}</div>`;
    return `<div class="ic-wrap ic-archive"><div class="ic-heading"><h2>Archive</h2>
      <p>${p.patterns.length} / ${index.length} discoveries &nbsp; · &nbsp; ${p.cleared} jumps &nbsp; · &nbsp; ${p.victories} crossings &nbsp; · &nbsp; ${p.defeats} losses</p></div>
      <div class="ic-tabs">${menu.map(([k,s])=>act('tab:'+k,s,'ic-chip',active(tab===k))).join('')}</div>${rows}
      <p>New blueprints widen your choices. Each loss leaves the archive intact.</p></div>`;
}
