/** Quick person actions: one accessible dialog for editing or adding a relative. */
const e=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==='class')n.className=v;else n.setAttribute(k,v)}return n};
const btn=(label,fn,cls='')=>{const b=e('button',label,{type:'button',class:cls});b.onclick=fn;return b};
const fields=[
 ['full_name','Полное имя (текущая фамилия)','text'],['birth_surname','Фамилия при рождении','text'],
 ['birth_date','Дата рождения','text'],['birth_place','Место рождения','text'],
 ['death_date','Дата смерти','text'],['email','Электронная почта','email'],
];
const relationOptions=[['father','Отец','male'],['mother','Мать','female'],['parent','Родитель',''],['brother','Брат','male'],['sister','Сестра','female'],['sibling','Брат / сестра',''],['partner','Партнёр',''],['former','Бывший партнёр',''],['son','Сын','male'],['daughter','Дочь','female'],['child','Ребёнок','']];
const labelFor=Object.fromEntries(relationOptions.map(x=>[x[0],x[1]]));
export function openTreeActions({person,people,db,editable,onSaved,onOpenProfile,onArchive,onManageRelations,gender}){
 if(!editable)return;
 document.querySelector('.tree-action-dialog')?.close();
 const dialog=e('dialog',null,{class:'tree-action-dialog','aria-labelledby':'tree-action-title'});const shell=e('section',null,{class:'tree-action-shell'});dialog.append(shell);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',ev=>{if(ev.target===dialog)dialog.close()});
 const title=e('h2',person.full_name,{id:'tree-action-title'}),sub=e('p','Действия с карточкой',{class:'muted'});const head=e('header',null,{class:'tree-action-head'});const heading=e('div');heading.append(title,sub);head.append(heading,btn('×',()=>dialog.close(),'tree-action-close'));const body=e('div',null,{class:'tree-action-body'});shell.append(head,body);
 const showMenu=()=>{title.textContent=person.full_name;sub.textContent='Действия с карточкой';body.replaceChildren();
  const actions=e('div',null,{class:'tree-action-tools'});actions.append(btn('Редактировать данные',()=>showForm('edit')),btn('Открыть профиль',()=>{dialog.close();onOpenProfile()}),btn('Управлять связями',()=>{body.replaceChildren(btn('← Назад',showMenu));title.textContent='Связи: '+person.full_name;sub.textContent='Исправить или удалить существующую связь';onManageRelations(body,()=>dialog.close())}),btn('Переместить в архив',()=>{dialog.close();onArchive()},'tree-action-danger'));body.append(actions,e('h3','Добавить родственника'));
  const groups=[['Родители',['father','mother','parent']],['Братья и сёстры',['brother','sister','sibling']],['Союзы',['partner','former']],['Дети',['son','daughter','child']]];
  const grid=e('div',null,{class:'tree-relation-grid'});for(const [name,keys] of groups){const group=e('section',null,{class:'tree-relation-group'});group.append(e('h4',name));for(const k of keys)group.append(btn('+ '+labelFor[k],()=>showForm(k),'tree-relation-choice'));grid.append(group)}body.append(grid);
 };
 const showForm=relation=>{
  const edit=relation==='edit',def=relationOptions.find(x=>x[0]===relation)?.[2]||'';title.textContent=edit?'Редактировать карточку':'Добавить: '+labelFor[relation];sub.textContent=person.full_name;body.replaceChildren();
  body.append(btn('← К действиям',showMenu,'tree-form-back'));
  const form=e('form',null,{class:'tree-relative-form'}),message=e('p','',{class:'tree-form-message',role:'alert'}),inputs=e('div',null,{class:'tree-form-fields'}),existing=e('select',null,{name:'existing'}),choice=e('select',null,{name:'method'});
  function field(name,control){const l=e('label',name);l.append(control);return l}
  if(!edit){choice.append(e('option','Создать нового человека',{value:'new'}),e('option','Выбрать из архива',{value:'existing'}));existing.append(e('option','Выберите человека',{value:''}));for(const p of people.filter(p=>p.id!==person.id)){existing.append(e('option',p.full_name+(p.birth_date?' · '+p.birth_date:''),{value:p.id}))}form.append(field('Способ добавления',choice));const existingField=field('Человек в архиве',existing);existingField.hidden=true;form.append(existingField);choice.onchange=()=>{const use=choice.value==='existing';existingField.hidden=!use;existing.required=use;inputs.hidden=use;for(const x of inputs.querySelectorAll('input,select,textarea'))x.disabled=use;form.elements.full_name.required=!use}}
  const sel=e('select',null,{name:'gender'});for(const [v,n] of [['','Не указан'],['male','Мужской'],['female','Женский']])sel.append(e('option',n,{value:v}));sel.value=edit?(gender(person.id)||''):def;inputs.append(field('Пол',sel));
  const life=e('select',null,{name:'life_status'});for(const [v,n] of [['','Неизвестно'],['living','Жив / жива'],['deceased','Умер / умерла']])life.append(e('option',n,{value:v}));life.value=edit?(person.metadata?.life_status||(person.death_date?'deceased':'')):'';inputs.append(field('Статус жизни',life));
  for(const [name,label,type] of fields){const input=e('input',null,{name,type,maxlength:name==='full_name'?250:500});input.value=edit?(person[name]??person.metadata?.[name]??''):'';if(name==='full_name')input.required=true;if(name.endsWith('_date'))input.placeholder='Например: 1910 или 1910-05-12';inputs.append(field(label,input))}
  const bio=e('textarea',null,{name:'biography',rows:'3',maxlength:'40000'});bio.value=edit?(person.biography||''):'';const more=e('details',null,{class:'tree-form-more'});more.append(e('summary','Биография и дополнительные сведения'),field('Биография',bio));inputs.append(more);
  form.append(inputs,message);const foot=e('footer',null,{class:'tree-form-footer'});const save=e('button',edit?'Сохранить изменения':'Добавить в дерево',{type:'submit',class:'primary'});foot.append(btn('Отмена',()=>dialog.close()),save);form.append(foot);body.append(form);
  form.onsubmit=async event=>{event.preventDefault();if(save.disabled)return;save.disabled=true;message.textContent='Сохраняю…';try{
   const data=Object.fromEntries(new FormData(form));let result;
   if(edit){const metadata={...person.metadata};for(const k of ['gender','birth_place','birth_surname','life_status','email']){if(data[k])metadata[k]=data[k].trim();else delete metadata[k]}if(data.death_date?.trim()&&data.life_status==='living')throw Error('Указана дата смерти при статусе «Жив / жива». Уточните данные.');
    result=await db.from('people').update({full_name:data.full_name.trim(),birth_date:data.birth_date.trim()||null,death_date:data.death_date.trim()||null,biography:data.biography.trim()||null,metadata}).eq('id',person.id).select().single();
   }else{const existingId=data.method==='existing'?data.existing:null;if(!existingId&&data.death_date?.trim()&&data.life_status==='living')throw Error('Указана дата смерти при статусе «Жив / жива». Уточните данные.');
    const payload={};for(const k of ['full_name','gender','birth_place','birth_surname','life_status','email','birth_date','death_date','biography'])payload[k]=String(data[k]||'').trim();
    result=await db.rpc('tree_add_relative',{p_root_id:person.id,p_relation:relation,p_existing_id:existingId,p_person:payload});}
   if(result.error)throw result.error;dialog.close();await onSaved();
  }catch(err){message.textContent=err.message||String(err);save.disabled=false}};
 };
 showMenu();dialog.showModal();return dialog;
}
