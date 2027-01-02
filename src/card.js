// living-floorplan-card: planta 3D da casa para o Lovelace.
// Este arquivo so tem codigo. Planta, moveis e entidades ficam no YAML do card, dentro do painel.
import {ler,chaveGeometria} from './config.js';
import {textos,decimal} from './textos.js';
import {exemplo} from './exemplo.js';
import './editor.js';
import {modelo} from './modelo.js';
import {Cena,cenasVivas} from './cena.js';

const VERSAO='1.1.0';
const fora=s=>!s||s.state==='unavailable'||s.state==='unknown';
const CSS=`
:host{display:block;position:relative;isolation:isolate;color:var(--primary-text-color);font-family:var(--ha-font-family-body,var(--paper-font-body1_-_font-family,Roboto,sans-serif));-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
#tudo{display:flex;flex-direction:column;container-type:inline-size}
#cena{flex:1 1 0;min-height:200px;position:relative;touch-action:manipulation;border-radius:var(--ha-card-border-radius,12px);outline:0;overflow:hidden}
#cena:focus-visible{outline:3px solid var(--state-active-color,var(--primary-color));outline-offset:-3px}
#cena canvas{display:block;position:absolute;inset:0}
#cena.girando{touch-action:none;box-shadow:inset 0 0 0 2px var(--state-active-color,var(--primary-color))}
#aviso{position:absolute;z-index:1;pointer-events:none;left:12px;right:12px;top:12px;margin:auto;max-width:640px;padding:12px 18px;border-radius:12px;text-align:center;font-size:20px;line-height:1.3;
 background:var(--card-background-color,#1c1c1c);border:2px solid var(--error-color,#db4437);color:var(--primary-text-color);overflow-wrap:anywhere}
#aviso.dica{border-color:var(--divider-color,transparent)}
#painel{flex:none;padding:10px 4px 0}
header{display:flex;align-items:center;gap:10px;margin-bottom:12px}
header>div{flex:1;min-width:0}
h2{font-size:40px;line-height:1.1;font-weight:600;letter-spacing:-.01em}
#area{font-size:20px;line-height:1.2;color:var(--primary-text-color);opacity:.8}
h2,#area{text-shadow:0 1px 10px rgba(0,0,0,.45)}
button{font:inherit;color:var(--primary-text-color);cursor:pointer;min-height:60px;padding:8px 18px;border-radius:var(--ha-card-border-radius,12px);touch-action:manipulation;
 background:var(--ha-card-background,var(--card-background-color,#1c1c1c));border:2px solid var(--ha-card-border-color,var(--divider-color,transparent))}
button:focus-visible{outline:3px solid var(--state-active-color,var(--primary-color));outline-offset:2px}
button[aria-pressed=true]{border-color:var(--state-active-color,var(--primary-color));background:color-mix(in srgb,var(--state-active-color,var(--primary-color)) 26%,var(--ha-card-background,var(--card-background-color,#1c1c1c)))}
button:disabled{opacity:.45;cursor:default}
button.espera{opacity:.6}
header button{font-size:20px;flex:none}
#acoes{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px}
#acoes button{min-height:88px;text-align:left;line-height:1.2;font-size:20px}
#acoes b{display:block;font-size:26px;font-weight:600;margin-top:2px}
#linha{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}#graus,#chips{display:contents}#linha button{font-size:22px}
#chips .vao{border-style:dashed;cursor:default}
#chips .vao.aberta{border-style:solid;border-color:var(--error-color,#db4437);background:color-mix(in srgb,var(--error-color,#db4437) 38%,var(--ha-card-background,var(--card-background-color,#1c1c1c)))}
@container (max-width:560px){h2{font-size:28px}#area{font-size:16px}header button{font-size:16px;padding:6px 12px;min-height:48px}#acoes button{min-height:68px;font-size:15px;padding:8px 12px}#acoes b{font-size:18px}#linha button{font-size:16px;min-height:48px;padding:6px 14px}#acoes,#linha{gap:8px}}
`;
const HTML=`<style>${CSS}</style><div id="tudo"><div id="cena" tabindex="0" role="application"><p id="aviso" role="status" hidden></p></div>
<section id="painel"><header><div><h2 id="nome"></h2><span id="area"></span></div><button id="cima"></button><button id="girar" aria-pressed="false"></button></header>
<div id="acoes"><button id="luz"><span></span><b></b></button><button id="pres"><span></span><b></b></button><button id="ar"><span></span><b></b></button></div>
<div id="linha"><div id="graus"><button id="menos"></button><button id="mais"></button></div><div id="chips"></div></div></section></div>`;

class LivingFloorplanCard extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'}).innerHTML=HTML;this.$=s=>this.shadowRoot.querySelector(s);this._visto=new Map();this._espera=new Map();
    const b=(id,f)=>this.$(id).addEventListener('click',f);
    b('#luz',()=>this._luzDo(this._est.sel));b('#ar',()=>this._arDo(this._est.sel));
    b('#menos',()=>this._graus(-1));b('#mais',()=>this._graus(1));
    b('#pres',()=>this._info(this._comodo(this._est.sel).presenca));
    b('#girar',()=>this._girar(!this._girando));
    b('#cima',()=>{if(!this._cena)return;this._girar(false);this._cima=this._cena.cima=!this._cena.cima;this._rotulos();this._cena.enquadrar()});
    // com o giro ligado, o gesto morre aqui: nao chega a quem troca de view arrastando
    for(const n of['touchstart','touchmove','touchend','pointerdown','pointermove','pointerup','mousedown','mousemove','wheel'])
      this.$('#cena').addEventListener(n,e=>{if(this._girando){e.stopPropagation();this._adiarVolta()}},{passive:true});
    this.$('#cena').addEventListener('keydown',e=>this._tecla(e));
  }
  setConfig(bruto){
    const chave=JSON.stringify(bruto);if(chave===this._chave)return;
    const cfg=ler(bruto); // erro aqui vira o cartao de erro do HA
    this._cfg=cfg;this._chave=chave;
    // sem nenhuma entidade (planta de exemplo), as luzes respondem ao toque so na tela
    this._demo=![...cfg.luzes,...cfg.ares,...cfg.aberturas,...cfg.comodos.map(c=>({e:c.presenca}))].some(x=>x.e);this._visto.clear();this._primeira=true;
    const sel=this._est?.sel;
    this._est={noite:false,tv:false,pararSopro:false,sel:cfg.comodos.some(c=>c.id===sel)?sel:cfg.inicial,
      luz:Object.fromEntries(cfg.luzes.map(l=>[l.id,{on:false,fora:!l.e&&!this._demo}])),aberta:{},vaoFora:{},
      comodo:Object.fromEntries(cfg.comodos.map(c=>[c.id,{pres:false,ar:false}]))};
    // entidade -> quem muda com ela
    const M=this._mapa=new Map(),liga=(e,f)=>{if(e)M.has(e)?M.get(e).push(f):M.set(e,[f])},E=this._est;
    for(const l of cfg.luzes)liga(l.e,s=>{const k=E.luz[l.id];k.fora=fora(s);k.on=s?.state==='on';this._chegou(l.id)});
    for(const c of cfg.comodos)liga(c.presenca,s=>{E.comodo[c.id].pres=s?.state==='on';E.comodo[c.id].presFora=fora(s)});
    for(const a of cfg.ares)liga(a.e,s=>{const k=E.comodo[a.c],t=s?.attributes||{};k.arFora=fora(s);k.ar=!k.arFora&&s.state!=='off';k.graus=t.temperature??null;k.min=t.min_temp??16;k.max=t.max_temp??30;k.passo=t.target_temp_step||1;this._chegou('ar_'+a.c)});
    for(const a of cfg.aberturas)liga(a.e,s=>{E.aberta[a.id]=s?.state==='on';E.vaoFora[a.id]=fora(s)});
    if(cfg.tv)liga(cfg.tv.e,s=>{E.tv=!fora(s)&&!['off','standby'].includes(s.state)});
    liga(cfg.sol,s=>{E.noite=s?.state==='below_horizon'});
    const para={};for(const p of cfg.parar)liga(p.e,s=>{para[p.e]=s?.state===p.s;E.pararSopro=Object.values(para).some(Boolean)});
    this._chips=null;this._reserva=0;this._soltarCena();
    if(this._hass)this._receber();
    clearTimeout(this._tMonta);if(this.isConnected)this._tMonta=setTimeout(()=>this._montar(),this._jaMontou?300:0); // no editor, espera parar de digitar
  }
  set hass(h){this._hass=h;if(this._cfg)this._receber()}
  get hass(){return this._hass}
  // o HA manda o hass inteiro a cada mudanca da casa; so interessa o que e da planta
  _receber(){
    const S=this._hass.states,cau=this._hass.connected===false;let mudou=this._primeira||cau!==this._caiu;this._primeira=false;this._caiu=cau;
    for(const [e,fs] of this._mapa){const s=S[e];if(this._visto.has(e)&&this._visto.get(e)===s)continue;this._visto.set(e,s);for(const f of fs)f(s);mudou=true}
    if(mudou){this.atualizacoes=(this.atualizacoes||0)+1;this._pintar()}
  }
  connectedCallback(){
    clearTimeout(this._tFim);
    this._oVis=()=>this._ver();document.addEventListener('visibilitychange',this._oVis);
    this._oRes=()=>this._medirAltura();addEventListener('resize',this._oRes);
    this._io=new IntersectionObserver(l=>{this._naTela=l[l.length-1].isIntersecting;this._ver()});this._io.observe(this);
    this._ro=new ResizeObserver(()=>{cancelAnimationFrame(this._rafR);this._rafR=requestAnimationFrame(()=>this._caber())});this._ro.observe(this.$('#cena'));this._ro.observe(this.$('#tudo'));
    this._tAlt=[0,400,1500].map(t=>setTimeout(()=>this._medirAltura(),t));
    if(this._cfg)this._montar();
  }
  disconnectedCallback(){
    document.removeEventListener('visibilitychange',this._oVis);removeEventListener('resize',this._oRes);this._io?.disconnect();this._ro?.disconnect();
    this._tAlt?.forEach(clearTimeout);clearTimeout(this._tMonta);this._naTela=false;this._girar(false);this._cena?.ligar(false);
    // o HA as vezes tira e recoloca o card na mesma hora; so libera o WebGL se saiu mesmo
    this._tFim=setTimeout(()=>{if(!this.isConnected)this._soltarCena()},200);
  }
  _soltarCena(){this._cena?.fim();this._cena=null}
  _montar(){
    if(!this.isConnected||!this._cfg)return;this._jaMontou=true;this._medirAltura();
    if(!this._cena&&!this._semGL){try{
      this._cena=new Cena({cfg:this._cfg,modelo:modelo(this._cfg,chaveGeometria(this._cfg)),estado:this._est,alvo:this.$('#cena'),aoTocar:id=>this._tocar(id),
        aoPerder:()=>{clearTimeout(this._tGL);this._tGL=setTimeout(()=>{if(this._cena?.perdida&&!document.hidden){this._soltarCena();this._montar()}},3000)}});
      this._cena.cima=!!this._cima;
    }catch(e){console.error('living-floorplan-card',e);this._semGL=true}}
    this._pintar();this._caber();this._ver();
  }
  _ver(){const c=this._cena;if(!c)return;const on=this._naTela&&!document.hidden&&this.isConnected;
    if(on&&c.perdida){clearTimeout(this._tGL);this._tGL=setTimeout(()=>{if(this._cena?.perdida){this._soltarCena();this._montar()}},1500)}c.ligar(!!on)}
  _medirAltura(){
    if(!this.isConnected||!this._cfg)return;let h=this._cfg.altura;
    if(h==='auto'){const topo=this.getBoundingClientRect().top+(document.scrollingElement?.scrollTop||0);h=Math.max(480,Math.round(innerHeight-topo-this._cfg.folga))}
    if(h!==this._alt){this._alt=h;this.$('#tudo').style.height=h+'px'}}
  _caber(){ // reserva no painel a altura do comodo que mais precisa: a planta nao muda de tamanho ao trocar de comodo
    const w=this.$('#tudo').clientWidth;if(!w||!this._est)return;
    if(w!==this._largura||!this._reserva){this._largura=w;const p=this.$('#painel'),sel=this._est.sel;p.style.minHeight='';let m=0;
      for(const c of this._cfg.comodos){this._est.sel=c.id;this._painel(true);m=Math.max(m,p.offsetHeight)}
      this._est.sel=sel;this._painel();this._reserva=m;p.style.minHeight=m+'px'}
    const c=this.$('#cena');if(this._cena&&(c.clientWidth!==this._cena.w||c.clientHeight!==this._cena.h))this._cena.enquadrar(c.clientWidth,c.clientHeight)}
  /* ---------- painel ---------- */
  _rotulos(){const t=this._t=textos(this._hass),p=(k,v)=>{const n=this.$(k);if(n.textContent!==v)n.textContent=v};
    p('#luz span',t.light);p('#pres span',t.presence);p('#ar span',t.air);p('#menos',t.cooler);p('#mais',t.warmer);p('#cima',this._cima?t.d3:t.top);p('#girar',this._girando?t.done:t.rotate);this.$('#cena').setAttribute('aria-label',t.plan)}
  _comodo(id){return this._cfg.comodos.find(c=>c.id===id)}
  _luzes(id){return this._cfg.luzes.filter(l=>l.c===id&&(l.e||this._demo))}
  _pintar(){if(!this._est)return;this._painel();this._cena?.pintar()}
  _painel(medir=false){
    this._rotulos();const t=this._t;
    const E=this._est,id=E.sel,c=this._comodo(id),e=E.comodo[id],L=this._luzes(id),q=L.filter(l=>E.luz[l.id].on).length,ar=this._cfg.ares.find(a=>a.c===id&&a.e),A=this._cfg.aberturas.filter(a=>a.c===id&&a.e);
    const $=this.$,b=(k,on,txt,off)=>{const n=$(k);n.setAttribute('aria-pressed',!!on);n.disabled=!!off;n.querySelector('b').textContent=txt};
    $('#nome').textContent=c.nome;const m2=c.area??c.r.reduce((s,r)=>s+(r[2]-r[0])*(r[3]-r[1]),0);$('#area').textContent=decimal(this._hass,m2,{minimumFractionDigits:1,maximumFractionDigits:1})+' m²';
    const morta=L.length&&L.every(l=>E.luz[l.id].fora);
    $('#luz').hidden=!L.length;b('#luz',q,morta?t.na:!q?t.off:L.length===1?t.on1:q===L.length?t.all:t.some(q,L.length),morta);
    $('#pres').hidden=!c.presenca;b('#pres',e.pres,e.presFora?t.na:e.pres?t.busy:t.empty);
    $('#ar').hidden=!ar;if(ar)b('#ar',e.ar,e.arFora?t.na:!e.ar?t.aoff:e.graus!=null?t.aon+', '+decimal(this._hass,e.graus)+'°':t.aon,e.arFora);
    $('#graus').hidden=!(ar&&(medir||e.ar&&e.graus!=null));
    if(this._chips!==id){this._chips=id;const novo=(k,f)=>{const n=document.createElement('button');n.dataset.id=k;n.addEventListener('click',f);return n};
      $('#chips').replaceChildren(...L.map(l=>novo(l.id,()=>this._luz([l],!E.luz[l.id].on))),...A.map(a=>{const n=novo(a.id,()=>this._info(a.e));n.className='vao';return n}))}
    for(const n of $('#chips').children){const k=n.dataset.id,a=A.find(a=>a.id===k);
      if(a){n.textContent=a.nome+(E.vaoFora[k]?t.nosig:E.aberta[k]?t.open:t.closed);n.classList.toggle('aberta',!!E.aberta[k])}
      else{n.textContent=L.find(l=>l.id===k).nome;n.setAttribute('aria-pressed',!!E.luz[k].on);n.disabled=!!E.luz[k].fora;n.classList.toggle('espera',this._espera.has(k))}}
    $('#ar').classList.toggle('espera',this._espera.has('ar_'+id));
    const some=this._hass&&this._hass.config?.state==='RUNNING'?[...this._mapa.keys()].filter(k=>!this._hass.states[k]):[];
    const msg=this._caiu?t.lost:this._semGL?t.nogl:some.length?t.missing+some.join(', '):this._demo&&!this.previa?t.none:'';
    $('#aviso').hidden=!msg;$('#aviso').textContent=msg;$('#aviso').classList.toggle('dica',msg===t.none);
  }
  /* ---------- comandos: a planta so pede; quem muda o desenho e o estado que volta ---------- */
  async _chamar(dominio,servico,dados,chaves=[]){
    if(!this._hass||this._caiu)return;
    for(const k of chaves){clearTimeout(this._espera.get(k));this._espera.set(k,setTimeout(()=>{this._chegou(k);this._painel()},6000))}this._painel();
    try{await this._hass.callService(dominio,servico,dados)}catch(e){console.warn('living-floorplan-card',servico,e);chaves.forEach(k=>this._chegou(k));this._painel()}}
  _chegou(k){clearTimeout(this._espera.get(k));this._espera.delete(k)}
  _luz(L,on){if(this._demo){for(const l of L)this._est.luz[l.id].on=on;this._pintar();return}L=L.filter(l=>!this._est.luz[l.id].fora&&this._est.luz[l.id].on!==on);if(L.length)this._chamar('homeassistant',on?'turn_on':'turn_off',{entity_id:L.map(l=>l.e)},L.map(l=>l.id))}
  // se algo esta aceso apaga tudo; senao acende o circuito principal
  _luzDo(id){const L=this._luzes(id),algo=L.some(l=>this._est.luz[l.id].on);this._luz(algo?L:L.filter(l=>l.principal),!algo)}
  _arDo(id){const a=this._cfg.ares.find(a=>a.c===id),e=this._est.comodo[id];if(a?.e&&!e.arFora)this._chamar('climate',e.ar?'turn_off':'turn_on',{entity_id:a.e},['ar_'+id])}
  _graus(d){const id=this._est.sel,a=this._cfg.ares.find(a=>a.c===id),e=this._est.comodo[id];if(!a||e.graus==null)return;
    const g=Math.max(e.min,Math.min(e.max,e.graus+d*e.passo));if(g!==e.graus)this._chamar('climate','set_temperature',{entity_id:a.e,temperature:g},['ar_'+id])}
  _info(e){if(e)this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:e},bubbles:true,composed:true}))}
  _tocar(id){if(this._est.sel===id){if(!this._girando)this._luzDo(id)}else{this._est.sel=id;this._pintar()}}
  /* ---------- girar ---------- */
  _girar(on){if(on&&!this._cena)return;on=!!on;clearTimeout(this._tVolta);if(on===!!this._girando)return;this._girando=on;this._cena?.soltar(on);this.$('#cena').classList.toggle('girando',on);
    const b=this.$('#girar');b.setAttribute('aria-pressed',on);this._rotulos();if(on)this._adiarVolta()}
  _adiarVolta(){clearTimeout(this._tVolta);this._tVolta=setTimeout(()=>this._girar(false),20000)}
  // setas andam pelos comodos como aparecem na tela; Enter acende
  _tecla(e){const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(d){e.preventDefault();const a=(this._cena?.giro||0)*Math.PI/180,v=[d[0]*Math.cos(a)+d[1]*Math.sin(a),-d[0]*Math.sin(a)+d[1]*Math.cos(a)],o=this._comodo(this._est.sel).p;let m=1e9,k;
      for(const c of this._cfg.comodos){if(c.id===this._est.sel)continue;const x=c.p[0]-o[0],y=c.p[1]-o[1],f=x*v[0]+y*v[1],l=Math.abs(x*v[1]-y*v[0]);if(f<.25||l>f*2.2)continue;const s=f+l*1.6;if(s<m){m=s;k=c.id}}
      if(k){this._est.sel=k;this._pintar()}}
    else if(e.key==='Enter'){e.preventDefault();this._luzDo(this._est.sel)}}
  static getConfigElement(){return document.createElement('living-floorplan-card-editor')}
  static getStubConfig(){return exemplo()}
  getCardSize(){return Math.ceil((this._alt||900)/50)}
  getGridOptions(){return {columns:'full',rows:'auto',min_columns:6}}
}
if(!customElements.get('living-floorplan-card')){
  customElements.define('living-floorplan-card',LivingFloorplanCard);
  (window.customCards=window.customCards||[]).push({type:'living-floorplan-card',name:'Living Floorplan',description:'3D floorplan with lights, presence, climate, doors and windows',preview:false,documentationURL:'https://github.com/rascalhia/living-floorplan-card'});
  LivingFloorplanCard.cenasVivas=cenasVivas;
  console.info(`living-floorplan-card ${VERSAO}`);
}
