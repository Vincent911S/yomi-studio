const $ = selector => document.querySelector(selector);
const levels = ['N5','N4','N3','N2','N1'];
const levelNames = ['Foundations','Everyday life','Independent reading','Advanced reading','Nuance & expression'];
const curriculum = [...N5, ...MIDDLE, ...ADVANCED];
const vocabulary = new Map([...WORDS,...FINANCE].map(word => [word.word, word]));
for (const word of curriculum) vocabulary.set(word.word, word);
const units = levels.map(level => {
  const groups = new Map();
  for (const word of curriculum.filter(w => w.level === level)) {
    if (!groups.has(word.topic)) groups.set(word.topic, []);
    groups.get(word.topic).push(word);
  }
  return [...groups].map(([name, words]) => ({name,words,level}));
});
const storageKey = 'yomi-studio-jlpt-v2';
const dayKey = (time = Date.now()) => new Date(time).toLocaleDateString('sv-SE');
function loadState() {
  let previous;
  try {
    const current = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (current?.version === 2) return current;
    previous = JSON.parse(localStorage.getItem('yomi-studio-v1'));
  } catch {}
  return {version:2,cards:previous?.cards || {},logs:previous?.logs || [],studied:{},cleared:{},xp:0,best:0,selected:0};
}
const state = loadState();
const card = w => state.cards[w.word] || {rank:0,tries:0,due:0};
const mastered = w => card(w).rank >= 2;
const passed = w => Boolean(state.cleared[w.word] || card(w).rank > 0);
const complete = u => u.words.every(passed);
function openLevel() {
  let i=0;
  while (i<4 && units[i].every(complete)) i++;
  return i;
}
let selected = Math.max(0,Math.min(state.selected || 0,openLevel()));
function activeUnit(i=selected) { return units[i].find(u => !complete(u)) || units[i].at(-1); }
let storeFailed=false;
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(state));}
  catch {storeFailed=true;}
}
const routes=THEMES.map(theme=>({...theme,units:theme.chapters.map(([name,keys])=>({name,words:keys.split(' ').map(key=>vocabulary.get(key)),level:theme.name}))}));
let route=routes.find(r=>r.name===state.route);
const currentUnits=()=>route?route.units:units[selected];
const currentUnit=()=>route?(route.units.find(u=>!complete(u))||route.units.at(-1)):activeUnit();
const pageNames={desk:'Study desk',paths:'Topic paths',songs:'Song study',shop:'Card shop',bank:'Word bank',progress:'Progress'};
const glyph={songs:'♫',desk:'▦',paths:'道',shop:'✦',bank:'本',progress:'◴'};
let page='desk',bankLevel=levels[selected],bankQuery='',session=null;
const dailyLogs=()=>state.logs.filter(l=>dayKey(l.t)===dayKey());
function streak() {
  const days=new Set(state.logs.map(l=>dayKey(l.t))),d=new Date();let n=0;
  if (!days.has(dayKey(d))) d.setDate(d.getDate()-1);
  while(days.has(dayKey(d))) {n++;d.setDate(d.getDate()-1);}
  return n;
}
function example(w) {
  return `<div class="example"><p lang="ja">${w.sentence}</p><small lang="ja">${w.kana}</small><span class="romaji" lang="ja-Latn">${w.romaji}</span><small>${w.english}</small></div>`;
}
function meter(value,total){return `<div class="meter"><b style="width:${Math.min(100,100*value/total)}%"></b></div>`;}
function metrics() {
  const logs=dailyLogs(),tested=state.logs.filter(l=>!l.mode || l.mode==='quiz');
  const accuracy=tested.length?Math.round(100*tested.filter(l=>l.ok).length/tested.length)+'%':'—';
  return `<div class="panel"><h2>Practice record</h2><div class="goal"><span>Today’s goal</span><strong>${logs.length} / 10 cards</strong></div>${meter(logs.length,10)}<div class="stats"><div><b>${streak()}</b><small>Day streak</small></div><div><b>${accuracy}</b><small>Quiz accuracy</small></div><div><b>${state.best}</b><small>Best combo</small></div></div></div>`;
}
function pathView() {
  return `<div class="sectionhead"><h2>Your JLPT path</h2><small>Vocabulary study bands</small></div><div class="jlpt-path">${levels.map((l,i)=>`<button class="path ${!route&&selected===i?'current':''}" data-level="${i}" ${i>openLevel()?'disabled':''}><span class="level-id">${l}</span><strong>${levelNames[i]}</strong><small>${i>openLevel()?'Locked':!route&&i===selected?'Studying':'Available'}</small></button>`).join('')}</div>`;
}
function readied(w){const r=card(w);return r.tries>0 && r.due<=Date.now();}
function unitList(){
  const active=currentUnit(),group=currentUnits();
  return `<div class="sectionhead"><h2>${route?route.name:levels[selected]} units</h2><small>${group.filter(complete).length} / ${group.length} cleared</small></div><div class="list">${group.map((u,i)=>{
    const cleared=complete(u),available=route||cleared||u===active;
    return `<div class="panel unit"><div class="unitNo">${cleared?'✓':String(i+1).padStart(2,'0')}</div><div><strong>${u.name}</strong><small>${u.words.filter(passed).length} / ${u.words.length} readings passed</small></div><div class="unitActions">${available?`<button class="link" data-mode="flash" data-unit="${i}">Flashcards</button><button class="link" data-mode="quiz" data-unit="${i}">Quiz</button><button class="link" data-mode="match" data-unit="${i}">Match</button>`:'<small>Locked</small>'}</div></div>`;
  }).join('')}</div>`;
}
function draw(){
  showBuddy();
  $('#crumb').textContent=pageNames[page];
  $('#nav').innerHTML=Object.keys(pageNames).map(k=>`<button class="${k===page?'active':''}" data-page="${k}"><span aria-hidden="true">${glyph[k]}</span>${pageNames[k]}</button>`).join('');
  if(page==='songs'){showSongs();return;}
  if(page==='shop'){paintShop();return;}
  const u=currentUnit();
  if(page==='paths'){
    $('#view').innerHTML='<h1>Topic paths</h1><p class="intro">Follow a subject across levels. Words you pass here also count toward your JLPT progress.</p><div class="routeGrid">'+routes.map((r,i)=>`<article class="panel"><div class="eyebrow">${r.units.length} UNITS</div><div class="routeTitle"><span class="tile jp">${r.mark}</span><h2>${r.name}</h2></div><p>${r.description}</p><div class="goal"><small>Readings passed</small><strong>${r.units.flatMap(u=>u.words).filter(passed).length} / ${r.units.flatMap(u=>u.words).length}</strong></div><button class="btn" data-route="${i}">Study this path</button></article>`).join('')+'</div>';
  }
  if(page==='desk'){
    const w=u.words.find(w=>!passed(w)) || u.words[0];
    $('#view').innerHTML=`<div class="deskTitle"><div><h1>Your study desk</h1><p class="intro">Welcome back, Vincent.</p></div><span class="xpBadge">✦ ${state.xp} XP</span></div><div class="hero"><canvas aria-label="Woodblock-style landscape of Mount Fuji"></canvas><div class="heroText"><div class="eyebrow">${u.level} · UNIT ${currentUnits().indexOf(u)+1}</div><h2>${u.name}</h2><p>Learn the readings with flashcards, then test yourself to clear this unit.</p><div class="actions"><button class="btn" data-mode="flash">Study flashcards</button><button class="outline" data-mode="quiz">Reading quiz</button></div><button class="link gameLink" data-mode="match">Play kana match</button></div></div><div class="cols"><div class="panel"><h2>Word in focus</h2><div class="wordRow"><span class="tile jp" lang="ja">${w.word}</span><div><strong lang="ja">${w.reading}</strong><small>${w.meaning}</small></div></div>${example(w)}</div>${metrics()}</div><button class="topicBanner" data-page="paths"><span><strong>Study by topic</strong><small>Business &amp; finance · Everyday conversation · Travel · Work</small></span><b>Explore paths</b></button>${pathView()}${unitList()}`;
    landscape($('canvas'));
  }
  if(page==='progress'){
    const known=[...vocabulary.values()].filter(mastered).length;
    $('#view').innerHTML=`<h1>Your progress</h1><p class="intro">${known} words mastered · ${state.xp} XP earned</p>${metrics()}${pathView()}${unitList()}<p class="detail dim">Pass each reading once to open the next unit. Two correct quiz readings on separate days mark a word as mastered. The levels are curated study bands and cover a selection of JLPT vocabulary.</p>`;
  }
  if(page==='bank'){
    $('#view').innerHTML=`<h1>Word bank</h1><p class="intro">Explore readings, romaji, and everyday examples by level.</p><div class="filters">${[...levels,'Previously studied'].map(l=>`<button data-filter="${l}" aria-pressed="${l===bankLevel}">${l}</button>`).join('')}</div><input class="search" aria-label="Search vocabulary" placeholder="Search by word, reading, or meaning"><div class="list" id="entries"></div>`;
    $('.search').value=bankQuery;
    $('.search').oninput=e=>{bankQuery=e.target.value;drawBank();};
    drawBank();
  }
  if(storeFailed) $('#view').insertAdjacentHTML('afterbegin','<p role="alert">Browser storage is unavailable. This visit’s progress is held in memory.</p>');
}
function drawBank(){
  const source=bankLevel==='Previously studied'?[...vocabulary.values()].filter(w=>card(w).tries||state.studied[w.word]||state.matches?.[w.word]):[...curriculum,...FINANCE].filter(w=>w.level===bankLevel);
  const query=bankQuery.trim().toLowerCase();
  $('#entries').innerHTML=source.filter(w=>[w.word,w.reading,w.meaning,w.romaji,w.topic].some(s=>s.toLowerCase().includes(query))).map(w=>`<article class="panel"><details><summary><b lang="ja">${w.word}</b> · ${w.meaning}<small>${w.level} · ${w.topic} · ${mastered(w)?'Mastered':passed(w)?'Passed':state.studied[w.word]||card(w).tries?'Learning':'New'}</small></summary><p class="detail" lang="ja">${w.reading}</p>${example(w)}</details></article>`).join('')||'<p>No matching words.</p>';
}
function sequence(unit,mode,mixed) {
  const now=Date.now(),earlier=route?route.units:units.slice(0,selected+1).flat(),position=earlier.indexOf(unit);
  const due=mixed?earlier.slice(0,position).flatMap(u=>u.words).filter(readied).sort((a,b)=>card(a).due-card(b).due).slice(0,1):[];
  function priority(w) {
    if(mode==='flash') {
      const entry=state.studied[w.word];
      if(entry?.again && entry.due<=now)return [0,entry.due];
      if(!entry)return [1,0];
      return [2,entry.due];
    }
    if(readied(w))return [0,card(w).due];
    if(!passed(w))return [1,card(w).tries?card(w).due:0];
    return [2,card(w).due];
  }
  const sorted=[...unit.words].sort((a,b)=>{const x=priority(a),y=priority(b);return x[0]-y[0]||x[1]-y[1];});
  return [...sorted.slice(0,4),...due,...sorted.slice(4)].slice(0,5);
}
function start(mode,unitIndex){
  const unit=unitIndex===undefined?currentUnit():currentUnits()[Number(unitIndex)];
  if(!unit || (!route&&!complete(unit)&&activeUnit()!==unit))return;
  session={mode,unit,cards:sequence(unit,mode,unitIndex===undefined),i:0,combo:0,right:0,xp:0,flipped:false,graded:false,newUnit:false};
  $('#lesson').showModal();
  if(mode==='match') startMatch(); else showQuestion();
}
function startMatch(){
  const s=session;
  const used=new Set();
  s.cards=s.cards.filter(w=>{if(used.has(w.reading))return false;used.add(w.reading);return true;});
  const readings=shuffle(s.cards.map((_,i)=>i));
  const tile=(i,side)=>`<button class="choice" lang="ja" data-pair="${i}" data-side="${side}" aria-pressed="false">${side==='word'?s.cards[i].word:s.cards[i].reading}</button>`;
  $('#practice').innerHTML=`<div class="panelTitle"><span class="eyebrow">KANA MATCH</span><button class="link" data-close>Close</button></div><h2 class="detail">Match the readings</h2><p class="intro">Pick a word and its kana partner.</p><div class="matchBoard">${s.cards.map((_,i)=>tile(i,'word')+tile(readings[i],'kana')).join('')}</div><div class="matchNote" aria-live="polite" id="matchNote"></div>`;
}
function selectPair(b){
  const s=session,first=s.pick;
  if(first)first.setAttribute('aria-pressed','false');
  if(first===b){s.pick=null;return;}
  if(!first || first.dataset.side===b.dataset.side){s.pick=b;b.setAttribute('aria-pressed','true');return;}
  s.pick=null;
  if(first.dataset.pair!==b.dataset.pair){$('#matchNote').textContent='Try a different pair.';return;}
  for(const t of [first,b]){t.classList.add('correct');t.disabled=true;}
  const w=s.cards[Number(b.dataset.pair)];
  state.matches ||= {};
  const xp=state.matches[w.word]===dayKey()?0:3;
  state.matches[w.word]=dayKey();
  state.logs.push({t:Date.now(),ok:true,mode:'match'});
  state.xp+=xp;s.xp+=xp;s.right++;save();draw();
  $('#matchNote').innerHTML=`<b>${w.word} · ${w.reading}</b> · ${w.meaning} ${xp?'(+'+xp+' XP)':''}${example(w)}`;
  if(s.right===s.cards.length)$('#matchNote').insertAdjacentHTML('beforeend',`<p class="detail">Board cleared! ${s.xp} XP earned.</p><button class="btn" data-close>Back to desk</button>`);
}
function shuffle(array){
  for(let i=array.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[array[i],array[j]]=[array[j],array[i]];}
  return array;
}
const currentWord=()=>session.cards[session.i];
function showQuestion(){
  showBuddy();
  const s=session,w=currentWord(),flash=s.mode==='flash';
  s.graded=false;s.flipped=false;
  const readings=shuffle([...new Set(curriculum.filter(v=>v.level===w.level&&v.reading!==w.reading).map(v=>v.reading))]).slice(0,3);
  $('#practice').innerHTML=`<div class="panelTitle"><span class="eyebrow">${w.level} · ${flash?'FLASHCARDS':'READING QUIZ'}</span><button class="link" data-close>Close</button></div><div class="goal"><span>${w.topic}</span><strong>${s.i+1} / ${s.cards.length}</strong></div>${meter(s.i,s.cards.length)}<div id="face" class="studyFace"><small>${flash?'Say the reading aloud':'Choose the reading'}</small><div class="question jp" lang="ja">${w.word}</div><p lang="ja">${w.sentence}</p></div>${flash?'<button class="btn wide" data-flip>Flip card</button>':`<div class="choices">${shuffle([w.reading,...readings]).map(r=>`<button class="choice" data-answer="${r}" lang="ja">${r}</button>`).join('')}</div>`}<div id="feedback" aria-live="polite"></div>`;
}
function flip(){
  const s=session,w=currentWord();if(s.flipped||s.mode!=='flash')return;s.flipped=true;
  $('#face').classList.add('turned');
  $('#face').innerHTML=`<h2 lang="ja">${w.word} · ${w.reading}</h2><p class="detail">${w.meaning}</p>${example(w)}`;
  $('[data-flip]').remove();
  $('#feedback').innerHTML='<div class="actions"><button class="outline" data-rate="again">Study again</button><button class="btn" data-rate="got">Got it</button></div>';
}
function record(ok){
  const s=session,w=currentWord(),now=Date.now(),flash=s.mode==='flash';
  if(s.graded||(flash&&!s.flipped))return;
  s.graded=true;
  const before=complete(s.unit),beforeLevel=openLevel();
  let xp=0;
  if(flash){
    const old=state.studied[w.word];
    xp=old?.day===dayKey()?0:2;
    state.studied[w.word]={again:!ok,day:dayKey(),due:now+(ok?86400000:60000)};
  }else{
    const r=card(w);
    if(ok){if(r.lastCorrect!==dayKey()){r.rank=Math.min(5,r.rank+1);xp=10;}r.lastCorrect=dayKey();state.cleared[w.word]=true;}
    else{if(r.rank>0)state.cleared[w.word]=true;r.rank=0;r.lastCorrect=null;}
    r.tries++;r.due=now+(ok?[0,1,3,7,15,30][r.rank]*86400000:60000);state.cards[w.word]=r;
    s.combo=ok?s.combo+1:0;state.best=Math.max(state.best,s.combo);
    if(!s.lyric&&!before&&complete(s.unit)){s.newUnit=true;xp+=25;}
    if(openLevel()>beforeLevel){selected=openLevel();state.selected=selected;}
  }
  state.logs.push({t:now,ok,mode:s.mode});s.right+=Number(ok);state.xp+=xp;s.xp+=xp;save();if(!s.lyric)draw();showBuddy(ok?'Nice reading!':'Let’s try it again.');
  if(flash){advance();return;}
  document.querySelectorAll('[data-answer]').forEach(b=>{b.disabled=true;b.classList.toggle('correct',b.dataset.answer===w.reading);});
  $('#feedback').innerHTML=`<div class="result"><strong>${ok?'Correct!':'Reading: '+w.reading}</strong><span>${xp?'+'+xp+' XP':''} ${s.combo>=2?' · '+s.combo+' combo':''}</span></div><p class="detail"><b lang="ja">${w.word}（${w.reading}）</b> · ${w.meaning}</p>${example(w)}<button class="btn wide" data-next>${s.i===s.cards.length-1?'Finish quiz':'Next word'}</button>`;
  $('[data-next]').focus();
}
function advance(){
  const s=session;
  if(!s?.graded)return;
  if(++s.i<s.cards.length){showQuestion();return;}
  const flash=s.mode==='flash';
  $('#practice').innerHTML=`<div class="endStamp" aria-hidden="true">✦</div><div class="eyebrow">SESSION COMPLETE</div><h2 class="detail">${s.newUnit?'Unit cleared!':'おつかれさま！'}</h2><p>${flash?s.cards.length+' flashcards reviewed.':s.right+' of '+s.cards.length+' readings correct.'} You earned ${s.xp} XP.</p><div class="actions"><button class="btn" data-close>${s.lyric?'Back to song':'Back to desk'}</button>${flash?'<button class="outline" data-test-reviewed>Quiz these words</button>':''}</div>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset;
  if(d.page){page=d.page;draw();if(page==='shop')visitShop();window.scrollTo(0,0);}
  else if('addSong' in d)songEditor(false);
  else if('editSong' in d)songEditor(true);
  else if(d.songMode)startSongPractice(d.songMode);
  else if(d.equip)equipBuddy(d.equip);
  else if(d.pack!==undefined)visitShop(PACKS[Number(d.pack)]);
  else if(d.route!==undefined){route=routes[Number(d.route)];state.route=route.name;page='desk';save();draw();window.scrollTo(0,0);}
  else if(d.level!==undefined){route=undefined;state.route=null;selected=Number(d.level);state.selected=selected;bankLevel=levels[selected];save();draw();}
  else if(d.filter){bankLevel=d.filter;draw();}
  else if(d.mode)start(d.mode,d.unit);
  else if(d.pair!==undefined)selectPair(b);
  else if('close' in d)$('#lesson').close();
  else if('flip' in d)flip();
  else if(d.rate)record(d.rate==='got');
  else if(d.answer){const ok=d.answer===currentWord().reading;if(!ok)b.classList.add('wrong');record(ok);}
  else if('next' in d)advance();
  else if('testReviewed' in d){session={...session,mode:'quiz',i:0,combo:0,right:0,xp:0,newUnit:false};showQuestion();}
});
$('#date').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
draw();
