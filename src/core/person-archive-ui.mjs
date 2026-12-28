import {ARCHIVE_BUCKET,MAX_FILE,MAX_NOTE,MAX_DRAFT_SOURCES,validateFile,archivePath,sourceTitle,knownText,manualDraft,baseline} from './person-archive.mjs';
import {transcribeLocalAudio} from './local-asr.mjs';
const el=(tag,txt,attrs={})=>{const node=document.createElement(tag);if(txt!=null)node.textContent=txt;for(const [k,v] of Object.entries(attrs)){if(k==='class')node.className=v;else node.setAttribute(k,v)}return node};
const field=(label,node)=>{const wrap=el('label',label);wrap.append(node);return wrap};
const button=(label,fn,primary=false)=>{const b=el('button',label,{type:'button',class:primary?'primary':''});b.onclick=fn;return b};
const err=e=>String(e?.message||e||'Неизвестная ошибка');
const ok=result=>{if(result.error)throw result.error;return result.data};
async function invoke(db,body){const r=await db.functions.invoke('person-archive-ai',{body});if(r.error){let msg;try{msg=(await r.error.context?.json())?.error}catch{}throw Error(msg||err(r.error))}if(r.data?.error)throw Error(r.data.error);return r.data}
export function mountPersonArchive({host,db,person,editable,onApplied}){
 const main=el('section',null,{class:'card person-archive'});host.append(main);
 main.append(el('h2','Пополнить историю'),el('p','Сохраните воспоминания, письма, фотографии и документы. Оригиналы остаются в закрытом архиве этого человека.',{class:'muted'}));
 const status=el('p','Загрузка материалов…',{class:'archive-status','aria-live':'polite'});
 const queueList=el('div',null,{class:'archive-queue'}),sourceList=el('div'),draftBox=el('div'),historyBox=el('div');
 let pending=[],rows=[],draft=null,busy=false,recorder=null,stream=null,recordTimer=null,aiReady=false;
 const transcriptCache=new WeakMap(),abortLocal=new AbortController();
 const language=el('select',null,{'aria-label':'Язык записи'});for(const [code,label] of [['ru','Русский'],['ro','Română'],['en','English'],['uk','Українська']])language.append(el('option',label,{value:code}));
 async function localText(file){if(transcriptCache.has(file))return transcriptCache.get(file);const text=await transcribeLocalAudio(file,{language:language.value,onProgress:t=>say(t),signal:abortLocal.signal});if(text.length>MAX_NOTE)throw Error('Расшифровка слишком длинная. Разделите запись.');transcriptCache.set(file,text);return text}
 const note=el('textarea',null,{rows:'4',maxlength:String(MAX_NOTE),placeholder:'Например: В 1968 году переехал в Кишинёв, работал инженером…'});
 const instructions=el('textarea',null,{rows:'2',maxlength:'3000',placeholder:'Например: дополнить рассказ о работе; уточнить даты; убрать повторения.'});
 const pick=el('input',null,{type:'file',multiple:'',hidden:''}),camera=el('input',null,{type:'file',accept:'image/*',capture:'environment',hidden:''});
 const say=(t,failed=false)=>{status.textContent=t;status.classList.toggle('archive-error',failed)};
 const markBusy=(v)=>{busy=v;for(const x of main.querySelectorAll('button[data-action], .archive-capture button, .archive-capture select, .archive-capture input'))x.disabled=v;};
 const drawQueue=()=>{queueList.replaceChildren();for(const [i,f] of pending.entries()){const row=el('div',null,{class:'archive-queue-row'});row.append(el('span',f.name+' · '+Math.ceil(f.size/1024)+' КБ'+(transcriptCache.has(f)?' · Распознано локально':'')),button('Убрать',()=>{pending.splice(i,1);drawQueue()}));queueList.append(row)}};
 const attach=files=>{for(const f of files){try{validateFile(f);pending.push(f)}catch(e){say(f.name+': '+err(e),true)}}drawQueue()};
 pick.onchange=()=>{attach([...pick.files]);pick.value=''};camera.onchange=()=>{attach([...camera.files]);camera.value=''};
 const controls=el('div',null,{class:'archive-actions'});
 const record=button('🎙 Записать голос',async()=>{
  if(busy)return;
  if(recorder&&recorder.state==='recording'){recorder.stop();return}
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){say('Запись недоступна в этом браузере. Прикрепите готовую аудиозапись.',true);return}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream,{audioBitsPerSecond:48000});const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{clearTimeout(recordTimer);stream?.getTracks().forEach(t=>t.stop());const type=recorder.mimeType||'audio/webm',ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';const f=new File(chunks,'Воспоминание '+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.'+ext,{type});recorder=null;if(main.isConnected){attach([f]);record.textContent='🎙 Записать голос';if(pending.includes(f))guarded(async()=>{const ids=await savePending([f],false);if(!main.isConnected)return;say('Запись и локальная расшифровка сохранены.');if(aiReady&&consent())await analyze(ids);else say('Запись сохранена. Можно проверить текст и подготовить биографию позже.');})}};recorder.start();record.textContent='■ Остановить запись';say('Идёт запись, до 15 минут. Остановите, когда закончите.');recordTimer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop()},900000)}
  catch(e){stream?.getTracks().forEach(t=>t.stop());say('Нет доступа к микрофону: '+err(e),true)}
 });
 // Stop the microphone on navigation, even if the user forgot to stop recording.
 const observer=new MutationObserver(()=>{if(!main.isConnected){if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());clearTimeout(recordTimer);abortLocal.abort();observer.disconnect()}});
 observer.observe(document.body,{childList:true,subtree:true});
 const action=(label,fn,primary=false)=>{const b=button(label,fn,primary);b.dataset.action='1';return b};
 async function reload(){
  rows=ok(await db.from('person_archive_sources').select('*').eq('person_id',person.id).order('created_at',{ascending:false}))||[];
  const revisions=ok(await db.from('person_archive_drafts').select('*').eq('person_id',person.id).order('created_at',{ascending:false}).limit(25))||[];
  if(!draft)draft=revisions.find(r=>r.status==='draft')||null;
  drawSources();drawDraft();drawHistory(revisions);
 }
 async function savePending(files=[...pending],includeNote=true){
  const saved=[];const value=includeNote?note.value.trim():'';
  if(value){const data=ok(await db.from('person_archive_sources').insert({person_id:person.id,kind:'note',title:'Воспоминание',original_text:value,extracted_text:value}).select().single());saved.push(data.id);note.value=''}
  const failures=[];
  for(const f of files){
   const id=crypto.randomUUID(),kind=validateFile(f),path=archivePath(id);
   try{
    let transcript=null,localError=null;if(kind==='audio'){try{transcript=await localText(f)}catch(e){localError=err(e)}}if(!main.isConnected)throw Error('Карточка закрыта');
    ok(await db.storage.from(ARCHIVE_BUCKET).upload(path,f,{contentType:f.type.split(';')[0]||'application/octet-stream',cacheControl:'0',upsert:false}));
    try{ok(await db.from('person_archive_sources').insert({id,person_id:person.id,kind,title:f.name,file_name:f.name,mime_type:f.type.split(';')[0]||'application/octet-stream',byte_size:f.size,object_path:path,...(transcript?{extracted_text:transcript,processing_state:'pending'}:{})}).select().single());}
    catch(e){await db.storage.from(ARCHIVE_BUCKET).remove([path]);throw e}
    saved.push(id);pending=pending.filter(x=>x!==f);drawQueue();if(localError)failures.push(f.name+': оригинал сохранён, локальное распознавание не удалось. '+localError+'; нажмите «Распознать локально» для повтора.');
   }catch(e){failures.push(f.name+': '+err(e))}
  }
  await reload();if(failures.length)throw Error('Сохранено '+saved.length+'. Не удалось: '+failures.join('; '));
  return saved;
 }
 async function processOne(id){const row=rows.find(r=>r.id===id);if(row?.kind==='audio'&&!knownText(row)){say('Распознаю сохранённое аудио локально…');const blob=ok(await db.storage.from(ARCHIVE_BUCKET).download(row.object_path));const text=await localText(blob);ok(await db.from('person_archive_sources').update({extracted_text:text,processing_state:'pending',analysis:{}}).eq('id',id).eq('person_id',person.id).select('id,extracted_text').single());}return invoke(db,{action:'extract',person_id:person.id,source_id:id})}
 async function buildDraft(ids,manual=false){
  if(!ids.length)throw Error('Нет материалов для разбора');if(ids.length>MAX_DRAFT_SOURCES)throw Error('Выберите до 30 материалов.');
  if(manual){const val=manualDraft(person,rows.filter(r=>ids.includes(r.id)),instructions.value);draft=ok(await db.from('person_archive_drafts').insert({person_id:person.id,biography:val.biography,facts:val.facts,warnings:val.warnings,source_ids:val.source_ids,instruction:val.instruction,mode:'manual',baseline:baseline(person)}).select().single())}
  else{const out=await invoke(db,{action:'draft',person_id:person.id,source_ids:ids,instruction:instructions.value.trim()});draft=out.draft}
  await reload();say('Черновик сохранён. Проверьте его, затем примените к карточке.');
 }
 async function guarded(fn){if(busy)return;if(recorder?.state==='recording'){say('Сначала остановите запись.',true);return}markBusy(true);try{await fn()}catch(e){say(err(e),true)}finally{markBusy(false)}}
 const consent=()=>confirm('Для составления биографии выбранные тексты, изображения и документы будут отправлены в OpenAI API. Аудио распознаётся только локально; в OpenAI уходит лишь его текст. Анализ текста и изображений может стоить денег по тарифу API. Продолжить?');
 const selectedSources=()=>rows.filter(r=>main.querySelector('input[data-source="'+r.id+'"]')?.checked).map(r=>r.id);
 async function analyze(ids){if(!aiReady)throw Error('ИИ пока не подключён. Оригиналы сохранены; настройте серверный ключ OpenAI.');if(!ids.length)throw Error('Выберите хотя бы один материал.');if(ids.length>MAX_DRAFT_SOURCES)throw Error('Выберите до 30 материалов за один раз.');for(const id of ids){const row=rows.find(r=>r.id===id);if(row&&(row.processing_state!=='processed'||(row.kind==='audio'&&!knownText(row)))){say('Разбираю '+sourceTitle(row)+'…');await processOne(id)}}await reload();await buildDraft(ids)}
 if(editable){
  controls.append(button('＋ Файлы',()=>pick.click()),button('📷 Сделать фото',()=>camera.click()),record,field('Язык голосовой записи',language),pick,camera);
  const capture=el('div',null,{class:'archive-capture'});capture.append(controls,el('p','Голос распознаётся TinyASR на устройстве без платного API. Сохранённая запись остаётся в закрытом архиве.',{class:'muted'}),queueList,field('Текст или воспоминание',note));
  const actions=el('div',null,{class:'archive-actions'});actions.append(action('Сохранить материалы',()=>guarded(async()=>{const ids=await savePending();say(ids.length?'Сохранено: '+ids.length:'Добавьте текст или файлы.')}),true),action('Сохранить и разобрать ИИ',()=>guarded(async()=>{const ids=await savePending();if(!ids.length){say('Добавьте материалы или выберите уже сохранённые.');return}if(!consent()){say('Материалы сохранены. Разбор отменён.');return}await analyze(ids)})));
  capture.append(actions);main.append(capture);
 }
 main.append(status,el('h3','Материалы и источники'),sourceList);
 if(editable){main.append(field('Что сделать с биографией?',instructions));const actions=el('div',null,{class:'archive-actions'});actions.append(action('Разобрать выбранное и подготовить биографию',()=>guarded(async()=>{const selected=selectedSources();if(consent())await analyze(selected)}),true),action('Черновик из текстов без ИИ',()=>guarded(()=>buildDraft(selectedSources(),true))));main.append(actions)}
 main.append(draftBox,historyBox);
 function drawSources(){
  sourceList.replaceChildren();if(!rows.length){sourceList.append(el('p','Материалов пока нет.',{class:'muted'}));return}
  for(const s of rows){
   const row=el('article',null,{class:'archive-source'}),head=el('div',null,{class:'archive-source-head'});
   if(editable){const check=el('input',null,{type:'checkbox','data-source':s.id,'aria-label':'Выбрать '+sourceTitle(s)});check.checked=true;head.append(check)}
   head.append(el('strong',sourceTitle(s)),el('span',s.processing_state==='processed'?'Разобран':s.kind==='audio'&&s.extracted_text?'Текст готов, ждёт анализа':s.processing_state==='manual'?'Расшифровка вручную':'Оригинал сохранён',{class:'archive-state'}));row.append(head);
   if(s.original_text)row.append(el('p',s.original_text,{class:'archive-original'}));
   if(s.object_path){row.append(button('Открыть оригинал',async()=>{try{const blob=ok(await db.storage.from(ARCHIVE_BUCKET).download(s.object_path));const url=URL.createObjectURL(blob),a=el('a',null,{href:url,download:s.file_name||'original'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){say(err(e),true)}}))}
   if(editable&&s.kind==='audio'&&!knownText(s)){row.append(action('Распознать локально',()=>guarded(async()=>{const blob=ok(await db.storage.from(ARCHIVE_BUCKET).download(s.object_path));const text=await localText(blob);ok(await db.from('person_archive_sources').update({extracted_text:text,processing_state:'pending',analysis:{}}).eq('id',s.id).eq('person_id',person.id).select('id,extracted_text').single());await reload();say('Локальная расшифровка сохранена.')})))}
   if(s.extracted_text&&s.extracted_text!==s.original_text){const details=el('details');details.append(el('summary','Расшифровка / текст документа'),el('p',s.extracted_text,{class:'archive-original'}));row.append(details)}
   if(s.analysis?.document_type)row.append(el('p','Тип документа: '+s.analysis.document_type,{class:'muted'}));
   if(s.analysis?.summary)row.append(el('p',s.analysis.summary));
   for(const w of s.analysis?.warnings||[])row.append(el('p',w,{class:'archive-warning'}));
   if(editable){const edit=el('details');edit.append(el('summary','Уточнить расшифровку'));const ta=el('textarea',null,{rows:4,maxlength:String(MAX_NOTE)});ta.value=s.extracted_text||s.original_text||'';edit.append(ta,action('Сохранить расшифровку',()=>guarded(async()=>{ok(await db.from('person_archive_sources').update({extracted_text:ta.value,processing_state:'manual',analysis:{}}).eq('id',s.id).eq('person_id',person.id));await reload();say('Расшифровка сохранена; оригинал не изменён.')})));row.append(edit)}
   sourceList.append(row);
  }
 }
 function drawDraft(){
  draftBox.replaceChildren();if(!draft)return;
  draftBox.append(el('h3',draft.mode==='manual'?'Черновик без ИИ':'Черновик биографии от ИИ'));
  const ta=el('textarea',null,{rows:8,maxlength:'100000'});ta.value=draft.biography||'';ta.readOnly=!editable;draftBox.append(ta);
  for(const w of draft.warnings||[])draftBox.append(el('p',w,{class:'archive-warning'}));
  const facts=el('ul',null,{class:'archive-facts'});for(const fact of draft.facts||[]){const names=(fact.source_ids||[]).map(id=>sourceTitle(rows.find(r=>r.id===id)||{title:id}));facts.append(el('li',String(fact.field||'Факт')+': '+String(fact.value||'')+(names.length?' · Источники: '+names.join(', '):'')+(fact.quote?' · «'+fact.quote+'»':'')))}if(facts.children.length){draftBox.append(el('h4','Извлечённые факты'),facts)}
  if(editable){draftBox.append(action('Сохранить правки черновика',()=>guarded(async()=>{draft=ok(await db.from('person_archive_drafts').update({biography:ta.value}).eq('id',draft.id).eq('status','draft').select().single());say('Черновик обновлён.')})),action('Применить биографию к карточке',()=>guarded(async()=>{if(!ta.value.trim())throw Error('Биография пуста');if(!confirm('Применить этот проверенный текст к биографии? Оригиналы и прежняя версия сохранятся.'))return;const id=draft.id;ok(await db.rpc('apply_person_archive_biography',{p_draft_id:id,p_biography:ta.value}));say('Биография обновлена.');draft=null;await onApplied()}),true))}
 }
 function drawHistory(revs){historyBox.replaceChildren();const applied=revs.filter(r=>r.status==='applied');if(!applied.length)return;const detail=el('details');detail.append(el('summary','История биографий ('+applied.length+')'));for(const r of applied){detail.append(el('h4',new Date(r.applied_at||r.created_at).toLocaleString('ru-RU')),el('p',r.biography,{class:'archive-original'}),el('p','Предыдущая версия: '+(r.baseline?.biography||'пусто'),{class:'archive-original muted'}));for(const f of r.facts||[]){detail.append(el('p',f.field+': '+f.value+' · '+(f.source_ids||[]).map(id=>sourceTitle(rows.find(s=>s.id===id)||{title:id})).join(', ')))}}historyBox.append(detail)}
 (async()=>{try{await reload();say('Архив готов.');if(editable){try{const a=await invoke(db,{action:'status',person_id:person.id});aiReady=!!a.configured;say(aiReady?'ИИ подключён. Материалы отправляются на анализ только по вашей команде.':'Оригиналы можно сохранять. Для автоматического разбора необходимо подключить серверный ключ OpenAI.')}catch(e){say('Архив доступен. ИИ пока недоступен: '+err(e),true)}}}catch(e){say('Архив материалов пока недоступен: '+err(e),true)}})();
 return main;
}
