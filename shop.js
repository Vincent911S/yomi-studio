const PACKS = [
  {name:'Festival pack',price:30,size:3,odds:[65,25,9,1],mark:'祭'},
  {name:'Moonlight pack',price:75,size:5,odds:[40,38,18,4],mark:'月'}
];
const RARITIES=['Common','Uncommon','Rare','Legendary'];
const PRINTS=[
  [['雨','あめ','Rain'],['山','やま','Mountain'],['川','かわ','River'],['花','はな','Flower'],['雲','くも','Cloud']],
  [['桜','さくら','Cherry blossom'],['竹','たけ','Bamboo'],['蛍','ほたる','Firefly'],['椿','つばき','Camellia']],
  [['満月','まんげつ','Full moon'],['紅葉','もみじ','Maple leaves'],['流星','りゅうせい','Shooting star']],
  [['鳳凰','ほうおう','Phoenix'],['麒麟','きりん','Kirin']]
];
const printCatalog=PRINTS.flatMap((group,tier)=>group.map(([word,kana,name])=>({word,kana,name,tier})));
let chest={spent:0,copies:{},latest:[]},chestDB=null,shopBusy=false,shopMessage='';
function rollPack(pack,random=Math.random){
  return Array.from({length:pack.size},()=>{
    let roll=random()*100,tier=0;
    while(tier<3 && roll>=pack.odds[tier]){roll-=pack.odds[tier];tier++;}
    return PRINTS[tier][Math.floor(random()*PRINTS[tier].length)][0];
  });
}
function packContents(wallet,pack,earned,draws){
  if(earned-wallet.spent<pack.price)throw Error('Earn a little more XP to open this pack.');
  const copies={...wallet.copies};
  for(const word of draws)copies[word]=(copies[word]||0)+1;
  return {spent:wallet.spent+pack.price,copies,latest:draws};
}
async function openChest(){
  if(chestDB)return chestDB;
  chestDB=new Promise((resolve,reject)=>{
    const request=indexedDB.open('yomi-studio-collection',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('collection');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  return chestDB;
}
async function chestTransaction(pack){
  const db=await openChest();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('collection',pack?'readwrite':'readonly');
    const store=tx.objectStore('collection'),request=store.get('wallet');
    let updated,reason;
    request.onsuccess=()=>{
      updated=request.result||{spent:0,copies:{},latest:[]};
      if(!pack)return;
      try{
        const earned=JSON.parse(localStorage.getItem(storageKey))?.xp || 0;
        updated=packContents(updated,pack,earned,rollPack(pack));
        store.put(updated,'wallet');
      }catch(e){reason=e;tx.abort();}
    };
    tx.oncomplete=()=>resolve(updated);
    tx.onabort=()=>reject(reason||tx.error);
    tx.onerror=()=>reject(reason||tx.error);
  });
}
function collectible(p,quantity,reveal=false){
  const i=printCatalog.indexOf(p),equipped=state.buddy===p.word;
  return `<article class="print rarity${p.tier} ${quantity?'owned':'missing'}"><small>${RARITIES[p.tier]}</small><div class="buddyPortrait ${quantity?'':'silhouette'}">${buddyIcon(i)}</div><strong>${quantity?CHIBIS[i][0]:'Mystery companion'}</strong><span>${quantity?p.word+' · '+p.kana:'Uncollected'}</span>${quantity&&!reveal?`<small>×${quantity} owned</small><button class="outline" data-equip="${p.word}" aria-pressed="${equipped}">${equipped?'Unequip':'Equip'}</button>`:''}</article>`;
}
function paintShop(){
  const balance=Math.max(0,state.xp-chest.spent);
  $('#view').innerHTML=`<div class="deskTitle"><div><h1>Card shop</h1><p class="intro">Open packs with study XP. Equip a chibi to join your study sessions.</p></div><span class="xpBadge">✦ ${balance} XP available</span></div><div class="routeGrid">${PACKS.map((p,i)=>`<article class="panel pack pack${i}"><div class="eyebrow">${p.size} CARDS</div><div class="routeTitle"><span class="tile">${p.mark}</span><h2>${p.name}</h2></div><small>Chance per card</small><div class="odds">${p.odds.map((o,j)=>'<span>'+RARITIES[j]+' '+o+'%</span>').join('')}</div><button class="btn" data-pack="${i}" ${shopBusy||balance<p.price?'disabled':''}>Open for ${p.price} XP</button></article>`).join('')}</div><p role="status">${shopMessage}</p>${chest.latest.length?`<div class="sectionhead"><h2>Latest pulls</h2></div><div class="prints reveal">${chest.latest.map(w=>collectible(printCatalog.find(p=>p.word===w),1,true)).join('')}</div>`:''}<div class="sectionhead"><h2>Your companions</h2><small>${Object.keys(chest.copies).length} / ${printCatalog.length} collected</small></div><div class="prints">${printCatalog.map(p=>collectible(p,chest.copies[p.word]||0)).join('')}</div>`;
}
async function visitShop(pack){
  if(shopBusy)return;
  shopBusy=true;shopMessage='';paintShop();
  try{chest=await chestTransaction(pack);if(pack){shopMessage=pack.name+' opened.';if(!Object.hasOwn(state,'buddy')){state.buddy=chest.latest[0];save();showBuddy();}}}
  catch(e){shopMessage=e?.message?.startsWith('Earn a little')?e.message:'Collection storage is unavailable. No XP was spent.';}
  finally{shopBusy=false;if(page==='shop')paintShop();}
}
