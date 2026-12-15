export function auditFamily(people,relations){
const issues=[],ids=new Set(people.map(p=>p.id)),seen=new Map(),parents=new Map(),names=new Map();
const add=(type,ids)=>issues.push({type,ids});
for(const p of people){const n=p.full_name.trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');if(n&&!/^(неизвестно|unknown)$/.test(n)){if(names.has(n))add('possible_duplicate',[names.get(n),p.id]);else names.set(n,p.id)}}
for(const r of relations){if(['rejected','refuted','disputed'].includes(r.status))continue;const a=r.person_id,b=r.related_id;if(a===b)add('self_link',[r.id]);if(!ids.has(a)||!ids.has(b))add('missing_person',[r.id]);const pair=r.kind==='parent_child'||r.kind==='declared_kin'?[a,b]:[a,b].sort();const key=JSON.stringify([r.kind,...pair,r.metadata?.kin_code||'']);if(seen.has(key))add('duplicate_relation',[seen.get(key),r.id]);else seen.set(key,r.id);if(r.kind==='parent_child'){if(!parents.has(b))parents.set(b,new Set());parents.get(b).add(a)}}
for(const [id,ps] of parents){if(ps.size>2)add('multiple_parents',[id,...ps]);const visited=new Set(),stack=[...ps];while(stack.length){const x=stack.pop();if(x===id){add('ancestry_cycle',[id]);break}if(visited.has(x))continue;visited.add(x);stack.push(...(parents.get(x)||[]))}}
return issues;
}