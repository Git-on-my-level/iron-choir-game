'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const build=require('../dist/build.json');
const folder=process.argv[2],files=fs.readdirSync(folder).filter(x=>x.endsWith('.json')).sort();
assert.equal(files.length,4);
const loads=new Map();
for(const name of files){
    const {runs,settings,build:identity}=JSON.parse(fs.readFileSync(path.join(folder,name)));
    assert.deepEqual(identity,build);
    assert.deepEqual(runs.map(r=>r.seed),[42,7104,1551680385]);
    const growth=name.endsWith('-upgrades.json');
    assert.equal(settings.upgrades,growth);
    assert.equal(settings.strategy,'mix');
    const key=settings.mode+'-'+settings.starter;
    loads.set(key,(loads.get(key)??0)+(growth?2:1));
    for(const r of runs){
        assert.notEqual(r.completed,false);
        assert.equal(r.cleared,r.sites.filter(e=>e.won).length);
        assert.equal(r.ticks,r.sites.reduce((sum,e)=>sum+e.ticks,0));
        assert.equal(r.won,r.cleared===9);
        assert.equal(r.sites.length,r.won?9:r.cleared+1);
        assert.equal(r.upgrades.length,r.sites.filter(e=>e.lane==='upgrade').length);
        for(const site of r.sites){
            if(!site.won||site.depth===8)continue;
            const jobs=site.workshops[0];
            if(growth&&jobs.length){
                assert.equal(site.lane,'upgrade');
                assert(jobs.includes(site.pick));
                assert([1,2].includes(site.upgrade.rank));
                assert.equal(site.upgrade.id,site.pick);
            }else assert(!site.upgrade);
        }
        console.log(name,r.seed,r.cleared,r.cause,r.upgrades.length,Math.round(r.ticks/30)+'s');
    }
}
assert.deepEqual([...loads.values()],[3,3]);
