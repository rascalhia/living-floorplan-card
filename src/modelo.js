// Parte cara e sem WebGL: geometria fundida e mapa de luz. Fica guardada entre uma abertura e outra da view.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const NOMES={wall:'#e9e6df',wood:'#b5824c',beige:'#b9a186',black:'#23252a',white:'#eeece7',gray:'#6d7075',linen:'#8d8573',green:'#657f5d',dark:'#3d3330'};
const C={par:NOMES.wall,topo:'#56606f',piso:'#c4c2bd',molhado:'#aeb2b3',pr:NOMES.black,br:NOMES.white,cz:NOMES.gray,linho:NOMES.linen,vd:NOMES.green,bege:NOMES.beige};
const cor=c=>NOMES[c]||c,rad=g=>g*Math.PI/180,tr=(a,b,t)=>a+(b-a)*t;

// extremos da casa e a grade do mapa de luz em volta dela
export function medir(cfg){
  let a=1e9,b=1e9,c=-1e9,d=-1e9;
  for(const r of[...cfg.planta.paredes,...cfg.planta.janelas,...cfg.comodos.flatMap(c=>c.r)]){a=Math.min(a,r[0]);b=Math.min(b,r[1]);c=Math.max(c,r[2]);d=Math.max(d,r[3])}
  const m=1.45,w=c-a+2*m,h=d-b+2*m;
  return {x0:a,y0:b,x1:c,y1:d,cx:(a+c)/2,cy:(b+d)/2,M:{x0:a-m,y0:b-m,w,h,nx:Math.round(w*15),ny:Math.round(h*15)}};
}

/* ---------- geometria ---------- */
export function geometria(cfg){
  const H=cfg.planta.parede,P=cfg.planta,G=[],V=[],K=new T.Color();
  function add(g,c,lit=1){g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');K.set(c);const n=g.attributes.position.count,a=new Float32Array(n*3),l=new Float32Array(n);
    const N=g.attributes.normal;
    for(let i=0;i<n;i++){a[i*3]=K.r;a[i*3+1]=K.g;a[i*3+2]=K.b;l[i]=typeof lit==='function'?lit(N.getY(i)):lit}
    g.setAttribute('color',new T.BufferAttribute(a,3));g.setAttribute('lit',new T.BufferAttribute(l,1));G.push(g)}
  function cx(x0,y0,x1,y1,z0,z1,c,r=0,lit=1){const w=x1-x0,d=y1-y0,h=z1-z0;
    const g=r?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,d/2.01,h/2.01)):new T.BoxGeometry(w,h,d);g.translate((x0+x1)/2,(z0+z1)/2,(y0+y1)/2);add(g,c,lit)}
  function cil(x,y,r0,r1,z0,z1,c,s=24){const g=new T.CylinderGeometry(r1,r0,z1-z0,s);g.translate(x,(z0+z1)/2,y);add(g,c)}
  function rot(f,x,y,a){const i=G.length;f();for(let k=i;k<G.length;k++){G[k].rotateY(a);G[k].translate(x,0,y)}}

  for(const c of cfg.comodos)for(const [a,b,d,e] of c.r)cx(a-.02,b-.02,d+.02,e+.02,-.2,0,c.molhado?C.molhado:C.piso);
  for(const [a,b,c,d] of P.soleiras)cx(a,b,c,d,-.03,0,C.piso);
  const muro=n=>n>.5?0:1;
  for(const [a,b,c,d] of P.paredes){cx(a,b,c,d,-.2,H,C.par,0,muro);cx(a,b,c,d,H,H+.012,C.topo,0,0)}
  for(const j of P.janelas){const [a,b,c,d,s]=j;cx(a,b,c,d,-.2,s,C.par);const hz=(c-a)>(d-b),mx=(a+c)/2,my=(b+d)/2,e=.022;
    if(j.marca!=='sensor'){const g=hz?new T.BoxGeometry(c-a,H-s,.024):new T.BoxGeometry(.024,H-s,d-b);g.translate(mx,(H+s)/2,my);V.push(g)}
    hz?cx(a,my-e,c,my+e,H-.03,H,C.pr):cx(mx-e,b,mx+e,d,H-.03,H,C.pr);
    const L=hz?c-a:d-b,n=Math.max(2,Math.round(L));for(let i=0;i<=n;i++){const t=(hz?a:b)+.015+(L-.03)*i/n;hz?cx(t-.015,my-e,t+.015,my+e,s,H,C.pr):cx(mx-e,t-.015,mx+e,t+.015,s,H,C.pr)}}
  for(const [a,b,c,d] of P.basculantes)cx(a,b,c,d,.95,1.25,'#8fc0c4');
  for(const [x,y,l,a] of P.portas)rot(()=>{cx(0,-.018,l,.018,.01,H-.02,'#dedbd4');cx(l-.09,-.05,l-.06,.05,.95,.98,C.pr)},x,y,-rad(a));

  // moveis prontos; angulo 0 = encosto ao norte, olhando para o sul
  const F={
    box:([a,b,c,d,z0,z1],[k='white',r])=>cx(a,b,c,d,z0,z1,cor(k),+r||0),
    cylinder:([x,y,r0,r1,z0,z1],[k='white',s])=>cil(x,y,r0,r1,z0,z1,cor(k),+s||24),
    plant:([x,y,z,r],[k='#3f6b3c'])=>{for(let i=0;i<9;i++){const a=i*2.4,q=r*.55*Math.sqrt(i/9),g=new T.IcosahedronGeometry(r*(.42+.12*(i%3)),0);g.translate(x+Math.cos(a)*q,z+r*.5+(i%4)*r*.22,y+Math.sin(a)*q);add(g,cor(k))}},
    chair:([x,y,a],[k='beige',alt=.84])=>{const c=cor(k),w=.44;rot(()=>{cx(-w/2,-w/2,w/2,w/2,.42,.48,c,.03);cx(-w/2,-w/2-.03,w/2,-w/2+.03,.48,+alt,c,.03);
      for(const i of[-1,1])for(const j of[-1,1])cx(i*w*.42-.015,j*w*.42-.015,i*w*.42+.015,j*w*.42+.015,0,.42,C.pr)},x,y,rad(a))},
    bed:([x0,y0,x1,y1],[lado='west'])=>{cx(x0,y0,x1,y1,.06,.32,'#7b7264',.04);cx(x0+.02,y0+.02,x1-.02,y1-.02,.28,.56,C.br,.1);
      if(lado==='west'){const m=(y0+y1)/2;cx(x0+1.2,y0-.03,x0+1.85,y1+.03,.3,.6,C.linho,.08);for(const s of[-1,1]){cx(x0+.05,m+s*.4-.33,x0+.45,m+s*.4+.33,.52,.7,'#f6f4ef',.08);cx(x0+.34,m+s*.38-.26,x0+.62,m+s*.38+.26,.54,.76,C.linho,.09)}cx(x0-.06,y0-.5,x0-.01,y1+.5,0,1.1,C.bege)}
      else{const m=(x0+x1)/2;cx(x0-.03,y1-1.85,x1+.03,y1-1.2,.3,.6,C.linho,.08);for(const s of[-1,1]){cx(m+s*.4-.33,y1-.45,m+s*.4+.33,y1-.05,.52,.7,'#f6f4ef',.08);cx(m+s*.38-.26,y1-.62,m+s*.38+.26,y1-.34,.54,.76,C.linho,.09)}cx(x0-.4,y1-.01,x1+.4,y1+.04,0,1.1,C.bege)}},
    armchair:([x,y,a])=>rot(()=>{cx(-.33,-.3,.33,.36,.18,.44,C.vd,.1);cx(-.38,-.4,.38,-.22,.2,.82,C.vd,.09);cx(-.4,-.34,-.26,.28,.2,.62,C.vd,.07);cx(.26,-.34,.4,.28,.2,.62,C.vd,.07);cil(0,0,.2,.2,0,.18,C.pr)},x,y,rad(a)),
    office_chair:([x,y,a])=>rot(()=>{cx(-.25,-.25,.25,.25,.42,.52,C.pr,.05);cx(-.23,-.3,.23,-.22,.55,1.08,C.pr,.04);cil(0,0,.03,.03,.08,.42,C.cz);cil(0,0,.27,.1,.02,.09,C.pr)},x,y,rad(a)),
    stool:([x,y,a])=>rot(()=>{cx(-.18,-.18,.18,.18,.66,.71,'#cbb793',.04);cx(-.18,-.2,.18,-.16,.71,.98,'#cbb793',.02);for(const i of[-1,1])for(const j of[-1,1])cx(i*.15-.012,j*.15-.012,i*.15+.012,j*.15+.012,0,.66,C.pr)},x,y,rad(a)),
    cushion:([x,y,a])=>rot(()=>cx(-.09,-.24,.09,.24,.5,.92,'#d9d7d2',.08),x,y,rad(a))};
  for(const m of P.moveis)F[m.f](m.n,m.o);
  for(const [a,b,c,d] of P.vidros){const g=new T.BoxGeometry(c-a,1.3,d-b);g.translate((a+c)/2,.65,(b+d)/2);V.push(g)}
  return {casa:mergeGeometries(G),vidro:V.length?mergeGeometries(V):null};
}

/* ---------- mapa de luz: uma textura so, com a luz vazando pelas portas ---------- */
// cada tipo de luminaria: [intensidade por ponto, alcance em metros, abertura]
const TIPO={trilho:[.42,3.4,1.5],perfil:[.27,3.8,2.2],fita:[.2,1.7,.3],spot:[1.15,3,1.5],arandela:[.6,1.9,.35],pendente:[1.35,4,2.2]};
function pontos(c){const o=[],linha=(t,k,d)=>{for(const [a,b,e,f] of t){const n=Math.max(2,Math.round(Math.hypot(e-a,f-b)/d));for(let i=0;i<n;i++)o.push([tr(a,e,(i+.5)/n),tr(b,f,(i+.5)/n),k])}};
  for(const [x,y] of c.p)o.push([x,y,c.tipo==='perfil'?'spot':c.tipo]);
  if(c.tipo==='perfil'){linha(c.t,'perfil',.5);linha(c.f,'fita',.3)}
  if(c.tipo==='fita')linha(c.t,'fita',.3);return o}
export function solidos(cfg,M){const s=new Uint8Array(M.nx*M.ny),ix=x=>Math.floor((x-M.x0)/M.w*M.nx),iy=y=>Math.floor((y-M.y0)/M.h*M.ny);
  const enche=([a,b,c,d],e=.01)=>{for(let j=iy(b);j<=iy(d-e);j++)for(let i=ix(a);i<=ix(c-e);i++)s[j*M.nx+i]=1};
  cfg.planta.paredes.forEach(p=>enche(p));for(const a of cfg.aberturas)if(a.bloqueia)enche(a.bloqueia,0);return s}
export function assar(cfg,M,sol,c){
  const o=new Float32Array(M.nx*M.ny),q=M.w/M.nx,room=cfg.comodos.find(r=>r.id===c.c),dentro=cfg.planta.dentro;
  const ix=x=>Math.floor((x-M.x0)/M.w*M.nx),iy=y=>Math.floor((y-M.y0)/M.h*M.ny);
  for(let [x,y,k] of pontos(c)){const [g,al,ab]=TIPO[k];
    const alvo=room.l.reduce((a,b)=>Math.hypot(a[0]-x,a[1]-y)<Math.hypot(b[0]-x,b[1]-y)?a:b);
    for(let i=0;i<12&&sol[iy(y)*M.nx+ix(x)];i++){const d=Math.hypot(alvo[0]-x,alvo[1]-y)||1;x+=(alvo[0]-x)/d*.04;y+=(alvo[1]-y)/d*.04}
    for(const [dx,dy] of [[0,0],[.05,.03],[-.04,.05]]){const sx=(x+dx-M.x0)/q,sy=(y+dy-M.y0)/q,R=Math.ceil(al/q);
      for(let j=Math.max(0,(sy-R)|0);j<Math.min(M.ny,sy+R);j++)for(let i=Math.max(0,(sx-R)|0);i<Math.min(M.nx,sx+R);i++){
        const ux=i+.5-sx,uy=j+.5-sy,d=Math.hypot(ux,uy),m=d*q;if(m>al)continue;let ok=1;const n=Math.ceil(d);
        for(let s=1;s<n;s++){const t=s/n;if(sol[((sy+uy*t)|0)*M.nx+((sx+ux*t)|0)]){ok=0;break}}
        if(ok)o[j*M.nx+i]+=g/(1+m*m/ab)*(1-m/al)/3}}}
  if(dentro.length)for(let k=0;k<o.length;k++)if(o[k]){const x=M.x0+(k%M.nx+.5)*q,y=M.y0+((k/M.nx|0)+.5)*q;if(!dentro.some(r=>x>r[0]&&y>r[1]&&x<r[2]&&y<r[3]))o[k]*=.15}
  return o;
}

const guardados=new Map();
// um modelo por configuracao; guarda os 2 ultimos para nao crescer durante a edicao
export function modelo(cfg,chave){
  let m=guardados.get(chave);if(m)return m;
  const med=medir(cfg);m={med,...geometria(cfg),sol:solidos(cfg,med.M),assado:{}};
  guardados.set(chave,m);if(guardados.size>2)guardados.delete(guardados.keys().next().value);return m;
}
