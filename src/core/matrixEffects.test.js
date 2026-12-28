import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMatrixEffect, MATRIX_EFFECT_MODES } from './matrixEffects.js';

const profiles=[{id:'pixel-bar',segments:[{id:'pixels',count:3,startOffset:0,stride:3,attributes:{red:0,green:1,blue:2}}]}];
const fixtures=[{id:1,profileId:'pixel-bar'},{id:2,profileId:'plain',dim:40}];

test('matrix modes are explicitly enumerated',()=>assert.deepEqual(MATRIX_EFFECT_MODES,['chase','rainbow','wipe','gradient']));
test('matrix effect writes mapped pixel RGB values only on selected fixtures',()=>{
 const result=applyMatrixEffect(fixtures,profiles,[1],{mode:'gradient',colorA:'#000000',colorB:'#ffffff'},0);
 assert.equal(result[0].pixel1Red,0);
 assert.equal(result[0].pixel1Green,0);
 assert.equal(result[0].pixel3Blue,255);
 assert.equal(result[1],fixtures[1]);
});
test('matrix effect supports rainbow and wipe modes with byte-range output',()=>{
 for(const mode of ['rainbow','wipe']){
  const result=applyMatrixEffect(fixtures,profiles,[1],{mode,rate:1,colorA:'#ff0000'},.25);
  for(let pixel=1;pixel<=3;pixel++)for(const channel of ['Red','Green','Blue']){
   const value=result[0]['pixel'+pixel+channel];
   assert.ok(Number.isInteger(value)&&value>=0&&value<=255);
  }
 }
});
test('fixtures without repeated pixel mappings remain unchanged',()=>{
 const result=applyMatrixEffect(fixtures,[{id:'plain',attributes:{dim:{offset:0}}}],[2],{mode:'chase'},1);
 assert.equal(result[0],fixtures[0]);
 assert.equal(result[1],fixtures[1]);
});
