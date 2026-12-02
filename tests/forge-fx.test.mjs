import test from 'node:test';import assert from 'node:assert/strict';
import {playForgeFX} from '../dist/forge-fx.js';
function fixture(){const animations=[],phases=[],sounds=[],children=new Set(),classes=new Set();let reveals=0;
 const element=()=>({style:{},animate:(frames,options)=>{const animation={frames,options,cancel:()=>{animation.cancelled=true;},finished:Promise.resolve()};animations.push(animation);return animation;},remove(){children.delete(this);}});
 const particles={append(node){children.add(node);}};
 global.document={createElement:element};
 const nodes=Object.fromEntries(['scene','weapon','heat','halo','ring','flash','top','bottom'].map(k=>[k,element()]));
 return {options:{...nodes,particles,root:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}},onReveal:()=>reveals++,onPhase:p=>phases.push(p),sound:t=>sounds.push(t),haptic:()=>{}},animations,phases,sounds,children,classes,get reveals(){return reveals;}};
}
test('success reveals once after strikes and removes all temporary effects',async()=>{const f=fixture();await playForgeFX({...f.options,success:true,reducedMotion:false});await Promise.resolve();assert.equal(f.reveals,1);assert.deepEqual(f.sounds,['strike','strike','strike','success']);assert.equal(f.phases.at(-1),'강화 성공');assert.equal(f.children.size,0);assert.equal(f.classes.size,0);assert.ok(f.animations.every(a=>a.cancelled));});
test('failure animates both old sword fragments and reveals reset sword once',async()=>{const f=fixture();await playForgeFX({...f.options,success:false,reducedMotion:false});assert.equal(f.reveals,1);assert.equal(f.phases.at(-1),'강화 실패');assert.equal(f.options.top.style.opacity,'');assert.equal(f.options.weapon.style.opacity,'');assert.equal(f.children.size,0);});
test('reduced motion skips shaking, sparks, flash and fragment animation',async()=>{const f=fixture();await playForgeFX({...f.options,success:true,reducedMotion:true});assert.equal(f.reveals,1);assert.deepEqual(f.sounds,['success']);assert.equal(f.animations.length,2);assert.ok(f.animations.every(a=>a.frames.every(frame=>!('transform' in frame))));});
test('animation failure still reveals saved outcome and unlocks the screen',async()=>{const f=fixture();f.options.weapon.animate=()=>{throw new Error('unsupported animation');};await assert.rejects(playForgeFX({...f.options,success:true,reducedMotion:false}),/unsupported/);assert.equal(f.reveals,1);assert.equal(f.classes.size,0);});
