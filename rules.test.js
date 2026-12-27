import test from 'node:test';
import assert from 'node:assert';
import { points, openOver } from './rules.js';
test('scoring', () => { assert.equal(points('0-5', 4), 10); assert.equal(points('6-10', 12), 3); assert.equal(points('0-5', 15), 0); });
test('locking', () => { assert.deepEqual(openOver({ innings: 1, over: 3 }), { innings: 1, over: 4 }); assert.deepEqual(openOver({ innings: 1, over: 20 }), { innings: 2, over: 1 }); });
