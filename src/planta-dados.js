// Parte pura do desenho da planta: cada funcao muda uma copia da configuracao. So reescreve o item mexido.
import {ler,grupos} from './config.js';
import {faixa,levantar,FORA} from './paredes.js';

const mm=v=>+(+v).toFixed(3),txt=l=>l.map(mm).join(' '),junta=g=>g.map(txt).join(', '),lim=(v,a,b)=>Math.max(a,Math.min(b,v)),E=.0015;
export const copia=c=>JSON.parse(JSON.stringify(c));
export const automatica=c=>c.plan?.walls==='auto';
export const retangulos=r=>grupos(r.rects,4,'rects');
export const pontosDe=l=>grupos(l.points,2,'points');
export const linhasDe=l=>grupos(l.lines,4,'lines');
export const acha=(c,tipo,id)=>tipo==='climates'?c.climates?.[id]:c[tipo]?.find(x=>x.id===id);
export const comodoEm=(c,x,y)=>{for(const r of c.rooms){const i=retangulos(r).findIndex(k=>x>=k[0]&&x<=k[2]&&y>=k[1]&&y<=k[3]);if(i>=0)return {r,i}}return null};
const LINEAR=['track','profile','strip'];
export const linear=l=>LINEAR.includes(l.type);

export function novoId(c,base){const usados=new Set([...c.rooms,...c.lights||[],...c.openings||[]].map(x=>x.id));let n=1;while(usados.has(base+'_'+n))n++;return base+'_'+n}
const novoNome=(l,nome)=>{let n=l.length+1;while(l.some(x=>x.name===`${nome} ${n}`))n++;return `${nome} ${n}`};

/* ---------- bordas dos comodos: onde cabem aberturas e ares ---------- */
// dentro: para que lado fica o comodo (1 = para baixo ou para a direita)
export const bordas=c=>c.rooms.flatMap(r=>{const rs=retangulos(r);return rs.flatMap((k,i)=>[['x',k[1],k[0],k[2],1],['x',k[3],k[0],k[2],-1],['y',k[0],k[1],k[3],1],['y',k[2],k[1],k[3],-1]]
  .map(([eixo,fixo,de,ate,dentro])=>({r,i,rs,eixo,fixo,de,ate,dentro})))});
export function bordaPerto(c,x,y,max=Infinity,so){
  let m=max,o=null;
  for(const b of bordas(c)){if(so&&b.r.id!==so)continue;const [a,f]=b.eixo==='x'?[x,y]:[y,x],t=lim(a,b.de,b.ate),d=Math.hypot(a-t,f-b.fixo);if(d>=m)continue;
    const q=b.fixo-b.dentro*.05,u=lim(t,b.de+.01,b.ate-.01),[px,py]=b.eixo==='x'?[u,q]:[q,u];if(b.rs.some(k=>px>k[0]&&px<k[2]&&py>k[1]&&py<k[3]))continue; // divisa interna do proprio comodo
    m=d;o={...b,em:t}}
  return o;
}
function meioDaParede(c,b,de,ate){const p=ler(c).planta,f=faixa(p.inteiras||p.paredes,b.eixo,de,ate,b.fixo-b.dentro*.04);return f?(f[0]+f[1])/2:b.fixo-b.dentro*FORA/2}

/* ---------- comodos ---------- */
const DUAS={box:4,bed:4};
// moveis e vidros acompanham o comodo; comentarios ficam como estao
const texto=(t,quem,dx,dy,so,foi)=>t&&String(t).split('\n').map((l,nl)=>{const m=l.match(/^(\s*)([^/]*?)(\s*(?:\/\/.*)?)$/);if(!m||!m[2])return l;const a=m[2].split(/\s+/),k=quem(a);if(!k)return l;
  const {i,n}=k,v=a.slice(i,i+n).map(Number),x=n===4?(v[0]+v[2])/2:v[0],y=n===4?(v[1]+v[3])/2:v[1];if(so?!so.includes(nl):!k.dentro(x,y))return l;foi.push(nl);
  if(dx===null)return null;for(let j=0;j<n;j++)a[i+j]=mm(v[j]+(j%2?dy:dx));return m[1]+a.join(' ')+m[3]}).filter(l=>l!==null).join('\n');
const moveis=(c,rs,dx,dy,donos)=>{const foi={};if(!c.plan)return foi;const dentro=(x,y)=>rs.some(k=>x>=k[0]&&x<=k[2]&&y>=k[1]&&y<=k[3]);
  for(const [k,f] of [['furniture',a=>({i:1,n:DUAS[a[0]]||2,dentro})],['glass',()=>({i:0,n:4,dentro})]]){const t=texto(c.plan[k],f,dx,dy,donos?.[k],foi[k]=[]);if(t!==c.plan[k]&&t!==undefined)c.plan[k]=t}return foi};
export const moveisEm=(c,r)=>{const rs=retangulos(r);return ler(c).planta.moveis.filter(m=>{const n=m.n,d=DUAS[m.f],x=d?(n[0]+n[2])/2:n[0],y=d?(n[1]+n[3])/2:n[1];return rs.some(k=>x>=k[0]&&x<=k[2]&&y>=k[1]&&y<=k[3])}).length};
const pares=(o,k,f)=>{if(o[k]!==undefined&&o[k]!==null&&o[k]!=='')o[k]=junta(grupos(o[k],2,k).map(f))};
const caixas=(o,k,dx,dy)=>{if(o[k]!==undefined&&o[k]!==null&&o[k]!=='')o[k]=junta(grupos(o[k],4,k).map(r=>[r[0]+dx,r[1]+dy,r[2]+dx,r[3]+dy]))};
// com paredes do YAML, a abertura antiga fica presa ao buraco que ja existe na parede
export const solta=(c,o)=>automatica(c)||o.cut===true;
const moveAbertura=(o,dx,dy)=>{if(!dx&&!dy)return;portaNova(o);const [l,f]=o.axis==='y'?[dy,dx]:[dx,dy];o.from=mm(+o.from+l);o.to=mm(+o.to+l);o.offset=mm(+o.offset+f)};

// devolve as linhas de moveis que foram junto: enquanto dois comodos estao sobrepostos, so assim se sabe de quem e cada movel
export function moverComodo(c,id,dx,dy,donos){
  const r=acha(c,'rooms',id),rs=retangulos(r),foi=moveis(c,rs,dx,dy,donos);caixas(r,'rects',dx,dy);
  for(const k of['marker','light_targets'])pares(r,k,([x,y])=>[x+dx,y+dy]);
  for(const l of c.lights||[])if(l.room===id)moverLuz(l,dx,dy);
  for(const a of c.climates||[])if(a.room===id)caixas(a,'box',dx,dy);
  for(const o of c.openings||[])if(o.room===id&&solta(c,o))moveAbertura(o,dx,dy);
  return foi;
}
export function mudarParte(c,id,i,n){
  const r=acha(c,'rooms',id),rs=retangulos(r),v=rs[i];if(v.every((x,k)=>Math.abs(x-n[k])<E))return;
  rs[i]=n;r.rects=junta(rs);delete r.area; // a area escrita a mao deixa de valer
  const era=(x,y)=>x>=v[0]-E&&x<=v[2]+E&&y>=v[1]-E&&y<=v[3]+E,cabe=(x,y)=>rs.some(k=>x>=k[0]&&x<=k[2]&&y>=k[1]&&y<=k[3]);
  const leva=([x,y])=>era(x,y)&&!cabe(x,y)?[lim(x,n[0]+.05,n[2]-.05),lim(y,n[1]+.05,n[3]-.05)]:[x,y];
  for(const k of['marker','light_targets'])pares(r,k,leva);
  // o que estava na parede que andou anda junto
  const lado=(eixo,f,tol)=>{const [a,b]=eixo==='x'?[1,3]:[0,2];return f<v[a]+tol&&f>v[a]-.31?n[a]-v[a]:f>v[b]-tol&&f<v[b]+.31?n[b]-v[b]:null};
  for(const o of c.openings||[]){if(o.room!==id||!solta(c,o))continue;const q={...o};portaNova(q);const d=lado(q.axis||'x',+q.offset,.02);if(d===null)continue;
    const [a,b]=q.axis==='y'?[n[1],n[3]]:[n[0],n[2]],[va,vb]=q.axis==='y'?[v[1],v[3]]:[v[0],v[2]];if(+q.to<va-E||+q.from>vb+E)continue;
    const w=Math.min(+q.to-+q.from,b-a),de=lim(+q.from,a,b-w);if(!d&&Math.abs(de-q.from)<E&&Math.abs(w-(q.to-q.from))<E)continue;
    portaNova(o);o.from=mm(de);o.to=mm(de+w);o.offset=mm(+q.offset+d)}
  for(const a of c.climates||[]){if(a.room!==id)continue;const b=grupos(a.box,4,'box')[0],[dx,dy]=grupos(a.direction,2,'direction')[0];if(!era((b[0]+b[2])/2,(b[1]+b[3])/2))continue;
    let mx=dx>0?n[0]-v[0]:dx<0?n[2]-v[2]:0,my=dy>0?n[1]-v[1]:dy<0?n[3]-v[3]:0;
    if(!dx)mx=lim(b[0],n[0],Math.max(n[0],n[2]-(b[2]-b[0])))-b[0];if(!dy)my=lim(b[1],n[1],Math.max(n[1],n[3]-(b[3]-b[1])))-b[1];if(mx||my)caixas(a,'box',mx,my)}
  for(const l of c.lights||[]){if(l.room!==id)continue;const b=caixaDaLuz(l);if(!era((b[0]+b[2])/2,(b[1]+b[3])/2)||cabe(b[0],b[1])&&cabe(b[2],b[3]))continue;
    const f=(a,z,p,q)=>z-a>q-p?(p+q)/2-(a+z)/2:a<p?p-a:z>q?q-z:0,dx=f(b[0],b[2],n[0]+.05,n[2]-.05),dy=f(b[1],b[3],n[1]+.05,n[3]-.05);moverLuz(l,dx,dy);
    if(linear(l)&&linhasDe(l).length===1){const h=b[2]-b[0]>=b[3]-b[1],t=h?n[2]-n[0]:n[3]-n[1];if((h?b[2]-b[0]:b[3]-b[1])>t-.1)comprimento(l,t-.1)}}
}
export function novoComodo(c,k,nome){const id=novoId(c,'room'),r={id,name:novoNome(c.rooms,nome),rects:txt(k)};c.rooms.push(r);return id}
export function novaParte(c,id,k){const r=acha(c,'rooms',id);r.rects=junta([...retangulos(r),k]);delete r.area;return retangulos(r).length-1}
export function tirarParte(c,id,i){const r=acha(c,'rooms',id),rs=retangulos(r);rs.splice(i,1);r.rects=junta(rs);delete r.area}
export const conteudo=(c,id)=>({luzes:(c.lights||[]).filter(l=>l.room===id).length,ares:(c.climates||[]).filter(a=>a.room===id).length,aberturas:(c.openings||[]).filter(o=>o.room===id).length,moveis:moveisEm(c,acha(c,'rooms',id))});
export function tirarComodo(c,id){
  const r=acha(c,'rooms',id);moveis(c,retangulos(r),null);
  for(const k of['lights','climates','openings'])if(c[k])c[k]=c[k].filter(x=>x.room!==id);
  c.rooms=c.rooms.filter(x=>x!==r);if(c.initial_room===id)c.initial_room=c.rooms[0].id;
}
export function emBranco(c,nome){c.rooms=[{id:'room_1',name:`${nome} 1`,rects:'0 0 4 3'}];for(const k of['lights','climates','openings'])c[k]=[];delete c.tv;c.initial_room='room_1';c.plan={wall_height:c.plan?.wall_height??1.35,walls:'auto'}}

// encaixa nas paredes vizinhas e na grade. lados: indices que podem andar
export function encaixar(c,id,i,k,lados,passo,tol,inteiro){
  const fora=c.rooms.flatMap(r=>retangulos(r).filter((_,j)=>r.id!==id||!inteiro&&j!==i).map(q=>({q,meu:r.id===id}))),o=[...k];
  const grade=(l,v)=>{let m=tol,b=null;for(const {q,meu} of fora){const a=l%2,outro=q[a+2*(l<2)],vao=meu?0:.1*(l<2?1:-1);for(const t of[q[l],outro+vao]){const d=Math.abs(t-v);if(d<m){m=d;b=t}}}return b??Math.round(v/passo)*passo};
  if(inteiro)for(const a of[0,1]){const p=grade(a,k[a])-k[a],q=grade(a+2,k[a+2])-k[a+2],ima=(d,l)=>Math.abs((k[l]+d)/passo-Math.round((k[l]+d)/passo))>.01||fora.some(({q:f})=>Math.abs(f[l]-k[l]-d)<E),d=ima(q,a+2)&&!ima(p,a)?q:p;o[a]+=d;o[a+2]+=d}
  else for(const l of lados){o[l]=grade(l,k[l]);const min=.4;if(l<2)o[l]=Math.min(o[l],o[l+2]-min);else o[l]=Math.max(o[l],o[l-2]+min)}
  return o.map(mm);
}
export const sobrepostos=c=>{const t=c.rooms.flatMap(r=>retangulos(r).map(k=>({r,k}))),o=new Set();for(const a of t)for(const b of t)if(a.r!==b.r&&a.k[0]<b.k[2]-.01&&a.k[2]>b.k[0]+.01&&a.k[1]<b.k[3]-.01&&a.k[3]>b.k[1]+.01)o.add(a.r.id);return o};

/* ---------- luzes ---------- */
export function caixaDaLuz(l){const x=[],y=[];for(const p of pontosDe(l))x.push(p[0]),y.push(p[1]);for(const t of linhasDe(l))x.push(t[0],t[2]),y.push(t[1],t[3]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]}
export function moverLuz(l,dx,dy){if(!dx&&!dy)return;pares(l,'points',([x,y])=>[x+dx,y+dy]);caixas(l,'lines',dx,dy);caixas(l,'cabinet_lines',dx,dy)}
const espalhar=([a,b,c,d],n)=>Array.from({length:n},(_,i)=>{const t=(i+.5)/n;return [a+(c-a)*t,b+(d-b)*t]});
// muda uma linha (sempre reta, na horizontal ou na vertical) e leva os focos na mesma proporcao
export function mudarLinha(l,i,n){const t=linhasDe(l),v=t[i],h=v[1]===v[3],k=h?0:1,a=Math.min(n[k],n[k+2]),b=Math.max(n[k],n[k+2]);if(b-a<.1)return;
  n=h?[a,n[1],b,n[1]]:[n[0],a,n[0],b];t[i]=n;l.lines=junta(t);if(l.type!=='track')return;
  pares(l,'points',p=>{if(Math.abs(p[1-k]-v[1-k])>.02||p[k]<v[k]-E||p[k]>v[k+2]+E)return p;const q=(p[k]-v[k])/(v[k+2]-v[k]||1),o=[0,0];o[k]=n[k]+q*(n[k+2]-n[k]);o[1-k]=n[1-k];return o})}
export function comprimento(l,t){const v=linhasDe(l)[0],h=v[1]===v[3],m=h?(v[0]+v[2])/2:(v[1]+v[3])/2;mudarLinha(l,0,h?[m-t/2,v[1],m+t/2,v[1]]:[v[0],m-t/2,v[0],m+t/2])}
export function virar(l){const v=linhasDe(l)[0],x=(v[0]+v[2])/2,y=(v[1]+v[3])/2,gira=([a,b])=>[x+(b-y),y+(a-x)];pares(l,'points',gira);const a=gira([v[0],v[1]]),b=gira([v[2],v[3]]);l.lines=txt([...a,...b]);}
export function focos(l,n){
  const p=pontosDe(l),t=linhasDe(l);if(n===p.length)return;
  if(l.type==='track'&&t.length===1){l.points=junta(espalhar(t[0],n));return}
  while(p.length>n)p.pop();while(p.length<n){const u=p[p.length-1]||caixaDaLuz(l);p.push([u[0]+.5,u[1]])}
  if(p.length)l.points=junta(p);else delete l.points}
export function tipoDaLuz(l,tipo){
  const antes=linear(l),b=caixaDaLuz(l),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,p=pontosDe(l);l.type=tipo;const agora=linear(l);
  if(agora&&!antes){const h=b[2]-b[0]>=b[3]-b[1],t=Math.max(1.5,h?b[2]-b[0]:b[3]-b[1]);l.lines=txt(h?[x-t/2,y,x+t/2,y]:[x,y-t/2,x,y+t/2])}
  if(agora){if(tipo==='track'){if(p.length<2)l.points=junta(espalhar(linhasDe(l)[0],3))}else if(!antes||p.length)delete l.points}
  else{delete l.lines;if(!p.length||antes)l.points=txt([x,y])}
  if(tipo!=='profile')delete l.cabinet_lines}
export function novaLuz(c,x,y,nome){const q=comodoEm(c,x,y);if(!q)return null;const id=novoId(c,'light'),l={id,room:q.r.id,name:novoNome((c.lights||[]).filter(k=>k.room===q.r.id),nome),type:'spot',points:txt([x,y])};
  if(!(c.lights||[]).some(k=>k.room===q.r.id))l.primary=true;(c.lights??=[]).push(l);return id}
// traz para dentro do comodo; se nao couber, encurta
export function caberLuz(c,l){const b=caixaDaLuz(l),r=acha(c,'rooms',l.room),k=r&&retangulos(r).find(k=>(b[0]+b[2])/2>=k[0]&&(b[0]+b[2])/2<=k[2]&&(b[1]+b[3])/2>=k[1]&&(b[1]+b[3])/2<=k[3]);if(!k)return;
  const T=linhasDe(l);if(T.length===1){const h=T[0][1]===T[0][3],max=(h?k[2]-k[0]:k[3]-k[1])-.1,t=h?T[0][2]-T[0][0]:T[0][3]-T[0][1];if(t>max)comprimento(l,max)}
  const q=caixaDaLuz(l),f=(a,z,p,w)=>a<p+.05?p+.05-a:z>w-.05?w-.05-z:0;moverLuz(l,f(q[0],q[2],k[0],k[2]),f(q[1],q[3],k[1],k[3]))}
export function donoDaLuz(c,l){const b=caixaDaLuz(l),q=comodoEm(c,(b[0]+b[2])/2,(b[1]+b[3])/2);if(q)l.room=q.r.id}

/* ---------- portas, janelas e vaos ---------- */
const LARGURA={window:1.2,sliding:2,door:.8,gap:1},PEITORIL={window:.85,sliding:.05};
// a porta antiga (hinge + length) sobe a partir da dobradica e abre para a esquerda: a nova diz o mesmo com from, to e side
export function portaNova(o){if(o.type!=='door'||!o.hinge)return;const [x,y]=grupos(o.hinge,2,'hinge')[0],l=+o.length||.8;
  o.axis='y';o.from=mm(y-l);o.to=mm(y);o.offset=mm(x);o.hinge_at='end';o.side=-1;delete o.hinge;delete o.length;delete o.blocks}
export function porNaParede(c,o,b,meio,w=o.to-o.from){
  w=Math.min(w,b.ate-b.de);const de=lim(meio-w/2,b.de,b.ate-w),mudou=o.room!==b.r.id||o.axis!==b.eixo;
  Object.assign(o,{room:b.r.id,axis:b.eixo,from:mm(de),to:mm(de+w)});o.offset=mm(meioDaParede(c,b,de,de+w));if(o.type==='door'&&mudou)o.side=b.dentro}
export function tipoDaAbertura(o,tipo){portaNova(o);o.type=tipo;if(PEITORIL[tipo]===undefined)delete o.sill;else o.sill=PEITORIL[tipo];if(tipo!=='door')delete o.hinge_at;if(tipo==='gap'){delete o.side;delete o.entity}else o.side??=1}
export function novaAbertura(c,tipo,x,y,nome,max){
  const b=bordaPerto(c,x,y,max);if(!b)return null;const id=novoId(c,tipo==='gap'?'gap':tipo==='window'?'window':'door'),o={id,room:null,name:novoNome((c.openings||[]).filter(k=>k.room===b.r.id),nome),type:tipo};
  tipoDaAbertura(o,tipo);if(!automatica(c))o.cut=true;porNaParede(c,o,b,b.em,LARGURA[tipo]);(c.openings??=[]).push(o);return id}
export const bordaDa=(c,o)=>{const m=(+o.from+ +o.to)/2,f=+o.offset;return o.axis==='y'?bordaPerto(c,f,m,.35,o.room):bordaPerto(c,m,f,.35,o.room)};

/* ---------- ar-condicionado ---------- */
export function arNaParede(a,b,meio,w=.8){w=Math.min(w,b.ate-b.de);const p=.23,de=lim(meio-w/2,b.de,b.ate-w),f=b.fixo,g=b.fixo+b.dentro*p,[q,r]=f<g?[f,g]:[g,f];
  a.room=b.r.id;a.box=txt(b.eixo==='x'?[de,q,de+w,r]:[q,de,r,de+w]);a.direction=b.eixo==='x'?`0 ${b.dentro}`:`${b.dentro} 0`}
export function novoAr(c,x,y){const q=comodoEm(c,x,y)||{r:bordaPerto(c,x,y,.5)?.r};if(!q.r)return null;const ja=(c.climates||[]).findIndex(a=>a.room===q.r.id);if(ja>=0)return {i:ja,ja:true};
  const b=bordaPerto(c,x,y,Infinity,q.r.id),a={};arNaParede(a,b,b.em);(c.climates??=[]).push(a);return {i:c.climates.length-1}}

/* ---------- trocar as paredes do YAML por paredes que acompanham os comodos ---------- */
export function recriar(c){
  const v=ler(c).planta,P=c.plan,rs=c.rooms.map(retangulos),novas=levantar(rs),dentroDe=(l,x,y,e=.02)=>l.find(k=>x>k[0]-e&&x<k[2]+e&&y>k[1]-e&&y<k[3]+e);
  const antes=[...v.paredes,...v.janelas],ops=c.openings??=[],feito={janelas:0,portas:0,vaos:0};for(const o of ops)portaNova(o),delete o.cut;
  P.walls='auto';
  const noLugar=(k,o)=>{const m=(+o.from+ +o.to)/2,f=+o.offset;return !!dentroDe([k],...(o.axis==='y'?[f,m]:[m,f]),.1)};
  const cria=(tipo,eixo,de,ate,fixo,mais)=>{const m=(de+ate)/2,b=eixo==='y'?bordaPerto(c,fixo,m,.3):bordaPerto(c,m,fixo,.3);if(!b||b.eixo!==eixo)return false;
    const o={id:novoId(c,tipo==='gap'?'gap':tipo==='window'?'window':'door'),room:b.r.id,type:tipo,axis:eixo,from:mm(de),to:mm(ate),offset:mm(fixo),...mais};ops.push(o);return true};
  // janelas sem sensor viram aberturas; as que ja eram desenhadas por uma abertura saem da lista
  const J=[];for(const k of v.janelas){if(ops.some(o=>noLugar(k,o)))continue;const y=k[3]-k[1]>k[2]-k[0];
    if(cria('window',y?'y':'x',y?k[1]:k[0],y?k[3]:k[2],y?(k[0]+k[2])/2:(k[1]+k[3])/2,{sill:k[4],side:1}))feito.janelas++;else J.push([...k.slice(0,5).map(mm),k.marca||''].join(' ').trim())}
  if(J.length)P.windows=J.join('\n');else delete P.windows;
  // onde o desenho antigo nao tinha parede entre a borda e o lado de fora, fica uma passagem ou uma porta
  const portas=[...v.portas],vistos=[];
  for(const b of bordas(c)){let ini=null;const passo=.02,fim=()=>{if(ini===null)return;const [de,ate,f]=ini;ini=null;if(ate-de<.3)return;const m=(de+ate)/2;
      if(vistos.some(w=>w.eixo===b.eixo&&Math.abs(w.f-f)<.2&&Math.min(w.ate,ate)-Math.max(w.de,de)>.1))return;vistos.push({eixo:b.eixo,f,de,ate});
      if(ops.some(o=>(o.axis||'x')===b.eixo&&Math.abs(o.offset-f)<.25&&m>+o.from-.05&&m<+o.to+.05))return;
      const q=b.eixo==='y'?1:0,i=portas.findIndex(p=>Math.abs(p[1-q]-f)<.25&&p[q]>de-.2&&p[q]<ate+.2);
      if(i>=0){const [p]=portas.splice(i,1),g=p[3]*Math.PI/180,s=b.eixo==='y'?Math.cos(g):Math.sin(g);if(cria('door',b.eixo,de,ate,f,{hinge_at:p[q]>m?'end':'start',side:s<0?-1:1}))feito.portas++}
      else if(cria('gap',b.eixo,de,ate,f))feito.vaos++};
    for(let t=b.de+passo/2;t<b.ate;t+=passo){const f=faixa(novas,b.eixo,t-.001,t+.001,b.fixo-b.dentro*.04);
      const livre=f&&![.15,.5,.85].some(z=>{const q=f[0]+(f[1]-f[0])*z;return dentroDe(antes,...(b.eixo==='y'?[q,t]:[t,q]),0)});
      if(livre){const q=(f[0]+f[1])/2;if(ini&&Math.abs(ini[2]-q)<.03)ini[1]=t+passo/2;else{fim();ini=[t-passo/2,t+passo/2,q]}}else fim()}
    fim()}
  delete P.thresholds;if(portas.length)P.doors=portas.map(txt).join('\n');else delete P.doors;
  return feito;
}
