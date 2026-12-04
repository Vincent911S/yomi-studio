const hasHan=s=>/\p{Script=Han}/u.test(s);
const hira=s=>s.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const lyricsText=r=>r.plainLyrics?.trim()||r.syncedLyrics?.replace(/\[\d+:\d+(?:\.\d+)?\]/g,'').trim()||'';
const normalizeTitle=s=>s.normalize('NFKC').trim().toLowerCase();
function timedLyrics(source){
  const cues=[];
  const offset=Number(source?.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1]||0);
  for(const row of (source||'').split(/\r?\n/)){
    const times=[...row.matchAll(/\[(\d+):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text=row.replace(/\[[^\]]*\]/g,'').trim();
    for(const [,m,s,f=''] of times)cues.push({ms:Math.max(0,(Number(m)*60+Number(s))*1000+Number(f.padEnd(3,'0'))-offset),text});
  }
  return cues.sort((a,b)=>a.ms-b.ms);
}
function lineAt(times,ms){
  let low=0,high=times.length;
  while(low<high){const mid=(low+high)>>1;if(times[mid]<=ms)low=mid+1;else high=mid;}
  return low-1;
}
let spotifyApi,stopFollowing=()=>{};
function spotifyControllerAPI(){
  if(!spotifyApi)spotifyApi=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const timer=setTimeout(()=>reject(Error('Player unavailable')),15000);
    window.onSpotifyIframeApiReady=api=>{clearTimeout(timer);resolve(api);};
    script.onerror=()=>{clearTimeout(timer);reject(Error('Player unavailable'));};
    script.src='https://open.spotify.com/embed/iframe-api/v1';document.head.append(script);
  }).catch(e=>{spotifyApi=null;throw e;});
  return spotifyApi;
}
function bindFollow(song){
  stopFollowing();
  const panel=$('#lyricRows'),note=$('#syncNote'),mount=$('#spotifyMount'),times=song.times||[];
  let index=-1,at=0,observed=0,running=false,controller,tick,disposed=false,manual=false,lastNode;
  const highlight=i=>{
    const node=panel.querySelector('[data-line="'+i+'"]');
    if(index===i&&node===lastNode)return;
    lastNode?.removeAttribute('aria-current');lastNode=node;index=i;
    if(node){
      node.setAttribute('aria-current','true');
      if($('#followLines')?.checked&&!$('#lesson').open)panel.scrollTop+=node.getBoundingClientRect().top-panel.getBoundingClientRect().top-panel.clientHeight*.38;
    }
  };
  const paint=()=>{if(!panel.isConnected){stop();return;}if(times.length&&!manual)highlight(lineAt(times,at+(running?performance.now()-observed:0)));};
  function stop(){if(disposed)return;disposed=true;clearInterval(tick);controller?.destroy?.();}
  stopFollowing=stop;
  for(const [selector,delta] of [['#previousLyric',-1],['#nextLyric',1]]){
    $(selector).onclick=()=>{manual=true;highlight(Math.max(0,Math.min(song.lines.split('\n').length-1,index+delta)));note.textContent='Manual line selection';};
  }
  $('#resumeLyrics').onclick=()=>{manual=false;paint();note.textContent='Following Spotify playback';};
  if(!mount)return;
  spotifyControllerAPI().then(api=>{
    if(disposed||!panel.isConnected)return;
    api.createController(mount,{uri:'spotify:track:'+song.track,width:'100%',height:152},c=>{
      if(disposed||!panel.isConnected){c.destroy?.();return;}controller=c;
      c.addListener('playback_update',({data})=>{
        if(!Number.isFinite(data.position)||disposed)return;
        at=data.position;observed=performance.now();running=!data.isPaused&&!data.isBuffering;
        if(times.length&&!manual)note.textContent=data.isPaused?'Paused · line position saved':'Following Spotify playback';
        paint();
      });
      tick=setInterval(paint,180);
    });
  }).catch(()=>{if(panel.isConnected){
    mount.innerHTML='<iframe title="Spotify track player" allow="encrypted-media" src="https://open.spotify.com/embed/track/'+song.track+'"></iframe>';
    note.textContent='Playback sync unavailable · use the line controls.';
  }});
}
let tokenizerReady;
function loadJapaneseTokenizer(){
  if(!tokenizerReady)tokenizerReady=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Reading dictionary timed out.')),45000);
    const finish=(err,result)=>{clearTimeout(timeout);if(err)reject(err);else resolve(result);};
    const build=()=>{try{window.kuromoji.builder({dicPath:'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/'}).build(finish);}catch(e){finish(e);}};
    if(window.kuromoji){build();return;}
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/build/kuromoji.js';
    script.onload=build;script.onerror=()=>finish(Error('Dictionary unavailable.'));document.head.append(script);
  }).catch(e=>{tokenizerReady=null;throw e;});
  return tokenizerReady;
}
const lyricExpressions=[
  ['予想通り','よそうどおり','just as expected'],['予想どおり','よそうどおり','just as expected'],
  ['予想の通り','よそうのとおり','as expected'],['予想した通り','よそうしたとおり','just as predicted'],
  ['いつも通り','いつもどおり','as usual'],['いつもどおり','いつもどおり','as usual'],
  ['予定通り','よていどおり','as planned'],['計画通り','けいかくどおり','according to plan'],
  ['時間通り','じかんどおり','on time'],['約束通り','やくそくどおり','as promised'],
  ['期待通り','きたいどおり','as hoped or expected'],['思い通り','おもいどおり','the way one wants'],
  ['言った通り','いったとおり','just as someone said'],['その通り','そのとおり','exactly right; just so'],
  ['通り過ぎる','とおりすぎる','to pass by'],['通りすがり','とおりすがり','passing by'],
  ['この通りを歩く','このとおりをあるく','to walk down this street'],
  ['気がする','きがする','to have the feeling that…'],['気にする','きにする','to mind; to worry about'],
  ['気が付く','きがつく','to notice; to realize'],['目が覚める','めがさめる','to wake up'],
  ['手を振る','てをふる','to wave'],['胸が痛い','むねがいたい','my chest or heart aches']
].map(([word,reading,meaning])=>({word,reading,meaning}));
function lineTokens(song,line,tokenizer,dict){
  const words=tokenizer?tokenizer.tokenize(line):[...new Intl.Segmenter('ja',{granularity:'word'}).segment(line)].map(p=>({surface_form:p.segment}));
  const phrases=[...song.terms.map(w=>({...w,source:'Your song note'})),...lyricExpressions.map(w=>({...w,source:'Phrase meaning'}))].sort((a,b)=>b.word.length-a.word.length);
  const result=[];
  for(let i=0;i<words.length;i++){
    const t=words[i];
    // Only join complete, adjacent tokens. A substring inside a different word
    // (or across punctuation) is insufficient evidence for a phrase reading.
    let joined=false;
    for(const phrase of phrases){
      if(!phrase.word.startsWith(t.surface_form))continue;
      let surface=t.surface_form,end=i;
      while(surface.length<phrase.word.length&&end+1<words.length)surface+=words[++end].surface_form;
      if(surface!==phrase.word)continue;
      if(surface==='その通り'&&['を','で','に','沿い'].includes(words[end+1]?.surface_form))continue;
      result.push({...phrase,latin:songRomaji(phrase.reading)});i=end;joined=true;break;
    }
    if(joined)continue;
    const word=t.surface_form,known=dict.get(word),custom=song.terms.find(w=>w.word===word);
    const reading=hira(custom?.reading||t.reading||known?.reading||(!hasHan(word)?word:''));
    const spoken=t.pos==='助詞'?({'は':'わ','へ':'え','を':'お'}[word]||reading):reading;
    const latin=custom?songRomaji(reading):songRomaji(spoken||'…');
    const entry=known||dict.get(t.basic_form);
    const compatible=entry&&(!t.reading||word!==entry.word||hira(t.reading)===entry.reading);
    const suffix=word==='通り'&&reading==='どおり'&&t.pos_detail_1==='接尾';
    result.push({word,reading,latin,meaning:suffix?'in accordance with; as…':compatible?entry.meaning:'',source:suffix?'Suffix meaning':'Dictionary gloss'});
  }
  return result;
}
function renderLyricRows(song,tokenizer){
  const host=$('#lyricRows');if(!host)return;
  const dict=lyricDictionary(song),tokens=[],esc=safeSongText;
  const lines=song.lines.split(/\r?\n/);
  const manual=(song.guide||'').split(/\s*\/\s*|\r?\n/);
  host.innerHTML=lines.map((line,n)=>{
    if(!line.trim())return `<div class="songLine rest" data-line="${n}" aria-label="Instrumental break">♪</div>`;
    const parts=lineTokens(song,line,tokenizer,dict);
    const japanese=parts.map(p=>[...p.word].map(c=>{
      if(!hasHan(c))return esc(c);
      const id=tokens.push({...p,char:c,line})-1;
      return `<button class="lyricChar" data-char="${id}" aria-label="Study ${esc(c)}">${esc(c)}</button>`;
    }).join('')).join('');
    const romaji=manual.length===lines.length&&manual[n]?manual[n]:parts.map(p=>p.latin).join(' ').replace(/\s+/g,' ').trim();
    return `<div class="songLine" data-line="${n}"><div lang="ja">${japanese}</div><small lang="ja-Latn">${esc(romaji)}</small>${englishRow(line)}</div>`;
  }).join('');
  host.onclick=e=>{const b=e.target.closest('[data-char]');if(b)openCharacter(song,tokens[Number(b.dataset.char)]);};
}
function openCharacter(song,token){
  const esc=safeSongText,list=state.lyricPicks||[],same=p=>p.song===song.id&&p.char===token.char&&p.word===token.word&&p.reading===token.reading;
  const already=list.some(same);
  $('#practice').innerHTML=`<div class="panelTitle"><span class="eyebrow">KANJI FROM A SONG</span><button class="link" data-close>Close</button></div><div class="question jp">${esc(token.char)}</div><h3>${esc(token.word)}</h3>
    <p>${token.reading?esc(token.reading)+' · '+esc(songRomaji(token.reading)):'Word reading unavailable'}</p><small>${esc(token.source||'Dictionary gloss')}</small><p>${esc(token.meaning||'Contextual meaning unavailable')}</p><div class="example" lang="ja">${esc(token.line)}</div><small lang="en">${esc(englishCache(token.line))}</small><details><summary>General kanji meanings and readings</summary><p id="charDetail" class="detail" aria-live="polite">Loading character entry…</p></details><button id="keepChar" class="btn" ${already?'disabled':''}>${already?'Saved to this song':'Save for review'}</button>`;
  $('#lesson').showModal();
  $('#keepChar').onclick=e=>{state.lyricPicks=[...(state.lyricPicks||[]).filter(p=>!same(p)),{...token,song:song.id}];save();e.target.disabled=true;e.target.textContent='Saved to this song';drawSavedPicks(song);};
  const info=$('#charDetail');
  fetch('https://kanjiapi.dev/v1/kanji/'+encodeURIComponent(token.char),{signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():null).then(data=>{
    info.textContent=data?[data.meanings?.slice(0,5).join(', '),[...(data.kun_readings||[]),...(data.on_readings||[])].slice(0,8).join(' · ')].filter(Boolean).join(' — '):'Character entry unavailable.';
  }).catch(()=>{info.textContent='Character entry unavailable.';});
}
function drawSavedPicks(song){
  const el=$('#savedLyricPicks');if(!el)return;const picks=(state.lyricPicks||[]).filter(p=>p.song===song.id);
  let changed=false;
  for(const p of picks){
    if(!p.line||p.source==='Your song note')continue;
    const matches=lineTokens(song,p.line,null,lyricDictionary(song)).filter(t=>t.word.includes(p.char));
    if(matches.length===1&&matches[0].source!=='Dictionary gloss'&&(matches[0].word!==p.word||matches[0].meaning!==p.meaning)){
      Object.assign(p,matches[0]);changed=true;
    }
  }
  if(changed)save();
  el.replaceChildren();
  if(!picks.length)return;
  const h=document.createElement('h3');h.textContent='Saved kanji';el.append(h);
  for(const p of picks){const b=document.createElement('button');b.className='outline';b.textContent=p.char;b.onclick=()=>openCharacter(song,p);el.append(b);}
  const review=document.createElement('button');review.className='btn';review.textContent='Quiz saved readings';review.disabled=!picks.some(p=>p.reading);
  review.onclick=()=>startSongPractice('quiz',Array.from(new Map(picks.filter(p=>p.reading).map(p=>[p.word,p])).values()));el.append(review);
}
async function lookupLyrics(title){
  const url=new URL('https://lrclib.net/api/search');url.searchParams.set('track_name',title);
  const r=await fetch(url,{headers:{'Lrclib-Client':'Yomi Studio (https://github.com/Vincent911S/yomi-studio)'},signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error(r.status===429?'Lyrics service is busy. Try again later.':'Lyrics service unavailable. Try again or enter an excerpt.');
  return (await r.json()).filter(row=>!row.instrumental&&lyricsText(row));
}
function bindLyricImport(){
  const input=$('#trackImport'),result=$('#importResult'),backup=$('#titleLookup');let version=0;
  async function run(manualTitle){
    const request=++version,id=spotifyTrack(input.value);
    result.replaceChildren();backup.hidden=true;
    if(!id){result.textContent=input.value?'Use a full Spotify track URL or spotify:track URI.':'';return;}
    const cached=(state.songs||[]).find(s=>s.track===id&&s.lyricsSource==='LRCLIB');
    if(cached){songId=cached.id;showSongs();return;}
    result.textContent='Looking up the track and its lyrics…';
    try{
      let title=manualTitle;
      if(!title){
        const url=new URL('https://open.spotify.com/oembed');url.searchParams.set('url','https://open.spotify.com/track/'+id);
        const meta=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!meta.ok)throw Error('Spotify track details unavailable.');
        title=(await meta.json()).title;if(!title)throw Error('Track title unavailable.');
      }
      const rows=await lookupLyrics(title);
      if(request!==version||!result.isConnected)return;
      if(!rows.length)throw Error('No lyrics found. Try the Japanese title or add an excerpt manually.');
      const exact=rows.filter(r=>normalizeTitle(r.trackName)===normalizeTitle(title));
      const options=exact.length?exact:rows;
      const attach=row=>{
        if(request!==version||!result.isConnected)return;
        const existing=(state.songs||[]).find(s=>s.track===id);
        const cues=timedLyrics(row.syncedLyrics);
        const song={id:existing?.id||crypto.randomUUID(),terms:existing?.terms||[],guide:'',title:row.trackName+' · '+row.artistName,track:id,lines:cues.length?cues.map(c=>c.text).join('\n'):lyricsText(row),times:cues.map(c=>c.ms),lyricsSource:'LRCLIB'};
        state.songs=[...(state.songs||[]).filter(s=>s.id!==song.id),song];songId=song.id;save();showSongs();
      };
      if(exact.length===1){attach(exact[0]);return;}
      result.textContent='Choose the recording that matches your track.';
      for(const row of options){const b=document.createElement('button');b.className='outline';b.textContent=[row.artistName,row.trackName,row.albumName].filter(Boolean).join(' · ');b.onclick=()=>attach(row);result.append(b);}
    }catch(e){if(request===version&&result.isConnected){result.textContent=e.message;backup.hidden=false;}}
  }
  input.oninput=()=>run();
  backup.onsubmit=e=>{e.preventDefault();run(backup.elements.title.value.trim());};
}
function attachLyricReader(song){
  drawSavedPicks(song);renderLyricRows(song,null);bindLyricImport();bindFollow(song);bindEnglish(song);
  const hint=$('#readingStatus');
  loadJapaneseTokenizer().then(t=>{
    if(!hint.isConnected)return;renderLyricRows(song,t);hint.textContent='Tap a kanji to see its reading in this word.';
  }).catch(()=>{if(hint.isConnected)hint.textContent='Using built-in readings. An ellipsis marks a word with an unavailable reading.';});
}
