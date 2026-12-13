import type { GameApp } from './main';
import { $, download, esc, toast } from './dom';
import { starters, Starter, type WingRatio } from '../core/voyage-fits';
import {newPair} from '../core/hull-mods';
import { Mode, Formation } from '../core/voyage-encounters';
import { conditionAt } from '../core/voyage-conditions';
import { Profile, Run, Deployment, chartSites, freshProfile, parseProfile, readRun, command, Order, startRun,
    secondChoices, secondPrice, title, Ending, receipt, reason, sail, finished, encounter } from '../core/voyage';
import { VoyageLog } from './voyage-log';
import { FlightFolder, flightStamp } from './flight-folder';
import { VoyageStore } from './voyage-store';
import { bindPartMaps } from './part-map';
import { VoyageHud } from './voyage-hud';
import { ActionReview } from '../core/action-review';
import { vaultPosition } from './aftermath';
import { icon } from './voyage-art';
import {jobBoard} from './voyage-jobs';
import {freshRoute,routeChoices,type Itinerary} from '../core/voyage-routes';
import * as pages from './voyage-pages';
import { act } from './voyage-pages';

type Page='contracts'|'title'|'modes'|'hangar'|'log'|'run'|'yard'|'plans'|'pause'|'guide'|'settings'|'abandon'|'credits'|'restore';
type Preferences={sound:boolean;music:number;effects:number;reduced:boolean};
const prefsKey='iron-choir.preferences.v1';
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const localWarning={
    saved:'',temporary:'Saving is unavailable. Export your voyage in Settings before closing.',
    conflict:'Another tab changed the archive. Export this copy in Settings, then reload.',
    unreadable:'The existing save is unreadable and protected. Use Settings to back it up or restore a copy.'
};
const backLabel:Record<Page,string>={contracts:'Contracts',title:'Main menu',modes:'Voyages',hangar:'Hangar',log:'Archive',run:'Voyage',yard:'Wreck',plans:'Ship plans',
    pause:'Battle menu',guide:'How to play',credits:'Credits',settings:'Settings',abandon:'Voyage',restore:'Settings'};
const clampMix=(value:unknown,fallback:number)=>typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):fallback;

export class Voyage {
    readonly hud:VoyageHud;
    readonly log=new VoyageLog();
    private folder=new FlightFolder();
    readonly store=new VoyageStore<Profile>(parseProfile,freshProfile);
    private prefs:Preferences;
    private page:Page='title';
    private trail:Page[]=[];
    private mode:Mode='pilot';
    private starter:Starter=starters[0];
    private routeSeed=0;
    private contract?:string;
    private routes:Itinerary[]=[];
    private veteran=false;
    private fork=0;
    private planIndex=0;
    private lane:pages.Lane='mixed';
    private fitIndex=0;
    private formation:Formation='spear';
    private tab='patterns';
    private preview?:{raw:string;profile:Profile};
    private warning='';
    private pendingImport=0;
    constructor(private app:GameApp) {
        this.hud=new VoyageHud(app,()=>this.pause());
        this.prefs={sound:true,music:.52,effects:.68,reduced:!!app.view.reducedMotion};
        try{
            const p=JSON.parse(localStorage.getItem(prefsKey)||'null');
            if(p){
                this.prefs.music=clampMix(p.music,.52);this.prefs.effects=clampMix(p.effects,.68);
                if(typeof p.sound==='boolean')this.prefs.sound=p.sound;
                if(typeof p.reduced==='boolean')this.prefs.reduced=p.reduced;
            }
        }catch{}
        this.mix();
    }
    private mix(){
        const p=this.prefs;
        this.app.score.setMix(p.music,p.effects);
        this.app.view.reducedMotion=p.reduced;
        document.body.classList.toggle('ic-still',p.reduced);
        $('toggle-sound').textContent='Sound: '+(this.app.score.enabled?'on':'off');
    }
    private remember(){
        try{localStorage.setItem(prefsKey,JSON.stringify(this.prefs));}catch{}
        this.mix();
    }
    changeMotion(){this.prefs.reduced=!this.app.view.reducedMotion;this.remember();}
    changeSound(){
        this.prefs.sound=this.app.panels.current==='voyage'?!this.prefs.sound:!this.app.score.enabled;
        this.app.score.enable(this.prefs.sound);this.remember();
        if(this.prefs.sound)this.app.score.cue('select');
    }
    private get run():Run {return readRun(this.store.data,this.mode)!;}
    private commit(a:Order){this.store.save(command(this.store.data,this.mode,a));}
    private salvage(type:'draft'|'buy',id:string){
        this.commit(this.fitIndex&&id!=='scrap'?{type,id,index:this.fitIndex}:{type,id});
        this.fitIndex=0;
        const fits=this.run.last?.fitted;
        const fit=fits?.[fits.length-1];
        this.app.score.cue(fit&&newPair(fit.before,fit.ship)?'unlock':'draft');
    }
    private goto(page:Page,reset=false){
        if(reset)this.trail=[];
        else if(page!==this.page)this.trail.push(this.page);
        this.page=page;this.warning='';this.pendingImport++;
        this.draw();
    }
    home() {
        if(this.app.tour.active?.voyage){
            this.app.loadScenario({mode:'skirmish',seed:42},false);
        }
        this.app.score.scene('title');
        this.goto('title',true);
    }
    back(){
        if(this.page==='title')return;
        this.app.score.cue('back');
        if(this.page==='pause'){this.resume();return;}
        if(this.page==='run'){this.home();return;}
        this.pendingImport++;
        const previous=this.trail.pop();
        if(!previous||previous==='title'){this.home();return;}
        if(this.page==='restore')this.preview=undefined;
        this.warning='';this.page=previous;this.draw();
    }
    key(e:KeyboardEvent){
        if(e.key==='Escape'){e.preventDefault();if(!e.repeat)this.back();return;}
        if(e.target instanceof HTMLSelectElement)return;
        if(e.target instanceof HTMLInputElement){
            if(e.target.id==='ic-seed'&&e.key==='Enter'){e.preventDefault();this.choose('start');}
            return;
        }
        if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
        if(this.page==='plans'&&['ArrowUp','ArrowDown'].includes(e.key)){
            e.preventDefault();
            const n=$('ic').querySelectorAll('.ic-berth').length;
            this.planIndex=(this.planIndex+(e.key==='ArrowUp'?n-1:1))%n;
            this.draw();return;
        }
        if(this.page==='pause'&&e.code==='Space'){e.preventDefault();this.resume();}
        if(this.page==='run'&&this.run.phase==='route'&&['ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();const r=this.run;
            if(chartSites(r).length===2){this.fork=1-this.fork;this.draw();}
        }
        if(e.key==='Enter'&&e.target===$('ic')){
            e.preventDefault();$('ic').querySelector<HTMLButtonElement>('.ic-main')?.click();
        }
    }
    private chart(mode:Mode){
        this.mode=mode;
        this.fitIndex=0;this.lane=mode==='admiral'?'fleet':'mixed';
        const r=this.run;
        this.fork=0;this.formation=r.formation;
        if(r.phase==='deployed'){this.deploy();return;}
        this.app.score.scene(r.phase==='won'?'victory':r.phase==='lost'?'defeat':'map');
        this.goto('run',true);
    }
    private board(starter:Starter,n:number,veteran=false){
        this.routeSeed=n;this.routes=routeChoices(n);this.starter=starter;this.mode=starter.mode;
        this.contract=undefined;this.veteran=veteran;
        this.goto('contracts');
    }
    private depart() {
        this.store.save(startRun(this.store.data,this.starter.id,this.routeSeed,true,2,
            {remix:true,contract:this.contract,veteran:this.veteran?true:undefined}));
        this.app.score.cue('jump');
        this.chart(this.mode);
    }
    private deploy(){
        const a=this.app,r=this.run,d=sail(r),w=d.world,lead=w.ships.find(s=>s.id===d.roots[0])!;
        const site=d.site;
        a.panels.close(false);
        a.tour.active={voyage:d,world:w,root:lead.root,review:new ActionReview(w,lead),vault:vaultPosition(w),start:a.tour.state};
        document.body.classList.remove('clean-view');
        a.loadWorld(w,false);
        a.view.selected=new Set([lead.id]);
        this.log.start(d,this.store.data.runs[r.mode]!,a.view.selected);
        a.view.drag=undefined;a.view.hover=undefined;
        a.view.traces=false;a.view.internals=false;
        a.renderer.resize();
        this.hud.frame(d);
        a.renderer.voyageScene(r.depth,site.target?'r1':undefined);
        a.score.scene(site.kind==='guardian'?'guardian':'battle');
        a.score.cue('jump');
        if(r.mode==='pilot')a.hero('inertial');
        else a.deck.layout(false);
        const field=r.expanded&&conditionAt(r.seed,r.depth,r.path[r.depth]);
        this.hud.begin({...site,hint:field?field.name+' · '+field.description+' '+site.hint:site.hint,mode:r.mode,depth:r.depth,roots:d.roots,changes:pages.launchChanges(r),guardian:site.kind==='guardian'});
        a.renderUI(true);
        $('space').focus({preventScroll:true});
    }
    settle(d:Deployment) {
        const result=receipt(d);
        this.log.finish(d,result,this.app.view.selected);
        const snapshot=this.folder.name&&this.log.latest();
        if(snapshot)void this.folder.save(snapshot).catch(()=>{
            this.folder.disconnect();
            toast('Folder unavailable. Export the flight log in Settings.');
        });
        this.commit(result);
        const r=this.run;
        const won=r.phase!=='lost';
        this.app.score.scene(won?'victory':'defeat');
        this.app.score.cue(won?'unlock':'fracture');
        return won?d.site.title+' clear':reason[result.cause];
    }
    results(){
        const r=this.run;
        if(!r||r.phase==='deployed')return;
        this.chart(this.mode);
        if(r.last?.gains.length)this.app.score.cue('unlock');
    }
    pause(){
        const a=this.app;
        if(a.tour.active?.report){this.results();return;}
        if(!a.tour.active?.voyage)return;
        this.goto('pause',true);
    }
    private resume(){
        const a=this.app;
        const paused=a.panels.wasPaused;
        a.panels.close(false);a.world.paused=paused;a.renderUI(true);
        $('space').focus({preventScroll:true});
    }
    private choose(code:string){
        const [key,arg]=code.split(':');
        const a=this.app;
        // Accepting a plan uses the ordinary order on the underlying screen,
        // including the yard's return to the chart after a successful purchase.
        if(this.page==='plans'&&['take','buy','lead'].includes(key))this.page=this.trail.pop()!;
        if(key!=='sound'&&this.prefs.sound){
            a.score.enable(true);
            if(!a.score.enabled){this.prefs.sound=false;this.warning='Audio unavailable in this browser.';}
            a.score.cue('select');
        }
        switch(key){
            case 'home':this.home();return;
            case 'back':this.back();return;
            case 'resume':this.resume();return;
            case 'sound':this.changeSound();break;
            case 'full':
                if(document.fullscreenElement)void document.exitFullscreen().catch(()=>toast('Exit fullscreen in your browser.'));
                else void document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen is unavailable in this window.'));
                return;
            case 'motion':this.changeMotion();break;
            case 'modes':this.goto('modes');return;
            case 'archive':this.tab='patterns';this.goto('log');return;
            case 'tab':this.tab=arg;break;
            case 'sandbox':
                if(a.tour.active)a.loadScenario({mode:'skirmish',seed:42},false);
                a.score.scene('map');a.panels.scenarios();return;
            case 'training':a.tour.brief();return;
            case 'trials':a.trials.open();return;
            case 'guide':case 'settings':case 'credits':if(this.page!==key)this.goto(key);return;
            case 'hangar':
                this.mode=arg as Mode;this.routeSeed=seed();
                this.starter=starters.find(s=>s.mode===this.mode)!;
                if(this.page==='run'){this.trail=['title','modes'];this.page='hangar';this.draw();}
                else this.goto('hangar');
                return;
            case 'berth':this.starter=starters.find(s=>s.id===arg)!;break;
            case 'random':this.routeSeed=seed();break;
            case 'start':{
                const input=$<HTMLInputElement>('ic-seed');
                if(!/^\d{1,10}$/.test(input.value)||Number(input.value)>4294967295){
                    $('ic-seed-error').textContent='Use 0 to 4294967295.';input.focus();return;
                }
                this.board(this.starter,Number(input.value));return;
            }
            case 'itinerary':{
                const route=this.routes.find(r=>r.arc===arg);
                if(!route||route.seed===this.routeSeed)return;
                this.routeSeed=route.seed;this.contract=undefined;break;
            }
            case 'contract':this.contract=arg==='free'?undefined:arg;break;
            case 'veteran':this.veteran=!this.veteran;break;
            case 'cast-off':this.depart();return;
            case 'continue':this.chart(arg as Mode);return;
            case 'formation':this.formation=arg as Formation;break;
            case 'launch':this.commit({type:'launch',fork:this.fork,formation:this.formation});this.deploy();return;
            case 'repair':case 'lead':if(key==='lead')this.fitIndex=0;this.commit({type:key,index:Number(arg)});a.score.cue('draft');break;
            case 'take':this.salvage('draft',arg);this.fork=0;break;
            case 'yard':{
                const r=this.run;
                // Open on the price advertised on the chart, even when the
                // flagship can afford a more expensive fitting of its own.
                const prices=r.fleet.map((_,i)=>Math.min(...secondChoices(r,i).map(u=>secondPrice(r,u))));
                this.fitIndex=prices.indexOf(Math.min(...prices));
                this.lane='mixed';this.goto('yard');return;
            }
            case 'fitship':this.fitIndex=Number(arg);this.lane='mixed';break;
            case 'lane':this.lane=arg as pages.Lane;if(this.lane==='fleet')this.fitIndex=0;break;
            case 'inspect':this.planIndex=Number(arg);this.goto('plans');return;
            case 'plans':this.planIndex=this.page==='yard'||this.run.phase==='draft'?1:0;this.goto('plans');return;
            case 'plan':this.planIndex=Number(arg);break;
            case 'deck':this.planIndex=Number(arg);this.goto('plans');return;
            case 'mix':{
                this.commit({type:'wing',index:this.planIndex,ratio:Number(arg) as WingRatio});
                a.score.cue('draft');
                this.draw();
                $('ic').querySelector<HTMLButtonElement>('.ic-manifest [aria-pressed=true]')?.focus();
                return;
            }
            case 'buy':
                this.salvage('buy',arg);
                this.page='run';this.trail.pop();break;
            case 'reroll':this.commit({type:'reroll'});a.score.cue('draft');break;
            case 'story':{
                this.commit({type:'story',id:arg});
                const reward=this.run.last?.storyChoice;
                a.score.cue(reward?.discount||reward?.redraw||reward?.learn?'unlock':'draft');
                break;
            }
            case 'listen':case 'leave':this.commit({type:'signal',listen:key==='listen'});a.score.cue(key==='listen'?'unlock':'draft');break;
            case 'ending':this.commit({type:'ending',id:arg as Ending});a.score.scene('victory');a.score.cue('unlock');break;
            case 'retry':case 'repeat':{
                const r=this.run;
                const n=key==='repeat'?r.seed:freshRoute(seed(),r.seed,this.store.data.honors?.broadcasts??[]);
                this.board(r.starter,n,!!r.veteran);return;
            }
            case 'abandon':this.mode=arg as Mode;this.goto('abandon');return;
            case 'end':
                this.commit({type:'abandon'});
                if(a.tour.active?.voyage)a.loadScenario({mode:'skirmish',seed:42},false);
                this.chart(this.mode);return;
            case 'record':
                this.log.setEnabled(!this.log.enabled);
                if(!this.log.enabled)this.folder.disconnect();
                break;
            case 'flight-export':download('iron-choir-flights-'+flightStamp()+'.json',this.log.export());return;
            case 'flight-folder':
                if(this.folder.name){this.folder.disconnect();break;}
                void this.folder.choose().then(()=>{
                    if(this.page==='settings')this.draw();
                }).catch(e=>{
                    if(e?.name!=='AbortError')toast('No folder access. Use Export flight log instead.');
                });
                return;
            case 'export':download('iron-choir-archive.json',this.store.backup());return;
            case 'original':download('iron-choir-original.json',this.store.original());return;
            case 'import':$('ic-import').click();return;
            case 'restore':
                if(this.preview){
                    const saved=this.store.import(this.preview.raw);
                    this.preview=undefined;
                    if(!saved&&this.store.status==='conflict'){this.back();return;}
                    this.home();
                    toast(saved?'Archive restored.':'Archive restored for this session only.');
                }
                return;
        }
        this.draw();
        if(key==='itinerary'||key==='contract'||key==='veteran'){
            const focus=$('ic').querySelector<HTMLElement>('[data-action="'+code+'"]')??document.getElementById('ic-repeat-job');
            focus?.focus({preventScroll:true});
        }
    }
    private async import(file:File){
        const request=++this.pendingImport;
        try{
            if(file.size>320000)throw Error();
            const raw=await file.text();
            if(request!==this.pendingImport||this.page!=='settings')return;
            this.preview={raw,profile:parseProfile(raw)};
            this.goto('restore');
        }catch{
            if(request===this.pendingImport){this.warning='That file is not a valid Iron Choir archive. Nothing changed.';this.draw();}
        }
    }
    private draw(){
        const a=this.app,p=this.store.data,now=this.page;
        let label:string=backLabel[now],body='',art='cover';
        const previous=this.trail[this.trail.length-1]||'title';
        switch(now){
            case 'title':body=pages.cover(p,this.prefs.sound);break;
            case 'modes':body=pages.modes(p);break;
            case 'hangar':label=title(this.mode);body=pages.hangar(p,this.starter,this.routeSeed);break;
            case 'contracts':
                label=title(this.mode)+' &nbsp; / &nbsp; '+esc(this.starter.name);art='wake';
                body=jobBoard(p,this.starter,this.routeSeed,this.routes,this.contract,this.veteran);break;
            case 'log':art='glass';body=pages.archive(p,this.tab);break;
            case 'run':{
                const r=this.run;
                label=title(r.mode)+' &nbsp; / &nbsp; '+esc(r.starter.name);
                art=pages.artAt(r.depth);
                body=finished(r)?pages.endPage(r,this.log.count):r.phase==='route'?pages.route(r,this.fork,this.formation):
                    r.phase==='draft'?pages.draft(r,this.lane,this.fitIndex):pages.mystery(r);break;
            }
            case 'yard':art=pages.artAt(this.run.depth-1);body=pages.yard(this.run,this.lane,this.fitIndex);break;
            case 'plans':{
                const r=this.run;
                art=pages.artAt(r.depth-(r.phase==='draft'||previous==='yard'?1:0));
                label=title(r.mode)+' &nbsp; / &nbsp; '+esc(r.starter.name);
                body=pages.plans(r,this.planIndex,previous==='yard',this.lane,this.fitIndex);break;
            }
            case 'pause':{
                const r=this.run,site=encounter(r);
                art=pages.artAt(r.depth);
                body=`<div class="ic-wrap ic-dialog"><div class="ic-label">Paused &nbsp; / &nbsp; ${title(r.mode)}</div>
                    <h2>${esc(site.title)}</h2><p>${esc(site.objective)} ${esc(site.hint)}</p>
                    <div class="ic-responses">${act('resume','Return to battle '+pages.arrow,'ic-main')}
                    ${act('guide','Controls')+act('settings','Settings')+act('home','Save and quit')}</div>
                    <small>Continue will restart this encounter with the same route and fitting.</small></div>`;
                break;
            }
            case 'abandon':{
                const r=this.run;
                body=`<div class="ic-wrap ic-dialog"><h2>End this voyage?</h2>
                <p>${esc(r.starter.name)} will retire after ${r.depth} of 9 jumps. All discoveries stay in the archive. This counts as a loss.</p>
                <div class="ic-responses">${act('back','Keep sailing','ic-main')+act('end','End voyage','ic-danger')}</div></div>`;break;
            }
            case 'guide':body=guide(this.trail.includes('run')||this.trail.includes('pause'));break;
            case 'settings':body=this.settings();break;
            case 'restore':{
                const q=this.preview!.profile;
                body=`<div class="ic-wrap ic-dialog"><h2>Restore this archive?</h2>
                <p>This replaces both active voyages, your log and your discoveries on this device. The incoming file has ${q.patterns.length} discoveries and ${q.victories} crossings.</p>
                <div class="ic-responses">${act('back','Cancel')+act('restore','Restore archive','ic-main')}</div></div>`;break;
            }
            case 'credits':body=credits;break;
        }
        const warning=this.warning||localWarning[this.store.status];
        const back=now==='pause'?'':backLabel[previous];
        a.panels.open('voyage',`<div id="ic" class="ic-${now}-page" style="--ic-art:var(--art-${art})" tabindex="-1">
            ${now==='title'?'':pages.top(label,back,this.prefs.sound)}
            ${warning?`<div class="ic-warning" role="alert">${esc(warning)}</div>`:''}${body}</div>`);
        const root=$('ic');
        bindPartMaps(root);
        $('modal').setAttribute('aria-label',now==='title'?'Iron Choir':backLabel[now]);
        document.title=now==='title'?'IRON CHOIR':'IRON CHOIR · '+backLabel[now];
        root.focus({preventScroll:true});
        root.onclick=e=>{
            const target=(e.target as HTMLElement).closest<HTMLButtonElement>('button');
            if(!target||target.disabled||!root.contains(target))return;
            if(target.dataset.fork!==undefined){this.fork=Number(target.dataset.fork);a.score.cue('select');this.draw();}
            else if(target.dataset.action)this.choose(target.dataset.action);
        };
        root.onpointerover=e=>{
            const button=(e.target as HTMLElement).closest('button');
            if(button&&!button.disabled&&!(e.relatedTarget instanceof Node&&button.contains(e.relatedTarget)))a.score.cue('hover');
        };
        if(now==='contracts'){
            root.querySelector<HTMLSelectElement>('#ic-repeat-job')?.addEventListener('change',e=>{
                const selected=(e.target as HTMLSelectElement).value;
                if(selected)this.choose('contract:'+selected);
            });
        }
        if(now==='hangar'){
            const input=$<HTMLInputElement>('ic-seed');
            input.oninput=()=>{if(/^\d{1,10}$/.test(input.value)&&Number(input.value)<=4294967295)this.routeSeed=Number(input.value);};
        }
        if(now==='settings'){
            const file=$<HTMLInputElement>('ic-import');
            file.onchange=()=>{if(file.files?.[0])void this.import(file.files[0]);};
            for(const key of ['music','effects'] as const){
                const slider=$<HTMLInputElement>('ic-'+key);
                slider.oninput=()=>{
                    this.prefs[key]=Number(slider.value)/100;
                    $('ic-'+key+'-value').textContent=slider.value+'%';this.remember();
                };
                slider.onchange=()=>a.score.cue('draft');
            }
        }
    }
    private settings(){
        const mix=(key:'music'|'effects',label:string)=>{
            const value=Math.round(100*this.prefs[key]);
            return `<label>${label}<input type="range" min="0" max="100" id="ic-${key}" value="${value}">
                <output id="ic-${key}-value">${value}%</output></label>`;
        };
        const restore=this.trail.length===1&&this.trail[0]==='title'&&this.store.status!=='conflict';
        return `<div class="ic-wrap ic-settings">
          <div class="ic-heading"><h2>Settings</h2></div>
          <div class="ic-options"><article><h3>Sound &amp; motion</h3>
          ${act('sound','Sound '+(this.prefs.sound?'on':'off'),'ic-toggle',`aria-pressed="${this.prefs.sound}"`)}
          ${mix('music','Music')+mix('effects','Effects')}
          ${act('motion','Reduced motion '+(this.prefs.reduced?'on':'off'),'ic-toggle',`aria-pressed="${this.prefs.reduced}"`)}
          <p>Reduces camera movement, impact flashes and menu transitions.</p></article>
          <article><h3>Saved voyages</h3>
          <p>One checkpoint per mode in this browser. Battles restart at deployment. Export before moving the game or clearing your browser.</p>
          <div class="ic-responses">${act('export','Export archive '+pages.arrow)}
          ${this.store.original()!==null?act('original','Download protected original'):''}
          ${act('import','Restore from file','',restore?'':'disabled')}</div>
          ${!restore?'<small>Restore from Settings on the main menu after resolving any tab conflict.</small>':''}
          <input id="ic-import" hidden type="file" accept=".json,application/json"></article></div>
          <section class="ic-logs">
            <div><h3>Flight log</h3>
            <p>${this.log.temporary?'This tab only. ':''}Keep up to six battles locally, including orders, positions and damage. Recording starts at launch. Nothing is uploaded.</p>
            ${this.folder.name?`<small>Saving each completed battle to ${esc(this.folder.name)} until you close or reload this tab.</small>`:''}</div>
            <div class="ic-log-actions">
              ${act('record',this.log.enabled?'Recording on':'Recording off','ic-toggle',`aria-pressed="${this.log.enabled}"`)}
              ${this.log.enabled&&this.folder.supported?act('flight-folder',this.folder.name?'Disconnect folder':'Save to folder…'):''}
              ${act('flight-export','Export flight log · '+this.log.count,'',this.log.count?'':'disabled')}
            </div>
          </section>
          ${act('back','Done','ic-main')}</div>`;
    }
}

function guide(inRun:boolean){
    return `<div class="ic-wrap ic-instructions"><div class="ic-heading"><h2>How to play</h2>
       <p>Take a job for starting gear or fly independently. Cross a gold cache ring and win to bank an extra scrap. Finish nine jumps to bring the crew home.</p></div>
       <div class="ic-options">
        <article><h3>${icon('pilot')} Pilot</h3><p>Gunners fire automatically. Line the bow up with the lead circle. Press 1 to use your fitted drive. Arc charges and brakes. Flint stops. Shrike turns around. Kite slides, Rook bursts and Tern reverses. Use Q or E to pick a side for a turn, slide or burst.</p>
        <dl>${[['W / S','Thrust / reverse'],['A / D','Turn left / right'],['Q / E','Strafe left / right'],['Shift','Brake'],['1 / 2','Drive skill / fitted special'],['Click / T','Pick / cycle a target'],['Drag / arrows','Pan while flying or paused'],['V','Follow the wing or look around. Press again to return.'],['C','Switch between ship and screen steering']].map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></article>
        <article><h3>${icon('admiral')} Admiral</h3><p>Captains act on their own. Pause, select a group and give an order. At a wreck, choose Fleet to equip several ships or hire a crew. Select a ship by name to change its gear without handing over command.</p>
        <dl>${[['Click / drag','Select a ship / group'],['Shift-click','Add or remove a ship'],['1','Select your fleet'],['Right-click','Move or engage a target'],['V','Track fleet again after panning or zooming'],['P','Pilot a ship / return to command'],['Space / Esc','Pause time / open menu']].map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></article>
       </div>
       <p><strong>Shields</strong> · Watch the side facing incoming fire. At 40% it turns amber. Turn a stronger side toward the threat. A broken red arc exposes the hull.</p>
       <p><strong>Salvage</strong> · Preview a card, then take one free pick. Use any free redraw before choosing. A second pick costs 2 scrap for an upgrade or 3 for a refit. A discount or a recruit paired with an upgrade brings it down to 1. Buy it before you jump. Fleet upgrades take both picks.</p>
       <p><strong>Flight decks</strong> · Fit a second craft type to unlock Edit wing. Trade three fighters for two bombers at a time, free between battles. Reserves are finite during combat.</p>
       <div class="ic-foot">${act('back','Back','ic-main')}${inRun?'':act('training','Flight school &nbsp; / &nbsp; The First Command '+pages.arrow)+act('trials','Command drills')}</div></div>`;
}
const credits=`<div class="ic-wrap ic-dialog"><div class="ic-label">IRON CHOIR &nbsp; / &nbsp; 1.2 · PLAYTEST</div>
<h2>The Returning Call</h2><p>An original space roguelite by David Zhang with Codex. The worlds and illustrations were created for Iron Choir with OpenAI image generation.</p>
<p>Music and sound are synthesized in your browser. Ship diagrams use the same individual parts that fly, separate and burn in combat.</p>
<p>Thank you for taking the watch.</p>${act('back','Main menu','ic-main')}</div>`;
