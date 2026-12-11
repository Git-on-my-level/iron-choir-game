'use strict';
const assert = require('node:assert/strict');
const {test, done} = require('./harness.cjs')('order-preview');
const {buildMission, flagship} = require('../dist/modules/core/first-command');
const {issue} = require('../dist/modules/core/permissions');
const {orderPreviews, drawOrderPreviews} = require('../dist/modules/web/order-preview');
const deploy = () => buildMission(2, flagship(), []);
const order = (w, mission, ships = ['b1']) => issue(w, 'player', {type:'mission', ships, mission});

test('Same-tick formation edits replace just the addressed ship and release clears its overlay', () => {
    const w = deploy();
    const point = {x:90, y:40};
    assert.equal(order(w, {kind:'move', point}, ['b1','b2','r1']).status, 'partial');
    assert.equal(order(w, {kind:'move', point:{x:60, y:20}}, ['b2']).ok, true);
    assert.deepEqual(orderPreviews(w).map(p => p.point), [point, {x:60,y:20}]);
    assert.equal(order(w, {kind:'orbit', target:'missing'}).ok, false);
    assert.deepEqual(orderPreviews(w)[0].point, point);
    issue(w, 'player', {type:'release', ships:['b1'], channels:['movement']});
    assert.deepEqual(orderPreviews(w).map(p => p.ship.id), ['b2']);
    assert.equal(w.tick, 0);
    assert.equal(w.time, 0);
});

test('Only observed enemy positions and live friendly escort references appear in paused plans', () => {
    const w = deploy();
    const t = w.contacts[0].get('r1');
    const observed = {x:t.x, y:t.y};
    assert(order(w, {kind:'orbit', target:t.id, side:1}).ok);
    w.ships.find(s => s.id === t.id).x += 510;
    assert.deepEqual(orderPreviews(w)[0].point, observed);
    t.seen = -1;
    assert.match(orderPreviews(w)[0].label, /LAST SEEN/);
    w.contacts[0].clear();
    assert.equal(orderPreviews(w)[0].point, undefined);
    assert.match(orderPreviews(w)[0].label, /LOST/);
    assert(order(w, {kind:'escort', target:'b2'}).ok);
    const ally = w.ships.find(s => s.id === 'b2');
    assert.deepEqual(orderPreviews(w)[0].point, {x:ally.x, y:ally.y});
});

test('Independent target lock survives movement release and expired movement never appears', () => {
    const w = deploy();
    assert(order(w, {kind:'hold'}).ok);
    assert(issue(w, 'player', {type:'target', ships:['b1'], target:'r1'}).ok);
    assert.deepEqual(orderPreviews(w).map(p => p.kind), ['hold','target']);
    issue(w, 'player', {type:'release', ships:['b1'], channels:['movement']});
    issue(w, 'player', {type:'mission', ships:['b1'], mission:{kind:'hold'}, duration:0});
    assert.deepEqual(orderPreviews(w).map(p => p.kind), ['target']);
    issue(w, 'player', {type:'release', ships:['b1']});
    assert.deepEqual(orderPreviews(w), []);
});

test('Canvas distinguishes orbit direction and broadside bank without advancing the captain', () => {
    const w = deploy();
    const draw = (kind,side) => {
        assert(order(w, {kind, side, target:'r1'}).ok);
        const calls = [];
        const ctx = new Proxy({measureText: () => ({width:72})}, {
            get: (o,key) => o[key] ?? ((...args) => calls.push([key, ...args]))
        });
        drawOrderPreviews(ctx, orderPreviews(w), new Set(['b1']), (x,y) => ({x:500+x*.1,y:300+y*.1}), .1, 1000,600);
        return calls;
    };
    assert.equal(draw('orbit',1).find(c => c[0] === 'arc').at(-1), true);
    assert.equal(draw('orbit',-1).find(c => c[0] === 'arc').at(-1), false);
    const broadside = draw('broadside',-1);
    assert(!broadside.some(c => c[0] === 'arc'));
    assert(broadside.some(c => c[0] === 'fillText' && c[1] === 'BROADSIDE PORT'));
    assert.equal(w.tick, 0);
});
done();
