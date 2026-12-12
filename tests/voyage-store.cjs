'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('voyage-store');
const {VoyageStore} = require('../dist/modules/web/voyage-store');
const key = 'iron-choir.profile.v1';
const raw = n => JSON.stringify({port:n});
function parse(text) {
    const profile=JSON.parse(text);
    if (!Number.isSafeInteger(profile?.port) || profile.port<0) throw Error('Bad checkpoint');
    return {port:profile.port};
}
class Memory {
    constructor(value=null) { this.value=value; this.writes=0; }
    getItem(k) {
        assert.equal(k,key);
        if (this.denied) throw Error('Storage denied');
        return this.value;
    }
    setItem(k,value) {
        assert.equal(k,key);
        this.writes++;
        if (this.full) throw Error('Quota');
        this.value=value;
        this.afterWrite?.();
    }
}
const open = mem => new VoyageStore(parse,()=>({port:0}),mem);

test('Fresh saves, reloads and explicit restores use one separate storage key',()=>{
    const mem=new Memory(), store=open(mem);
    assert.equal(store.status,'saved');
    assert.equal(store.backup(),raw(0));
    assert.equal(mem.writes,0);
    assert(store.save({port:2}));
    assert.equal(open(mem).data.port,2);
    assert.equal(store.import(raw(-1)),false);
    assert.equal(store.backup(),raw(2));
    assert(store.import(raw(1)));
    assert.equal(open(mem).data.port,1);
});

test('An unreadable record remains recoverable until an explicit valid restore',()=>{
    for (const bad of ['', '{', raw(-1)]) {
        const mem=new Memory(bad), store=open(mem);
        assert.equal(store.status,'unreadable');
        assert.equal(store.save({port:2}),false);
        assert.equal(store.original(),bad);
        assert.equal(store.backup(),raw(2));
        assert.equal(store.import('null'),false);
        assert.equal(mem.writes,0);
        assert(store.import(raw(4)));
        assert.equal(store.original(),null);
        assert.equal(open(mem).data.port,4);
    }
});

test('A stale tab keeps its draft and cannot overwrite a changed or cleared checkpoint',()=>{
    for (const initial of [null, raw(1), 'corrupt']) {
        const mem=new Memory(initial), a=open(mem), b=open(mem);
        assert(a.import(raw(3)));
        assert.equal(b.import(raw(2)),false);
        assert.equal(b.status,'conflict');
        assert.equal(b.data.port,initial===raw(1)?1:0);
        assert.equal(b.save({port:5}),false);
        assert.equal(b.backup(),raw(5));
        assert.equal(mem.value,raw(3));
        mem.value=null;
        assert.equal(a.save({port:6}),false);
        assert.equal(a.status,'conflict');
        assert.equal(mem.writes,1);
    }
});

test('Denied reads and quota failures preserve local progress without blind writes',()=>{
    const mem=new Memory(raw(4));
    mem.denied=true;
    const store=open(mem);
    assert.equal(store.status,'temporary');
    assert.equal(store.save({port:2}),false);
    assert.equal(store.backup(),raw(2));
    mem.denied=false;
    assert.equal(store.save({port:3}),false);
    assert.equal(store.status,'conflict');
    assert.equal(mem.writes,0);
    const next=open(mem);
    mem.full=true;
    assert.equal(next.save({port:5}),false);
    assert.equal(next.status,'temporary');
    assert.equal(next.import(raw(6)),false);
    assert.equal(next.backup(),raw(6));
    assert.equal(mem.value,raw(4));
    mem.full=false;
    assert(next.save(next.data));
    assert.equal(mem.value,raw(6));
});

test('Verify uncertain writes, retry a denied verification and detect intervening edits',()=>{
    const mem=new Memory(), store=open(mem);
    mem.afterWrite=()=>{throw Error('Interrupted after commit');};
    assert(store.save({port:1}));
    mem.afterWrite=()=>{mem.denied=true;};
    assert.equal(store.save({port:2}),false);
    assert.equal(store.status,'temporary');
    mem.denied=false;
    mem.afterWrite=undefined;
    assert(store.save({port:3}));
    mem.afterWrite=()=>{mem.value=raw(8);};
    assert.equal(store.save({port:4}),false);
    assert.equal(store.status,'conflict');
    assert.equal(store.backup(),raw(4));
    assert.equal(mem.value,raw(8));
});
done();
