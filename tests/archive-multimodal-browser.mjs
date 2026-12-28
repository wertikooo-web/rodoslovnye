import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const html=`<main id="archive"></main><script type="module">
import {mountPersonArchive} from '/src/core/person-archive-ui.mjs';
const state=window.fixture={sources:[],drafts:[],files:{},applied:null,requests:[]};
const person={id:'fixture',full_name:'Анна Сергеевна Примерова — ТЕСТ',biography:'Анна Сергеевна Примерова.'};
const db={from(table){const list=table.endsWith('sources')?state.sources:state.drafts;let match=()=>true,created;const q={select:()=>q,eq:(k,v)=>{const prev=match;match=r=>prev(r)&&r[k]===v;return q},order:()=>q,limit:()=>q,insert(v){created={id:crypto.randomUUID(),status:'draft',processing_state:'pending',...v};list.push(created);return q},update(v){Object.assign(list.find(match),v);return q},single:async()=>({data:created||list.find(match)}),then(resolve){resolve({data:list.filter(match)})}};return q},
storage:{from(){return {upload:async(p,file)=>{state.files[p]={name:file.name,bytes:file.size,text:file.type==='text/plain'?await file.text():null};return {data:{}}},remove:async()=>({data:{}})}}},
functions:{invoke:async(name,{body})=>{state.requests.push(body);if(body.action==='status')return {data:{configured:true}};
 if(body.action==='extract'){let r=state.sources.find(s=>s.id===body.source_id); if(r.kind==='audio'&&!r.extracted_text)throw Error('Audio must be transcribed locally before AI');r.processing_state='processed';r.analysis={document_type:r.kind==='audio'?'Голосовая запись':'Письмо',summary:'ФИКСТУРА: имитация ответа серверной модели',warnings:[]};return {data:{ok:true}}}
 if(body.action==='draft'){const rs=state.sources.filter(s=>body.source_ids.includes(s.id));const letter=rs.find(s=>s.title==='letter-demo.txt'),image=rs.find(s=>s.title==='employment-demo.png');let facts=[],warnings=[],biography=person.biography;
 if(letter&&image){facts=[{field:'Место переезда',value:'Кишинёв, июнь 1986',quote:'В июне мы наконец переехали в Кишинёв.',source_ids:[letter.id]},{field:'Должность',value:'бухгалтер',quote:'Должность: бухгалтер',source_ids:[image.id]}];warnings=['Дата работы: письмо указывает примерно 1985 год, выписка — 15.03.1984. Требуется проверка.'];biography+=' Работала бухгалтером. В июне 1986 переехала в Кишинёв.'}
 else if(rs.some(r=>r.kind==='audio'))biography+=' '+rs.find(r=>r.kind==='audio').extracted_text;
 const draft={id:crypto.randomUUID(),status:'draft',mode:'ai',biography,facts,warnings,source_ids:body.source_ids,baseline:{biography:person.biography}};state.drafts.unshift(draft);return {data:{draft}}}
 return {data:{error:'unexpected'}}}},rpc:async(name,body)=>{state.applied=body;return {data:true}}};
mountPersonArchive({host:document.querySelector('#archive'),db,person,editable:true,onApplied:async()=>{document.body.dataset.applied='1'}});
</script>`;
const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}if(!req.url.startsWith('/src/')||req.url.includes('..')){res.writeHead(404);return res.end()}res.setHeader('Content-Type',/\.(mjs|js)$/.test(req.url)?'text/javascript':req.url.endsWith('.wasm')?'application/wasm':'application/octet-stream');res.end(await readFile('.'+req.url))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;
try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+resolve('tests/fixtures/ru-family.wav')]});
 const page=await b.newPage();page.on('dialog',d=>d.accept());const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));const origin='http://127.0.0.1:'+server.address().port;page.on('request',r=>{if(!r.url().startsWith(origin))remote.push(r.url())});
 await page.goto(origin);await page.getByText('ИИ подключён. Материалы отправляются на анализ только по вашей команде.').waitFor();
 await page.getByRole('button',{name:'🎙 Записать голос',exact:true}).click();await page.getByRole('button',{name:'■ Остановить запись',exact:true}).waitFor();await new Promise(r=>setTimeout(r,10000));await page.getByRole('button',{name:'■ Остановить запись',exact:true}).click();
 await page.getByRole('heading',{name:'Черновик биографии от ИИ'}).waitFor({timeout:120000});
 const audio=await page.evaluate(()=>fixture.sources.find(s=>s.kind==='audio'));assert.match(audio.extracted_text,/Марс|Москвы|Берлин/iu);assert.ok(audio.object_path);assert.ok(await page.evaluate(()=>Object.values(fixture.files).some(f=>f.bytes>0)));
 const scan=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1400;c.height=720;const ctx=c.getContext('2d');ctx.fillStyle='#fff8e7';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#25362d';ctx.font='42px sans-serif';const lines=['ВЫМЫШЛЕННЫЙ УЧЕБНЫЙ ОБРАЗЕЦ','Трудовая книжка: Примерова Анна Сергеевна','Дата приёма: 15.03.1984','Организация: фабрика «Северная звезда»','Должность: бухгалтер','Дата увольнения: 30.11.1992'];lines.forEach((v,i)=>ctx.fillText(v,35,70+i*100));return c.toDataURL('image/png').split(',')[1]});
 await page.locator('input[type=file][multiple]').setInputFiles([{name:'letter-demo.txt',mimeType:'text/plain',buffer:await readFile('tests/fixtures/letter-demo.txt')},{name:'employment-demo.png',mimeType:'image/png',buffer:Buffer.from(scan,'base64')}]);
 await page.getByRole('button',{name:'Сохранить и разобрать ИИ'}).click();await page.getByText('Дата работы: письмо указывает примерно 1985 год, выписка — 15.03.1984. Требуется проверка.').waitFor();
 assert.equal(await page.evaluate(()=>fixture.sources.length),3);const last=await page.evaluate(()=>fixture.drafts[0]);assert.equal(last.facts.length,2);assert.equal(last.source_ids.length,2);assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
 await page.getByRole('button',{name:'Применить биографию к карточке'}).click();await page.locator('body[data-applied="1"]').waitFor();
 console.log('Real microphone pipeline with simulated input and actual TinyASR; sample documents saved, mocked AI result and conflict displayed and reviewed. No external API.');
}finally{await b?.close();server.close()}
