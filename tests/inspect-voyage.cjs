'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {test,done}=require('./harness.cjs')('inspect-voyage');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iron-choir-inspect-'));
const script=path.resolve(__dirname,'../scripts/inspect-voyage.cjs');
function inspect(...args){
    return spawnSync(process.execPath,[script,...args],{encoding:'utf8',cwd:dir});
}
function write(name,log){
    const file=path.join(dir,name);
    fs.writeFileSync(file,JSON.stringify(log));
    return file;
}
const sample=(tick,clearance)=>({tick,ships:[{root:'A',id:'A',x:tick,y:0,vx:30,vy:-2,angle:0,
    owner:'captain',mission:{kind:'move',point:{x:60,y:50}},phase:'approach',integrity:1,engines:2,armed:true,
    desiredVelocity:{x:20,y:2},rock:{id:'ore',clearance},stormClearance:400-tick}]});
const base={startedAt:'2026-12-12T08:30:00Z',build:{version:'test',sourceHash:'abc123'},mode:'pilot',site:'crossing',
    ticket:{starter:'tern',seed:42,known:[],orders:[{type:'launch',fork:1,formation:'spear'}]},worldSeed:502,
    roots:['A'],fleet:[{root:'A',hull:'needle',weapon:'railgun',mods:['field']}],commands:[],incidents:[],samples:[]};
const rows=[{tick:75,kind:'rock',damage:22,lost:['reactor']},{tick:75,kind:'own-reactor',damage:360,lost:['brain']}];
const loss={...base,site:'fork-two',truncated:true,commands:[{tick:2,throughTick:40,
    order:{type:'manual',ships:['A'],manual:{turn:-1,throttle:1,strafe:0}}}],
    samples:[sample(0,61),sample(30,31),sample(60,-1)],incidents:rows.map(r=>({...r,root:'A',firstTick:r.kind==='rock'?63:75})),
    result:{type:'result',ticks:75,plates:[0],cause:'adrift',log:{index:0,rows}}};
const log={kind:'iron-choir-voyage-log',version:1,tickRate:30,battles:[base,loss]};
try{
    const old=write('iron-choir-flight-z.json',{...log,battles:[base]});
    fs.utimesSync(old,1,1);
    const file=write('iron-choir-flights-a (1).json',log);
    write('iron-choir-archive.json',{version:1});
    test('Directory picks newest flight export, preserving the recorded impact before the larger blast',()=>{
        const {status,stdout,stderr}=inspect(dir);
        assert.equal(status,0,stderr);
        for(const text of ['Battle 2/2','fork-two','abc123','Starter tern','voyage seed 42','world seed 502',
            'needle / railgun','field','"fork":1','Result adrift','Partial history','through t40','"turn":-1',
            'rock t75 → own-reactor t75','t63 (2.10s) through t75','Motion through t63','command lost','lost reactor','own-reactor blast','lost brain',
            'Closest sampled rock ore  -1 m at t60','Closest sampled storm  340 m','v (30, -2) m/s',
            'captain','"kind":"move"','requested (20, 2) m/s'])assert(stdout.includes(text),text);
    });
    test('Explicit battle uses oldest-first indexing and permits an unfinished checkpoint',()=>{
        const {status,stdout,stderr}=inspect(file,'--battle','1');
        assert.equal(status,0,stderr);assert.match(stdout,/Battle 1\/2.*crossing/);
        assert.match(stdout,/No terminal result/);assert.match(stdout,/No motion samples/);
        assert.doesNotMatch(stdout,/fork-two|own-reactor|command lost/);
    });
    test('Negative clearance does not become a rock hit or displace the recorded fire damage',()=>{
        const shot={tick:65,kind:'fire',damage:30,lost:['battery']};
        const battle={...base,samples:[sample(60,-9),sample(90,20)],incidents:[{...shot,root:'A'}],
            result:{type:'result',ticks:90,cause:'disarmed',plates:[73],log:{index:0,rows:[shot]}}};
        const {status,stdout,stderr}=inspect(write('custom.json',{...log,battles:[battle]}));
        assert.equal(status,0,stderr);assert.match(stdout,/Loss window for A  fire t65/);
        assert.match(stdout,/Closest sampled rock ore  -9 m/);assert.match(stdout,/pos \(60, 0\)/);
        assert.doesNotMatch(stdout,/pos \(90, 0\)|command lost|rock t\d/);
    });
    test('Interleaved fleet damage and lead-in samples stay with the correct command ship',()=>{
        const frame=sample(60,8);
        frame.ships.push({...frame.ships[0],root:'B',id:'section-B',vx:-45,rock:{id:'shard',clearance:3}});
        const battle={...loss,mode:'admiral',roots:['A','B'],samples:[frame],
            fleet:[...base.fleet,{root:'B',hull:'corvette',weapon:'beam'}],
            incidents:[loss.incidents[0],{root:'B',tick:75,kind:'storm',damage:5,lost:[]},loss.incidents[1]],
            result:{...loss.result,cause:'lost',plates:[0,52]}};
        const {status,stdout,stderr}=inspect(write('fleet.json',{...log,battles:[battle]}));
        assert.equal(status,0,stderr);
        const [a,b]=stdout.split('\nB  corvette');
        assert.match(a,/command lost/);assert.match(a,/rock ore  8 m/);assert.doesNotMatch(a,/section-B|shard/);
        assert.match(b,/section-B/);assert.match(b,/storm  5.0 HP/);assert.match(b,/rock shard  3 m/);
        assert.doesNotMatch(b,/command lost|reactor|rock ore/);
    });
    test('Aim is separate from the collision pair and manual flight keeps the preceding drive request',()=>{
        const frame=sample(60,8);
        Object.assign(frame.ships[0],{target:'decoy',requested:'manual',burn:'pounce',vx:60,vy:80});
        const battle={...base,samples:[frame],commands:[
            {tick:41,order:{type:'ability',ability:'pounce',ships:['A']}},
            {tick:52,order:{type:'ability',ability:'reverse',ships:['B']}},
            {tick:57,throughTick:80,order:{type:'manual',ships:['A'],manual:{brake:true}}}],
            incidents:[{root:'A',tick:71,firstTick:65,kind:'impact',damage:100,lost:[],
                contact:{tick:65,id:'A',other:'B',speed:90,closure:115}},
                {root:'A',tick:90,kind:'impact',damage:2,lost:[]}]};
        const {status,stdout,stderr}=inspect(write('contact.json',{...log,battles:[battle]}));
        assert.equal(status,0,stderr);
        assert.match(stdout,/First contact t65 .*A ↔ B  speed 90.0 m\/s  normal closure 115.0 m\/s/);
        assert.match(stdout,/Collision partner unrecorded/);
        assert.match(stdout,/speed 100.0 m\/s .*helm manual  burn pounce  aim decoy/);
        const context=stdout.split('Maneuver requests for A')[1];
        assert.match(context,/t41 .*pounce/);
        assert.match(context,/t57 .*through t64 .*"brake":true/);
        assert.doesNotMatch(context,/reverse|↔ decoy/);
    });
    test('A broken side remains visible between samples even with a healthy aggregate',()=>{
        const frame=sample(0,30);
        Object.assign(frame.ships[0],{shields:[90,110,110,90],shieldMax:[90,110,110,90]});
        const event={root:'A',id:'section-A',sector:3,tick:19,kind:'break',hit:true,
            before:14,maxBefore:90,charge:0,max:90,total:306,totalMax:400};
        const battle={...base,samples:[frame],shieldEvents:[event,{...event,root:'B',id:'section-B',sector:1}]};
        const {status,stdout,stderr}=inspect(write('faces.json',{...log,battles:[battle]}));
        assert.equal(status,0,stderr);
        assert.match(stdout,/bow 90\/90 · starboard 110\/110 · stern 110\/110 · port 90\/90/);
        assert.match(stdout,/t19 .*section-A · port break  14\/90 → 0\/90 MJ  77% total · hit recorded/);
        assert.doesNotMatch(stdout,/section-B|starboard break/);
    });
    test('Reject missing or out-of-range selection, corrupt data and unrelated JSON without executing input',()=>{
        const bad=path.join(dir,'bad.json');
        fs.writeFileSync(bad,"require('node:fs').writeFileSync('executed','yes')");
        for(const args of [[],[file,'--battle','0'],[file,'--battle','3'],[bad],
            [write('empty.json',{...log,battles:[]})],[write('profile.json',{version:1})]]){
            const res=inspect(...args);
            assert.equal(res.status,1);assert.match(res.stderr,/inspect-voyage:/);assert.equal(res.stdout,'');
        }
        assert(!fs.existsSync(path.join(dir,'executed')));
    });
}finally{fs.rmSync(dir,{recursive:true,force:true});}
done();
