export const ARCHIVE_BUCKET='person-archive-originals';
export const MAX_FILE=15*1024*1024;
export const MAX_NOTE=40000;
export const MAX_DRAFT_SOURCES=30;
const textExtensions=new Set(['txt','md','csv','log']);
export function classifyFile(name='',type=''){
 const ext=name.toLowerCase().split('.').at(-1),mime=type.split(';')[0].toLowerCase();
 if(['jpg','jpeg','png','webp','gif'].includes(ext)||/^image\/(jpeg|png|webp|gif)$/.test(mime))return 'image';
 if(ext==='pdf'||mime==='application/pdf')return 'pdf';
 if(['mp3','mp4','m4a','wav','webm','ogg','oga','mpeg','mpga','flac'].includes(ext)&&(!mime.startsWith('video/')||ext==='webm'||ext==='mp4')||mime.startsWith('audio/'))return 'audio';
 if(textExtensions.has(ext)||mime.startsWith('text/'))return 'text';
 if(ext==='docx')return 'docx';
 return 'file';
}
export function validateFile(file){if(!file||!file.size)throw Error('Пустой файл');if(file.size>MAX_FILE)throw Error('Размер файла больше 15 МБ');if(file.name.length>250)throw Error('Слишком длинное имя файла');return classifyFile(file.name,file.type)}
export function archivePath(id){if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('Некорректный идентификатор');return id+'/original'}
export function sourceTitle(s){return s.title||s.file_name||'Заметка'}
export function knownText(s){return String(s.extracted_text||s.original_text||'').trim()}
export function manualDraft(person,rows,instruction=''){
 const sourceIds=rows.filter(s=>knownText(s)).map(s=>s.id);
 const parts=rows.filter(s=>knownText(s)).map(s=>knownText(s));
 if(!parts.length)throw Error('Нет текстовых заметок или расшифровок для черновика');
 const biography=[person.biography||'',...parts].filter(Boolean).join('\n\n');
 return {biography,source_ids:sourceIds,facts:[],warnings:['Черновик составлен без ИИ. Тексты добавлены дословно; проверьте повторы и точность.'],instruction,mode:'manual'};
}
export function validateDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
export function baseline(p){return {biography:p.biography??null,full_name:p.full_name??null,birth_date:p.birth_date??null,death_date:p.death_date??null,birth_place:p.metadata?.birth_place??null}}
