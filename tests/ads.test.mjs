import test from 'node:test';import assert from 'node:assert/strict';
import {AD_CONFIG,requestRewardedAd} from '../dist/ads.js';
function setup(){
 const handlers=new Map();let destroyed=0,visible=0;
 const service={addEventListener:(n,h)=>handlers.set(n,h),removeEventListener:n=>handlers.delete(n)};
 const slot={addService:()=>slot};
 global.window={googletag:{cmd:{push:fn=>fn()},pubads:()=>service,defineOutOfPageSlot:()=>slot,enums:{OutOfPageFormat:{REWARDED:'rewarded'}},enableServices:()=>{},display:()=>{},destroySlots:()=>{destroyed++;}}};global.document={querySelector:()=>true};AD_CONFIG.adUnitPath='/test/rewarded';
 return {emit:(name,extra={})=>handlers.get(name)?.({slot,...extra}),ready:()=>handlers.get('rewardedSlotReady')?.({slot,makeRewardedVisible:()=>visible++}),get destroyed(){return destroyed;},get visible(){return visible;}};
}
test('reward adapter grants only after reward event and cleans up slot',async()=>{const g=setup(),p=requestRewardedAd();g.ready();g.emit('rewardedSlotGranted');g.emit('rewardedSlotClosed');assert.equal(await p,true);assert.equal(g.visible,1);assert.equal(g.destroyed,1);});
test('closing without reward never grants a recovery',async()=>{const g=setup(),p=requestRewardedAd();g.ready();g.emit('rewardedSlotClosed');assert.equal(await p,false);assert.equal(g.destroyed,1);});
test('no-fill rejects instead of granting a reward',async()=>{const g=setup(),p=requestRewardedAd();g.emit('slotRenderEnded',{isEmpty:true});await assert.rejects(p,/재생 가능한 광고/);assert.equal(g.destroyed,1);});
