import test from 'node:test';
import assert from 'node:assert/strict';
import {ler,chaveGeometria} from '../src/config.js';
import {exemplo} from '../src/exemplo.js';
import {aplicar,dados,esquema} from '../src/editor-dados.js';
import {textos} from '../src/textos.js';
import fs from 'node:fs';
import * as D from '../src/planta-dados.js';
import {levantar,furar} from '../src/paredes.js';
const manual=()=>JSON.parse(fs.readFileSync(new URL('manual-walls.json',import.meta.url)));
const em=(l,x,y)=>l.some(r=>x>r[0]&&x<r[2]&&y>r[1]&&y<r[3]);
const iguais=(a,b)=>{let n=0;for(let x=-.5;x<9;x+=.031)for(let y=-.5;y<7;y+=.031)if(em(a,x,y)!==em(b,x,y))n++;return n};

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

test('walls written by hand are read as they are',()=>{const c=manual(),p=ler(c).planta;
  assert.deepEqual(p.paredes.map(r=>[...r]),c.plan.walls.split('\n').map(l=>l.split(' ').map(Number)));assert.equal(p.janelas.length,2);assert.equal(p.portas.length,2);assert.equal(p.soleiras.length,5)});
test('automatic walls match the ones drawn by hand',()=>{assert.ok(iguais(ler(exemplo()).planta.paredes,ler(manual()).planta.paredes)<40)});
test('rebuilding walls keeps doors, windows and gaps',()=>{const c=manual(),f=D.recriar(c);assert.deepEqual(f,{janelas:0,portas:2,vaos:2});assert.ok(iguais(ler(c).planta.paredes,ler(manual()).planta.paredes)<10);assert.ok(!c.openings.some(o=>o.hinge))});
test('rooms that touch get a wall between them, parts of one room do not',()=>{assert.ok(em(levantar([[[0,0,3,3]],[[3,0,6,3]]]),3,1.5));assert.ok(!em(levantar([[[0,0,3,3],[3,0,6,3]]]),3,1.5))});
test('a hole only cuts the wall it touches',()=>{const w=[[0,0,4,.1],[0,1,4,1.1]],r=furar(w,[[1,0,2,.1]]);assert.equal(r.length,3);assert.ok(r.includes(w[1]))});
test('moving there and back changes nothing',()=>{for(const c of[exemplo(),manual()]){const a=JSON.stringify(ler(c).planta);for(const r of c.rooms){const foi=D.moverComodo(c,r.id,1,.5);D.moverComodo(c,r.id,-1,-.5,foi)}assert.equal(JSON.stringify(ler(c).planta),a)}});
test('resizing keeps lights, climates and openings in place',()=>{const c=exemplo();D.mudarParte(c,'living',0,[0,3.1,5,5]);const n=ler(c);
  for(const l of c.lights.filter(l=>l.room==='living')){const b=D.caixaDaLuz(l);assert.ok(b[0]>=0&&b[2]<=5&&b[1]>=3.1&&b[3]<=5,l.id)}
  assert.equal(c.openings.find(o=>o.id==='front_door').offset,5.075);assert.equal(c.openings.find(o=>o.id==='balcony_door').offset,5.075);assert.ok(!n.vaos.some(v=>v.solta&&v.c==='living'))});
test('every type of light and opening can turn into any other',()=>{for(const a of['track','spot','pendant','sconce','profile','strip'])for(const b of['track','spot','pendant','sconce','profile','strip']){const c=exemplo(),l=c.lights.find(l=>l.id==='living_track');D.tipoDaLuz(l,a);D.tipoDaLuz(l,b);D.caberLuz(c,l);ler(c)}
  for(const a of['window','sliding','door','gap'])for(const b of['window','sliding','door','gap']){const c=manual();D.recriar(c);const o=c.openings.find(o=>o.id==='front_door');D.tipoDaAbertura(o,a);D.tipoDaAbertura(o,b);assert.ok(!ler(c).vaos.find(v=>v.id===o.id).solta)}});
test('an old door keeps its swing when converted',()=>{const c=manual();c.plan.walls='auto';const o=c.openings.find(o=>o.type==='door'),v=ler(c).vaos.find(v=>v.id===o.id);D.portaNova(o);const n=ler(c).vaos.find(v=>v.id===o.id);assert.deepEqual(n.p,v.p);assert.equal(n.fecha%360,270);assert.equal(n.gira,-1)});
test('starting from scratch gives a valid plan',()=>{const c=exemplo();D.emBranco(c,'Room');assert.equal(ler(c).planta.paredes.length>0,true);assert.ok(D.novaLuz(c,1,1,'Light'));assert.ok(D.novaAbertura(c,'door',2,0,'Door',.5));assert.ok(D.novoAr(c,.2,1));ler(c)});
test('both languages have the same texts',()=>{const a=textos({language:'en'}),b=textos({language:'pt'});assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort())});
