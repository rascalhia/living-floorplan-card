// Apartamento inventado: aparece quando alguem adiciona o card pela primeira vez.
export const exemplo=()=>({
  grid_options:{columns:'full',rows:'auto'},height:'auto',bottom_gap:16,rotation:'auto',initial_room:'living',
  rooms:[
    {id:'bedroom',name:'Bedroom',rects:'0 0 3.4 3',marker:'2.9 2.3'},
    {id:'bathroom',name:'Bathroom',floor:'tile',rects:'3.5 0 5 2.2',marker:'4.3 1.2'},
    {id:'hall',name:'Hall',rects:'3.5 2.3 5 3',marker:'4.6 2.65'},
    {id:'kitchen',name:'Kitchen',rects:'5.1 0 8 3',marker:'6 2'},
    {id:'living',name:'Living room',rects:'0 3.1 8 6',light_targets:'2 4.5, 6 4.5',marker:'3.2 4.6'}],
  lights:[
    {id:'bedroom_track',room:'bedroom',name:'Track',type:'track',primary:true,points:'2.5 .8, 2.5 1.5, 2.5 2.2',lines:'2.5 .5 2.5 2.5'},
    {id:'bedroom_sconce',room:'bedroom',name:'Sconce',type:'sconce',height:.9,points:'.08 .25'},
    {id:'bathroom_spot',room:'bathroom',name:'Spot',type:'spot',primary:true,points:'4.2 1.1'},
    {id:'hall_spot',room:'hall',name:'Spot',type:'spot',primary:true,points:'4.2 2.65'},
    {id:'kitchen_profile',room:'kitchen',name:'Profile',type:'profile',primary:true,lines:'5.5 1.5 7.6 1.5'},
    {id:'living_track',room:'living',name:'Track',type:'track',primary:true,points:'1.4 4.4, 2.2 4.4, 3 4.4',lines:'1 4.4 3.4 4.4'},
    {id:'living_pendant',room:'living',name:'Pendant',type:'pendant',points:'6.2 4.6'}],
  climates:[{room:'bedroom',box:'1.2 2.77 2 3',direction:'0 -1'},{room:'living',box:'1.8 3.1 2.6 3.33',direction:'0 1'}],
  openings:[
    {id:'bedroom_window',room:'bedroom',name:'Window',type:'window',axis:'x',from:.9,to:2.5,offset:-.075,sill:.85,side:1},
    {id:'balcony_door',room:'living',name:'Glass door',type:'sliding',axis:'x',from:1.5,to:4,offset:6.075,sill:.05,side:1},
    {id:'front_door',room:'living',name:'Front door',type:'door',hinge:'8.07 5.1',length:.9,blocks:'8.03 4.2 8.13 5.1'}],
  plan:{wall_height:1.35,
    walls:'-.15 -.15 .9 0\n2.5 -.15 8.15 0\n-.15 0 0 6\n-.15 6 1.5 6.15\n4 6 8.15 6.15\n8 0 8.15 4.2\n8 5.1 8.15 6\n3.4 0 3.5 2.3\n0 3 3.5 3.1\n3.5 2.2 3.75 2.3\n4.45 2.2 5 2.3\n5 0 5.1 3.1',
    windows:'.9 -.15 2.5 0 .85 sensor\n1.5 6 4 6.15 .05 sensor',
    doors:'3.43 2.95 .6 180\n3.78 2.25 .66 -90',
    thresholds:'3.4 2.3 3.5 3\n3.75 2.2 4.45 2.3\n3.5 3 5 3.1\n5.1 3 8 3.1\n8 4.2 8.15 5.1',
    glass:'3.5 .9 4.1 .915',
    furniture:'// bedroom\nbed .06 .5 2.04 2.1 west\nbox .05 .05 .4 .4 .2 .5 wood .02\n// bathroom\nbox 4.45 .1 5 1 .55 .85 black\ncylinder 4.72 .55 .14 .19 .85 .95 white\nbox 4.45 1.35 4.95 1.75 .12 .43 white .13\n// kitchen\nbox 5.1 0 8 .62 0 .9 beige\nbox 5.1 0 7.1 .62 .9 .94 black\nbox 7.2 0 8 .7 0 1.32 gray .02\nbox 5.6 2.3 7.4 2.9 0 .94 wood\nplant 5.9 2.6 .94 .16\nstool 6.1 3.2 180\nstool 6.9 3.2 180\n// living room\nbox .6 3.7 3.6 5.5 0 .02 #ddd6c6\nbox .1 3.5 1 5.7 .08 .42 gray .08\nbox .1 3.5 .38 5.7 .1 .84 gray .08\ncushion .5 4 15\ncylinder 1.8 4.6 .3 .3 .36 .4 wood 32\narmchair 3.4 5.2 130\nbox 5.4 4.1 7 5.1 .72 .77 wood .02\nbox 5.5 4.55 5.56 4.65 0 .72 black\nbox 6.84 4.55 6.9 4.65 0 .72 black\nchair 5.8 3.95 0 green\nchair 6.6 3.95 0 green\nchair 5.8 5.25 180 green\nchair 6.6 5.25 180 green\nplant 7.6 5.65 .1 .3'}
});
