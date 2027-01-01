// Textos do card e do editor. O idioma segue o do usuario no Home Assistant.
const T={
en:{plan:'3D floorplan',light:'Light',presence:'Presence',air:'Climate',top:'Top view',d3:'3D view',rotate:'Rotate',done:'Done',cooler:'Cooler',warmer:'Warmer',na:'Unavailable',off:'Off',on1:'On',all:'All on',some:(q,n)=>`${q} of ${n} on`,
 busy:'Occupied',empty:'Empty',aoff:'Off',aon:'On',open:' open',closed:' closed',nosig:': no signal',lost:'Connection lost. Showing the last known state.',nogl:'This device could not start WebGL. The buttons below still work.',missing:'Entity not found: ',
 none:'Example floorplan. Choose your entities in the card editor.',
 e_general:'General',e_height:'Height (auto or px)',e_bottom_gap:'Space for the bottom bar (px)',e_rotation:'Plan rotation',e_initial_room:'Initial room',e_animate_airflow:'Animate the airflow',e_sun:'Sun entity (day and night)',e_tv:'TV entity',
 e_name:'Name',e_floor:'Floor',e_presence:'Presence sensor',e_entity:'Entity',e_primary:'Turns on with the room',e_climate:'Climate entity',e_auto:'Automatic',e_wood:'Regular',e_tile:'Tile',
 e_hint:'Walls, furniture and positions are edited in the code editor for now.',e_bad:'Fix the configuration in the code editor: '},
pt:{plan:'Planta 3D',light:'Luz',presence:'Presença',air:'Ar',top:'De cima',d3:'Em 3D',rotate:'Girar',done:'Pronto',cooler:'Mais frio',warmer:'Mais quente',na:'Indisponível',off:'Apagada',on1:'Acesa',all:'Todas acesas',some:(q,n)=>`${q} de ${n} acesas`,
 busy:'Tem gente',empty:'Vazio',aoff:'Desligado',aon:'Ligado',open:' aberta',closed:' fechada',nosig:': sem sinal',lost:'Sem conexão com a casa. Mostrando o último estado.',nogl:'Este aparelho não abriu o WebGL. Os botões abaixo continuam funcionando.',missing:'Entidade não encontrada: ',
 none:'Planta de exemplo. Escolha as suas entidades no editor do card.',
 e_general:'Geral',e_height:'Altura (auto ou px)',e_bottom_gap:'Espaço para a barra de baixo (px)',e_rotation:'Giro da planta',e_initial_room:'Cômodo inicial',e_animate_airflow:'Animar o sopro do ar',e_sun:'Entidade do sol (dia e noite)',e_tv:'Entidade da TV',
 e_name:'Nome',e_floor:'Piso',e_presence:'Sensor de presença',e_entity:'Entidade',e_primary:'Acende com o cômodo',e_climate:'Ar-condicionado',e_auto:'Automático',e_wood:'Comum',e_tile:'Molhado',
 e_hint:'Por enquanto, paredes, móveis e posições são editados no editor de código.',e_bad:'Corrija a configuração no editor de código: '}};
export const textos=h=>T[String(h?.locale?.language||h?.language||'en').slice(0,2)]||T.en;
export const decimal=(h,n,c)=>n.toLocaleString(h?.locale?.language||h?.language||'en',c);
