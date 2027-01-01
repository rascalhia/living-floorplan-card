// Parte pura do editor: formulario <-> configuracao.
const SENSOR=['binary_sensor','input_boolean'];
const ent=(name,domain)=>({name,selector:{entity:{filter:{domain}}}});
const secao=(title,icon,schema)=>({type:'expandable',name:'',title,icon,flatten:true,schema});

// cada campo do formulario sabe ler e gravar o seu lugar na configuracao
export function campos(c){
  const M=new Map(),liga=(k,alvo,prop,padrao)=>M.set(k,{alvo,prop,padrao});
  for(const [p,d] of [['height','auto'],['bottom_gap',100],['rotation','auto'],['initial_room',c.rooms?.[0]?.id],['animate_airflow',true],['sun','sun.sun']])liga(p,c,p,d);
  if(c.tv)liga('tv',c.tv,'entity');
  for(const r of c.rooms||[]){liga(`r|${r.id}|name`,r,'name',r.id);liga(`r|${r.id}|floor`,r,'floor','regular');liga(`r|${r.id}|presence`,r,'presence')}
  for(const l of c.lights||[]){liga(`l|${l.id}|name`,l,'name',l.id);liga(`l|${l.id}|entity`,l,'entity');liga(`l|${l.id}|primary`,l,'primary',false)}
  (c.climates||[]).forEach((a,i)=>liga(`a|${i}|entity`,a,'entity'));
  for(const o of c.openings||[]){liga(`o|${o.id}|name`,o,'name',o.id);liga(`o|${o.id}|entity`,o,'entity')}
  return M;
}
export const dados=c=>{const d={};for(const [k,m] of campos(c)){const v=m.alvo[m.prop]??m.padrao;if(v!==undefined)d[k]=k==='rotation'||k==='height'?String(v):v}return d};
export function aplicar(bruto,novo){
  const c=JSON.parse(JSON.stringify(bruto)),antes=dados(c);
  for(const [k,m] of campos(c)){let v=novo[k];if(v===antes[k])continue;
    if((k==='rotation'||k==='height')&&v!=='auto'&&v!==''&&Number.isFinite(Number(v)))v=Number(v);
    if(v===undefined||v===null||v===''||k.endsWith('|floor')&&v==='regular')delete m.alvo[m.prop];else m.alvo[m.prop]=v}
  return c;
}
export function esquema(c,t){
  const op=(...l)=>l.map(([value,label])=>({value,label})),sel=(name,options)=>({name,selector:{select:{mode:'dropdown',options}}}),grade=(...schema)=>({type:'grid',name:'',flatten:true,schema});
  return [secao(t.e_general,'mdi:cog',[
      grade({name:'height',selector:{text:{}}},{name:'bottom_gap',selector:{number:{min:0,max:400,mode:'box',unit_of_measurement:'px'}}},
        sel('rotation',op(['auto',t.e_auto],['0','0°'],['90','90°'],['180','180°'],['270','270°'])),sel('initial_room',(c.rooms||[]).map(r=>({value:r.id,label:r.name||r.id})))),
      {name:'animate_airflow',selector:{boolean:{}}},ent('sun',['sun']),...(c.tv?[ent('tv',['media_player','remote','switch','binary_sensor'])]:[])]),
    ...(c.rooms||[]).map(r=>secao(r.name||r.id,'mdi:floor-plan',[
      grade({name:`r|${r.id}|name`,selector:{text:{}}},sel(`r|${r.id}|floor`,op(['regular',t.e_wood],['tile',t.e_tile]))),ent(`r|${r.id}|presence`,SENSOR),
      ...(c.climates||[]).flatMap((a,i)=>a.room===r.id?[ent(`a|${i}|entity`,['climate'])]:[]),
      ...(c.lights||[]).filter(l=>l.room===r.id).map(l=>secao(l.name||l.id,'mdi:lightbulb',[{name:`l|${l.id}|name`,selector:{text:{}}},ent(`l|${l.id}|entity`,['light','switch','input_boolean']),{name:`l|${l.id}|primary`,selector:{boolean:{}}}])),
      ...(c.openings||[]).filter(o=>o.room===r.id).map(o=>secao(o.name||o.id,o.type==='window'?'mdi:window-closed-variant':'mdi:door',[{name:`o|${o.id}|name`,selector:{text:{}}},ent(`o|${o.id}|entity`,SENSOR)]))]))];
}
