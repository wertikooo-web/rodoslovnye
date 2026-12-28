import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<html><body>ASR test</body></html>')}if(!/^\/(src|tests\/fixtures)\/[a-zA-Z0-9_./-]+$/.test(req.url)||req.url.includes('..')){res.writeHead(404);return res.end()}res.setHeader('Content-Type',req.url.endsWith('.mjs')||req.url.endsWith('.js')?'application/javascript':req.url.endsWith('.wasm')?'application/wasm':req.url.endsWith('.wav')?'audio/wav':'application/octet-stream');res.end(await readFile('.'+req.url))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const page=await browser.newPage();page.on("console",m=>console.log(m.text()));let remote=[],errors=[];page.on('request',r=>{if(!r.url().startsWith(origin))remote.push(r.url())});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 for(const [lang,expected] of [['ru',/Марс.*Москвы.*Берлин/su],['ro',/Transilvani|Cluj-Napoca/iu]]){
  const text=await page.evaluate(async lang=>{const {transcribeLocalAudio}=await import('/src/core/local-asr.mjs');const input=await fetch('/tests/fixtures/'+lang+'-family.wav').then(r=>r.blob());return transcribeLocalAudio(input,{language:lang})},lang);
  console.log(lang,text);assert.match(text,expected);
 }
 assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);console.log('Two real local-model ASR executions; zero remote network requests.');
}finally{await browser?.close();server.close()}
