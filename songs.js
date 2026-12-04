// A track ID is the only user-supplied value sent to Spotify.
function spotifyTrack(value) {
  const raw=value.trim();
  const uri=/^spotify:track:([a-zA-Z0-9]{22})$/.exec(raw);
  if(uri)return uri[1];
  try {
    const url=new URL(raw);
    if(url.origin!=='https://open.spotify.com')return null;
    return /^\/(?:intl-[\w-]+\/)?track\/([a-zA-Z0-9]{22})\/?$/.exec(url.pathname)?.[1]||null;
  }catch{return null;}
}
const safeSongText=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const songTerms=[
  ['桜','さくら','cherry blossom','sakura'],['弥生','やよい','traditional name for the third lunar month','yayoi'],['空','そら','sky','sora'],
  ['君','きみ','you','kimi'],['僕','ぼく','I','boku'],['私','わたし','I','watashi'],['夢','ゆめ','dream','yume'],['恋','こい','romantic love','koi'],
  ['心','こころ','heart; mind','kokoro'],['涙','なみだ','tears','namida'],['声','こえ','voice','koe'],['夜','よる','night','yoru'],
  ['未来','みらい','future','mirai'],['記憶','きおく','memory','kioku'],['世界','せかい','world','sekai'],['季節','きせつ','season','kisetsu'],
  ['笑顔','えがお','smile','egao'],['言葉','ことば','words','kotoba'],['光','ひかり','light','hikari'],['星','ほし','star','hoshi'],
  ['雨','あめ','rain','ame'],['風','かぜ','wind','kaze'],['思い出','おもいで','memory; recollection','omoide'],['約束','やくそく','promise','yakusoku'],
  ['夜空','よぞら','night sky','yozora'],['気持ち','きもち','feeling','kimochi'],['二人','ふたり','two people','futari'],['永遠','えいえん','eternity','eien']
];
const starterSong={id:'sakura',title:'さくらさくら · Sakura Sakura',track:'6wZ69s8nOLJDQMjzmHFZI3',lines:'桜 さくら\n弥生の空は',guide:'Sakura sakura / Yayoi no sora wa',terms:[]};
let songId='sakura';
const songShelf=()=>[starterSong,...(state.songs||[])];
function songRomaji(kana){
  const table={};
  const rows=[
    ['あいうえお','a i u e o'],['かきくけこ','ka ki ku ke ko'],['さしすせそ','sa shi su se so'],['たちつてと','ta chi tsu te to'],
    ['なにぬねの','na ni nu ne no'],['はひふへほ','ha hi fu he ho'],['まみむめも','ma mi mu me mo'],['やゆよ','ya yu yo'],['らりるれろ','ra ri ru re ro'],
    ['わをん','wa o n'],['がぎぐげご','ga gi gu ge go'],['ざじずぜぞ','za ji zu ze zo'],['だぢづでど','da ji zu de do'],['ばびぶべぼ','ba bi bu be bo'],['ぱぴぷぺぽ','pa pi pu pe po'],['ぁぃぅぇぉ','a i u e o']
  ];
  for(const [letters,sounds] of rows)[...letters].forEach((c,i)=>table[c]=sounds.split(' ')[i]);
  const text=kana.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));let result='',double=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];if(c==='っ'){double=true;continue;}
    if(c==='ー'){result+=result.match(/[aeiou]$/)?.[0]||'';continue;}
    let sound=table[c]||c;
    if('ゃゅょ'.includes(text[i+1]||' ')&&sound.endsWith('i')){
      const vowel={ゃ:'a',ゅ:'u',ょ:'o'}[text[++i]];
      sound=sound.slice(0,-1)+(/^(shi|chi|ji)$/.test(sound)?'':'y')+vowel;
    }
    if(double){result+=sound.startsWith('ch')?'t':sound[0];double=false;}
    result+=sound;
  }return result;
}
const selectedSong=()=>songShelf().find(s=>s.id===songId)||starterSong;
function lyricDictionary(song){
  const dictionary=new Map([...vocabulary.values()].map(w=>[w.word,{word:w.word,reading:w.reading,meaning:w.meaning}]));
  for(const [word,reading,meaning,latin] of songTerms)dictionary.set(word,{word,reading,meaning,latin});
  for(const w of song.terms)dictionary.set(w.word,w);
  return dictionary;
}
function lyricParts(song){
  const dict=lyricDictionary(song),parts=[];
  const tokenizer=new Intl.Segmenter('ja',{granularity:'word'});
  for(const {segment} of tokenizer.segment(song.lines)){
    const entry=dict.get(segment);
    parts.push({text:segment,entry});
  }
  // Explicitly annotated words take priority over automatic segmentation.
  for(const w of [...song.terms].sort((a,b)=>b.word.length-a.word.length)){
    if(parts.some(p=>p.entry?.word===w.word))continue;
    if(song.lines.includes(w.word))parts.push({text:'',entry:w});
  }
  return parts;
}
function lyricWords(song){
  const dict=lyricDictionary(song),found=new Map();
  for(const line of song.lines.split(/\r?\n/)){
    for(const part of lineTokens(song,line,null,dict)){
      if(part.meaning&&part.reading)found.set(part.word,part);
    }
  }
  for(const term of song.terms)if(song.lines.includes(term.word))found.set(term.word,term);
  return [...found.values()];
}
function showSongs(){
  const song=selectedSong(),esc=safeSongText;
  const words=lyricWords(song),track=/^[a-zA-Z0-9]{22}$/.test(song.track)?song.track:'';
  $('#view').innerHTML=`<h1>Song study</h1><p class="intro">Listen for a line you recognize, then practice reading it.</p>
    <div class="panel songForm"><label>Import lyrics from Spotify<input id="trackImport" placeholder="Paste a Spotify track link"></label><div id="importResult" aria-live="polite"></div><form id="titleLookup" hidden><label>Search by song title<input name="title" required></label><button class="outline">Find lyrics</button></form></div>
    <div class="actions"><label>Song <select id="songPick">${songShelf().map(s=>`<option value="${esc(s.id)}" ${s.id===song.id?'selected':''}>${esc(s.title)}</option>`).join('')}</select></label><button class="btn" data-add-song>Add lyrics manually</button></div>
    <div class="panel songPanel"><div class="eyebrow">LISTEN & READ</div><h2>${esc(song.title)}</h2>
    ${track?`<div id="spotifyMount"></div><a class="link" target="_blank" rel="noopener noreferrer" href="https://open.spotify.com/track/${track}">Open track in Spotify</a>`:''}
    <p id="syncNote" aria-live="polite">${song.times?.length?'Timed lyrics · press play in Spotify':'Untimed lyrics · use the line controls'}</p>
    <div class="actions"><button id="previousLyric" class="outline">Previous line</button><button id="nextLyric" class="outline">Next line</button>${song.times?.length?'<button id="resumeLyrics" class="link">Resume sync</button>':'<button id="resumeLyrics" hidden></button>'}<label><input type="checkbox" id="followLines" checked> Auto-scroll</label></div>
    <div id="englishControls" class="englishControls" role="status"></div><div id="lyricRows" class="lyricReader"></div><small id="readingStatus">Loading Japanese readings…</small><div id="savedLyricPicks"></div>
    ${song.lyricsSource?'<small>Lyrics from LRCLIB</small>':''}
    ${song.id==='sakura'?'<small>Traditional song · opening excerpt, modern spelling. Recordings may use a different verse.</small>':''}</div>
    <div class="sectionhead"><h2>Words in this excerpt</h2><small>${words.length} words</small></div>
    <div class="list">${words.map(w=>`<div class="panel unit"><strong lang="ja">${esc(w.word)}</strong><span>${esc(w.reading)}${' · '+esc(w.latin||songRomaji(w.reading))}</span><small>${esc(w.meaning)}</small></div>`).join('')||'<p>Add a word and its reading below to start practicing this excerpt.</p>'}</div>
    <div class="actions"><button class="btn" data-song-mode="quiz" ${words.length?'':'disabled'}>Quiz these readings</button><button class="outline" data-song-mode="flash" ${words.length?'':'disabled'}>Study flashcards</button>${song.id!=='sakura'?'<button class="link" data-edit-song>Edit song or add a reading</button>':''}</div>`;
  attachLyricReader(song);
  $('#songPick').onchange=e=>{songId=e.target.value;showSongs();};
}
function songEditor(edit){
  const s=edit?selectedSong():{title:'',track:'',lines:'',guide:'',terms:[]},esc=safeSongText;
  $('#practice').innerHTML=`<div class="panelTitle"><h2>${edit?'Edit song':'Add a song'}</h2><button class="link" data-close>Close</button></div><form id="songForm" class="songForm">
  <label>Song title<input name="title" required maxlength="100" value="${esc(s.title)}"></label>
  <label>Spotify track link or URI<input name="track" placeholder="https://open.spotify.com/track/…" value="${s.track?'https://open.spotify.com/track/'+s.track:''}"></label>
  <label>Japanese excerpt<textarea name="lines" rows="3" required maxlength="65000" placeholder="Paste the lines you want to learn">${esc(s.lines)}</textarea></label>
  <label>Line romaji (optional)<input name="guide" maxlength="2000" value="${esc(s.guide)}"></label>
  <label>Extra readings (optional)<small>One per line: word | hiragana | meaning. Use this for a word we missed or a reading specific to this song.</small><textarea name="terms" rows="3" placeholder="景色 | けしき | scenery">${esc(s.terms.map(w=>[w.word,w.reading,w.meaning].join(' | ')).join('\n'))}</textarea></label>
  <small>Spotify supplies the player. Paste the excerpt yourself. Your songs are saved in this browser.</small><p id="songError" role="alert"></p><button class="btn">Save song</button></form>`;
  $('#lesson').showModal();
  $('#songForm').onsubmit=e=>{
    e.preventDefault();const fields=new FormData(e.target),val=k=>String(fields.get(k)||'').trim(),track=spotifyTrack(val('track')),lines=val('lines');
    const error=message=>{$('#songError').textContent=message;};
    if(!val('title')||!lines)return error('Enter a title and a Japanese excerpt.');
    if(val('track')&&!track)return error('Paste a Spotify track link or spotify:track URI. For a short link, open it and copy the full track URL.');
    const terms=[];
    for(const line of val('terms').split('\n').filter(l=>l.trim())){
      const fields=line.split('|').map(t=>t.trim());
      if(fields.length!==3||!lines.includes(fields[0])||! /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]+$/u.test(fields[0])||! /^[ぁ-ゖー]+$/.test(fields[1])||!fields[2])return error('Each extra reading needs a word from the excerpt, hiragana, and a meaning separated by |.');
      terms.push({word:fields[0],reading:fields[1],meaning:fields[2]});
    }
    const record={...(edit && lines===s.lines && track===(s.track||null)?{times:s.times,lyricsSource:s.lyricsSource}:{}),id:edit?s.id:crypto.randomUUID(),title:val('title'),track:track||'',lines,guide:val('guide'),terms};
    state.songs=[...(state.songs||[]).filter(old=>old.id!==record.id),record];songId=record.id;save();$('#lesson').close();showSongs();
  };
}
function startSongPractice(mode,selection){
  const song=selectedSong();
  const cards=(selection||lyricWords(song)).map(w=>{
    const line=song.lines.split('\n').find(l=>l.includes(w.word))||w.word;
    return {word:w.word,reading:w.reading,meaning:safeSongText(w.meaning),sentence:safeSongText(line),kana:w.reading,romaji:w.latin||songRomaji(w.reading),english:'',level:vocabulary.get(w.word)?.level||'N5',topic:'Song study'};
  }).sort((a,b)=>Number(passed(a))-Number(passed(b))||card(a).due-card(b).due);
  if(!cards.length)return;
  session={mode,lyric:true,unit:{words:cards},cards:cards.slice(0,5),i:0,combo:0,right:0,xp:0,newUnit:false};
  $('#lesson').showModal();showQuestion();
}
