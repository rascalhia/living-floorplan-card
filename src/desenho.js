// Tela de desenho da planta, vista de cima. Trabalha numa copia da configuracao e so devolve no "Pronto".
import {ler} from './config.js';
import {textos,decimal} from './textos.js';
import * as D from './planta-dados.js';

const TAG='living-floorplan-card-drawing',lim=(v,a,b)=>Math.max(a,Math.min(b,v)),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const I={fechar:'M6 6l12 12M18 6L6 18',desfaz:'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3',refaz:'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3',lixo:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',mais:'M12 5v14M5 12h14',foto:'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  select:'M6 3l12 9-6 1-3 6z',room:'M4 5h16v14H4z',window:'M4 5h16v14H4zM12 5v14',sliding:'M4 5h9v14H4zM11 8h9v11h-9',door:'M5 20V4h10v16M3 20h18M12 12v1',gap:'M3 12h5M16 12h5M8 8v8M16 8v8',light:'M9 18h6M10 21h4M8 14a6 6 0 118 0l-1 2H9z',climate:'M3 5h18v7H3zM7 16v3M12 16v4M17 16v3',enquadra:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'};
const ic=(k,s=22)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const ABAS={rooms:'room',openings:'window',lights:'light',climates:'climate'},LUZES=['track','spot','pendant','sconce','profile','strip'],VAOS=['window','sliding','door','gap'];

const CSS=`
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
dialog{color:var(--primary-text-color,#e6e6e6);font-family:var(--ha-font-family-body,Roboto,sans-serif);font-size:16px}
#tela{--cor:var(--primary-color,#4fc3f7);--fundo:var(--card-background-color,#1c1c1c);--linha:var(--divider-color,#4a4a4a);--fraco:var(--secondary-text-color,#b8b8b8);
 position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;border:0;padding:0;background:var(--primary-background-color,#111);flex-direction:column;overflow:hidden;-webkit-tap-highlight-color:transparent}
#tela[open]{display:flex}
button,input{font:inherit;color:inherit}button{cursor:pointer;background:none;border:0;touch-action:manipulation}button:disabled{opacity:.4;cursor:default}
:focus-visible{outline:3px solid var(--cor);outline-offset:2px}
.ic{flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
header{flex:none;display:flex;align-items:center;gap:4px;padding:max(6px,env(safe-area-inset-top)) 12px 6px 4px;background:var(--fundo)}
h1{flex:1;min-width:0;font-size:20px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
header .q{width:44px;height:48px;padding:0;display:grid;place-items:center}
.cheio{height:44px;padding:0 18px;border-radius:22px;background:var(--cor);color:var(--text-primary-color,#06202b);font-weight:500;white-space:nowrap}
.vazado{min-height:44px;padding:8px 16px;border-radius:22px;border:1px solid var(--linha);background:var(--fundo);font-weight:500}
#abas{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:0 8px;background:var(--fundo);border-bottom:1px solid var(--linha)}
#abas button{height:48px;padding:0;border-bottom:3px solid transparent;color:var(--fraco);font-size:15px;font-weight:500}
#abas button[aria-selected=true]{color:var(--cor);border-color:var(--cor)}
#corpo{flex:1;min-height:0;display:flex;flex-direction:column}
#mapa{flex:1;min-height:0;min-width:0;position:relative;overflow:hidden}
#mapa>svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
#mapa.somar>svg{cursor:crosshair}
#dica{position:absolute;left:12px;right:12px;top:12px;margin:auto;width:fit-content;max-width:calc(100% - 24px);display:flex;align-items:center;gap:12px;padding:10px 16px;border-radius:12px;background:var(--fundo);border:1px solid var(--linha);font-size:15px;line-height:1.35}
#dica button{min-height:44px;margin:-8px -8px -8px 0;padding:0 8px;color:var(--cor);font-weight:500}
.baixo{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:10px;align-items:center;pointer-events:none}.baixo>*{pointer-events:auto}
.baixo .vazado{min-height:48px;border-radius:24px}.redondo{width:48px;padding:0!important;display:grid;place-items:center}
#fab{margin-left:auto;height:48px;border-radius:24px;padding:0 18px 0 14px;display:flex;align-items:center;gap:8px}
#zoom{display:flex;align-items:center;border:1px solid var(--linha);border-radius:24px;background:var(--fundo)}#zoom button{width:46px;height:46px;display:grid;place-items:center;font-size:22px}
#ima{margin-left:auto;display:flex;align-items:center;gap:8px;height:46px;padding:0 16px;border:1px solid var(--linha);border-radius:24px;background:var(--fundo);font-size:14px}
input[type=checkbox]{width:20px;height:20px;accent-color:var(--cor)}input[type=range]{accent-color:var(--cor)}
#lado{flex:none;max-height:46%;overflow:auto;overscroll-behavior:contain;padding:16px 16px max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:14px;background:var(--fundo);border-radius:20px 20px 0 0}
#lado>*{flex:none}#mapa>svg{outline:0}#mapa>svg *{pointer-events:none}#mapa.tecla>svg:focus-visible{outline:3px solid var(--cor);outline-offset:-3px}
#lado p{line-height:1.45;color:var(--fraco);font-size:15px}#lado h2{font-size:18px;font-weight:500}
.fila{display:flex;align-items:flex-end;gap:8px}.fila>label{flex:1;min-width:0}.fila.meio{align-items:center}
.nome{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--fraco);min-width:0}
.nome>input{height:48px;width:100%;padding:0 12px;border:1px solid var(--linha);border-radius:10px;background:var(--primary-background-color,#111);color:var(--primary-text-color);font-size:17px;font-weight:500}
.tirar{flex:none;width:48px;height:48px;display:grid;place-items:center;border:1px solid var(--linha);border-radius:10px;color:var(--error-color,#ff8a80)}
.dois{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.passo{display:flex;align-items:center;height:50px;border:1px solid var(--linha);border-radius:10px;background:var(--primary-background-color,#111);color:var(--primary-text-color)}
.passo button{flex:none;width:44px;height:48px;padding:0;color:var(--cor);font-size:24px}.passo input{flex:1;min-width:0;width:100%;height:44px;border:0;background:none;text-align:center;font-size:16px;font-weight:500;padding:0}
.chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:2px 16px}.chips button{flex:none;height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--linha);font-size:15px;font-weight:500}
.chips button[aria-pressed=true]{border-color:var(--cor);background:color-mix(in srgb,var(--cor) 25%,transparent)}
.sim{display:flex;align-items:center;justify-content:space-between;min-height:44px;gap:12px}
#ferr{display:none}
#em3d{position:absolute;inset:0;z-index:2;background:var(--primary-background-color,#111);overflow:hidden}
#dialogo{margin:auto;max-width:min(420px,calc(100vw - 32px));border:0;border-radius:20px;padding:22px;background:var(--card-background-color,#1c1c1c)}#dialogo::backdrop{background:rgba(0,0,0,.6)}
#dialogo p{line-height:1.45}#dialogo div{display:flex;justify-content:flex-end;gap:8px;margin-top:20px;flex-wrap:wrap}
@media (min-width:900px){
 #abas,#foto,#ver,#fab{display:none!important}#corpo{flex-direction:row}header{border-bottom:1px solid var(--linha);padding-right:16px}
 #ferr{flex:0 0 176px;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:4px;background:var(--fundo);border-right:1px solid var(--linha)}
 #ferr button{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 12px;border-radius:10px;font-size:15px;font-weight:500;text-align:left}#ferr button[aria-pressed=true]{background:color-mix(in srgb,var(--cor) 25%,transparent)}
 #ferr hr{width:100%;border:0;border-top:1px solid var(--linha);margin:8px 0}
 #lado{flex:0 0 320px;max-height:none;border-radius:0;padding:20px;gap:16px}.chips{flex-wrap:wrap;margin:0;padding:0}.passo button{width:36px}}
@media (max-width:899.9px){#so3d,#zoom,#ima{display:none!important}}
.piso{fill:color-mix(in srgb,var(--primary-text-color,#fff) 12%,var(--primary-background-color,#111))}.piso.sel{fill:color-mix(in srgb,var(--cor) 32%,var(--primary-background-color,#111))}.piso.mal{fill:color-mix(in srgb,var(--error-color,#db4437) 32%,var(--primary-background-color,#111))}
.par{fill:color-mix(in srgb,var(--primary-text-color,#fff) 60%,var(--primary-background-color,#111))}.grade{stroke:var(--primary-text-color,#fff);stroke-opacity:.07;fill:none}
.movel{fill:none;stroke:var(--primary-text-color,#fff);stroke-opacity:.17}.vid{stroke:#58a9d6;stroke-width:4;fill:none}.porta{stroke:#c08a55;stroke-width:3;fill:none}.passa{stroke:var(--primary-text-color,#fff);stroke-opacity:.45;stroke-width:2;stroke-dasharray:5 5}
.luz{stroke:#f0a500;stroke-width:3;fill:#f0a500}.luz.oca{fill:none}.arc{fill:#4aa3ff;fill-opacity:.85}.arv{stroke:#4aa3ff;stroke-width:3;fill:none;stroke-linecap:round}
.real{stroke:var(--cor);fill:none;stroke-width:3}.forte{stroke:var(--cor);stroke-opacity:.55;fill:none;stroke-width:14;stroke-linecap:round}.pega{fill:var(--primary-background-color,#111);stroke:var(--cor);stroke-width:3}
text{font:500 14px var(--ha-font-family-body,Roboto,sans-serif);fill:var(--primary-text-color,#fff);text-anchor:middle;paint-order:stroke;stroke:var(--primary-background-color,#111);stroke-width:3;stroke-linejoin:round}text.med{fill:var(--cor);font-weight:600}
`;

let foto=null; // so na memoria desta pagina: nunca vai para a configuracao

class Desenho extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'}).innerHTML=`<style>${CSS}</style><dialog id="tela"></dialog>`;this.$=s=>this.shadowRoot.querySelector(s)}
  set hass(h){this._h=h;if(this._pick)this._pick.hass=h;if(this._card)this._card.hass=h}
  abrir(config,hass,pronto){
    this._h=hass;this._pronto=pronto;this.c=D.copia(config);this._ini=JSON.stringify(this.c);this.hist=[];this.fut=[];this._donos={};this._ficou=null;this.sel=null;this.aba='rooms';this.modo=null;this.calib=false;this.passo=.05;this.v=null;this._dedos=new Map();this._painelVisto=null;
    const t=this.t=textos(hass),d=this.$('#tela'),b=(id,k,i)=>`<button class="q" id="${id}" aria-label="${t[k]}" title="${t[k]}">${ic(i,24)}</button>`;
    d.setAttribute('aria-label',t.d_title);
    d.innerHTML=`<header>${b('sair','d_close','fechar')}<h1></h1>${b('desfaz','d_undo','desfaz')}${b('refaz','d_redo','refaz')}<button class="vazado" id="so3d">${t.d_see3d}</button><button class="cheio" id="ok">${t.done}</button></header>
      <div id="abas" role="tablist">${Object.keys(ABAS).map(k=>`<button role="tab" data-aba="${k}">${t['d_'+k]}</button>`).join('')}</div>
      <div id="corpo"><nav id="ferr" aria-label="${t.d_tools}">${['select','room','window','sliding','door','gap','light','climate'].map(k=>`<button data-modo="${k}">${ic(k)}${t['d_'+k]}</button>`).join('')}<hr><button data-foto>${ic('foto')}${t.d_photo}</button></nav>
      <main id="mapa"><svg role="application" tabindex="0" aria-label="${t.d_title}"></svg><div id="dica" role="status" hidden></div>
      <div class="baixo" id="baixo"><button class="vazado" id="ver">${t.d_see3d}</button><button class="vazado redondo" id="foto" aria-label="${t.d_photo}" data-foto>${ic('foto')}</button>
      <div id="zoom"><button id="menos" aria-label="${t.d_out}">−</button><button id="caber" aria-label="${t.d_fit}">${ic('enquadra',20)}</button><button id="maisz" aria-label="${t.d_in}">+</button></div><label id="ima"><input type="checkbox" checked>${t.d_snap}</label><button class="cheio" id="fab"></button></div>
      </main><aside id="lado"></aside></div><div id="em3d" hidden></div><input id="arq" type="file" accept="image/*" hidden><dialog id="dialogo"></dialog>`;
    const on=(s,f)=>this.$(s).addEventListener('click',f);
    on('#sair',()=>this._sair());on('#ok',()=>this._ok());on('#desfaz',()=>this._volta(this.hist,this.fut));on('#refaz',()=>this._volta(this.fut,this.hist));on('#so3d',()=>this._ver3d());on('#ver',()=>this._ver3d());
    on('#fab',()=>this._modo({rooms:'room',openings:'window',lights:'light',climates:'climate'}[this.aba]));on('#menos',()=>this._zoom(1/1.25));on('#maisz',()=>this._zoom(1.25));on('#caber',()=>{this.v=null;this.ver()});
    this.$('#ima input').addEventListener('change',e=>{this.passo=e.target.checked?.05:.01});
    for(const n of d.querySelectorAll('[data-aba]'))n.addEventListener('click',()=>{this.aba=n.dataset.aba;if(this.sel?.t!==this.aba)this.sel=null;this._modo(null)});
    for(const n of d.querySelectorAll('[data-modo]'))n.addEventListener('click',()=>this._modo(n.dataset.modo==='select'?null:n.dataset.modo));
    for(const n of d.querySelectorAll('[data-foto]'))n.addEventListener('click',()=>{if(foto){this.sel=null;this.modo=null;this.calib=true;this.ver()}else this.$('#arq').click()});
    this.$('#arq').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)this._abrirFoto(f)});
    const l=this.$('#lado');l.addEventListener('click',e=>{const n=e.target.closest('[data-a]');if(n&&!n.disabled)this._acao(n.dataset.a,n.dataset.v)});
    l.addEventListener('change',e=>{const n=e.target.closest('[data-k]');if(n)this._campo(n.dataset.k,n.type==='checkbox'?n.checked:n.value)});
    l.addEventListener('input',e=>{if(e.target.dataset.k==='op'){foto.op=e.target.value/100;this._desenhar()}});
    if(!this._ligado){this._ligado=true;
      // Esc e o botao voltar do Android chegam aqui; nada passa para a janela do HA que esta por baixo
      d.addEventListener('cancel',e=>{if(e.target!==d)return;e.preventDefault();if(!this.$('#em3d').hidden)this._ver3d(false);else if(this.modo||this.calib){this.modo=null;this.calib=false;this.ver()}else this._sair()});
      d.addEventListener('keydown',e=>this._tecla(e));
      this._ro=new ResizeObserver(()=>{const m=this.$('#mapa');if(!m||!m.clientWidth||m.clientWidth===this.w&&m.clientHeight===this.h)return;const larg=this.w,alt=this.h;this.w=m.clientWidth;this.h=m.clientHeight;if(!larg||larg!==this.w||this._auto)this.v=null;else if(this.v)this.v.y-=(alt-this.h)/2/this.v.z;if(this.v)this._mostrar();this.ver()})}
    this._gestos(this.$('#mapa>svg'));this._ro.disconnect();this.w=0;d.showModal();this._ro.observe(this.$('#mapa'));
  }
  disconnectedCallback(){this._ro?.disconnect();this._fim3d()}
  get largo(){return matchMedia('(min-width:900px)').matches}
  fechar(){this._fim3d();this._ro.disconnect();this.$('#tela').close()}
  _ok(){if(this.calib){this.calib=false;this.ver();return}const n=JSON.stringify(this.c);this.fechar();if(n!==this._ini)this._pronto(JSON.parse(n))}
  async _sair(){if(this.calib){this.calib=false;this.ver();return}if(JSON.stringify(this.c)!==this._ini&&!await this._confirma(this.t.d_discard,this.t.d_discard_ok))return;this.fechar()}
  _confirma(msg,ok){const d=this.$('#dialogo'),t=this.t;d.innerHTML=`<p>${esc(msg)}</p><div><button class="vazado" value="">${t.d_cancel}</button><button class="cheio" value="1">${esc(ok)}</button></div>`;
    return new Promise(r=>{const f=v=>{d.close();r(v)};for(const b of d.querySelectorAll('button'))b.onclick=()=>f(!!b.value);d.oncancel=e=>{e.stopPropagation();r(false)};d.showModal()})}
  /* ---------- mudancas ---------- */
  mudar(f){const a=JSON.stringify(this.c);f(this.c);if(JSON.stringify(this.c)===a){this.ver();return}this.hist.push(a);if(this.hist.length>100)this.hist.shift();this.fut=[];this.ver()}
  // moveis de um comodo que parou em cima de outro continuam sendo dele ate a sobreposicao acabar
  _mover(c,id,dx,dy){const foi=D.moverComodo(c,id,dx,dy,this._donos?.[id]);if(D.sobrepostos(c).has(id))this._ficou=[id,foi];else this._ficou=[id,null]}
  _volta(de,para){if(!de.length)return;this._donos={};para.push(JSON.stringify(this.c));this.c=JSON.parse(de.pop());if(this.sel&&!this.alvo())this.sel=null;if(this.sel?.t==='rooms')this.sel.i=Math.min(this.sel.i,D.retangulos(this.alvo()).length-1);this.ver()}
  alvo(){return this.sel&&D.acha(this.c,this.sel.t,this.sel.id)}
  _modo(m){this.modo=m;this.calib=false;if(m&&m!=='part')this.sel=null;this._recado=null;
    if(m==='room'||m==='part'){const v=this.v;this._enquadrar();this.v.z*=.68;this._auto=false;if(v.z<=this.v.z)this.v=v} // afasta para sobrar lugar em volta da casa
    this.ver()}
  _avisar(m){this._recado=m;this.ver()}
  /* ---------- medidas na tela ---------- */
  X(x){return(x-this.v.x)*this.v.z+this.w/2}Y(y){return(y-this.v.y)*this.v.z+this.h/2}
  _enquadrar(){const r=this.c.rooms.flatMap(D.retangulos),x0=Math.min(...r.map(k=>k[0]))-.15,y0=Math.min(...r.map(k=>k[1]))-.15,x1=Math.max(...r.map(k=>k[2]))+.15,y1=Math.max(...r.map(k=>k[3]))+.15;
    const topo=34,base=this.largo?70:66,m=this.largo?60:24;this.v={z:Math.max(8,Math.min((this.w-2*m)/(x1-x0),(this.h-topo-base)/(y1-y0),160)),x:(x0+x1)/2,y:(y0+y1)/2};this.v.y-=(topo-base)/2/this.v.z;this._auto=true}
  // o painel cresceu: o que esta selecionado nao pode ficar atras dele
  _mostrar(){const a=this.alvo(),s=this.sel;if(!a)return;let b;if(s.t==='rooms')b=D.retangulos(a)[s.i];else if(s.t==='lights')b=D.caixaDaLuz(a);else if(s.t==='climates')b=ler(this.c).ares[s.id].b;else{const q={...a};D.portaNova(q);b=q.axis==='y'?[q.offset,q.from,q.offset,q.to]:[q.from,q.offset,q.to,q.offset]}
    const z=this.v.z,base=(this.Y(b[3])-(this.h-80))/z,topo=(this.Y(b[1])-40)/z;if(base>0)this.v.y+=Math.min(base,Math.max(0,topo));else if(topo<0)this.v.y+=topo}
  _zoom(f,x=this.w/2,y=this.h/2){this._auto=false;const v=this.v,z=lim(v.z*f,6,500),mx=(x-this.w/2)/v.z+v.x,my=(y-this.h/2)/v.z+v.y;v.x=mx-(x-this.w/2)/z;v.y=my-(y-this.h/2)/z;v.z=z;this._desenhar()}
  /* ---------- desenho ---------- */
  ver(){if(!this.w)return;if(this._ficou){(this._donos??={})[this._ficou[0]]=this._ficou[1];this._ficou=null}if(!this.v)this._enquadrar();const t=this.t,$=this.$;
    $('h1').textContent=this.calib?t.d_photo:this.largo?t.d_title:t.d_short;$('#ok').textContent=this.calib?t.d_use:t.done;
    for(const k of['desfaz','refaz','so3d'])$('#'+k).hidden=this.calib;$('#desfaz').disabled=!this.hist.length;$('#refaz').disabled=!this.fut.length;
    $('#abas').hidden=this.calib;$('#ferr').hidden=this.calib;for(const n of this.$('#tela').querySelectorAll('[data-aba]'))n.setAttribute('aria-selected',n.dataset.aba===this.aba);
    for(const n of this.$('#tela').querySelectorAll('[data-modo]'))n.setAttribute('aria-pressed',(this.modo||'select')===n.dataset.modo);
    $('#mapa').classList.toggle('somar',!!this.modo);$('#baixo').hidden=this.calib;$('#fab').hidden=!!this.modo;$('#fab').innerHTML=ic('mais')+t['d_add_'+this.aba];
    const sob=D.sobrepostos(this.c),d=$('#dica'),m=this._recado||(this.modo?t['d_how_'+(VAOS.includes(this.modo)?'opening':this.modo)]:sob.size&&!this.calib?t.d_overlap:'');this._sob=sob;
    d.hidden=!m;d.innerHTML=m?`<span>${esc(m)}</span>${this.modo?`<button>${t.d_cancel}</button>`:this._recado?'<button>OK</button>':''}`:'';const b=d.querySelector('button');if(b)b.onclick=()=>this._modo(null);
    this._painel();this._desenhar()}
  _desenhar(){const svg=this.$('#mapa>svg');if(!this.v||!svg)return;const X=x=>+this.X(x).toFixed(1),Y=y=>+this.Y(y).toFixed(1),z=this.v.z,o=[],t=this.t,c=this.c;
    const ret=(r,k,e='')=>`<rect class="${k}" x="${X(r[0])}" y="${Y(r[1])}" width="${+((r[2]-r[0])*z).toFixed(1)}" height="${+((r[3]-r[1])*z).toFixed(1)}" ${e}/>`,lin=(r,k)=>`<path class="${k}" d="M${X(r[0])} ${Y(r[1])}L${X(r[2])} ${Y(r[3])}"/>`;
    const p=z>=24?1:5,g=[];for(let x=Math.ceil((this.v.x-this.w/2/z)/p)*p;X(x)<this.w;x+=p)g.push(`M${X(x)} 0V${this.h}`);for(let y=Math.ceil((this.v.y-this.h/2/z)/p)*p;Y(y)<this.h;y+=p)g.push(`M0 ${Y(y)}H${this.w}`);o.push(`<path class="grade" d="${g.join('')}"/>`);
    let cfg;try{cfg=ler(c)}catch(e){console.warn('living-floorplan-card',e);return}const P=cfg.planta,s=this.sel,a=this.alvo();
    for(const r of cfg.comodos)r.r.forEach((k,i)=>o.push(ret(k,'piso'+(s?.t==='rooms'&&s.id===r.id?' sel':this._sob?.has(r.id)?' mal':''),foto&&!this.calib?'fill-opacity=".45"':'')));
    if(foto){const f=foto,e=f.s*z,im=`<image href="${f.url}" x="${-f.iw/2}" y="${-f.ih/2}" width="${f.iw}" height="${f.ih}" opacity="${f.op}" transform="translate(${X(f.x)} ${Y(f.y)}) rotate(${f.rot}) scale(${e})"/>`;this.calib?o.push(im):o.splice(1,0,im)}
    for(const m of P.moveis){const n=m.n;if(m.f==='box'&&n[5]-n[4]<.03)continue;o.push(m.f==='box'||m.f==='bed'?ret(n,'movel'):`<circle class="movel" cx="${X(n[0])}" cy="${Y(n[1])}" r="${(({cylinder:n[2],plant:n[3],armchair:.38,stool:.18,cushion:.12})[m.f]??.24)*z}"/>`)}
    for(const k of P.paredes)o.push(ret(k,'par',this.calib?'opacity=".5"':''));
    if(!this.calib){
      for(const k of P.janelas)if(k.marca!=='sensor'){const y=k[3]-k[1]>k[2]-k[0],m=y?(k[0]+k[2])/2:(k[1]+k[3])/2;o.push(lin(y?[m,k[1],m,k[3]]:[k[0],m,k[2],m],'vid'))}
      const folha=(x,y,l,ang,f)=>{const q=Math.PI/180,A=[x+Math.cos(ang*q)*l,y+Math.sin(ang*q)*l],B=[x+Math.cos(f*q)*l,y+Math.sin(f*q)*l],d=((ang-f)%360+540)%360-180;return `<path class="porta" d="M${X(x)} ${Y(y)}L${X(A[0])} ${Y(A[1])}A${l*z} ${l*z} 0 0 ${d>0?0:1} ${X(B[0])} ${Y(B[1])}"/>`};
      for(const [x,y,l,g] of P.portas)o.push(`<path class="porta" d="M${X(x)} ${Y(y)}L${X(x+Math.cos(g*Math.PI/180)*l)} ${Y(y+Math.sin(g*Math.PI/180)*l)}"/>`);
      for(const v of cfg.vaos){const l=v.de===undefined?null:v.eixo==='y'?[v.fixo,v.de,v.fixo,v.ate]:[v.de,v.fixo,v.ate,v.fixo];
        o.push(v.tipo==='porta'?v.fecha===undefined?folha(v.p[0],v.p[1],v.l,180,-90):folha(v.p[0],v.p[1],v.l,v.fecha+v.gira*90,v.fecha):lin(l,v.tipo==='vao'?'passa':'vid'))}
      for(const r of cfg.ares){const [dx,dy]=r.d,x=(r.b[0]+r.b[2])/2,y=(r.b[1]+r.b[3])/2;o.push(ret(r.b,'arc','rx="3"'));for(const k of[-.22,0,.22]){const q=dx?[x+dx*.2,y+k]:[x+k,y+dy*.2];o.push(lin([q[0],q[1],q[0]+dx*.25,q[1]+dy*.25],'arv'))}}
      for(const l of cfg.luzes){for(const k of[...l.t,...l.f])o.push(lin(k,'luz'));for(const [x,y] of l.p)o.push(`<circle class="luz${l.tipo==='pendente'?' oca':''}" cx="${X(x)}" cy="${Y(y)}" r="${l.tipo==='pendente'?9:5}"/>`)}
    }
    const txt=(x,y,m,k='')=>`<text class="${k}" x="${X(x)}" y="${Y(y)+5}">${esc(m)}</text>`,N=(v,n=2)=>decimal(this._h,v,{minimumFractionDigits:n,maximumFractionDigits:n}),med=v=>N(v)+' m';
    if(!this.calib)for(const r of cfg.comodos){const k=r.r.reduce((a,b)=>(b[2]-b[0])*(b[3]-b[1])>(a[2]-a[0])*(a[3]-a[1])?b:a),x=(k[0]+k[2])/2,y=(k[1]+k[3])/2,w=(k[2]-k[0])*z;
      if(w<34)continue;const cabe=Math.max(3,Math.floor(w/8)),n=r.nome.length>cabe?r.nome.slice(0,cabe-1)+'…':r.nome;
      // o nome foge das luzes, que precisam ficar visiveis
      const alto=(k[3]-k[1])*z/2-12,L=cfg.luzes.flatMap(l=>[...l.p,...l.t.flatMap(q=>[0,.25,.5,.75,1].map(u=>[q[0]+(q[2]-q[0])*u,q[1]+(q[3]-q[1])*u]))]),livre=d=>Math.abs(d)<=alto&&!L.some(([a,b])=>Math.abs(X(a)-X(x))<n.length*4+8&&Math.abs(Y(b)-Y(y)-d)<15),D0=[0,-18,18,-24,24,-40,40],d=D0.find(livre)??0,m2=[21,-21].find(q=>livre(d+q))??21;
      o.push(txt(x,y+d/z,n));if(s?.t==='rooms'&&s.id===r.id&&(k[3]-k[1])*z>70)o.push(`<text class="med" x="${X(x)}" y="${Y(y)+d+m2+5}">${N(r.area??r.r.reduce((q,i)=>q+(i[2]-i[0])*(i[3]-i[1]),0),1)} m²</text>`)}
    this.pegas=[];const pega=(x,y,d)=>{this.pegas.push({x,y,...d});o.push(`<circle class="pega" cx="${X(x)}" cy="${Y(y)}" r="${d.p?6:8}"/>`)};
    const medida=(r)=>{const h=Math.abs(r[2]-r[0])>=Math.abs(r[3]-r[1]),L=Math.hypot(r[2]-r[0],r[3]-r[1]),x=X((r[0]+r[2])/2),y=Y((r[1]+r[3])/2);o.push(`<text class="med" x="${h?x:x+36}" y="${h?y+28:y+5}">${med(L)}</text>`)};
    const caixa=(k)=>{o.push(ret(k,'real'));o.push(`<text class="med" x="${X((k[0]+k[2])/2)}" y="${Y(k[1])-16}">${med(k[2]-k[0])}</text>`);const x=X(k[2])+20>this.w-8?X(k[0])-20:X(k[2])+20,y=Y((k[1]+k[3])/2);o.push(`<text class="med" transform="translate(${x} ${y}) rotate(90)" y="5">${med(k[3]-k[1])}</text>`)};
    if(s?.t==='rooms'&&a){const k=D.retangulos(a)[s.i];caixa(k);const mx=(k[0]+k[2])/2,my=(k[1]+k[3])/2;if((k[2]-k[0])*z>90){pega(mx,k[1],{l:[1]});pega(mx,k[3],{l:[3]})}if((k[3]-k[1])*z>90){pega(k[0],my,{l:[0]});pega(k[2],my,{l:[2]})}
      for(const [x,y] of[[0,1],[2,1],[0,3],[2,3]])pega(k[x],k[y],{l:[x,y]})}
    if(s?.t==='openings'&&a){const q={...a};D.portaNova(q);const r=q.axis==='y'?[+q.offset,+q.from,+q.offset,+q.to]:[+q.from,+q.offset,+q.to,+q.offset];o.push(lin(r,'forte'));medida(r);if(D.solta(c,a)){pega(r[0],r[1],{f:'from'});pega(r[2],r[3],{f:'to'})}}
    if(s?.t==='lights'&&a){const T=D.linhasDe(a),p=D.pontosDe(a);T.forEach(k=>{o.push(lin(k,'forte'));medida(k)});if(!D.linear(a)||a.type==='profile')p.forEach(([x,y],n)=>pega(x,y,{n}));else for(const [x,y] of p)o.push(`<circle class="luz" cx="${X(x)}" cy="${Y(y)}" r="5"/>`);T.forEach((k,n)=>{pega(k[0],k[1],{t:n,q:0});pega(k[2],k[3],{t:n,q:2})})}
    if(s?.t==='climates'&&a)o.push(ret(ler(c).ares[s.id].b,'real'));
    if(this._novo)caixa(this._novo);
    if(this.calib){const [A,B]=this._pontosFoto();o.push(lin([...A,...B],'real'));this.pegas=[];pega(...A,{ft:0});pega(...B,{ft:1});o.push(`<text class="med" x="${(X(A[0])+X(B[0]))/2}" y="${(Y(A[1])+Y(B[1]))/2+28}">${med(foto.L)}</text>`)}
    svg.innerHTML=o.join('')}
  /* ---------- painel ---------- */
  _painel(){const t=this.t,a=this.alvo(),s=this.sel,c=this.c,N=(v,n=2)=>decimal(this._h,v,{minimumFractionDigits:n,maximumFractionDigits:n,useGrouping:false});let h='',ent=null;
    const passo=(k,rot,v,un=' m',d)=>`<label class="nome">${rot}<span class="passo"><button type="button" data-a="${k}" data-v="-1" aria-label="${t.d_less}: ${rot}">−</button><input data-k="${k}" inputmode="decimal" autocomplete="off" value="${v===null?'':N(v,d)+un}"><button type="button" data-a="${k}" data-v="1" aria-label="${t.d_more}: ${rot}">+</button></span></label>`;
    const chips=(k,l,v)=>`<div class="chips" role="group">${l.map(([x,r])=>`<button data-a="${k}" data-v="${x}" aria-pressed="${x===v}">${r}</button>`).join('')}</div>`,tirar=`<button class="tirar" data-a="tirar" aria-label="${t.d_remove}" title="${t.d_remove}">${ic('lixo')}</button>`;
    const nome=v=>`<div class="fila"><label class="nome">${t.e_name}<input data-k="name" autocomplete="off" value="${esc(v)}"></label>${tirar}</div>`,bt=(k,r,v='')=>`<button class="vazado" data-a="${k}" data-v="${v}">${r}</button>`,lig=(k,r,v)=>`<label class="sim"><span>${r}</span><input type="checkbox" data-k="${k}" ${v?'checked':''}></label>`;
    if(this.calib){const f=foto;h=`<h2>${t.d_ph_title}</h2><p>${t.d_ph_how}</p><div class="dois">${passo('L',t.d_length,f.L)}${passo('rot',t.d_turn,f.rot,'°',1)}</div><label class="fila meio"><span>${t.d_opacity}</span><input type="range" data-k="op" min="10" max="100" value="${Math.round(f.op*100)}" style="flex:1;min-width:0;height:44px"></label><div class="fila">${bt('trocar',t.d_ph_change)}${bt('semfoto',t.d_ph_remove)}</div><p>${t.d_ph_private}</p>`}
    else if(!a){h=`<p>${this.modo?t.d_none_mode:t['d_none_'+(this.largo?'all':this.aba)]}</p>`;
      if(!this.modo&&(this.largo||this.aba!=='lights'&&this.aba!=='climates')){if(!D.automatica(c))h+=`<p>${t.d_manual}</p><div>${bt('recriar',t.d_rebuild)}</div>`;if(this.largo||this.aba==='rooms')h+=`<div>${bt('zerar',t.d_blank)}</div>`}}
    else if(s.t==='rooms'){const R=D.retangulos(a),k=R[s.i];h=nome(a.name||a.id)+(R.length>1?`<div class="sim"><span>${t.d_part(s.i+1,R.length)}</span>${bt('tirarparte',t.d_part_remove)}</div>`:'')+`<div class="dois">${passo('w',t.d_width,k[2]-k[0])}${passo('l',t.d_length,k[3]-k[1])}</div><div class="sim"><span>${t.e_floor}</span>${chips('piso',[['regular',t.e_wood],['tile',t.e_tile]],a.floor==='tile'?'tile':'regular')}</div><div class="dois">${passo('x',t.d_left,k[0])}${passo('y',t.d_top,k[1])}</div><div>${bt('juntar',t.d_join)}</div>`+(D.automatica(c)?'':`<p>${t.d_manual}</p><div>${bt('recriar',t.d_rebuild)}</div>`)}
    else if(s.t==='openings'){const q={...a};D.portaNova(q);const b=D.bordaDa(c,q),so=D.solta(c,a);h=nome(a.name||t['d_'+a.type]);
      if(so)h+=chips('vao',VAOS.map(k=>[k,t['d_'+k]]),a.type);if(a.type!=='gap'){h+='<div data-ent></div>';ent=['binary_sensor','input_boolean']}
      if(so){h+=`<div class="dois">${passo('w',t.d_width,q.to-q.from)}${passo('canto',t.d_corner,b?q.from-b.de:q.from)}</div>`;
        if(a.type==='door')h+=`<div class="fila" style="flex-wrap:wrap">${bt('lado',t.d_flip_side)}${bt('dobra',t.d_flip_hinge)}</div>`;
        if(a.type==='window'||a.type==='sliding')h+=`<div class="dois">${passo('sill',t.d_sill,+(a.sill||0))}<div class="fila">${bt('lado',t.d_slide)}</div></div>`}
      else h+=`<p>${t.d_locked}</p><div>${bt('recriar',t.d_rebuild)}</div>`}
    else if(s.t==='lights'){const T=D.linhasDe(a),p=D.pontosDe(a),k=T[0];ent=['light','switch','input_boolean'];h=nome(a.name||a.id)+'<div data-ent></div>'+chips('luz',LUZES.map(k=>[k,t['d_l_'+k]]),a.type);const f=[];
      if(['track','spot','pendant','sconce'].includes(a.type))f.push(passo('focos',t.d_points,p.length,'',0));if(T.length===1)f.push(passo('comp',t.d_length,Math.hypot(k[2]-k[0],k[3]-k[1])));if(f.length)h+=`<div class="dois">${f.join('')}</div>`;
      if(T.length===1)h+=`<div>${bt('virar',t.d_rotate)}</div>`;h+=lig('primary',t.e_primary,a.primary)}
    else{const b=ler(c).ares[s.id].b;ent=['climate'];h=`<div class="sim"><h2>${t.d_ac_of(esc(D.acha(c,'rooms',a.room)?.name||a.room))}</h2>${tirar}</div><div data-ent></div><div class="dois">${passo('acw',t.d_width,Math.max(b[2]-b[0],b[3]-b[1]))}</div>`}
    const l=this.$('#lado'),foco=this.shadowRoot.activeElement?.dataset?.k;if(h!==this._painelVisto||!l.childNodes.length){const topo=l.scrollTop,roda=l.querySelector('.chips')?.scrollLeft||0,mesmo=this._quem===JSON.stringify(s);this._painelVisto=h;l.innerHTML=h;this._quem=JSON.stringify(s);l.scrollTop=mesmo?topo:0;
      const ch=l.querySelector('.chips');if(ch)ch.scrollLeft=roda;if(foco&&mesmo&&foco!=='op')l.querySelector(`[data-k="${foco}"]`)?.focus({preventScroll:true});this._pick=null;
      const e=l.querySelector('[data-ent]');if(e)this._entidade(e,ent,s.t==='openings'?t.d_sensor:t.e_entity)}
    if(this._pick&&a){this._pick.value=a.entity||''}
    l.hidden=false}
  _entidade(onde,dominios,rotulo){const p=this._pick=document.createElement('ha-entity-picker');Object.assign(p,{hass:this._h,includeDomains:dominios,label:rotulo,value:this.alvo().entity||'',allowCustomEntity:false});
    p.addEventListener('value-changed',e=>{e.stopPropagation();const v=e.detail.value||'';if(v===(this.alvo()?.entity||''))return;this.mudar(()=>{const a=this.alvo();if(v)a.entity=v;else delete a.entity})});onde.append(p)}
  _num(v){const n=parseFloat(String(v).replace(',','.').replace(/[^\d.\-]/g,''));return Number.isFinite(n)?n:null}
  _valor(k){const a=this.alvo(),f=foto;if(k==='L')return f.L;if(k==='rot')return f.rot;const s=this.sel;
    if(s.t==='rooms'){const r=D.retangulos(a)[s.i];return {w:r[2]-r[0],l:r[3]-r[1],x:r[0],y:r[1]}[k]}
    if(s.t==='openings'){const q={...a};D.portaNova(q);return {w:q.to-q.from,canto:q.from-(D.bordaDa(this.c,q)?.de||0),sill:+(a.sill||0)}[k]}
    if(s.t==='lights'){const r=D.linhasDe(a)[0];return k==='focos'?D.pontosDe(a).length:Math.hypot(r[2]-r[0],r[3]-r[1])}
    const b=ler(this.c).ares[s.id].b;return Math.max(b[2]-b[0],b[3]-b[1])}
  _campo(k,v){
    if(k==='op')return;if(k==='name'){v=v.trim();if(v)this.mudar(()=>{this.alvo().name=v});else{this._painelVisto=null;this.ver()}return}
    if(k==='primary'){this.mudar(()=>{if(v)this.alvo().primary=true;else delete this.alvo().primary});return}
    const n=this._num(v);this._painelVisto=null;if(n===null){this.ver();return}this._por(k,n)}
  _por(k,n){const s=this.sel;
    if(k==='L'){const [A]=this._pontosFoto();foto.L=lim(n,.1,50);this._escala(A);this.ver();return}if(k==='rot'){const [A]=this._pontosFoto();foto.rot=+((n+180)%360-180).toFixed(1);this._prender(A);this.ver();return}
    this.mudar(c=>{const a=this.alvo();
      if(s.t==='rooms'){const r=D.retangulos(a)[s.i],q=[...r];if(k==='w')q[2]=r[0]+lim(n,.4,50);else if(k==='l')q[3]=r[1]+lim(n,.4,50);else{this._mover(c,s.id,k==='x'?n-r[0]:0,k==='y'?n-r[1]:0);return}D.mudarParte(c,s.id,s.i,q)}
      else if(s.t==='openings'){if(k==='sill'){a.sill=+lim(n,0,1.25).toFixed(3);return}D.portaNova(a);const b=D.bordaDa(c,a);if(!b)return;const w=k==='w'?lim(n,.3,20):a.to-a.from,de=k==='w'?+a.from:b.de+n;D.porNaParede(c,a,b,de+w/2,w)}
      else if(s.t==='lights'){if(k==='focos')D.focos(a,lim(Math.round(n),1,20));else D.comprimento(a,lim(n,.2,20))}
      else{const b=ler(c).ares[s.id].b,mx=(b[0]+b[2])/2,my=(b[1]+b[3])/2,p=D.bordaPerto(c,mx,my,Infinity,a.room);if(p)D.arNaParede(a,p,p.em,lim(n,.3,3))}})}
  async _acao(k,v){const t=this.t,s=this.sel;
    if(['w','l','x','y','canto','sill','comp','focos','acw','L','rot'].includes(k)){const p=k==='focos'?1:k==='rot'?.5:this.largo&&this.passo<.05?.01:.05,a=this._valor(k);this._por(k,k==='focos'?a+ +v:Math.round((a+v*p)/p)*p);return}
    if(k==='piso')this.mudar(()=>{if(v==='tile')this.alvo().floor='tile';else delete this.alvo().floor});
    if(k==='vao')this.mudar(c=>{const a=this.alvo();if(a.type===v)return;const n=D.acha(c,'openings',a.id);D.tipoDaAbertura(n,v)});
    if(k==='luz')this.mudar(c=>{if(this.alvo().type!==v){D.tipoDaLuz(this.alvo(),v);D.caberLuz(c,this.alvo())}});
    if(k==='virar')this.mudar(c=>{D.virar(this.alvo());D.caberLuz(c,this.alvo())});
    if(k==='lado')this.mudar(()=>{const a=this.alvo();D.portaNova(a);a.side=(a.side??1)<0?1:-1});
    if(k==='dobra')this.mudar(()=>{const a=this.alvo();D.portaNova(a);a.hinge_at=a.hinge_at==='end'?'start':'end'});
    if(k==='juntar')this._modo('part');
    if(k==='tirarparte')this.mudar(c=>{D.tirarParte(c,s.id,s.i);s.i=0});
    if(k==='trocar')this.$('#arq').click();
    if(k==='semfoto'){URL.revokeObjectURL(foto.url);foto=null;this.calib=false;this.ver()}
    if(k==='tirar')this._tirar();
    if(k==='zerar'&&await this._confirma(t.d_blank_q,t.d_blank))this.mudar(c=>{D.emBranco(c,t.d_room);this.sel={t:'rooms',id:'room_1',i:0};this.v=null});
    if(k==='recriar'&&await this._confirma(t.d_rebuild_q,t.d_rebuild)){let f;this.mudar(c=>{f=D.recriar(c)});this._avisar(t.d_rebuilt(f))}}
  async _tirar(){const s=this.sel,t=this.t;if(!s)return;
    if(s.t==='rooms'){if(this.c.rooms.length<2){this._avisar(t.d_last);return}const q=D.conteudo(this.c,s.id),n=this.alvo().name||s.id;
      if(Object.values(q).some(Boolean)&&!await this._confirma(t.d_remove_q(n,q),t.d_remove))return;this.mudar(c=>{this._donos={};D.tirarComodo(c,s.id);this.sel=null});return}
    this.mudar(c=>{if(s.t==='climates')c.climates.splice(s.id,1);else c[s.t]=c[s.t].filter(x=>x.id!==s.id);this.sel=null})}
  /* ---------- toque e mouse ---------- */
  _gestos(svg){
    const P=this._dedos,pos=e=>{const r=svg.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]},M=([x,y])=>[(x-this.w/2)/this.v.z+this.v.x,(y-this.h/2)/this.v.z+this.v.y];let g=null,raf=0;
    const larga=()=>{if(g?.base)this.c=JSON.parse(g.base);if(g?.foto)Object.assign(foto,g.foto);this._novo=null;g=null};
    const anda=()=>{raf=0;if(!g||!g.ja)return;const [x,y]=M(g.p),dx=x-g.m[0],dy=y-g.m[1];
      if(g.q==='ver'){this._auto=false;this.v.x=g.v.x-(g.p[0]-g.i[0])/this.v.z;this.v.y=g.v.y-(g.p[1]-g.i[1])/this.v.z}
      else if(g.q==='novo'){const k=[Math.min(x,g.m[0]),Math.min(y,g.m[1]),Math.max(x,g.m[0]),Math.max(y,g.m[1])];this._novo=D.encaixar(this.c,this.modo==='part'?this.sel.id:null,-1,k,[0,1,2,3],this.passo,this._tol())}
      else if(g.q==='foto'){foto.x=g.foto.x+dx;foto.y=g.foto.y+dy}
      else if(g.q==='pfoto'){foto.p=foto.p.map((p,i)=>i===g.h.ft?this._naFoto(x,y):p);}
      else{this.c=JSON.parse(g.base);this._arrasta(g,x,y,dx,dy)}
      this._desenhar();if(g.q==='item'||g.q==='pega')this._painel()};
    const on=(n,f)=>svg.addEventListener(n,e=>{e.stopPropagation();f(e)});
    for(const n of['touchstart','touchmove','mousedown','mousemove','click'])on(n,()=>{});
    // o painel pode abrir embaixo do dedo: sem isto o mesmo toque cairia num campo e abriria o teclado
    svg.addEventListener('touchend',e=>{e.stopPropagation();if(e.cancelable)e.preventDefault()},{passive:false});
    on('pointerdown',e=>{if(e.button>0||!this.v)return;this.$('#mapa').classList.remove('tecla');svg.focus({preventScroll:true});try{svg.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,pos(e));
      if(P.size===2){larga();const [a,b]=[...P.values()];g={q:'pinca',d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,c:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}if(P.size>2)return;
      const i=pos(e),m=M(i),perto=this.pegas.map(h=>({h,d:Math.hypot(this.X(h.x)-i[0],this.Y(h.y)-i[1])})).filter(k=>k.d<(e.pointerType==='mouse'?14:24)).sort((a,b)=>a.d-b.d)[0]?.h;g={q:'ver',i,p:i,m,v:{...this.v}};
      if(this.calib){g.foto={...foto};g.q=perto?'pfoto':'foto';g.h=perto}
      else if(this.modo==='room'||this.modo==='part')g.q='novo';
      else if(!this.modo&&this.sel){const q=this._em(m,this.sel.t),s=this.sel;if(perto){g.q='pega';g.h=perto}else if(q&&q.id===s.id&&(s.t!=='openings'||D.solta(this.c,this.alvo())))g.q='item';if(g.q!=='ver')g.base=JSON.stringify(this.c)}});
    on('pointermove',e=>{if(!P.has(e.pointerId)||!g)return;const p=pos(e);P.set(e.pointerId,p);
      if(g.q==='pinca'){if(P.size<2)return;const [a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),c=[(a[0]+b[0])/2,(a[1]+b[1])/2];this.v.x-=(c[0]-g.c[0])/this.v.z;this.v.y-=(c[1]-g.c[1])/this.v.z;this._zoom(d/g.d,c[0],c[1]);g.d=d;g.c=c;return}
      g.p=p;if(!g.ja&&Math.hypot(p[0]-g.i[0],p[1]-g.i[1])<(e.pointerType==='mouse'?3:8))return;g.ja=true;raf||=requestAnimationFrame(anda)});
    const fim=(e,cancela)=>{if(!P.delete(e.pointerId)||!g)return;if(g.q==='pinca'){if(!P.size)g=null;return}cancelAnimationFrame(raf);if(cancela){larga();raf=0;this.ver();return}if(g.ja)anda();raf=0;const k=g;g=null;
      if(!k.ja){this._tocar(k.m);return}
      if(k.q==='novo'){const r=this._novo;this._novo=null;if(r&&r[2]-r[0]>=.4&&r[3]-r[1]>=.4)this._comodoEm(r);return}
      if(k.q==='pfoto'){const [A]=this._pontosFoto();this._escala(A)}
      if(k.base&&k.base!==JSON.stringify(this.c)){this.hist.push(k.base);this.fut=[]}this.ver()};
    on('pointerup',e=>fim(e));on('pointercancel',e=>fim(e,true));
    svg.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();this._zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)),...pos(e))},{passive:false})}
  _tol(){return this.passo<.05?0:Math.min(.15,10/this.v.z)}
  _arrasta(g,x,y,dx,dy){const c=this.c,s=this.sel,a=this.alvo(),h=g.h,q=v=>Math.round(v/this.passo)*this.passo;
    if(s.t==='rooms'){const r=D.retangulos(a)[s.i],k=[...r];if(h){for(const l of h.l)k[l]+=l%2?dy:dx;D.mudarParte(c,s.id,s.i,D.encaixar(c,s.id,s.i,k,h.l,this.passo,this._tol()))}
      else{const n=D.encaixar(c,s.id,s.i,[k[0]+dx,k[1]+dy,k[2]+dx,k[3]+dy],[0,1,2,3],this.passo,this._tol(),true);this._mover(c,s.id,n[0]-r[0],n[1]-r[1])}}
    else if(s.t==='openings'){D.portaNova(a);if(h){const b=D.bordaDa(c,a);if(!b)return;const v=q((a.axis==='y'?y:x)-b.de)+b.de;if(h.f==='from')a.from=+lim(v,b.de,a.to-.3).toFixed(3);else a.to=+lim(v,+a.from+.3,b.ate).toFixed(3)}
      else{const b=D.bordaPerto(c,x,y);if(b){const w=a.to-a.from,eu=b.eixo===a.axis&&Math.abs(b.fixo-a.offset)<.2?(+a.from+ +a.to)/2+(b.eixo==='y'?dy:dx):b.em;D.porNaParede(c,a,b,q(eu-w/2-b.de)+b.de+w/2,w)}}}
    else if(s.t==='lights'){if(h&&h.n!==undefined){const p=D.pontosDe(a);p[h.n]=[q(x),q(y)];a.points=p.map(k=>k.map(v=>+v.toFixed(3)).join(' ')).join(', ')}
      else if(h){const t=D.linhasDe(a)[h.t],k=[...t],o=t[1]===t[3]?0:1;k[h.q+o]=q(o?y:x);if(Math.abs(k[2+o]-k[o])>=.2&&(h.q?k[2+o]>k[o]:k[o]<k[2+o]))D.mudarLinha(a,h.t,k)}
      else{const b=D.caixaDaLuz(a);D.moverLuz(a,q(b[0]+dx)-b[0],q(b[1]+dy)-b[1])}D.donoDaLuz(c,a)}
    else{const b=D.bordaPerto(c,x,y),w=this._valor('acw');if(b&&!c.climates.some((k,i)=>i!==s.id&&k.room===b.r.id))D.arNaParede(a,b,q(b.em-w/2-b.de)+b.de+w/2,w)}}
  // o que esta embaixo do dedo. No celular, so o que e da aba aberta
  _em([x,y],so){const c=this.c,z=this.v.z,seg=(a,b,d,e)=>{const l=(d-a)**2+(e-b)**2,t=l?lim(((x-a)*(d-a)+(y-b)*(e-b))/l,0,1):0;return Math.hypot(x-a-t*(d-a),y-b-t*(e-b))*z},vale=t=>so?t===so:this.largo||t===this.aba;let m=22,o=null;
    const ve=(t,id,d)=>{if(d<m){m=d;o={t,id}}};
    if(vale('lights'))for(const l of c.lights||[]){for(const p of D.pontosDe(l))ve('lights',l.id,seg(...p,...p));for(const k of[...D.linhasDe(l)])ve('lights',l.id,seg(...k))}
    if(o)return o;
    if(vale('climates'))ler(c).ares.forEach((a,i)=>{const b=a.b;ve('climates',i,Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-y,0,y-b[3]))*z)});
    if(vale('openings'))for(const k of c.openings||[]){const q={...k};D.portaNova(q);ve('openings',k.id,q.axis==='y'?seg(+q.offset,+q.from,+q.offset,+q.to):seg(+q.from,+q.offset,+q.to,+q.offset))}
    if(o)return o;
    if(vale('rooms')){const r=D.comodoEm(c,x,y);if(r)return {t:'rooms',id:r.r.id,i:r.i}}return null}
  _comodoEm(r){this.mudar(c=>{if(this.modo==='part')this.sel.i=D.novaParte(c,this.sel.id,r);else this.sel={t:'rooms',id:D.novoComodo(c,r,this.t.d_room),i:0};this.modo=null;this._recado=null;this.aba='rooms'})}
  _tocar(m){const t=this.t,k=this.modo;if(this.calib)return;if(!k){this._recado=null;this.sel=this._em(m);this.ver();return}
    if(k==='room'||k==='part'){if(D.comodoEm(this.c,...m)){this._avisar(t.d_busy);return}this._comodoEm(D.encaixar(this.c,k==='part'?this.sel.id:null,-1,[m[0]-1.5,m[1]-1.5,m[0]+1.5,m[1]+1.5],[],this.passo,this._tol(),true));return}
    const q=v=>Math.round(v/this.passo)*this.passo;let id=null,ja=false;
    this.mudar(c=>{if(k==='light')id=D.novaLuz(c,q(m[0]),q(m[1]),t.light);else if(k==='climate'){const r=D.novoAr(c,...m);if(r){id=r.i;ja=r.ja}}else id=D.novaAbertura(c,k,q(m[0]),q(m[1]),t['d_'+k],Math.max(.5,40/this.v.z));
      if(id!==null){this.aba=k==='light'?'lights':k==='climate'?'climates':'openings';this.sel={t:this.aba,id};this.modo=null}});
    this._avisar(id===null?t[k==='light'||k==='climate'?'d_miss_room':'d_miss_wall']:ja?t.d_ac_one:null)}
  _tecla(e){e.stopPropagation();this.$('#mapa').classList.add('tecla');const em=e.composedPath()[0];if(em.matches?.('input')||e.target!==this.$('#tela')&&e.composedPath().some(n=>n.localName==='ha-entity-picker'||n.id==='dialogo'))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?this._volta(this.fut,this.hist):this._volta(this.hist,this.fut);return}
    if(!em.matches?.('#mapa>svg')||!this.sel)return;if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();this._tirar();return}
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();const p=this.passo,s=this.sel;
    this.mudar(c=>{const a=this.alvo();if(s.t==='rooms')this._mover(c,s.id,d[0]*p,d[1]*p);else if(s.t==='lights'){D.moverLuz(a,d[0]*p,d[1]*p);D.donoDaLuz(c,a)}else if(s.t==='openings'&&D.solta(c,a)){D.portaNova(a);const b=D.bordaDa(c,a);if(b)D.porNaParede(c,a,b,(+a.from+ +a.to)/2+(a.axis==='y'?d[1]:d[0])*p)}})}
  /* ---------- foto de guia ---------- */
  async _abrirFoto(f){let url,iw,ih;
    try{const b=await createImageBitmap(f),k=Math.min(1,2000/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=iw=Math.round(b.width*k);c.height=ih=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,iw,ih);b.close();url=URL.createObjectURL(await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}
    catch{this._avisar(this.t.d_ph_bad);return}
    if(foto)URL.revokeObjectURL(foto.url);const larg=Math.max(4,(this.w-40)/this.v.z),s=larg/iw;foto={url,iw,ih,x:this.v.x,y:this.v.y,s,rot:0,op:.6,p:[[iw*.25,ih*.5],[iw*.75,ih*.5]],L:+(larg/2).toFixed(2)};this.sel=null;this.modo=null;this.calib=true;this.ver()}
  _mundo([a,b]){const f=foto,g=f.rot*Math.PI/180,x=(a-f.iw/2)*f.s,y=(b-f.ih/2)*f.s;return [f.x+x*Math.cos(g)-y*Math.sin(g),f.y+x*Math.sin(g)+y*Math.cos(g)]}
  _naFoto(x,y){const f=foto,g=-f.rot*Math.PI/180,a=(x-f.x)/f.s,b=(y-f.y)/f.s;return [a*Math.cos(g)-b*Math.sin(g)+f.iw/2,a*Math.sin(g)+b*Math.cos(g)+f.ih/2]}
  _pontosFoto(){return foto.p.map(p=>this._mundo(p))}
  _prender(A){const B=this._mundo(foto.p[0]);foto.x+=A[0]-B[0];foto.y+=A[1]-B[1]}
  _escala(A){const [a,b]=foto.p,d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<2)return;foto.s=foto.L/d;this._prender(A)}
  /* ---------- previa em 3D: sem entidades, para o toque nao acender nada na casa ---------- */
  _ver3d(on=true){const e=this.$('#em3d');if(!on){this._fim3d();return}
    const c=D.copia(this.c);delete c.pause_airflow;if(c.tv)delete c.tv.entity;for(const k of['lights','climates','openings'])for(const x of c[k]||[])delete x.entity;
    for(const r of c.rooms)delete r.presence;c.bottom_gap=0;e.hidden=false;c.height=Math.max(300,e.clientHeight-76);
    e.innerHTML=`<div style="display:flex;justify-content:flex-end;padding:max(12px,env(safe-area-inset-top)) 12px 4px"><button class="cheio">${this.t.d_back}</button></div><div style="padding:0 8px"></div>`;
    e.querySelector('button').onclick=()=>this._ver3d(false);const k=this._card=document.createElement('living-floorplan-card');k.previa=true;k.setConfig(c);k.hass=this._h;e.lastChild.append(k)}
  _fim3d(){const e=this.$('#em3d');if(e){e.hidden=true;e.replaceChildren()}this._card=null}
}
if(!customElements.get(TAG))customElements.define(TAG,Desenho);
export const novoDesenho=()=>document.createElement(TAG);
