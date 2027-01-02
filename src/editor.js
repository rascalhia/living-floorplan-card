// Editor visual: um formulario do proprio HA. So mexe no que aparece na tela; o resto da configuracao fica intacto.
import {ler} from './config.js';
import {textos} from './textos.js';
import {novoDesenho} from './desenho.js';
import {aplicar,dados,esquema} from './editor-dados.js';

// o ha-form so e carregado quando algum editor nativo abre
let pronto;
const carregarForm=()=>pronto??=(async()=>{if(customElements.get('ha-form')&&customElements.get('ha-entity-picker'))return;
  const h=await window.loadCardHelpers?.(),c=await h?.createCardElement({type:'entity',entity:'sun.sun'});await c?.constructor?.getConfigElement?.();await customElements.whenDefined('ha-form')})();

const rotulo=(t,n)=>{const p=n.split('|');return p.length===1?t['e_'+n]:p[0]==='a'?t.e_climate:t['e_'+p[2]]};

class Editor extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'}).innerHTML='<style>p{margin:12px 0 0;color:var(--secondary-text-color);font-size:14px;line-height:1.4}p.mal{color:var(--error-color)}button{width:100%;min-height:48px;margin:0 0 16px;border:0;border-radius:24px;background:var(--primary-color);color:var(--text-primary-color,#fff);font:500 16px var(--ha-font-family-body,Roboto,sans-serif);cursor:pointer}button:focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}button[hidden]{display:none}</style><button hidden></button><div></div><p></p>';
    this.shadowRoot.querySelector('button').addEventListener('click',()=>this._desenhar())}
  _muda(c){this._c=c;this._ver();this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:c},bubbles:true,composed:true}))}
  async _desenhar(){await carregarForm();if(!this._d)this.shadowRoot.append(this._d=novoDesenho());this._d.abrir(this._c,this._h,c=>this._muda(c))}
  setConfig(c){this._c=c;this._ver()}
  set hass(h){const l=this._h?.locale?.language;this._h=h;if(this._f)this._f.hass=h;if(this._d)this._d.hass=h;if(!this._f||l!==h?.locale?.language)this._ver()}
  async _ver(){
    if(!this._c||!this._h)return;const t=textos(this._h),p=this.shadowRoot.querySelector('p');let mal='';
    try{ler(this._c)}catch(e){mal=e.message.replace('living-floorplan-card: ','')}
    const b=this.shadowRoot.querySelector('button');b.hidden=!!mal;b.textContent=t.d_open;p.className=mal?'mal':'';p.textContent=mal?t.e_bad+mal:t.e_hint;
    if(!Array.isArray(this._c.rooms)){if(this._f)this._f.hidden=true;return}
    await carregarForm();
    if(!this._f){const f=this._f=document.createElement('ha-form');f.computeLabel=s=>rotulo(textos(this._h),s.name);
      f.addEventListener('value-changed',e=>{e.stopPropagation();const c=aplicar(this._c,e.detail.value);if(JSON.stringify(c)===JSON.stringify(this._c))return;this._muda(c)});
      this.shadowRoot.querySelector('div').append(f)}
    const f=this._f;f.hidden=false;f.hass=this._h;f.data=dados(this._c);
    // refazer o esquema fecha as secoes abertas: so quando um titulo ou a lista muda
    const e=esquema(this._c,t),k=JSON.stringify(e);if(k!==this._k){this._k=k;f.schema=e}
  }
}
if(!customElements.get('living-floorplan-card-editor'))customElements.define('living-floorplan-card-editor',Editor);
