// Paredes criadas a partir dos comodos. So conta: recebe retangulos e devolve retangulos.
export const FORA=.15,DENTRO=.1; // espessura da parede de fora e da que divide dois comodos encostados
const mm=v=>Math.round(v*1000)/1000,E=.0015;
const cruza=(a,b)=>a[0]<b[2]-E&&a[2]>b[0]+E&&a[1]<b[3]-E&&a[3]>b[1]+E;

// comodos: [[retangulo,...],...] -> paredes inteiras, ainda sem portas nem janelas
export function levantar(comodos){
  const todos=comodos.flatMap((rs,i)=>rs.map(r=>({i,r}))),anel=todos.map(({r})=>[r[0]-FORA,r[1]-FORA,r[2]+FORA,r[3]+FORA]),meio=[],h=DENTRO/2;
  // comodos encostados, sem vao entre eles: a parede nasce em cima da divisa
  for(const {i,r:a} of todos)for(const {i:j,r:b} of todos){if(i===j)continue;
    if(Math.abs(a[2]-b[0])<.02){const s=Math.max(a[1],b[1]),e=Math.min(a[3],b[3]);if(e-s>.02)meio.push([mm(a[2]-h),mm(s-h),mm(a[2]+h),mm(e+h)])}
    if(Math.abs(a[3]-b[1])<.02){const s=Math.max(a[0],b[0]),e=Math.min(a[2],b[2]);if(e-s>.02)meio.push([mm(s-h),mm(a[3]-h),mm(e+h),mm(a[3]+h)])}}
  return juntar([...anel,...todos.map(t=>t.r),...meio],(x,y)=>{const em=r=>x>r[0]&&x<r[2]&&y>r[1]&&y<r[3];return meio.some(em)||anel.some(em)&&!todos.some(t=>em(t.r))});
}
// corta a grade nas bordas dos retangulos e junta de novo as casas que passam no teste
function juntar(rs,dentro){
  const eixo=k=>[...new Set(rs.flatMap(r=>[mm(r[k]),mm(r[k+2])]))].sort((a,b)=>a-b).filter((v,i,l)=>!i||v-l[i-1]>E),X=eixo(0),Y=eixo(1),o=[];let abertas=[];
  for(let j=0;j+1<Y.length;j++){const faixa=[];
    for(let i=0;i+1<X.length;i++)if(dentro((X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2)){const u=faixa[faixa.length-1];u&&u[2]===X[i]?u[2]=X[i+1]:faixa.push([X[i],Y[j],X[i+1],Y[j+1]])}
    abertas=faixa.map(f=>{const u=abertas.find(a=>a[0]===f[0]&&a[2]===f[2]);if(u){u[3]=f[3];return u}o.push(f);return f})}
  return o;
}
// tira os vaos; so mexe na parede que o vao toca
export const furar=(paredes,vaos)=>paredes.flatMap(p=>{const v=vaos.filter(f=>cruza(p,f));if(!v.length)return [p];
  const q=Object.assign(juntar([p,...v.map(f=>[Math.max(p[0],f[0]),Math.max(p[1],f[1]),Math.min(p[2],f[2]),Math.min(p[3],f[3])])],(x,y)=>!v.some(f=>x>f[0]&&x<f[2]&&y>f[1]&&y<f[3])));
  return q.map(r=>Object.assign(r,{marca:p.marca}))});
// espessura da parede numa altura do vao: [de,ate] no sentido que atravessa, ou nada se ali nao ha parede
export function faixa(paredes,eixo,de,ate,fixo){
  const k=eixo==='y'?0:1,l=1-k;
  for(const t of[.5,.25,.75,.1,.9]){const m=de+(ate-de)*t;let f=null;
    const P=paredes.filter(p=>p[l]<=m+E&&p[l+2]>=m-E).sort((a,b)=>a[k]-b[k]);
    for(const p of P)if(p[k]-.09<=fixo&&p[k+2]+.09>=fixo&&!f)f=[p[k],p[k+2]];
    if(!f)continue;for(let n=0;n<2;n++)for(const p of P)if(p[k]<=f[1]+E&&p[k+2]>=f[0]-E)f=[Math.min(f[0],p[k]),Math.max(f[1],p[k+2])];
    if(f[1]-f[0]<=.36)return f}
  return null;
}
export const vao=(paredes,eixo,de,ate,fixo)=>{const f=faixa(paredes,eixo,de,ate,fixo);return f&&(eixo==='y'?[f[0],de,f[1],ate]:[de,f[0],ate,f[1]]).map(mm)};
