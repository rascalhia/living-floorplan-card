import test from 'node:test';
import assert from 'node:assert/strict';
import {ler,chaveGeometria} from '../src/config.js';
import {exemplo} from '../src/exemplo.js';
import {aplicar,dados,esquema} from '../src/editor-dados.js';
import {textos} from '../src/textos.js';

test('example is valid and has no entities',()=>{const c=ler(exemplo());assert.equal(c.comodos.length,5);assert.ok([...c.luzes,...c.ares,...c.aberturas].every(x=>!x.e))});
test('frozen config is accepted',()=>{const c=exemplo();Object.freeze(c);c.rooms.forEach(Object.freeze);ler(c)});
test('errors say where',()=>{const c=exemplo();c.lights[0].room='nope';assert.throws(()=>ler(c),/lights\[bedroom_track\].*nope/);
  const d=exemplo();d.plan.furniture='sofa 1 2 3';assert.throws(()=>ler(d),/unknown shape "sofa"/)});
test('form without changes keeps the config',()=>{const c=exemplo();assert.deepEqual(aplicar(c,dados(c)),c)});
test('form sets and clears an entity, and nothing else',()=>{const c=exemplo(),d=dados(c);d['l|living_track|entity']='light.x';const n=aplicar(c,d);
  assert.equal(n.lights.find(l=>l.id==='living_track').entity,'light.x');assert.equal(c.lights.find(l=>l.id==='living_track').entity,undefined);assert.deepEqual(n.plan,c.plan);
  const e=dados(n);e['l|living_track|entity']=undefined;assert.deepEqual(aplicar(n,e),c)});
test('names and entities do not rebuild the 3D model',()=>{const c=exemplo(),d=dados(c);d['r|hall|name']='X';d['l|hall_spot|entity']='light.y';assert.equal(chaveGeometria(ler(aplicar(c,d))),chaveGeometria(ler(c)))});
test('every field has a label in both languages',()=>{for(const l of['en','pt-BR']){const t=textos({locale:{language:l}}),ver=s=>{for(const x of s){if(x.schema)ver(x.schema);else{const p=x.name.split('|');assert.ok(p.length===1?t['e_'+x.name]:p[0]==='a'?t.e_climate:t['e_'+p[2]],x.name)}}};ver(esquema(exemplo(),t))}});
