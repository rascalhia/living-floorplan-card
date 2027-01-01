// Le a configuracao do card (opcoes em ingles) e devolve a estrutura interna.
// A planta vem em texto curto, uma linha por item, para caber no YAML do painel.
const erro=(onde,msg)=>{throw new Error(`living-floorplan-card: ${onde}: ${msg}`)};
const num=(s,onde)=>{const v=Number(s);if(s===''||!Number.isFinite(v))erro(onde,`"${s}" is not a number`);return v};
// "0 0 1 2, 3 4 5 6" -> [[0,0,1,2],[3,4,5,6]]
export function grupos(t,n,onde){
  if(t===undefined||t===null||t==='')return [];
  return String(t).split(',').map(g=>{const a=g.trim().split(/\s+/).map(s=>num(s,onde));
    if(a.length!==n)erro(onde,`expected ${n} numbers in "${g.trim()}", got ${a.length}`);return a});
}
const um=(t,n,onde)=>{const g=grupos(t,n,onde);if(g.length!==1)erro(onde,`expected ${n} numbers`);return g[0]};
const linhas=t=>String(t??'').split('\n').map(l=>l.replace(/\/\/.*/,'').trim()).filter(Boolean).map(l=>l.split(/\s+/));
const retas=(t,n,onde)=>linhas(t).map(l=>{if(l.length<n)erro(onde,`missing numbers in "${l.join(' ')}"`);const o=l.slice(0,n).map(s=>num(s,onde));o.marca=l[n];return o});

const TIPOS={track:'trilho',profile:'perfil',strip:'fita',spot:'spot',sconce:'arandela',pendant:'pendente'};
const VAOS={sliding:'correr',window:'janela',door:'porta'};
// forma do movel: quantidade de numeros antes das opcoes
const FORMAS={box:6,cylinder:6,chair:3,plant:4,bed:4,armchair:3,office_chair:3,stool:3,cushion:3};

export function ler(bruto){
  if(!bruto||typeof bruto!=='object')erro('config','empty');
  const c=JSON.parse(JSON.stringify(bruto)); // a do HA vem congelada
  if(!Array.isArray(c.rooms)||!c.rooms.length)erro('rooms','list at least one room');
  const P=c.plan||{};if(!P.walls)erro('plan','"walls" is missing');
  const ids=new Set(),visto=new Set(),
    unico=(id,onde)=>{if(!id)erro(onde,'"id" is missing');if(visto.has(id))erro(onde,`duplicated id "${id}"`);visto.add(id)};
  const comodos=c.rooms.map((r,i)=>{const o=`rooms[${r.id||i+1}]`;unico(r.id,o);ids.add(r.id);
    const ret=grupos(r.rects,4,o+'.rects');if(!ret.length)erro(o,'"rects" is missing');
    const meio=[(ret[0][0]+ret[0][2])/2,(ret[0][1]+ret[0][3])/2];
    return {id:r.id,nome:r.name||r.id,area:r.area??null,molhado:r.floor==='tile',presenca:r.presence||null,r:ret,
      l:r.light_targets?grupos(r.light_targets,2,o+'.light_targets'):[meio],p:r.marker?um(r.marker,2,o+'.marker'):meio}});
  const dono=(id,o)=>ids.has(id)?id:erro(o,`room "${id}" does not exist`);
  const luzes=(c.lights||[]).map((l,i)=>{const o=`lights[${l.id||i+1}]`;unico(l.id,o);if(!TIPOS[l.type])erro(o,`unknown type "${l.type}"`);
    const q={id:l.id,c:dono(l.room,o),nome:l.name||l.id,tipo:TIPOS[l.type],e:l.entity||null,principal:!!l.primary,h:l.height??1.2,hf:l.cabinet_height??1.3,
      p:grupos(l.points,2,o+'.points'),t:grupos(l.lines,4,o+'.lines'),f:grupos(l.cabinet_lines,4,o+'.cabinet_lines')};
    if(!q.p.length&&!q.t.length)erro(o,'"points" or "lines" is missing');return q});
  const ares=(c.climates||[]).map((a,i)=>{const o=`climates[${a.room||i+1}]`;return {c:dono(a.room,o),e:a.entity||null,b:um(a.box,4,o+'.box'),d:um(a.direction,2,o+'.direction')}});
  const aberturas=(c.openings||[]).map((a,i)=>{const o=`openings[${a.id||i+1}]`;unico(a.id,o);if(!VAOS[a.type])erro(o,`unknown type "${a.type}"`);
    const q={id:a.id,tipo:VAOS[a.type],c:dono(a.room,o),e:a.entity||null,nome:a.name||a.id,eixo:a.axis||'x',lado:a.side??1};
    if(a.type==='door'){q.p=um(a.hinge,2,o+'.hinge');q.l=+a.length||.8;q.bloqueia=a.blocks?um(a.blocks,4,o+'.blocks'):null}
    else for(const [k,e] of [['de','from'],['ate','to'],['fixo','offset'],['z','sill']])q[k]=num(String(a[e]??''),o+'.'+e);
    return q});
  const moveis=linhas(P.furniture).map(l=>{const [f,...r]=l,n=FORMAS[f],o='plan.furniture';if(!n)erro(o,`unknown shape "${f}"`);
    if(r.length<n)erro(o,`missing numbers in "${l.join(' ')}"`);return {f,n:r.slice(0,n).map(s=>num(s,o)),o:r.slice(n)}});
  const auto=v=>v===undefined||v===null||v===''||v==='auto';
  const p=(k,n)=>retas(P[k],n,'plan.'+k);
  return {inicial:c.initial_room?dono(c.initial_room,'initial_room'):comodos[0].id,comodos,luzes,ares,aberturas,
    girar:auto(c.rotation)?'auto':num(String(c.rotation),'rotation'),altura:auto(c.height)?'auto':num(String(c.height).replace(/px$/,''),'height'),
    folga:+(c.bottom_gap??100),animarAr:c.animate_airflow!==false,sol:c.sun||'sun.sun',
    parar:(c.pause_airflow||[]).map(x=>({e:x.entity,s:x.state===false?'off':x.state===true?'on':String(x.state)})),
    tv:c.tv?{e:c.tv.entity||null,p:um(c.tv.position,3,'tv.position'),l:+c.tv.width||1.2}:null,
    planta:{parede:+(P.wall_height??1.35),paredes:p('walls',4),janelas:p('windows',5),basculantes:p('vents',4),portas:p('doors',4),soleiras:p('thresholds',4),vidros:p('glass',4),dentro:p('inside',4),moveis}};
}
// so o que muda o desenho: trocar nome ou entidade reaproveita o modelo 3D
export const chaveGeometria=c=>JSON.stringify([c.planta,c.comodos.map(r=>[r.id,r.molhado,r.r,r.l]),c.luzes.map(l=>[l.id,l.c,l.tipo,l.p,l.t,l.f]),c.aberturas.map(a=>a.bloqueia||0)]);
