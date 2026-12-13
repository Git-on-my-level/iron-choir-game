'use strict';
// Offline policy for the optional growth cohort. No opponent prediction or
// future hand inspection. Only reads the same blueprint as the cards.
const {systems}=require('../dist/modules/web/voyage-diagrams');
const {activePairs}=require('../dist/modules/core/hull-mods');

function upgradePriority(r){
    const lead=r.fleet[0],s=systems(lead);
    const pairs=activePairs(lead);
    const priority=lead.utility==='carrier'?['deck','dynamo','caliber','screen','field','plating','mender','vector']:
        ['caliber','field','plating','vector','mender','screen','dynamo'];
    const combos=priority.filter(m=>activePairs({...lead,mods:[...(lead.mods??[]),m]}).length>pairs.length);
    return [...(s.draw>s.power*.95?['dynamo']:[]),...combos,...(r.armor[0]<80?['mender','plating']:[]),...priority];
}

function summarize(sites) {
    const skillCounts={boost:0,reverse:0,slide:0,pivot:0,breach:0,brake:0,salvo:0,scramble:0,barrage:0};
    const upgrades=[];
    for(const site of sites){
        for(const o of site.orders)if(o.type==='ability'){
            if(!site.loadout?.some(a=>a.id===o.ability))throw Error('Unfitted ability in '+site.id);
            skillCounts[o.ability]++;
        }
        if(site.upgrade)upgrades.push(site.upgrade);
    }
    return {upgrades,skillCounts};
}
module.exports={upgradePriority,summarize};
