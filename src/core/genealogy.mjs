export function createGraph(people, relations) {
 const nodes=new Map(people.map(p=>[p.id,p]));
 const parents=new Map(),children=new Map(),partners=new Map();
 const add=(m,a,b)=>{if(!m.has(a))m.set(a,new Set());m.get(a).add(b)};
 const issues=[];
 for(const r of relations){
  if(['rejected','refuted','disputed'].includes(r.status))continue;
  const a=r.person_id,b=r.related_id;
  if(!nodes.has(a)||!nodes.has(b)||a===b){issues.push({id:r.id,reason:'invalid endpoint'});continue}
  if(r.kind==='parent_child'){add(parents,b,a);add(children,a,b)}
  if(r.kind==='partner'){add(partners,a,b);add(partners,b,a)}
 }
 function ancestors(id){const d=new Map([[id,0]]),q=[id];for(let i=0;i<q.length;i++){const a=q[i];for(const b of parents.get(a)||[]){if(!d.has(b)){d.set(b,d.get(a)+1);q.push(b)}}}return d}
 function lineagePath(a,b){
  if(!nodes.has(a)||!nodes.has(b))return null;
  const walk=id=>{const paths=new Map([[id,[id]]]),q=[id];for(let i=0;i<q.length;i++)for(const p of parents.get(q[i])||[])if(!paths.has(p)){paths.set(p,[...paths.get(q[i]),p]);q.push(p)}return paths};
  const x=walk(a),y=walk(b);let best=null;
  for(const [id,p] of x){if(!y.has(id))continue;const path=[...p,...y.get(id).slice(0,-1).reverse()];if(!best||path.length<best.length)best=path}return best;
 }
 const visiting=new Set(),done=new Set();
 function visit(id){if(visiting.has(id)){issues.push({id,reason:'parent cycle'});return}if(done.has(id))return;visiting.add(id);for(const p of parents.get(id)||[])visit(p);visiting.delete(id);done.add(id)}
 for(const id of nodes.keys())visit(id);
 return {nodes,parents,children,partners,issues,ancestors,lineagePath};
}
export function yearOf(value){const m=String(value??'').match(/^(\d{4})(?:$|-\d{2}(?:-\d{2})?$)/);return m?Number(m[1]):null}
export function lifeState(person,year){const b=yearOf(person.birth_date),d=yearOf(person.death_date);if(b!==null&&b>year)return 'future';if(d!==null&&d<=year)return 'dead';if(b===null||d===null)return 'unknown';return 'living'}
