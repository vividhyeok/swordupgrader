import test from 'node:test';import assert from 'node:assert/strict';import {armoryPage} from '../dist/armory.js';
test('opening the armory via a click event selects a valid page instead of NaN',()=>{assert.equal(armoryPage({type:'click'},7),0);assert.equal(armoryPage(null,100),4);assert.equal(armoryPage(2,5),2);assert.equal(armoryPage(99,1),4);assert.equal(armoryPage(-1,1),0);});
