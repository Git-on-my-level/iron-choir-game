import {commandSection,type Deployment} from '../core/voyage';
import type {Ship, Vec, Contact} from '../core/types';
import {pilotSkills, type PilotSkill} from '../core/abilities';
import {deckReserve} from '../core/carriers';
import {isGuided} from '../core/content';
import {closingHull, evasiveCue, limitedPower} from './voyage-hazards';
import {clamp, dist} from '../core/math';
import {Encounter,guardianIntegrity,patrolDisabled} from '../core/voyage-encounters';
import {trackForRoot} from '../core/observation';
import type {GameApp} from './main';
import {$, clock, esc} from './dom';
import {pilotTracks} from './pilot';
import {readBatteries,paintBatteries} from './voyage-battery';
import {fittedFaces,shieldNames,shieldReadout} from './voyage-shields';

interface Brief extends Encounter {
    mode:'pilot'|'admiral';
    depth:number;
    guardian:boolean;
    roots:string[];
    changes:({items:string;pair?:string}|undefined)[];
}

function write(node:HTMLElement, value:string) {
    if(node.textContent!==value)node.textContent=value;
}
function level(node:HTMLElement, value:number) {
    const width=Math.round(clamp(value,0,1)*100)+'%';
    if(node.style.width!==width)node.style.width=width;
}
const distance=(meters:number)=>meters<1000?Math.round(meters)+' m':(meters/1000).toFixed(1)+' km';
const sum=(values:number[])=>values.reduce((n,v)=>n+v,0);
const faceStrip=shieldNames.map((name,i)=>
    `<span data-sector="${i}"><span>${name}</span><i><em></em></i><span></span></span>`).join('');

function paintFaces(strip:HTMLElement,alert:HTMLElement,ship:Ship|undefined,fitted:number) {
    strip.hidden=!ship||!fitted;
    if(!ship||!fitted){
        alert.hidden=true;
        return;
    }
    const {faces,weak}=shieldReadout(ship,fitted);
    for(const [i,f] of faces.entries()){
        const node=strip.children[i] as HTMLElement;
        if(node.dataset.state!==f.state)node.dataset.state=f.state;
        write(node.lastElementChild as HTMLElement,f.label);
        level(node.querySelector('em')!,f.fraction);
    }
    alert.hidden=!weak;
    if(weak){
        if(alert.dataset.state!==weak.state)alert.dataset.state=weak.state;
        write(alert,weak.name+' '+weak.state);
    }
}

function capability(s:Ship) {
    if(s.cap.brains===0)return 'Neural link lost';
    if(!s.cap.generation&&!s.cap.stored)return 'Power lost';
    if(!s.cap.acceleration)return 'Drive offline';
    if(!s.cap.turn)return 'Turn offline';
    if(!s.cap.armed&&s.cap.hangars)return (s.cap.reserveCraft||0)+' craft in reserve';
    return s.cap.armed+'/'+s.cap.weapons+' mounts linked';
}

function flightLine(s:Ship) {
    if(!s.cap.hangars)return;
    const f=s.flight;
    const reserve=f?.stock??s.cap.reserveCraft??0;
    const progress=f?.progress??(s.staticParts?.modules||s.parts).reduce((n,p)=>
        p.deck?Math.max(n,p.deck.progress/p.deck.cycle):n,0);
    const state=!reserve?'Empty':f&&!f.available?'No power':
        f?.mode==='hold'||f?.mode==='recall'?'Held':progress>=1?'Ready':'Deck '+Math.floor(progress*100)+'%';
    const limit=(s.staticParts?.modules??s.parts).reduce((sum,p)=>sum+(p.hp>0&&p.deck?p.deck.activeLimit:0),0);
    const line=state+' · '+(f?.active??0)+'/'+limit+' out';
    if(s.initial.wingMix!==undefined){
        let fighters=0,bombers=0;
        for(const p of s.staticParts?.modules??s.parts)if(p.hp>0&&p.deck){
            const stock=deckReserve(p.deck);
            fighters+=stock.interceptors;bombers+=stock.bombers;
        }
        return line+' · Reserve '+fighters+' fighters / '+bombers+' bombers';
    }
    return line+' · '+reserve+' left';
}

type Camera={x:number;y:number;zoom:number};

// Bind controls once per encounter. The tactical tray, pause previews, pilot instruments
// and skills keep their existing owners and input paths throughout the battle.
export class VoyageHud {
    private brief?:Brief;
    private expanded=false;
    private rows=new Map<string,HTMLButtonElement>();
    private faces=new Map<string,number>();
    private following?:Camera;
    private aim?:Camera;
    private sampled=-1;
    private guns?:{ship:Ship;tick:number;special:number;drive:number;style:string;paused:boolean};
    private hazardId?:string;
    private hazardTone?:string;
    private impact?:Ship['lastImpact'];
    private opening?:{width:number;height:number};

    constructor(private app:GameApp,private onMenu:()=>void) {}

    begin(data:Brief) {
        this.end();
        this.brief=data;
        this.expanded=this.app.deck.expanded;
        if(this.expanded)this.app.deck.layout(false);
        document.body.classList.add('voyage-battle');
        document.body.classList.toggle('voyage-pilot',data.mode==='pilot');
        const hud=document.createElement('div');
        hud.id='voyage-hud';
        hud.classList.toggle('v-guardian',data.guardian);
        hud.innerHTML=`
          <section class="v-brief" aria-label="Battle objective">
            <div class="v-kicker"><svg width="22" height="22" viewBox="0 0 28 28" aria-hidden="true">
              <path d="M14 1 18 10 27 14 18 18 14 27 10 18 1 14 10 10Z M14 8 11 14 14 20 17 14Z" fill="currentColor" fill-rule="evenodd"/>
              <circle cx="14" cy="14" r="11" stroke="currentColor" fill="none" opacity=".55"/></svg>
              ${String(data.depth+1).padStart(2,'0')} / 09 <span>·</span> ${esc(data.zone)}${data.guardian?' · Guardian':''}</div>
            <h2>${esc(data.title)}</h2>
            <div id="voyage-objective">${esc(data.objective)}</div>
            <div id="voyage-progress"></div>
            <div class="v-gauge" id="voyage-meter"><i id="voyage-fill"></i><i id="voyage-rival"></i></div>
            <button id="voyage-waypoint" hidden></button>
            <button id="voyage-rival-track" hidden></button>
            <div id="voyage-bearing" hidden><svg viewBox="-14 -14 28 28" width="30" height="30" aria-hidden="true">
              <circle r="12" fill="none" stroke="currentColor" stroke-dasharray="1 2.15"/>
              <path d="M10 0 -6 -6 -3 0 -6 6Z" fill="currentColor"/></svg><span></span></div>
            <p id="voyage-hint">${esc(data.hint)}</p>
            <section id="voyage-skills" aria-label="Fitted pilot skills" hidden></section>
            <div id="voyage-hazard" hidden>
              <svg width="28" height="28" viewBox="-14 -14 28 28" aria-hidden="true">
                <circle r="12" fill="none" stroke="currentColor" stroke-dasharray="3 3.28"/>
                <path d="M10 0 -6 -6 -3 0 -6 6Z" fill="currentColor"/>
              </svg>
              <div><strong>Collision risk</strong> <span id="voyage-closure"></span>
                <div id="voyage-obstacle"></div>
              </div>
              <b id="voyage-evade" role="status"></b>
            </div>
            <div id="voyage-impact" role="status" hidden></div>
          </section>
          <aside class="v-wing" aria-label="Battle controls">
            <div class="v-controls">
              <time id="voyage-clock" aria-label="Time remaining"></time>
              <button id="voyage-toggle"><span></span> <kbd>Space</kbd></button>
              <button id="voyage-menu" aria-label="Battle menu" title="Briefing and settings">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3H15M1 8H15M1 13H15" stroke="currentColor" stroke-width="1.5"/></svg>
              </button>
            </div>
            <div id="voyage-roster">
              <div class="v-group"><b id="voyage-selected"></b><button id="voyage-all">Select all</button><button id="voyage-map" title="Frame the battle and follow the fleet [V]. Pan or zoom for free view.">Track</button></div>
              <div id="voyage-ships"></div>
              <small>Shift-click to combine ships</small>
            </div>
            <div id="voyage-vitals">
              <div><span>Hull</span><b id="voyage-hull"></b></div>
              <div class="v-gauge"><i id="voyage-integrity"></i></div>
              <div><span id="voyage-defense">Shields</span><span id="voyage-shield-alert" class="v-shield-alert" hidden></span><b id="voyage-charge"></b></div>
              <div class="v-gauge" id="voyage-neural" hidden><i id="voyage-shield"></i></div>
              <section id="voyage-faces" class="v-faces" aria-label="Shield charge by face" hidden>${faceStrip}</section>
              <small id="voyage-capability"></small>
              <small id="voyage-stranded" hidden></small>
              <div id="voyage-camera">
                <button id="voyage-look"><span></span> <kbd>V</kbd></button>
                <small id="voyage-pan"></small>
              </div>
              <small id="voyage-power" hidden></small>
              <section id="voyage-banks" aria-label="Automatic batteries"></section>
              <section id="voyage-new" hidden></section>
            </div>
          </aside>
          <div id="voyage-guide">Drag to select <i></i> Right-click to move or attack <i></i> Space to pause and plan</div>`;
        $('battlefield').append(hud);
        $('voyage-menu').onclick=()=>this.onMenu();
        $('voyage-toggle').onclick=()=>this.app.togglePause();
        $('voyage-look').onclick=()=>this.app.pilot.toggleCamera();
        $('voyage-map').onclick=()=>{
            if(this.following)this.following=undefined;
            else this.app.frameMap();
            this.cameraState();
        };
        $('voyage-all').onclick=()=>this.app.select(this.fleet().map(s=>s.id));
        $('voyage-waypoint').onclick=()=>this.waypoint();
        $('voyage-rival-track').onclick=()=>{
            const a=this.app,w=a.world;
            if(w.ended||!data.hunter)return;
            const hero=w.ships.find(s=>s.id===a.view.hero);
            const tracks=hero?pilotTracks(w,hero):w.contacts[0].values();
            const rival=trackForRoot(tracks,'r'+data.enemies.length,w.time);
            if(!rival||rival.neutral||rival.team!==1||w.time-rival.seen>.5)return;
            if(hero)a.pilot.target(rival.id);
            else if(a.selected().length)a.issueMission('engage',rival.id);
        };
        for(const root of data.roots){
            const ship=commandSection(this.app.world,root);
            if(ship)this.faces.set(root,fittedFaces(ship));
            const row=document.createElement('button');
            row.dataset.voyageRoot=root;
            row.innerHTML=`<span><b></b><span class="v-shield-alert" hidden></span><strong></strong></span>
                <span class="v-gauge"><i></i></span><small></small>
                <span class="v-faces" aria-label="Shield charge by face" hidden>${faceStrip}</span>`;
            row.onclick=e=>{
                const s=this.fleet().find(s=>s.root===root);
                if(!s)return;
                const ids=new Set(e.shiftKey?this.app.view.selected:[]);
                if(ids.has(s.id))ids.delete(s.id);else ids.add(s.id);
                this.app.select([...ids]);
            };
            $('voyage-ships').append(row);
            this.rows.set(root,row);
        }
        this.render();
    }

    end() {
        if(!this.brief)return;
        this.brief=undefined;
        this.guns=undefined;
        this.hazardTone=this.hazardId=this.impact=undefined;
        this.opening=undefined;
        this.following=this.aim=undefined;this.sampled=-1;
        this.rows.clear();
        this.faces.clear();
        document.getElementById('voyage-hud')?.remove();
        document.body.classList.remove('voyage-battle','voyage-pilot');
        if(this.expanded)this.app.deck.layout(true);
    }

    // Fit the opening and the V shortcut between the real HUD panels. Chart
    // geometry and fresh sensor tracks are the only nonfriendly positions here.
    private extent(d:Deployment):Camera|undefined {
        const {renderer}=this.app,w=d.world;
        const points=[...d.roots.map(id=>commandSection(w,id)),this.payload()]
            .filter((s):s is Ship=>!!s).map(s=>({x:s.x,y:s.y,r:s.radius}));
        const mark=d.site.target&&trackForRoot(w.contacts[0].values(),'r1',w.time);
        for(const t of w.contacts[0].values())if(!t.neutral&&t.team===1&&w.time-t.seen<=.5&&
            (t.assessment!=='unarmed'||t===mark))
            points.push({x:t.x,y:t.y,r:t.radius});
        if(w.objective?.point)points.push({...w.objective.point,r:w.objective.radius});
        if(!points.length||!renderer.width||!renderer.height)return;
        let x0=Math.min(...points.map(p=>p.x-p.r)),x1=Math.max(...points.map(p=>p.x+p.r));
        let y0=Math.min(...points.map(p=>p.y-p.r)),y1=Math.max(...points.map(p=>p.y+p.r));
        const ww=renderer.width,hh=renderer.height;
        const l=Math.max(50,ww*.064),r=ww-Math.min(295,ww*.275);
        const top=Math.min(211,hh*.31),bottom=hh-Math.min(146,hh*.22);
        const fit=(width:number,height:number)=>Math.min((r-l)/Math.max(650,width),(bottom-top)/Math.max(420,height));
        // A distant side objective has its own edge marker. Keep the fleet
        // legible and hand the camera back to the battle once the clock runs.
        const pod=d.recovery;
        if(d.mode==='admiral'&&!w.tick&&pod&&!pod.collectedBy){
            const left=Math.min(x0,pod.x-pod.radius),right=Math.max(x1,pod.x+pod.radius);
            const up=Math.min(y0,pod.y-pod.radius),down=Math.max(y1,pod.y+pod.radius);
            if(fit(right-left,down-up)>=.8*fit(x1-x0,y1-y0)){
                x0=left;x1=right;y0=up;y1=down;
            }
        }
        const zoom=clamp(fit(x1-x0,y1-y0),.004,1.4);
        return {zoom,x:(x0+x1)/2+(ww-l-r)/2/zoom,y:(y0+y1)/2+(hh-top-bottom)/2/zoom};
    }

    frame(d:Deployment) {
        const target=this.extent(d);
        if(!target)return;
        Object.assign(this.app.view,target);
        this.following=d.mode==='admiral'&&!this.app.view.reducedMotion?target:undefined;
        this.aim=target;this.sampled=d.world.tick;
        const {width,height}=this.app.renderer;
        this.opening=d.mode==='admiral'&&d.world.tick===0?{width,height}:undefined;
        this.cameraState();
    }

    private cameraState(){
        const el=document.getElementById('voyage-map');
        if(!el)return;
        el.setAttribute('aria-pressed',String(!!this.following));
        write(el,this.app.view.reducedMotion?'Map':'Track');
    }

    // Only continue to move a camera we last placed. Every existing manual
    // camera path (including minimap and arrow keys) therefore wins immediately.
    track(dt:number){
        const old=this.following,a=this.app,d=a.tour.active?.voyage;
        const {view:v,world:w}=a;
        if(d&&this.opening&&this.aim){
            if(w.tick||v.drag||v.zoom!==this.aim.zoom||v.x!==this.aim.x||v.y!==this.aim.y)this.opening=undefined;
            else if(this.opening.width!==a.renderer.width||this.opening.height!==a.renderer.height){
                this.frame(d);return;
            }
        }
        if(!old||!d||v.hero||w.ended||a.modalOpen)return;
        if(v.reducedMotion||old.x!==v.x||old.y!==v.y||old.zoom!==v.zoom){
            this.following=undefined;this.cameraState();return;
        }
        if(w.paused||v.drag||v.pending||$('space').matches(':active'))return;
        if(w.tick-this.sampled>=3){
            this.aim=this.extent(d);
            this.sampled=w.tick;
        }
        const target=this.aim;
        if(!target)return;
        const ease=1-Math.exp(-Math.min(.1,dt)*3.6);
        v.x+=(target.x-v.x)*ease;v.y+=(target.y-v.y)*ease;
        v.zoom+=(target.zoom-v.zoom)*(target.zoom<v.zoom?ease:ease*.45);
        this.following={x:v.x,y:v.y,zoom:v.zoom};
    }

    private fleet() {
        return Array.from(this.rows.keys(),id=>commandSection(this.app.world,id))
            .filter((s):s is Ship=>!!s);
    }

    private payload() {
        const w=this.app.world,o=w.objective;
        if(!o?.targetRoot)return;
        return w.ships.find(s=>s.team===0&&s.root===o.targetRoot&&s.parts.some(p=>p.id===o.payloadId&&p.hp>0));
    }

    private waypoint() {
        const a=this.app,o=a.world.objective;
        if(a.view.hero||a.world.ended||!a.selected().length)return;
        if(!o){
            const contact=trackForRoot(a.world.contacts[0].values(),'r1',a.world.time);
            if(contact&&!contact.neutral&&contact.team===1&&a.world.time-contact.seen<=.5)
            {
                if(contact.snapshot?.organic)a.order({type:'target',focus:'brain',ships:a.selected().map(s=>s.id)},'player',false);
                a.issueMission('engage',contact.id);
            }
            return;
        }
        if(o.kind==='control'||o.kind==='rendezvous')a.issueMission('move',undefined,{...o.point});
        else {
            const ally=this.payload();
            if(ally&&!a.view.selected.has(ally.id))a.issueMission('escort',ally.id);
        }
    }

    render() {
        const b=this.brief;
        if(!b)return;
        const a=this.app,w=a.world,o=w.objective;
        $('voyage-hud').hidden=w.ended||a.modalOpen;
        if(w.ended||a.modalOpen)return;
        const remaining=b.deadline===undefined?undefined:Math.max(0,Math.ceil(b.deadline-w.time));
        const timer=$('voyage-clock');
        write(timer,clock(remaining??w.time));
        const label=remaining===undefined?'Elapsed time':'Time remaining';
        timer.setAttribute('aria-label',label);
        timer.title=remaining===undefined?'Elapsed · No time limit':label;
        timer.classList.toggle('v-urgent',remaining!==undefined&&remaining<=15);
        write($('voyage-toggle').querySelector('span')!,w.paused?w.tick?'Resume':'Start':'Pause');
        $('voyage-toggle').classList.toggle('v-paused',w.paused);
        $('voyage-hint').hidden=!w.paused||!b.hint;
        $('voyage-guide').hidden=!!a.view.hero||(!w.paused&&w.time>10);
        const hero=w.ships.find(s=>s.team===0&&s.id===a.view.hero);
        $('voyage-roster').hidden=!!hero||b.mode==='pilot';
        $('voyage-vitals').hidden=!hero;
        if(hero)this.instruments(hero);
        else {
            this.guns=undefined;
            this.hazardTone=this.hazardId=this.impact=undefined;
            for(const id of ['voyage-skills','voyage-hazard','voyage-impact'])$(id).hidden=true;
            if(b.mode==='admiral')this.roster(this.fleet());
        }

        const ally=this.payload();
        const tracks=hero?pilotTracks(w,hero):[...w.contacts[0].values()].filter(c=>!c.neutral&&c.team===1&&w.time-c.seen<=.5);
        const hunt=$<HTMLButtonElement>('voyage-rival-track');
        hunt.hidden=!b.hunter;
        if(b.hunter){
            const contact=trackForRoot(tracks,'r'+b.enemies.length,w.time);
            const live=contact&&w.time-contact.seen<=.5;
            hunt.disabled=!live||!hero&&!a.selected().length;
            write(hunt,!live?b.hunter+' · Off radar':(hero?'Target ':'Engage ')+b.hunter+' ↗');
            hunt.title=b.guardian?'Optional hunter. Complete the main objective to leave.':'Disable this hunter to lose it for the rest of the sector.';
        }
        const marked=b.guardian||b.kind==='raid';
        const target=trackForRoot(tracks,'r1',w.time);
        let progress='',action='',fill:number|undefined,rival=0;
        if(o?.kind==='control'){
            fill=o.progress[0]/o.duration;
            rival=o.progress[1]/o.duration;
            progress=(o.contested?'Contested':'Relay')+' · '+o.progress[0].toFixed(1)+' / '+o.duration+' s · Rival '+o.progress[1].toFixed(1)+' s';
            action='Move to relay';
        } else if(o?.kind==='extract'){
            fill=o.progress[0];
            progress=ally?'Cargo · '+distance(Math.max(0,dist(ally,o.point)-o.radius))+' to safety':'Cargo lost';
            action='Escort cargo';
        } else if(o?.kind==='survival'){
            fill=w.time/o.duration;
            progress=ally?'Core intact · '+clock(w.time)+' held':'Core lost';
            action='Protect core';
        } else if(o?.kind==='rendezvous'){
            fill=b.guardian?guardianIntegrity(w):(o.arrived||0)/(o.required||1);
            progress=(b.guardian?'Guardian '+Math.ceil(fill*100)+'% · ':'')+'In ring '+(o.arrived||0)+' / '+o.required;
            action=o.beacon?'Move to transmitter':'Move to beacon';
        } else if(b.quota&&w.visibility==='open'){
            const broken=patrolDisabled(w,b);
            if(b.guardian){
                fill=guardianIntegrity(w);
                progress='Boss '+Math.ceil(fill*100)+'% → '+b.withdrawal+'% · Escorts '+broken+'/'+b.quota+' down';
            }else{
                progress=broken+' / '+b.quota+' disabled · '+(b.enemies.length-Number(!!b.hunter)-broken)+' fighting';
                fill=broken/b.quota;
            }
        } else if(b.withdrawal&&target&&w.visibility==='open'){
            fill=guardianIntegrity(w);
            progress=(b.guardian?'Guardian hull':b.target)+' · '+Math.ceil(fill*100)+'% · Goal '+b.withdrawal+'%';
        } else if(marked)progress=target?'Tracking '+target.name:'Seeking '+b.target;
        else {
            const active=tracks.filter(c=>c.assessment!=='unarmed').length;
            progress=active+' threat'+(active===1?'':'s')+' tracked';
        }
        if(!o&&marked&&target)action=target.snapshot?.organic?'Hunt the ganglion':'Engage '+b.target;
        write($('voyage-progress'),progress);
        $('voyage-meter').hidden=fill===undefined;
        if(fill!==undefined)level($('voyage-fill'),fill);
        level($('voyage-rival'),rival);
        const waypoint=$<HTMLButtonElement>('voyage-waypoint');
        waypoint.hidden=!!hero||!action||b.mode==='pilot';
        if(!waypoint.hidden){
            write(waypoint,action+' ↗');
            waypoint.disabled=!a.selected().length||((o?.kind==='survival'||o?.kind==='extract')&&(!ally||a.view.selected.has(ally.id)));
        }

        const nearest=hero?tracks.filter(c=>c.assessment!=='unarmed').reduce<typeof tracks[number]|undefined>((prev,c)=>!prev||dist(hero,c)<dist(hero,prev)?c:prev,undefined):undefined;
        const point=ally||o?.point||(marked?target:nearest);
        $('voyage-bearing').hidden=!hero||!point;
        if(hero&&point)this.bearing(hero,point,ally?o?.kind==='extract'?'Cargo':'Core':o?.beacon?'Transmitter':o?'Relay':marked?'Flagship':'Nearest');
    }

    private bearing(hero:Ship,point:Vec,label:string) {
        const node=$('voyage-bearing');
        const angle=Math.atan2(point.y-hero.y,point.x-hero.x)*180/Math.PI;
        node.querySelector('path')!.setAttribute('transform','rotate('+angle.toFixed(1)+')');
        write(node.querySelector('span')!,label+' · '+distance(dist(hero,point)));
    }

    private shields(ship:Ship) {
        const {cap}=ship;
        const organic=cap.brains!==undefined;
        write($('voyage-defense'),organic?'Neural link':'Shields');
        const fitted=this.faces.get(ship.root)??fittedFaces(ship);
        const alert=$('voyage-shield-alert');
        paintFaces($('voyage-faces'),alert,ship,organic?0:fitted);
        $('voyage-charge').hidden=!alert.hidden;
        write($('voyage-charge'),organic?Math.round((cap.controlledFraction||0)*100)+'%':fitted?Math.round(sum(ship.shields))+' MJ':'None fitted');
        $('voyage-neural').hidden=!organic;
        if(organic)level($('voyage-shield'),cap.controlledFraction||0);
    }

    private instruments(ship:Ship) {
        const {cap}=ship;
        write($('voyage-hull'),Math.round(cap.integrity*100)+'%');
        level($('voyage-integrity'),cap.integrity);
        $('voyage-integrity').classList.toggle('v-danger',cap.integrity<.35);
        this.shields(ship);
        const status=$('voyage-capability');
        const wing=flightLine(ship),surging=(ship.scrambleUntil??0)>this.app.world.tick;
        write(status,wing?wing+(surging?' · 4× reload':''):capability(ship)+(cap.armed?' · Auto fire':''));
        status.title=ship.flight?.reason??'';
        const stranded=ship.flight?.stranded??0;
        $('voyage-stranded').hidden=!stranded;
        if(stranded)write($('voyage-stranded'),stranded+' adrift · '+(stranded===1?'slot freed':'slots freed'));
        const power=limitedPower(ship);
        $('voyage-power').hidden=!power;
        write($('voyage-power'),power);
        this.batteries(ship);
    }

    // The normal roster refresh is slower than a short windup. Sample with
    // the helm, including a player salvo fired while the clock is paused.
    batteries(ship:Ship,skills?:readonly PilotSkill[],reports?:readonly Contact[]) {
        const w=this.app.world;
        if(!this.brief||this.app.modalOpen||w.ended)return;
        const {view,pilot}=this.app,away=pilot.camera!=='ship';
        const look=$('voyage-look');
        write(look.querySelector('span')!,away?'Back to ship':ship.flight?.active?'Wing view':'Free view');
        if(look.dataset.mode!==pilot.camera){
            look.dataset.mode=pilot.camera;
            look.title='Drag or use arrow keys to look around. Scroll to zoom. V returns to your ship.';
        }
        const position=dist(view,ship),bearing=Math.atan2(ship.y-view.y,ship.x-view.x);
        const arrow='→↘↓↙←↖↑↗'[(Math.round(bearing*4/Math.PI)+8)%8];
        write($('voyage-pan'),!away?'Drag to look':position<ship.radius?
            pilot.camera==='wing'?'Tracking wing':'Free view':arrow+' '+distance(position));
        const {tick,time,paused}=w,style=this.app.pilot.style;
        const fitted=skills??pilotSkills(w,ship),drive=fitted[0].remaining,special=fitted[1].remaining;
        const old=this.guns;
        if(old?.ship===ship&&old.tick===tick&&old.special===special&&old.drive===drive&&
            old.paused===paused&&old.style===style)return;
        if(old?.ship!==ship)this.hazardTone=this.hazardId=this.impact=undefined;
        this.guns={ship,tick,special,drive,style,paused};
        // A face can drop and start recharging between ordinary roster updates.
        if(reports)this.shields(ship);
        paintBatteries($('voyage-banks'),readBatteries(ship,time));
        const help=$('voyage-skills');
        help.hidden=!!tick||!paused;
        const gear=$('voyage-new');
        if((tick||!paused)&&!gear.hidden)gear.hidden=true;
        if(!help.hidden&&(old?.ship!==ship||!help.childElementCount||!old.paused)){
            const change=this.brief.changes[this.brief.roots.indexOf(ship.root)];
            gear.hidden=!change;
            if(change)gear.innerHTML=`<b>New this jump</b>${esc(change.items)}${change.pair?`<strong>+ ${esc(change.pair)}</strong>`:''}`;
            help.innerHTML=fitted.map(skill=>{
                const hint=skill.id==='reverse'?'Brake, then back away. Shift cuts the burn.':
                    skill.id==='boost'?'Burst forward, or hold Q or E + 1 to dodge.':
                    skill.id==='pounce'?(ship.initial.weapon==='claw'?'Leap forward. Land a bite, then press 1 again to spring back.':'Dash forward. Q or E + 1 dodges sideways. Shift brakes.'):
                    skill.id==='breach'?'Rush straight for 1.4 s, then brake. Shift cuts the burn.':
                    skill.id==='slide'?'Slide right and drift. Hold Q + 1 for left, E + 1 for right.':
                    skill.id==='pivot'?'Swing the bow around. Q + 1 left, E + 1 right.':
                    skill.id==='brake'?'Brake in all directions for 1.5 s. Turn freely to aim.':
                    skill.id==='scramble'?'Click a target to focus the wing. Launch and reload faster for 5 s.':
                    skill.id==='barrage'?(skill.name==='Feeding frenzy'?'Bite 3× faster for 4 s. Aim at prey to brake automatically.':'Turn side-on. 3× reload for 4 s.'):
                    isGuided(ship.initial.weapon)?'Press T to mark a target before launch.':
                    skill.name==='Snap lance'?'Aim straight at the hull. No charge time.':
                    skill.spread?'Catch them up close in the spread.':
                    'Aim your bow at the lead circle, then fire.';
                return `<div><kbd>${skill.key}</kbd><div><b>${esc(skill.name)}</b><span>${hint}</span></div></div>`;
            }).join('');
        }

        const risk=closingHull(ship,time,reports??pilotTracks(w,ship),
            w.ships.filter(s=>s.team===ship.team&&!s.neutral),this.hazardId,w.terrain);
        this.hazardId=risk?.id;
        const arc=$('helm-danger');
        arc.hidden=!risk;
        // One quiet double note on an urgent approach. Never repeat it on
        // pause/resume or when the estimated time fluctuates near a threshold.
        if(!risk||risk.id!==this.hazardTone)this.hazardTone=undefined;
        const warning=$('voyage-hazard');
        warning.hidden=!risk;
        if(risk){
            const degrees=Math.round(risk.bearing*180/Math.PI);
            arc.style.transform='rotate('+degrees+'deg)';
            arc.classList.toggle('urgent',risk.seconds<=1.2);
            if(!paused&&!this.hazardTone&&risk.closure>=80&&risk.seconds<=2){
                this.hazardTone=risk.id;
                this.app.score.cue('danger');
            }
            warning.querySelector('path')!.setAttribute('transform','rotate('+degrees+')');
            write($('voyage-closure'),Math.round(risk.closure)+' m/s closing');
            write($('voyage-obstacle'),'≈ '+risk.seconds.toFixed(1)+' s · '+risk.name);
            write($('voyage-evade'),evasiveCue(ship,risk.bearing,fitted[0],style==='assisted'));
        }

        // Keep one receipt for the hardest recent contact. Small follow-on
        // scrapes must not overwrite it, and tactical pause freezes its clock.
        const hit=ship.lastImpact,receipt=$('voyage-impact');
        if(this.impact&&time-this.impact.time>1.8)this.impact=undefined;
        if(hit&&time-hit.time<=1.8&&hit.damage>=1&&hit.damage>(this.impact?.damage??0)){
            this.impact=hit;
            write(receipt,'Hull impact · '+Math.round(hit.speed)+' m/s · −'+Math.round(hit.damage)+' HP');
        }
        receipt.hidden=!this.impact;
    }

    private roster(fleet:Ship[]) {
        this.cameraState();
        const selected=this.app.view.selected;
        write($('voyage-selected'),this.app.selected().length+' selected');
        for(const [root,row] of this.rows){
            const ship=fleet.find(s=>s.root===root);
            row.disabled=!ship;
            row.setAttribute('aria-pressed',String(!!ship&&selected.has(ship.id)));
            if(ship)write(row.querySelector('b')!,ship.name);
            const integrity=ship?.cap.integrity||0;
            write(row.querySelector('strong')!,ship?'Hull '+Math.round(integrity*100)+'%':'Lost');
            const meter=row.querySelector('i')!;
            level(meter,integrity);
            meter.classList.toggle('v-danger',integrity<.35);
            const fitted=this.faces.get(root)??0;
            const alert=row.querySelector<HTMLElement>('.v-shield-alert')!;
            paintFaces(row.querySelector('.v-faces')!,alert,ship,fitted);
            if(ship&&!fitted){
                alert.hidden=false;
                alert.dataset.state='none';
                write(alert,'No shields');
            }
            write(row.querySelector('small')!,ship?flightLine(ship)??capability(ship):'');
            row.title=ship?.flight?.reason??'';
        }
    }
}
