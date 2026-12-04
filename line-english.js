const starterEnglish=new Map([['桜 さくら','Cherry blossoms, cherry blossoms.'],['弥生の空は','The sky in the third lunar month…']]);
let englishJob=0;
function englishCache(line){
  if(starterEnglish.has(line))return starterEnglish.get(line);
  try{return localStorage.getItem('yomi-english-v1:'+line)||'';}catch{return '';}
}
function englishRow(line){
  const value=englishCache(line);
  return '<small class="englishLine" lang="en">'+safeSongText(value)+'</small>';
}
async function onlineEnglish(line){
  if(new TextEncoder().encode(line).length>500)throw Error('This line exceeds the online translator’s length limit.');
  const url=new URL('https://api.mymemory.translated.net/get');
  url.searchParams.set('q',line);url.searchParams.set('langpair','ja|en');
  const res=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('The online translator is unavailable.');
  const data=await res.json();
  if(Number(data.responseStatus)!==200||data.quotaFinished||!data.responseData?.translatedText)throw Error('The online translator is unavailable or has reached its quota.');
  const decoder=document.createElement('textarea');decoder.innerHTML=data.responseData.translatedText;
  return decoder.value;
}
function bindEnglish(song){
  const job=++englishJob,host=$('#lyricRows'),controls=$('#englishControls');
  const lines=song.lines.split(/\r?\n/),unique=[...new Set(lines.filter(l=>l.trim()))];
  const english=new Map(unique.map(l=>[l,englishCache(l)]));
  function refresh(){
    host.querySelectorAll('.englishLine').forEach(el=>{el.textContent=english.get(lines[Number(el.parentNode.dataset.line)])||'';});
  }
  async function run(remote=false){
    controls.replaceChildren();let translator,failed='';
    const active=()=>job===englishJob&&host.isConnected;
    const missing=unique.filter(l=>!english.get(l));
    if(!missing.length){refresh();return;}
    try{
      if(!remote){
        if(!window.Translator)throw Error('On-device translation is unavailable.');
        translator=await window.Translator.create({sourceLanguage:'ja',targetLanguage:'en'});
      }
      controls.textContent='Translating lines into English…';
      for(const l of missing){
        if(!active())return;
        const value=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(l)?(remote?await onlineEnglish(l):await translator.translate(l)):l;
        english.set(l,value);try{localStorage.setItem('yomi-english-v1:'+l,value);}catch{}
        if(active())refresh();
      }
    }catch(e){failed=e.message;}finally{translator?.destroy();if(active()){controls.replaceChildren();if(failed&&!remote&&song.lyricsSource==='LRCLIB'){void run(true);}else if(failed)buttons(failed);else controls.textContent='English · machine translation';}}
  }
  function buttons(message){
    controls.textContent=message+' ';
    if(window.Translator){const b=document.createElement('button');b.className='link';b.textContent='Translate on device';b.onclick=()=>run();controls.append(b);}
    const web=document.createElement('button');web.className='link';web.textContent='Translate lines with MyMemory';web.onclick=()=>run(true);controls.append(web);
  }
  if(unique.every(l=>english.get(l))){refresh();return;}
  if(window.Translator)run();
  else if(song.lyricsSource==='LRCLIB')run(true);
  else buttons('English translation');
}
