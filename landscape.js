function landscape(canvas){
 const c=canvas.getContext('2d'),w=860,h=432;canvas.width=w;canvas.height=h;c.scale(1,1);
 let seed=91;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 function shape(points,color){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill()}
 c.fillStyle='#b85442';c.beginPath();c.arc(580,105,64,0,7);c.fill();
 function ridge(points,col){shape([...points,[900,450],[-10,450]],col)}
 ridge([[50,312],[175,262],[212,267],[312,207],[355,222],[437,171],[515,208],[643,164],[730,190],[860,143]],'#b8baab');
 let fuji=[[95,330],[217,278],[299,234],[361,178],[422,103],[441,91],[459,95],[478,88],[501,106],[547,167],[596,206],[692,260],[819,291],[890,322]];
 ridge(fuji,'#596777');shape([[361,178],[422,103],[441,91],[459,95],[478,88],[501,106],[547,167],[505,136],[523,170],[479,124],[481,147],[462,117],[430,153],[438,125],[395,165],[406,140]],'#ebe7d8');
 for(let i=0;i<140;i++){let x=420+rand()*79,y=110+rand()*40;let d=(x-458)*2.7+rand()*62-31;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+d*.45,y+56,x+d*1.7,y+103+rand()*24);c.strokeStyle='rgba(224,225,207,.16)';c.lineWidth=rand()*1.6+.4;c.stroke()}
 function hill(base,amp,shift,col){let p=[];for(let x=-8;x<=872;x+=4){let y=base+amp*Math.sin(x/130+shift)+8*Math.sin(x/41+shift)+3*Math.sin(x/19);p.push([x,y])}ridge(p,col);return p}
 hill(271,31,1.5,'#929b91');hill(296,32,.1,'#6a7b79');let near=hill(345,32,3,'#424f5b');
 function pine(x,y,s){c.strokeStyle='#354353';c.lineWidth=s*1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-30*s);c.stroke();for(let k=0;k<4;k++){let top=y-(33-k*5)*s;shape([[x,top],[x-(2.6+k*1.4)*s,top+(7+k)*s],[x+.8*s,top+(5+k)*s],[x+(3+k*1.2)*s,top+(7+k)*s]],'#354353')}}
 near.forEach(([x,y])=>{if(x>440&&rand()>.28)pine(x,y+2,.35+rand()*.65+(x-440)/720)});
 hill(407,33,2.5,'#303d4d');for(let i=0;i<16000;i++){c.fillStyle=rand()>.5?'rgba(255,245,211,.16)':'rgba(37,40,37,.10)';c.fillRect(rand()*w,rand()*h,rand()*2+.6,1)}
 let fade=c.createLinearGradient(0,0,180,0);fade.addColorStop(0,'#f1ecdc');fade.addColorStop(1,'rgba(241,236,220,0)');c.fillStyle=fade;c.fillRect(0,0,180,h);
 c.fillStyle='#a54c3c';c.fillRect(791,30,34,57);c.strokeStyle='#f2ddc3';c.lineWidth=1;c.strokeRect(794,33,28,51);c.font='21px serif';c.fillStyle='#f2ddc3';c.fillText('富',797,54);c.fillText('士',797,77)
}
