'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('score');
const {Score} = require('../dist/modules/web/score');

class Param {
    constructor(value = 1) { this.value = value; this.events = []; }
    setValueAtTime(value, time) {
        assert(Number.isFinite(value) && Number.isFinite(time));
        this.events.push({value, time});
    }
    linearRampToValueAtTime(value, time) { this.setValueAtTime(value, time); }
    exponentialRampToValueAtTime(value, time) { assert(value > 0); this.setValueAtTime(value, time); }
    cancelScheduledValues(time) { this.events = this.events.filter(e => e.time < time); }
}
class Node {
    connect(node) { this.output = node; return node; }
    disconnect() { this.output = null; }
}
class Source extends Node {
    frequency = new Param();
    setPeriodicWave(wave) { this.wave = wave; }
    start(time) { this.begin = time; }
    stop(time) { this.end = time; }
}
let ctx, listener;
class Context {
    state = 'suspended';
    currentTime = 0;
    destination = new Node();
    sampleRate = 44100;
    sources = [];
    gains = [];
    constructor() { ctx = this; }
    createBuffer(_, length) { return {getChannelData: () => new Float32Array(length)}; }
    createPeriodicWave(_, harmonics) { return harmonics; }
    createGain() { const g = Object.assign(new Node(), {gain:new Param()}); this.gains.push(g); return g; }
    createStereoPanner() { return Object.assign(new Node(), {pan:new Param()}); }
    createBiquadFilter() { return Object.assign(new Node(), {frequency:new Param()}); }
    createOscillator() { const o = new Source(); this.sources.push(o); return o; }
    createBufferSource() { return this.createOscillator(); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
    advance(time) {
        this.currentTime = time;
        for (const s of this.sources) if (!s.finished && s.end <= time) { s.finished = true; s.onended(); }
    }
}
function start(scene = 'title') {
    global.AudioContext = Context;
    global.document = {hidden:false, addEventListener(name, cb) { assert.equal(name, 'visibilitychange'); listener = cb; }};
    const score = new Score();
    score.scene(scene);
    score.enable(true);
    assert(score.enabled && ctx.state === 'running');
    return score;
}

test('No autoplay, graceful fallback when audio is unavailable', () => {
    const score = new Score();
    global.AudioContext = class { constructor() { throw Error('unavailable'); } };
    score.scene('battle'); score.setMix(.5, .5); score.frame(50); score.cue('fire');
    assert(!ctx);
    score.enable(true);
    assert.equal(score.enabled, false);
    score.frame(100); score.cue('order'); score.enable(false);
});
test('Independent normalized buses, throttled repeats and finite sources for every cue', () => {
    const score = start();
    score.setMix(-2, 2);
    assert.deepEqual(ctx.gains.map(g => g.gain.value), [0, 1]);
    score.frame(0);
    assert.equal(ctx.sources.length, 0);
    for (const name of 'hover select back jump draft unlock order burst reverse breach pounce slide brake pivot connect salvo scramble barrage danger hit fire fracture'.split(' ')) {
        const before = ctx.sources.length;
        score.cue(name);
        const after = ctx.sources.length;
        assert(after > before, name);
        score.cue(name);
        assert.equal(ctx.sources.length, after);
    }
    assert(ctx.sources.every(s => s.end > s.begin && s.end < 4));
    score.setMix(.8, 0);
    assert(ctx.sources.every(s => s.end === 0));
    const count = ctx.sources.length;
    score.frame(0);
    assert(ctx.sources.length > count);
    ctx.advance(1);
    const music = ctx.sources.length;
    score.cue('hit');
    assert.equal(ctx.sources.length, music);
});
test('Visibility and mute cut queued voices even without animation frames', () => {
    const score = start('map');
    score.frame(0); score.cue('jump');
    assert(ctx.sources.some(s => s.begin > .1));
    document.hidden = true; listener();
    assert.equal(ctx.state, 'suspended');
    assert(ctx.sources.every(s => s.end === 0));
    const before = ctx.sources.length;
    score.setMix(.4, .45); score.cue('select'); score.frame(50);
    assert.equal(ctx.sources.length, before);
    assert.deepEqual(ctx.gains.slice(0,2).map(g => g.gain.value), [0,0]);
    document.hidden = false; listener();
    score.frame(100);
    assert(ctx.sources.length > before);
    score.enable(false);
    assert(ctx.sources.every(s => s.end === 0));
    listener();
    assert.equal(ctx.state, 'suspended');
    assert(!score.enabled);
});
test('Scene changes taper music only, skip backlog and never amplify a cancelled future attack', () => {
    const score = start();
    score.frame(0);
    const pad = ctx.sources.slice();
    score.cue('unlock');
    const last = ctx.sources.at(-1), end = last.end;
    score.scene('guardian');
    assert(pad.every(s => s.end <= .33));
    assert(pad.every(s => s.output.gain.events.every(e => !e.value)));
    assert.equal(last.end, end);
    ctx.advance(120);
    const count = ctx.sources.length;
    for (let i=0; i<100; i++) { score.scene('guardian'); score.frame(120000+i); }
    assert(ctx.sources.length > count && ctx.sources.length <= count + 10);
    assert(ctx.sources.slice(count).every(s => s.begin >= 120));
});
test('The opening call is pitched, combat intensifies and voice counts stay bounded', () => {
    const totals = {};
    for (const name of ['title','map','battle','guardian','victory','defeat']) {
        const score = start(name);
        for (let frame=0; frame<900; frame++) {
            ctx.advance(frame/15);
            score.frame(frame*1000/15);
            assert(ctx.sources.filter(s => !s.finished).length < 30);
        }
        if (name === 'title') {
            const call = ctx.sources.filter(s => s.wave && s.end - s.begin < 5 && s.begin < 7);
            assert.deepEqual(call.map(s => Math.round(69 + 12*Math.log2(s.frequency.events[0].value/440))), [62,69,64,65]);
        }
        totals[name] = ctx.sources.length;
        ctx.advance(90);
        assert(ctx.sources.every(s => s.finished && !s.output.output));
    }
    assert(totals.battle > totals.title && totals.guardian > totals.battle);
});
done();
