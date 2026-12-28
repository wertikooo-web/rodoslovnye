import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const people=[['grand','Иван Тестов'],['grandwife','Мария Тестова'],['dad','Андрей Тестов'],['mom','Ольга Тестова'],['focus','Александр Тестов'],['spouse','Анна Тестова'],['child','Михаил Тестов'],['sibling','Светлана Тестова'],['unrelated','Отдельная запись'],['aunt','Тётя Тестова'],['cousin','Дальняя родственница']].map(([id,full_name])=>({id,full_name,birth_date:'1950-01-01',metadata:{},status:'active'}));
const edges=[['grand','dad','parent_child'],['grandwife','dad','parent_child'],['grand','grandwife','partner'],['dad','focus','parent_child'],['mom','focus','parent_child'],['dad','mom','partner'],['dad','sibling','parent_child'],['mom','sibling','parent_child'],['focus','spouse','partner'],['focus','child','parent_child'],['spouse','child','parent_child'],['grand','aunt','parent_child'],['grandwife','aunt','parent_child'],['dad','aunt','sibling'],['focus','sibling','sibling'],['focus','cousin','declared_kin']];
const rels=edges.map(([person_id,related_id,kind],i)=>({id:'r'+i,person_id,related_id,kind,status:'confirmed',metadata:{}}));
const mock='const people='+JSON.stringify(people)+';const rels='+JSON.stringify(rels)+';'+
`export function createClient(){return {rpc:async(name,args)=>{window.fixtureRpc={name,args};return {data:'fixture-new'}},auth:{getSession:async()=>({data:{session:{user:{id:'fixture'}}}})},from(table){const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{role:localStorage.getItem('fixture-role')||'viewer'}}),order:()=>q,then(resolve){resolve({data:table==='people'?people:rels})}};return q}}}`;
const files=new Map([['/','index.html'],['/src/core/genealogy.mjs','src/core/genealogy.mjs'],['/src/core/tree-layout.mjs','src/core/tree-layout.mjs'],['/src/core/tree-extra-links.mjs','src/core/tree-extra-links.mjs'],['/src/core/tree-actions.mjs','src/core/tree-actions.mjs'],['/src/core/person-archive.mjs','src/core/person-archive.mjs'],['/src/core/person-archive-ui.mjs','src/core/person-archive-ui.mjs'],['/src/core/local-asr.mjs','src/core/local-asr.mjs']]);
const server=createServer(async(req,res)=>{const f=files.get(req.url);if(!f){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8');res.end(await readFile(f))});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  // Mock only the CDN module in this isolated test; never contact the real database.
  await page.route('**/*',route=>route.request().url().includes('cdn.jsdelivr.net/npm/@supabase')?route.fulfill({status:200,contentType:'application/javascript',body:mock}):route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.addInitScript(()=>localStorage.setItem('family-config',JSON.stringify({key:'sb_publishable_fixture'})));
  await page.goto(origin);
  await page.locator('#nav [data-page="Семейное дерево"]').click();
  await page.locator('#root').selectOption('focus');
  const read=()=>page.locator('[data-node]').evaluateAll(els=>Object.fromEntries(els.map(e=>[e.dataset.node,{x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth,h:e.offsetHeight,photo:getComputedStyle(e.querySelector('.node-avatar')).display}])));
  async function snapshot(mode){
    await page.locator('[data-view="'+mode+'"]').click();
    assert.equal(await page.locator('[data-view="'+mode+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#graph').getAttribute('data-layout'),mode);
    const a=await read();await page.locator('#arrange').click();assert.deepEqual(await read(),a);
    console.log(mode,Object.keys(a).length,'cards, selected card',a.focus);return a;
  }
  const c=await snapshot('compact'),v=await snapshot('vertical'),h=await snapshot('horizontal'),f=await snapshot('full');
  assert.deepEqual(Object.keys(c).sort(),Object.keys(v).sort());assert.deepEqual(Object.keys(c).sort(),Object.keys(h).sort());
  assert.ok(c.focus.w<v.focus.w&&c.focus.h<v.focus.h);
  assert.ok(v.grand.y<v.dad.y&&v.dad.y<v.focus.y&&v.focus.y<v.child.y);
  assert.ok(h.grand.x<h.dad.x&&h.dad.x<h.focus.x&&h.focus.x<h.child.x);
  assert.equal(h.focus.x,h.spouse.x);assert.notEqual(h.focus.y,h.spouse.y);
  assert.ok(f.unrelated&&Object.keys(f).length>Object.keys(c).length);
  await page.locator('[data-view="horizontal"]').click();await page.locator('#save-layout').click();
  await page.locator('[data-view="compact"]').click();await page.locator('[data-view="horizontal"]').click();
  assert.deepEqual(await read(),h);
  // A real mouse double click must hit the same unmoving card twice.
  // Test every graph layout, including the saved full-tree layout.
  for(const mode of ['compact','vertical','horizontal','full']){
    await page.locator('#root').selectOption('focus');
    await page.locator('[data-view="'+mode+'"]').click();
    const target=page.locator('[data-node="child"]');
    const before=await page.locator('#graph').evaluate(e=>e.style.transform);
    await target.click();
    await page.waitForFunction(()=>document.querySelector('#details h2')?.textContent==='Михаил Тестов');
    assert.equal(await page.locator('#root').inputValue(),'focus');
    assert.equal(await page.locator('#graph').evaluate(e=>e.style.transform),before);
    await target.dblclick({delay:80});
    assert.equal(await page.locator('#root').inputValue(),'child');
    assert.equal(await page.locator('.selected-node').getAttribute('data-node'),'child');
    assert.match(await page.locator('.selected-node').textContent(),/Выбранный человек/);
    assert.equal(await page.locator('#details h2').textContent(),'Михаил Тестов');
    assert.equal(await page.locator('#graph').getAttribute('data-layout'),mode);
    const card=await page.locator('.selected-node').boundingBox(),viewport=await page.locator('#viewport').boundingBox();
    assert.ok(Math.abs(card.x+card.width/2-viewport.x-viewport.width/2)<3,'card must be horizontally centered');
    assert.ok(Math.abs(card.y+card.height/2-viewport.y-viewport.height/2)<3,'card must be vertically centered');
    console.log('Double click recentered '+mode+' at child; single click did not move graph.');
  }
  // On a restricted family view the visible set must also be rebuilt for the new root.
  await page.locator('#root').selectOption('focus');
  await page.locator('[data-view="compact"]').click();
  await page.locator('.branch-quick [data-mode="close"]').click();
  assert.ok(await page.locator('[data-node="focus"]').count());
  await page.locator('[data-node="child"]').dblclick({delay:80});
  assert.equal(await page.locator('#root').inputValue(),'child');
  assert.equal(await page.locator('[data-node="focus"]').count(),0);
  // Bulk controls clear all three checkbox categories, keep choices available,
  // and allow one ancestral branch to be selected again.
  await page.locator('#root').selectOption('focus');
  await page.locator('.branch-quick [data-mode="all"]').click();
  await page.locator('#advanced-branches').click();
  const filterPanel=page.locator('.branch-settings');
  const total=await filterPanel.locator('input[type="checkbox"]').count();
  assert.ok(total>=12);
  await page.locator('#filters-clear').click();
  assert.equal(await filterPanel.locator('input[type="checkbox"]:checked').count(),0);
  assert.equal(await filterPanel.locator('input[type="checkbox"]').count(),total);
  assert.equal(await page.locator('[data-node]').count(),1);
  assert.equal(await page.locator('#root').inputValue(),'focus');
  await filterPanel.locator('[data-branch="dad"]').check();
  assert.ok(await page.locator('[data-node="dad"]').count());
  assert.equal(await page.locator('[data-node="mom"]').count(),0);
  await page.locator('#filters-select-all').click();
  assert.equal(await filterPanel.locator('input[type="checkbox"]:checked').count(),total);
  assert.ok(await page.locator('[data-node="mom"]').count());
  console.log('Bulk filters: clear all, retain all options, restore one branch, select all passed.');
  // Quick actions: read-only sessions have no mutation controls.
  assert.equal(await page.locator('.tree-node-plus').count(),0);
  await page.evaluate(()=>localStorage.setItem('fixture-role','editor'));await page.reload();
  await page.locator('#nav [data-page="Семейное дерево"]').click();await page.locator('#root').selectOption('focus');
  await page.locator('[data-view="vertical"]').click();
  const plus=page.getByRole('button',{name:'Действия: Александр Тестов'});await plus.click();
  const dialog=page.locator('.tree-action-dialog');await dialog.getByRole('button',{name:'+ Мать',exact:true}).click();
  assert.equal(await dialog.locator('select[name="gender"]').inputValue(),'female');
  await dialog.locator('input[name="full_name"]').fill('Тестовая мать');
  await dialog.locator('input[name="birth_date"]').fill('1930');
  await dialog.getByRole('button',{name:'Добавить в дерево'}).click();
  await page.waitForFunction(()=>window.fixtureRpc);
  const rpc=await page.evaluate(()=>window.fixtureRpc);
  assert.equal(rpc.name,'tree_add_relative');assert.equal(rpc.args.p_root_id,'focus');assert.equal(rpc.args.p_relation,'mother');assert.equal(rpc.args.p_person.full_name,'Тестовая мать');
  await dialog.waitFor({state:'detached'});
  console.log('Quick person actions: viewer restricted, editor plus, maternal form and RPC passed.');
  // Reproduce a shallow tree where an aunt's parents are outside the view.
  await page.locator('#root').selectOption('focus');
  await page.locator('.branch-quick [data-mode="all"]').click();
  await page.locator('#depth').selectOption('1');
  for(const mode of ['compact','vertical','horizontal','full']){
    await page.locator('[data-view="'+mode+'"]').click();
    assert.equal(await page.locator('[data-node="aunt"]').getAttribute('data-link-state'),'linked');
    assert.equal(await page.locator('[data-node="cousin"]').getAttribute('data-link-state'),'linked');
    assert.equal(await page.locator('[data-node="grand"]').count(),0);
    const routes=await page.locator('#tree-lines [data-route-kind]').evaluateAll(es=>es.map(e=>({kind:e.dataset.routeKind,pairs:JSON.parse(e.dataset.endpoints),dashed:!!e.querySelector('[stroke-dasharray]')})));
    assert.ok(routes.some(r=>r.kind==='sibling'&&r.dashed&&r.pairs.some(p=>p.includes('aunt')&&p.includes('dad'))),'missing aunt must have a documented sibling line');
    assert.ok(routes.some(r=>r.kind==='declared_kin'&&r.dashed&&r.pairs.some(p=>p.includes('cousin')&&p.includes('focus'))),'declared kin line missing');
    assert.equal(await page.locator('[data-node][data-link-state="outside-view"]').count(),0);
  }
  await page.locator('#all-extra-links').click();assert.equal(await page.locator('#all-extra-links').getAttribute('aria-pressed'),'true');
  assert.ok(await page.locator('#tree-lines [data-route-kind="sibling"]').count()>=2);
  await page.locator('#all-extra-links').click();assert.equal(await page.locator('#all-extra-links').getAttribute('aria-pressed'),'false');
  console.log('Shallow tree: recorded sibling and declared links retained in all modes; all-links control passed.');
  assert.deepEqual(errors,[]);
  console.log('Browser regression passed: switching, rearrange, full coverage and independent saved positions.');
}finally{await browser?.close();server.close()}


