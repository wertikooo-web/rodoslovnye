// Local-only audio adapter. Worker and model files are separate GPL-3.0 TinyASR components.
const root=new URL('../vendor/tinyasr/',import.meta.url);
const models={ru:'en-ru-uk.tzf',ro:'ro-sq.tzf',en:'en-ru-uk.tzf',uk:'en-ru-uk.tzf'};
const assets=new Map();
async function asset(name){
 if(!assets.has(name))assets.set(name,(async()=>{const r=await fetch(new URL(name,root),{credentials:'omit'});if(!r.ok)throw Error('Не удалось загрузить компонент TinyASR ('+r.status+')');let b=await r.arrayBuffer();const h=new Uint8Array(b,0,Math.min(2,b.byteLength));if(h[0]===31&&h[1]===139)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return b})().catch(e=>{assets.delete(name);throw e}));
 return (await assets.get(name)).slice(0);
}
export function joinWords(words){return words.map((w,i)=>w.text==='\n'||w.text==='\n\n'?w.text:(i&&!w.join?' ':'')+w.text).join('').trim()}
export async function transcribeLocalAudio(blob,{language='ru',onProgress=()=>{},signal}={}){
 if(!models[language])throw Error('Выберите поддерживаемый язык записи');
 if(signal?.aborted)throw Error('Распознавание отменено');
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
 if(!Audio||!Offline||!globalThis.Worker||!globalThis.WebAssembly||!globalThis.DecompressionStream)throw Error('Локальное распознавание требует современный браузер Chrome, Edge или Safari.');
 let decoded;const ctx=new Audio();try{decoded=await ctx.decodeAudioData(await blob.arrayBuffer())}finally{await ctx.close()}
 if(!decoded.duration||decoded.duration>1800)throw Error('Запись должна длиться не более 30 минут. Разделите длинную запись.');
 const off=new Offline(1,Math.ceil(decoded.duration*16000),16000),src=off.createBufferSource();src.buffer=decoded;src.connect(off.destination);src.start();
 const pcm=(await off.startRendering()).getChannelData(0).slice();
 onProgress('Загружаю локальную модель TinyASR, примерно 32–36 МБ при первом запуске…');
 const file=models[language];
 const [standard,vad,para,buf]=await Promise.all([asset('tinyasr.wasm'),asset('models/silero_vad.onnx.gz'),asset('models/tinypar.tpar.gz').catch(()=>null),asset('models/'+file+'.gz')]);
 if(signal?.aborted)throw Error('Распознавание отменено');
 const wasm=standard;
 const worker=new Worker(new URL('worker.js',root));
 return new Promise((resolve,reject)=>{
  let ended=false;const words=[];let timer;
  function finish(error,value){if(ended)return;ended=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();error?reject(error):resolve(value)}
  const abort=()=>finish(Error('Распознавание отменено'));
  function timeout(){clearTimeout(timer);timer=setTimeout(()=>finish(Error('TinyASR не ответил вовремя. Попробуйте ещё раз.')),120000)}
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return}timeout();
  worker.onerror=e=>finish(Error(e.message||'Ошибка локального распознавания'));
  worker.onmessage=({data:m})=>{
   timeout();
   if(m.type==='error')return finish(Error(m.text||'Ошибка TinyASR'));
   if(m.type==='ready')worker.postMessage({type:'model',file,buf},[buf]);
   else if(m.type==='loaded'){onProgress('Распознаю запись на этом устройстве…');worker.postMessage({type:'file',file,lang:language,x:pcm},[pcm.buffer])}
   else if(m.type==='events')for(const e of m.ev||[]){if(e.type==='commit')words.push(...e.words);else if(e.type==='replace')words.splice(0,words.length,...e.words)}
   else if(m.type==='progress')onProgress('Локальная расшифровка: '+Math.round(m.done*100)+'%');
   else if(m.type==='filedone'){const text=joinWords(words);finish(text?null:Error('Речь не распознана. Проверьте микрофон и язык.'),text)}
  };
  worker.postMessage({type:'init',wasm,vad,para,threads:1},[wasm,vad,...(para?[para]:[])]);
 });
}
