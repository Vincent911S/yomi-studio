const CHIBIS=[
  ['Rain frog','#83bda4','frog','💧'],['Mountain bear','#be9b83','bear','🏔️'],['River otter','#bf9273','otter','🐚'],['Flower bunny','#e7b4be','rabbit','🌼'],['Cloud lamb','#c4cedd','sheep','☁️'],
  ['Sakura fox','#eda6ad','fox','🌸'],['Bamboo panda','#95b79a','panda','🎋'],['Lantern firefly','#789488','bug','✨'],['Camellia cat','#cc9da9','cat','🌺'],
  ['Moon rabbit','#aaa4cf','rabbit','🌙'],['Maple tanuki','#c59679','tanuki','🍁'],['Star kitten','#89a8c5','cat','⭐'],['Ember phoenix','#ee976f','bird','🔥'],['Jade kirin','#8dbca8','kirin','🌟']
];
const buddyArt=new Map();
function buddyImage(i){
  if(buddyArt.has(i))return buddyArt.get(i);
  const [,coat,kind,charm]=CHIBIS[i],c=document.createElement('canvas');c.width=120;c.height=112;
  const g=c.getContext('2d');g.scale(2,2);g.lineWidth=1.1;g.lineJoin='round';
  const ink='#51434e',cream='#fff0d6';
  function oval(x,y,a,b,color,edge=true){g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fillStyle=color;g.fill();if(edge){g.strokeStyle=ink;g.stroke();}}
  function poly(points,color){g.beginPath();points.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=ink;g.stroke();}
  oval(30,50,18,2,'#50405b22',false);
  if(kind==='bug'){oval(13,35,8,6,'#d8efea');oval(47,35,8,6,'#d8efea');}
  if(['cat','fox','otter','tanuki','kirin'].includes(kind))oval(44,39,8,5,coat);
  if(kind==='bird')poly([[36,43],[47,35],[49,25],[52,30],[54,20],[56,32],[50,43],[39,46]],'#f9c365');
  oval(30,39,13,11,coat);oval(30,40,7,7,cream,false);oval(21,47,5,3,coat);oval(39,47,5,3,coat);
  oval(17,38,4,5,coat);oval(43,38,4,5,coat);
  for(const x of [18,42]){
    if(kind==='rabbit'){oval(x,12,4,10,coat);oval(x,11,1.8,6,'#df98aa',false);}
    else if(['cat','fox','kirin','tanuki'].includes(kind)){poly([[x-6,22],[x-3,6],[x+7,19]],coat);poly([[x-3,17],[x-2,11],[x+2,16]],'#e3a3a8');}
    else if(kind!=='bird')oval(x,16,6,6,kind==='panda'?ink:coat);
  }
  oval(30,26,20,15,coat);oval(30,30,15,10,cream,false);
  if(kind==='sheep')for(const [x,y] of [[15,19],[20,15],[26,13],[32,14],[38,15],[43,19]])oval(x,y,5,4,'#fff9e9',false);
  for(const x of [23,36]){
    if(['panda','tanuki'].includes(kind))oval(x,27,5,4,'#897680',false);
    oval(x,27,1.9,2.6,ink,false);oval(x-.5,26,.7,.7,'white',false);
    oval(x+(x<30?-4:4),32,2.2,1.1,'#e89ca9',false);
  }
  if(kind==='bird')poly([[27,30],[33,30],[30,34]],'#f0aa52');
  else{g.beginPath();g.moveTo(27,31);g.quadraticCurveTo(30,35,33,31);g.strokeStyle=ink;g.stroke();}
  if(kind==='kirin')poly([[26,16],[30,2],[33,15]],'#edcd87');
  g.font='11px "Segoe UI Emoji",sans-serif';g.fillText(charm,35,19);
  const image=c.toDataURL();buddyArt.set(i,image);return image;
}
function buddyIcon(i){return '<img class="chibiArt" src="'+buddyImage(i)+'" alt="'+CHIBIS[i][0]+'">';}
function equippedIndex(){return printCatalog.findIndex(p=>p.word===state.buddy);}
function showBuddy(message=''){
  const i=equippedIndex();
  for(const el of document.querySelectorAll('[data-buddy-slot]')){
    el.hidden=i<0;
    if(i<0){el.replaceChildren();continue;}
    el.innerHTML=buddyIcon(i)+'<span><strong>'+CHIBIS[i][0]+'</strong><small>'+(message||'Studying with you')+'</small></span>';
    if(message&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.querySelector('img').animate([{transform:'translateY(0)'},{transform:'translateY(-5px)'},{transform:'translateY(0)'}],{duration:360});
  }
}
function equipBuddy(word){
  if(!printCatalog.some(p=>p.word===word)||!chest.copies[word])return;
  state.buddy=state.buddy===word?null:word;save();paintShop();showBuddy();
}
