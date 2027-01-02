// A cena 3D. Nao conhece o Home Assistant: recebe o "estado" e desenha so quando pedem.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {assar} from './modelo.js';

const apagado=new T.Color('#8f959e'),aceso=new T.Color('#ffc44f');
const vivas=new Set();
export const cenasVivas=()=>vivas.size;

export class Cena{
  constructor({cfg,modelo,estado,alvo,aoTocar,aoPerder}){
    Object.assign(this,{cfg,mo:modelo,est:estado,caixa:alvo,aoTocar,aoPerder});
    this.calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.H=cfg.planta.parede;this.M=modelo.med.M;this.ativa=false;this.sujo=true;this.cima=false;this.quadros=0;this.n={};this.aN={};this.peaoN={};
    const R=this.R=new T.WebGLRenderer({antialias:true,alpha:true});
    R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.toneMapping=T.ACESFilmicToneMapping;
    R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
    this.tela=R.domElement;alvo.append(this.tela);
    this.S=new T.Scene();this.cam=new T.PerspectiveCamera(28,1,.1,200);
    this.montar();this.ouvir();
    for(const l of cfg.luzes){this.n[l.id]=0;this.corBrilho(l.id)}
    vivas.add(this);
  }
  /* ---------- luz ---------- */
  somar(){const d=this.lmD,A=[];for(const l of this.cfg.luzes){const n=this.n[l.id],a=this.mo.assado[l.id];if(n&&a)A.push([a,n*150])}
    for(let k=0,t=this.M.nx*this.M.ny;k<t;k++){let s=0;for(let r=0;r<A.length;r++)s+=A[r][0][k]*A[r][1];d[k*4]=s>255?255:s}
    this.lm.needsUpdate=true}
  comLuz(m){const U=this.U;m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float lit;varying float vL;varying vec3 vP,vNw;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vNw=normal;vL=lit;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D lm;uniform float forca;uniform vec4 grade;varying float vL;varying vec3 vP,vNw;')
     .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      vec2 q=(vP.xz+vNw.xz*.11-grade.xy)/grade.zw;
      float g=texture2D(lm,q).r*1.7*vL*(vNw.y>.5?1.:.62+.18*vP.y);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.85,.66)*g*forca;`)};return m}
  corBrilho(id){this.brilho[id].material.color.lerpColors(apagado,aceso,this.n[id])}
  /* ---------- montagem ---------- */
  montar(){
    const {S,cfg,H,M}=this,{cx,cy,x0,x1,y0,y1}=this.mo.med,raio=Math.hypot(x1-x0,y1-y0)/2+1.8;
    this.lmD=new Uint8Array(M.nx*M.ny*4);for(let k=3;k<this.lmD.length;k+=4)this.lmD[k]=255;
    this.lm=new T.DataTexture(this.lmD,M.nx,M.ny);this.lm.magFilter=this.lm.minFilter=T.LinearFilter;this.lm.needsUpdate=true;
    this.U={lm:{value:this.lm},forca:{value:1.9},grade:{value:new T.Vector4(M.x0,M.y0,M.w,M.h)}};
    this.ceu=new T.HemisphereLight(0xffffff,0x8890a0,1);const sun=this.sun=new T.DirectionalLight(0xffffff,1);
    sun.position.set(cx-7,13,cy-5);sun.target.position.set(cx,0,cy);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-raio,right:raio,top:raio,bottom:-raio,near:1,far:35});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;
    S.add(this.ceu,sun,sun.target);
    // a geometria e do modelo (fica em memoria); fim() so solta os buffers da placa
    const casa=new T.Mesh(this.mo.casa,this.comLuz(new T.MeshLambertMaterial({vertexColors:true})));casa.castShadow=casa.receiveShadow=true;S.add(casa);
    if(this.mo.vidro)S.add(new T.Mesh(this.mo.vidro,new T.MeshLambertMaterial({color:'#a9d3e0',transparent:true,opacity:.2,depthWrite:false})));
    if(cfg.tv){const t=this.tv=new T.Mesh(new T.BoxGeometry(.04,.72,cfg.tv.l),new T.MeshBasicMaterial({color:'#101318'}));t.position.set(cfg.tv.p[0],cfg.tv.p[2],cfg.tv.p[1]);S.add(t)}
    this.luminarias();this.sopros();this.folhas();
    // presenca: um peao de tabuleiro por comodo
    const perfil=[[0,0],[.15,0],[.155,.04],[.11,.08],[.065,.17],[.05,.27],[.09,.29],[.05,.31],[.085,.35],[.1,.41],[.08,.47],[.04,.505],[0,.515]].map(p=>new T.Vector2(...p));
    const gp=new T.LatheGeometry(perfil,28);this.peoes={};
    for(const c of cfg.comodos)if(c.presenca){const m=new T.Mesh(gp,new T.MeshLambertMaterial({color:'#35c7ae',emissive:'#149a86',emissiveIntensity:.75}));m.position.set(c.p[0],0,c.p[1]);m.visible=false;S.add(m);this.peoes[c.id]=m;this.peaoN[c.id]=0}
    this.areas();
  }
  luminarias(){ // brilham quando o circuito esta aceso. Trilhos e perfis ficam logo acima do corte das paredes.
    const {S,cfg,H}=this,HF=H+.12;this.brilho={};
    for(const c of cfg.luzes){const on=[],off=[],bx=(l,x0,y0,x1,y1,z0,z1)=>{const g=new T.BoxGeometry(Math.max(.012,x1-x0),z1-z0,Math.max(.012,y1-y0));g.translate((x0+x1)/2,(z0+z1)/2,(y0+y1)/2);l.push(g)};
      const tr_=(l,t,e,z0,z1)=>{for(const [a,b,d,f] of t)a===d?bx(l,a-e,b,a+e,f,z0,z1):bx(l,a,b-e,d,b+e,z0,z1)};
      const cil=(l,r0,r1,h,s,x,y,z)=>{const g=new T.CylinderGeometry(r0,r1,h,s);g.translate(x,z,y);l.push(g)};
      if(c.tipo==='trilho'){tr_(off,c.t,.012,HF,HF+.02);for(const [x,y] of c.p){cil(off,.03,.035,.1,14,x,y,HF-.05);cil(on,.062,.062,.02,18,x,y,HF-.1)}}
      if(c.tipo==='perfil'){tr_(on,c.t,.016,HF+.005,HF+.02);tr_(on,c.t,.034,HF-.015,HF+.005);tr_(on,c.f,.01,c.hf,c.hf+.015)}
      if(c.tipo==='fita')tr_(on,c.t,.013,c.h,c.h+.02);
      if(c.tipo==='spot'||c.tipo==='perfil')for(const [x,y] of c.p){bx(on,x-.035,y-.035,x+.035,y+.035,HF+.005,HF+.02);bx(on,x-.07,y-.07,x+.07,y+.07,HF-.008,HF+.005)}
      if(c.tipo==='arandela')for(const [x,y] of c.p){const g=new T.SphereGeometry(.065,18,12);g.translate(x,c.h,y);on.push(g)}
      if(c.tipo==='pendente')for(const [x,y] of c.p)for(const dz of[-.28,.28])for(const [e,z] of [[.014,1.3],[.022,1.288]]){const g=new T.TorusGeometry(.36,e,4,4);g.rotateX(Math.PI/2);g.translate(x,z+dz*.25,y+dz);on.push(g)}
      const f=l=>mergeGeometries(l.map(g=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');return g}));
      if(off.length)S.add(new T.Mesh(f(off),new T.MeshLambertMaterial({color:'#1b1e24'})));
      const m=new T.Mesh(f(on),new T.MeshBasicMaterial({toneMapped:false}));S.add(m);this.brilho[c.id]=m}
  }
  sopros(){ // ar-condicionado: caixa no alto da parede e fitas de ar quando ligado
    const {S,cfg,H}=this;this.sopro={};
    for(const a of cfg.ares){const [x0,y0,x1,y1]=a.b,g=new RoundedBoxGeometry(x1-x0,.25,y1-y0,3,.04);g.translate((x0+x1)/2,H-.13,(y0+y1)/2);
      S.add(new T.Mesh(g,new T.MeshLambertMaterial({color:'#f3f4f5',emissive:'#8b929c',emissiveIntensity:.35})));
      const P=[],UV=[],I=[],[dx,dy]=a.d,sx=dx?(dx>0?x1:x0):(x0+x1)/2,sy=dy?(dy>0?y1:y0):(y0+y1)/2;let base=0;
      for(let f=0;f<5;f++){const lado=(f-2)*.15;for(let i=0;i<=20;i++){const t=i/20,av=.02+1.5*t,z=H-.2-.95*t*t+.05*Math.sin(t*6+f),ab=lado*(1+.6*t);
          for(const e of[-.035,.035])P.push(sx+dx*av+(dy?ab+e:0),z,sy+dy*av+(dx?ab+e:0)),UV.push(t,f);
          if(i<20){const k=base+i*2;I.push(k,k+1,k+2,k+1,k+3,k+2)}}base+=42}
      const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(P,3));q.setAttribute('uv',new T.Float32BufferAttribute(UV,2));q.setIndex(I);
      const s=new T.Mesh(q,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:{value:.4},a:{value:0}},
        vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 u;uniform float t,a;void main(){float w=fract(u.x*1.4-t*.55+u.y*.37);float s=smoothstep(0.,.35,w)*smoothstep(1.,.6,w);gl_FragColor=vec4(.45,.82,1.,s*a*.85*smoothstep(0.,.08,u.x)*(1.-u.x));}'}));
      s.renderOrder=4;s.visible=false;S.add(s);this.sopro[a.c]=s;this.aN[a.c]=0}
  }
  folhas(){ // portas e janelas com sensor
    const {S,cfg,H}=this;this.pecas=[];
    for(const a of cfg.aberturas){
      const aviso=new T.MeshBasicMaterial({color:'#ff6a3d',toneMapped:false,transparent:true,opacity:0}),g=new T.Group(),p={a,g,aviso,n:a.fixa?1:0};
      if(a.tipo==='porta'){ // dobradica em p; fechada aponta para o norte, aberta para dentro
        const f=new T.Mesh(new T.BoxGeometry(a.l,H-.03,.036),new T.MeshLambertMaterial(a.fecha!==undefined&&!a.externa?{color:'#dedbd4'}:{color:'#7a5535',emissive:'#3a2412'}));f.position.set(a.l/2,H/2,0);
        const k=new T.Mesh(new T.BoxGeometry(a.l+.02,.03,.06),aviso);k.position.set(a.l/2,H+.02,0);g.add(f,k);g.position.set(a.p[0],0,a.p[1]);
      }else{
        const jan=a.tipo!=='correr',V=a.ate-a.de,L=jan?V/2:V,h=H-a.z,fo=new T.MeshLambertMaterial({color:'#a9d3e0',transparent:true,opacity:.24,depthWrite:false});
        const cx=(w,al,d,m)=>new T.Mesh(a.eixo!=='y'?new T.BoxGeometry(w,al,d):new T.BoxGeometry(d,al,w),m);
        const v=cx(L-.03,h-.03,.014,fo),t=cx(L-.03,.035,.06,aviso),b=cx(L-.03,.035,.06,aviso);t.position.y=h/2;b.position.y=-h/2+.02;
        g.add(v,t,b);p.meio=a.de+L/2;p.curso=L*(jan?.92:.7)*(a.lado<0?-1:1);
        if(jan){const q=cx(L-.03,h-.03,.014,fo),m=p.meio+L;a.eixo!=='y'?q.position.set(m,a.z+h/2,a.fixo-.03):q.position.set(a.fixo-.03,a.z+h/2,m);S.add(q)}
        a.eixo!=='y'?g.position.set(p.meio,a.z+h/2,a.fixo):g.position.set(a.fixo,a.z+h/2,p.meio)}
      S.add(g);this.pecas.push(p);this.mover(p)}
  }
  mover(p){const {a,g,n}=p;p.aviso.opacity=a.fixa?0:n;
    if(a.tipo==='porta')g.rotation.y=a.fecha===undefined?(.5+.38*n)*Math.PI:-(a.fecha+a.gira*(a.fixa?84:68)*n)*Math.PI/180;
    else if(a.eixo!=='y')g.position.x=p.meio+p.curso*n;else g.position.z=p.meio+p.curso*n}
  areas(){ // contorno do comodo escolhido e areas de toque
    this.alvos=[];this.contornos={};
    for(const c of this.cfg.comodos){
      const dentro=(x,y)=>c.r.some(r=>x>r[0]&&x<r[2]&&y>r[1]&&y<r[3]),g=[],e=.06;
      for(const r of c.r){const m=new T.Mesh(new T.PlaneGeometry(r[2]-r[0],r[3]-r[1]),new T.MeshBasicMaterial({visible:false}));m.rotation.x=-Math.PI/2;m.position.set((r[0]+r[2])/2,.01,(r[1]+r[3])/2);m.userData.id=c.id;this.S.add(m);this.alvos.push(m);
        for(const [x0,y0,x1,y1,nx,ny] of [[r[0],r[1],r[2],r[1],0,-1],[r[0],r[3],r[2],r[3],0,1],[r[0],r[1],r[0],r[3],-1,0],[r[2],r[1],r[2],r[3],1,0]]){
          const L=Math.hypot(x1-x0,y1-y0),n=Math.ceil(L/.05);for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;if(dentro(x+nx*.03,y+ny*.03))continue;
            const b=new T.PlaneGeometry(nx?e:L/n+.002,ny?e:L/n+.002);b.rotateX(-Math.PI/2);b.translate(x-nx*e/2,.03,y-ny*e/2);g.push(b)}}}
      const m=new T.Mesh(mergeGeometries(g),new T.MeshBasicMaterial({color:'#fff',toneMapped:false,transparent:true,opacity:.95,depthTest:false}));m.renderOrder=5;m.visible=false;this.S.add(m);this.contornos[c.id]=m}
  }
  /* ---------- camera ---------- */
  // tamanho da area livre -> menor distancia em que a casa inteira cabe, ja centralizada
  encaixe(giro,w,h){
    const {cx,cy,x0,x1,y0,y1}=this.mo.med,cam=this.cam,alvo=new T.Vector3(cx,0,cy),retrato=h>w*.95;
    const dir=(this.cima?new T.Vector3(0,1,.0001):retrato?new T.Vector3(0,1,.3):new T.Vector3(-.38,1,.95)).applyAxisAngle(new T.Vector3(0,1,0),giro*Math.PI/180).normalize();
    const pts=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[0,this.H+.14])pts.push(new T.Vector3(x,z,y));
    cam.aspect=w/h;cam.clearViewOffset();cam.updateProjectionMatrix();
    let a=3,b=120,cen=[0,0];const v=new T.Vector3();
    for(let i=0;i<32;i++){const m=(a+b)/2;cam.position.copy(alvo).addScaledVector(dir,m);cam.lookAt(alvo);cam.updateMatrixWorld();
      let l=1e9,r=-1e9,t=-1e9,f=1e9;for(const p of pts){v.copy(p).project(cam);l=Math.min(l,v.x);r=Math.max(r,v.x);f=Math.min(f,v.y);t=Math.max(t,v.y)}
      if(r-l<1.95&&t-f<1.95&&m>this.H+2){b=m;cen=[(l+r)/2,(t+f)/2]}else a=m}
    return {alvo,dir,dist:b,cen}}
  enquadrar(w=this.w,h=this.h){
    if(!w||!h)return;const novo=w!==this.w||h!==this.h;this.w=w;this.h=h;if(novo)this.R.setSize(w,h,true);
    let g=this.cfg.girar,e;
    if(g==='auto'){const a=this.encaixe(0,w,h),b=this.encaixe(90,w,h);g=b.dist<a.dist*.97?90:0}
    e=this.encaixe(g,w,h);this.giro=g;
    const cam=this.cam;cam.position.copy(e.alvo).addScaledVector(e.dir,e.dist);cam.lookAt(e.alvo);
    cam.setViewOffset(w,h,e.cen[0]*w/2,-e.cen[1]*h/2,w,h);this.casaPos=cam.position.clone();this.alvo=e.alvo;this.voo=null;
    if(this.O){this.O.target.copy(e.alvo);this.O.maxDistance=e.dist*1.5;this.O.update()}this.pedir()}
  // girar so existe enquanto o modo esta ligado; fora dele o dedo e da pagina
  soltar(on){
    if(on===!!this.O)return;
    if(on){const O=this.O=new OrbitControls(this.cam,this.tela);O.enableDamping=!this.calmo;O.enablePan=false;O.maxPolarAngle=1.35;O.minDistance=4;O.maxDistance=this.casaPos.distanceTo(this.alvo)*1.5;O.target.copy(this.alvo);this.voo=null;
      O.addEventListener('change',()=>this.pedir());O.update()}
    else{this.O.dispose();this.O=null;this.tela.style.touchAction='';this.voo={de:this.cam.position.clone().sub(this.alvo),t:this.calmo?1:0};this.pedir()}}
  voar(dt){const v=this.voo;if(!v)return false;v.t=Math.min(1,v.t+dt*2.5);const k=v.t*v.t*(3-2*v.t),para=this.casaPos.clone().sub(this.alvo);
    const a=new T.Spherical().setFromVector3(v.de),b=new T.Spherical().setFromVector3(para);let dth=b.theta-a.theta;dth=Math.atan2(Math.sin(dth),Math.cos(dth));
    this.cam.position.setFromSpherical(new T.Spherical(tr(a.radius,b.radius,k),tr(a.phi,b.phi,k),a.theta+dth*k)).add(this.alvo);this.cam.lookAt(this.alvo);
    if(v.t>=1){this.cam.position.copy(this.casaPos);this.cam.lookAt(this.alvo);this.voo=null}this.sujo=true;return !!this.voo}
  /* ---------- toque ---------- */
  ouvir(){
    const t=this.tela,ray=new T.Raycaster();let ini=null,dedos=0;
    const L=this.ouvintes=[['pointerdown',e=>{dedos++;ini=dedos===1?[e.clientX,e.clientY,e.timeStamp]:null}],
      ['pointercancel',()=>{dedos=0;ini=null}],
      ['pointerup',e=>{dedos=Math.max(0,dedos-1);const i=ini;ini=null;if(!i||Math.hypot(e.clientX-i[0],e.clientY-i[1])>12||e.timeStamp-i[2]>600)return;
        const r=t.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),this.cam);
        const h=ray.intersectObjects(this.alvos)[0];if(h)this.aoTocar(h.object.userData.id)}],
      ['webglcontextlost',e=>{e.preventDefault();this.perdida=true;this.aoPerder?.()}],
      ['webglcontextrestored',()=>{this.perdida=false;this.R.shadowMap.needsUpdate=true;this.lm.needsUpdate=true;this.pedir()}]];
    for(const [n,f] of L)t.addEventListener(n,f)}
  /* ---------- desenho sob demanda ---------- */
  ligar(on){if(on===this.ativa)return;this.ativa=on;if(on)this.pedir();else{cancelAnimationFrame(this.raf);clearTimeout(this.tmr);this.raf=this.tmr=0}}
  pedir(){this.sujo=true;this.marcar()}
  marcar(){if(this.raf||!this.ativa||this.morta)return;clearTimeout(this.tmr);this.tmr=0;this.raf=requestAnimationFrame(t=>{this.raf=0;this.quadro(t)})}
  pintar(){ // o estado mudou: atualiza o que e imediato e deixa o resto animar
    const e=this.est,noite=e.noite;for(const k in this.contornos)this.contornos[k].visible=k===e.sel;
    if(this.tv)this.tv.material.color.set(e.tv?'#5b8fc4':'#101318');
    this.ceu.color.set(noite?'#7f9bd0':'#ffffff');this.ceu.groundColor.set(noite?'#2b3350':'#b8b2a8');this.ceu.intensity=noite?.95:1.9;
    this.sun.color.set(noite?'#9db8ee':'#fff1d8');this.sun.intensity=noite?.55:2.3;this.U.forca.value=noite?1.9:.75;this.pedir()}
  quadro(t){
    const dt=this.ant?Math.min(.12,(t-this.ant)/1000):.016,e=this.est,calmo=this.calmo;let segue=false,luz=false,ar=false;
    const perto=(n,v,k)=>calmo||Math.abs(v-n)<.01?v:n+(v-n)*Math.min(1,dt*k);
    // o mapa de luz e calculado aos poucos, sem travar a tela
    const falta=this.cfg.luzes.filter(l=>!this.mo.assado[l.id]).sort((a,b)=>!!e.luz[b.id].on-!!e.luz[a.id].on);
    if(falta.length){const fim=performance.now()+12;do{const l=falta.shift();this.mo.assado[l.id]=assar(this.cfg,this.M,this.mo.sol,l)}while(falta.length&&performance.now()<fim);luz=true;segue=segue||falta.length>0}
    for(const l of this.cfg.luzes){const v=e.luz[l.id].on?1:0,n=this.n[l.id];if(n===v)continue;this.n[l.id]=perto(n,v,7);this.corBrilho(l.id);luz=true;segue=segue||this.n[l.id]!==v}
    for(const k in this.sopro){const v=e.comodo[k].ar?1:0,s=this.sopro[k];if(this.aN[k]!==v){this.aN[k]=perto(this.aN[k],v,5);this.sujo=true;segue=segue||this.aN[k]!==v}
      s.visible=this.aN[k]>.02;s.material.uniforms.a.value=this.aN[k];if(s.visible&&!calmo&&this.cfg.animarAr&&!e.pararSopro){ar=true;s.material.uniforms.t.value=t/1000%1000}}
    for(const k in this.peoes){const v=e.comodo[k].pres?1:0,m=this.peoes[k];if(this.peaoN[k]===v)continue;this.peaoN[k]=perto(this.peaoN[k],v,9);this.sujo=true;segue=segue||this.peaoN[k]!==v;m.visible=this.peaoN[k]>.02;m.scale.setScalar(Math.max(.001,this.peaoN[k]*1.5))}
    for(const p of this.pecas){const v=p.a.fixa||e.aberta[p.a.id]?1:0;if(p.n===v)continue;p.n=perto(p.n,v,6);this.mover(p);this.sujo=true;segue=segue||p.n!==v}
    if(this.voar(dt))segue=true;
    if(luz){this.somar();this.sujo=true}
    if(this.O&&this.O.update(dt))this.sujo=true;
    if((this.sujo||ar)&&!this.perdida&&this.w){this.R.render(this.S,this.cam);this.sujo=false;this.quadros++}
    this.ant=segue||this.raf?t:0;
    if(segue)this.marcar();else if(ar&&!this.raf)this.tmr=setTimeout(()=>{this.tmr=0;this.marcar()},66); // so o ar: 15 quadros por segundo bastam
  }
  fim(){if(this.morta)return;this.ligar(false);this.morta=true;vivas.delete(this);this.O?.dispose();this.O=null;
    for(const [n,f] of this.ouvintes)this.tela.removeEventListener(n,f);
    this.S.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());o.shadow?.dispose?.()});
    this.lm.dispose();this.R.dispose();this.R.forceContextLoss();this.tela.remove();this.S.clear()}
}
const tr=(a,b,t)=>a+(b-a)*t;
