import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyFile,validateFile,archivePath,manualDraft,baseline,validateDate,MAX_FILE} from '../src/core/person-archive.mjs';
test('multi-format sources and size limits',()=>{
 for(const [filename,mime,kind] of [['a.pdf','application/pdf','pdf'],['a.jpg','image/jpeg','image'],['a.docx','','docx'],['a.webm','audio/webm','audio'],['a.txt','text/plain','text'],['a.zip','','file']])assert.equal(classifyFile(filename,mime),kind);
 assert.throws(()=>validateFile({name:'x',size:0,type:''}));assert.throws(()=>validateFile({name:'x',size:MAX_FILE+1,type:''}));
 assert.equal(archivePath('97e06abc-3a28-4f04-aebe-8a2a44976301'),'97e06abc-3a28-4f04-aebe-8a2a44976301/original');
});
test('manual draft preserves baseline, text and source IDs',()=>{
 const person={biography:'Ранние годы',metadata:{birth_place:'Город'}};
 const d=manualDraft(person,[{id:'a',original_text:'Воспоминание'},{id:'b',extracted_text:'Письмо'},{id:'c'}],'дополнить');
 assert.equal(d.biography,'Ранние годы\n\nВоспоминание\n\nПисьмо');assert.deepEqual(d.source_ids,['a','b']);assert.equal(d.mode,'manual');assert.equal(baseline(person).birth_place,'Город');assert.throws(()=>manualDraft(person,[{id:'x'}]));
 assert.equal(validateDate('1965-11-08'),true);assert.equal(validateDate('2025-02-30'),false);
});
