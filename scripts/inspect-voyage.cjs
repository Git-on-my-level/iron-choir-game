#!/usr/bin/env node
'use strict';
// Read only the exported JSON. This also works away from a built game.
const fs=require('node:fs'),path=require('node:path'),{parseArgs}=require('node:util');
const usage=`Usage: node scripts/inspect-voyage.cjs <file-or-directory> [--battle N]
In a directory, use the most recently modified iron-choir-flight*.json.
Battles start at 1, oldest first. Default to the latest battle in the file.`;

const faces=['bow','starboard','stern','port'];
const fieldLine=s=>faces.map((name,i)=>name+' '+(s.shieldMax[i]>0?s.shields[i]+'/'+s.shieldMax[i]:'—')).join(' · ');

function latest(input){
    const stat=fs.statSync(input);
    if(stat.isFile())return input;
    if(!stat.isDirectory())throw Error('Expected a regular file or directory.');
    const files=fs.readdirSync(input,{withFileTypes:true})
        .filter(e=>e.isFile()&&/^iron-choir-flight.*\.json$/i.test(e.name))
        .map(e=>path.join(input,e.name)).map(file=>({file,time:fs.statSync(file).mtimeMs}));
    if(!files.length)throw Error('No iron-choir-flight*.json exports found in '+input);
    return files.sort((a,b)=>b.time-a.time||b.file.localeCompare(a.file))[0].file;
}

function describe(log,number){
    if(log?.kind!=='iron-choir-voyage-log'||log.version!==1||log.tickRate!==30||!Array.isArray(log.battles))
        throw Error('Expected an IRON CHOIR voyage log (version 1).');
    const n=number??log.battles.length;
    if(!log.battles.length)throw Error('No recorded battles in this log.');
    if(!/^[1-9]\d*$/.test(n)||Number(n)>log.battles.length)throw Error('Choose --battle 1 to '+log.battles.length+'.');
    const b=log.battles[n-1];
    if(!b?.ticket||!b.build||![b.roots,b.ticket.orders,b.commands,b.samples,b.incidents].every(Array.isArray))
        throw Error('Incomplete battle record.');
    const {ticket,result}=b;
    const at=tick=>`t${tick} (${(tick/log.tickRate).toFixed(2)}s)`;
    const lines=[
        `Battle ${n}/${log.battles.length}  ${b.startedAt}  ${b.mode}  ${b.site}`,
        `Build ${b.build.version}  ${b.build.sourceHash}`,
        `Starter ${ticket.starter}  voyage seed ${ticket.seed}  world seed ${b.worldSeed}`,
        `Choices ${ticket.orders.filter(o=>o.type!=='result').map(o=>JSON.stringify(o)).join(' ')||'none'}`,
        result?`Result ${result.cause} at ${at(result.ticks)}`:'No terminal result recorded.'
    ];
    if(b.truncated)lines.push('Partial history. The recorder reached its limit.');
    if(result?.log?.rows.length){
        const {index,rows}=result.log;
        lines.push(`Loss window for ${b.roots[index]}  `+rows.map(r=>`${r.kind} t${r.tick}`).join(' → '));
    }
    lines.push('','Player inputs ('+b.commands.length+' recorded groups)');
    for(const {tick,throughTick,order} of b.commands)
        lines.push(`  ${at(tick)}${throughTick>tick?' through '+at(throughTick):''}  ${JSON.stringify(order)}`);

    lines.push('','Damage groups show the last tick and the start when available. Sequence alone cannot prove a cause of loss.',
        'Clearances are sampled envelope estimates. Only rock damage confirms a damaging rock impact.');
    for(const [index,root] of b.roots.entries()){
        const fit=b.fleet?.find(s=>s.root===root);
        const changes=b.shieldEvents?.filter(e=>e.root===root)??[];
        const rows=b.incidents.filter(r=>r.root===root);
        const samples=b.samples.flatMap(({tick,ships})=>ships.filter(s=>s.root===root).map(s=>({tick,...s})));
        lines.push('',root+(fit?`  ${fit.hull} / ${fit.weapon}  mods ${fit.mods?.join(', ')||'none'}`:'')+
            (result?.plates[index]===0?'  command lost':''));
        const first=samples[0];
        if(first?.shieldMax?.some(n=>n>0))lines.push(`  Shield faces at ${at(first.tick)} (MJ)  ${fieldLine(first)}`);
        else if(fit?.defense&&fit.defense!=='shield')lines.push('  No shields fitted.');
        for(const e of changes){
            const total=e.totalMax>0?Math.round(100*e.total/e.totalMax)+'% total':'no active field';
            lines.push(`  ${at(e.tick)}  ${e.id} · ${faces[e.sector]} ${e.kind}  ${e.before}/${e.maxBefore} → ${e.charge}/${e.max} MJ  ${total}`+
                (e.hit?' · hit recorded':''));
        }
        if(!rows.length)lines.push('  No damage groups recorded.');
        let largest;
        for(const [i,r] of rows.entries()){
            const blast=/^(own|nearby)-(reactor|capacitor)$/.test(r.kind)?' blast':'';
            const start=r.firstTick<r.tick?at(r.firstTick)+' through ':'';
            lines.push(`  ${start}${at(r.tick)}  ${i===0?'first retained damage · ':''}${r.kind}${blast}  ${r.damage.toFixed(1)} HP`+
                (r.lost.length?'  lost '+r.lost.join(', '):''));
            if(r.kind!=='impact'&&r.kind!=='rock')continue;
            if(!largest||r.damage>largest.damage)largest=r;
            const c=r.contact;
            if(c)lines.push(`    First contact ${at(c.tick)}  ${c.id} ↔ ${c.other??'unidentified'}  speed ${c.speed.toFixed(1)} m/s`+
                (Number.isFinite(c.closure)?`  normal closure ${c.closure.toFixed(1)} m/s`:''));
            else lines.push('    Collision partner unrecorded.');
        }
        if(largest){
            const tick=largest.firstTick??largest.tick;
            const id=largest.contact?.id??samples.findLast(s=>s.tick<=tick)?.id??root;
            const recent=b.commands.filter(c=>c.tick<tick&&(c.throughTick??c.tick)>=tick-3*log.tickRate&&
                c.order.ships.includes(id)&&(c.order.ability||c.order.manual));
            if(recent.length){
                lines.push(`  Maneuver requests for ${id} in the 3 s before the largest retained collision group (${at(tick)})`);
                for(const c of recent){
                    const start=Math.max(c.tick,tick-3*log.tickRate),end=Math.min(c.throughTick??c.tick,tick-1);
                    lines.push(`    ${at(start)}${end>start?' through '+at(end):''}  ${c.order.ability??JSON.stringify(c.order.manual)}`);
                }
            }
        }
        if(!samples.length){lines.push('  No motion samples recorded.');continue;}
        for(const [name,clearance] of [['rock',s=>s.rock?.clearance],['storm',s=>s.stormClearance]]){
            const closest=samples.filter(s=>Number.isFinite(clearance(s))).reduce((a,s)=>!a||clearance(s)<clearance(a)?s:a,null);
            if(closest)lines.push(`  Closest sampled ${name}${name==='rock'?' '+closest.rock.id:''}  ${clearance(closest)} m at ${at(closest.tick)}`);
        }
        // Use the retained loss window when present. A later blast may dwarf the opening impact.
        const loss=result?.log?.index===index?result.log.rows[0]:undefined;
        const opening=loss&&rows.find(r=>r.kind===loss.kind&&r.tick===loss.tick);
        const rock=rows.findLast(r=>r.kind==='rock');
        const breach=changes.findLast(e=>e.kind==='break'||e.kind==='offline');
        const anchors=new Set([largest?.firstTick??largest?.tick,opening?.firstTick??loss?.tick,rock?.firstTick??rock?.tick,breach?.tick,rows.at(-1)?.firstTick??rows.at(-1)?.tick??samples.at(-1).tick]);
        const shown=new Set();
        for(const tick of [...anchors].filter(Number.isFinite).sort((a,b)=>a-b)){
            const before=samples.filter(s=>s.tick<=tick).slice(-3).filter(s=>!shown.has(s.tick));
            if(!before.length&&shown.size)continue;
            for(const s of before)shown.add(s.tick);
            lines.push(`  Motion through ${at(tick)}${before.length?'':' (no earlier sample)'}`);
            for(const s of before)lines.push(`    ${at(s.tick)}  ${s.id}  pos (${s.x}, ${s.y}) m  v (${s.vx}, ${s.vy}) m/s  speed ${Math.hypot(s.vx,s.vy).toFixed(1)} m/s  heading ${s.angle} rad`+
                `  ${s.owner} ${JSON.stringify(s.mission)}${s.role?' '+s.role:''} ${s.phase}`+
                (s.requested?`  helm ${s.requested}`:'')+(s.burn?`  burn ${s.burn}`:'')+
                (s.target?`  aim ${s.target}`:'')+
                (s.desiredVelocity?`  requested (${s.desiredVelocity.x}, ${s.desiredVelocity.y}) m/s`:'')+
                (s.rock?`  rock ${s.rock.id} ${s.rock.clearance} m`:'')+
                (s.stormClearance!==undefined?`  storm ${s.stormClearance} m`:'')+
                (s.shieldMax?.some(n=>n>0)?`  shields (MJ) ${fieldLine(s)}`:'')+
                `  integrity ${s.integrity}  engines ${s.engines}  armed ${s.armed}`);
        }
    }
    return lines.join('\n');
}

// Keep file names and JSON strings from emitting terminal controls.
const clean=s=>s.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g,'?');
try{
    const {values,positionals}=parseArgs({allowPositionals:true,options:{battle:{type:'string'},help:{type:'boolean',short:'h'}}});
    if(values.help)console.log(usage);
    else{
        if(positionals.length!==1)throw Error(usage);
        const file=latest(positionals[0]);
        // Six compact 220k-character battle slots fit comfortably even in UTF-8.
        if(fs.statSync(file).size>8*1024*1024)throw Error('Export exceeds 8 MiB.');
        const body=fs.readFileSync(file,'utf8');
        let log;
        try{log=JSON.parse(body);}catch{throw Error('Invalid JSON in '+file);}
        console.log(clean(file+'\n'+describe(log,values.battle)));
    }
}catch(error){
    console.error(clean('inspect-voyage: '+error.message));
    process.exitCode=1;
}
