/** Recorded lateral/declared relationships which the parental rails don't explain.
 * Keep the default view readable by connecting otherwise separate components.
 * Every displayed edge corresponds to a real active relationship.
 */
const key=(a,b)=>JSON.stringify([a,b].sort());
const between=(a,b,x)=>x>Math.min(a,b)+.001&&x<Math.max(a,b)-.001;
const path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+Math.round(x*100)/100+' '+Math.round(y*100)/100).join(' ');
const pairDist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

export function selectExtraLinks({positions,primaryRoutes,relations,focus,showAll=false}){
 const ids=new Set(positions.keys()),parents=new Map([...ids].map(id=>[id,id]));
 const root=id=>{while(parents.get(id)!==id){parents.set(id,parents.get(parents.get(id)));id=parents.get(id)}return id};
 const join=(a,b)=>{const x=root(a),y=root(b);if(x===y)return false;parents.set(y,x);return true};
 for(const route of primaryRoutes)for(const [a,b] of route.pairs)if(ids.has(a)&&ids.has(b))join(a,b);
 const visited=new Set(),candidates=[];
 for(const r of relations){const a=r.person_id,b=r.related_id;if(a===b||!ids.has(a)||!ids.has(b)||!['sibling','declared_kin'].includes(r.kind)||['rejected','refuted','disputed'].includes(r.status))continue;
  const k=r.kind+':'+key(a,b)+(r.kind==='declared_kin'?':'+(r.metadata?.kin_code||''):'');if(visited.has(k))continue;visited.add(k);candidates.push(r)}
 candidates.sort((a,b)=>Number(a.kind!=='sibling')-Number(b.kind!=='sibling')||
   Number(![a.person_id,a.related_id].includes(focus))-Number(![b.person_id,b.related_id].includes(focus))||
   pairDist(positions.get(a.person_id),positions.get(a.related_id))-pairDist(positions.get(b.person_id),positions.get(b.related_id))||String(a.id).localeCompare(String(b.id)));
 const chosen=[];for(const r of candidates){
  // Prefer an explicit sibling link to reunite branches; direct declared
  // kinship is also shown as its own recorded statement, not a parental link.
  const connects=join(r.person_id,r.related_id);
  if(showAll||connects||r.kind==='declared_kin')chosen.push(r);
 }
 return {chosen,redundant:candidates.length-chosen.length};
}

function decodeLine(d){return [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]])}
function segments(route){return route.lines.flatMap(d=>{const p=decodeLine(d);return p.slice(1).map((v,i)=>[p[i],v])})}
const cross=(a,b,c,d)=>a[0]===b[0]&&c[1]===d[1]?between(a[1],b[1],c[1])&&between(c[0],d[0],a[0]):a[1]===b[1]&&c[0]===d[0]?between(a[0],b[0],c[0])&&between(c[1],d[1],a[1]):false;
const overlaps=(a,b,c,d)=>a[0]===b[0]&&c[0]===d[0]&&Math.abs(a[0]-c[0])<2&&Math.max(Math.min(a[1],b[1]),Math.min(c[1],d[1]))<Math.min(Math.max(a[1],b[1]),Math.max(c[1],d[1]))||a[1]===b[1]&&c[1]===d[1]&&Math.abs(a[1]-c[1])<2&&Math.max(Math.min(a[0],b[0]),Math.min(c[0],d[0]))<Math.min(Math.max(a[0],b[0]),Math.max(c[0],d[0]));
const trim=pts=>{const out=[];for(const p of pts){const a=out.at(-1);if(a&&a[0]===p[0]&&a[1]===p[1])continue;const b=out.at(-2);if(b&&a&&(b[0]===a[0]&&a[0]===p[0]||b[1]===a[1]&&a[1]===p[1]))out.pop();out.push(p)}return out};

export function buildExtraRoutes({positions,geometry,primaryRoutes,relations,focus,showAll=false}){
 const {chosen,redundant}=selectExtraLinks({positions,primaryRoutes,relations,focus,showAll});
 const {width:w,height:h}=geometry,ns=[...positions.entries()].map(([id,n])=>({...n,id})),obstacles=ns.map(n=>({id:n.id,l:n.x-3,r:n.x+w+3,t:n.y-3,b:n.y+h+3}));
 const xs=[...new Set(ns.flatMap(n=>[n.x-12,n.x+w+12]))],ys=[...new Set(ns.flatMap(n=>[n.y-12,n.y+h+12]))];
 const occupied=primaryRoutes.flatMap(segments),routes=[],unrouted=[];
 function blocked(a,b,skip){if(a[0]!==b[0]&&a[1]!==b[1])return true;
  const lx=Math.min(a[0],b[0]),rx=Math.max(a[0],b[0]),ty=Math.min(a[1],b[1]),by=Math.max(a[1],b[1]);
  return obstacles.some(n=>n.id!==skip&&(a[0]===b[0]?a[0]>n.l&&a[0]<n.r&&by>n.t&&ty<n.b:a[1]>n.t&&a[1]<n.b&&rx>n.l&&lx<n.r));
 }
 function ports(n){return [
  [[n.x+w*.30,n.y],[n.x+w*.30,n.y-12],'top'],
  [[n.x+w*.30,n.y+h],[n.x+w*.30,n.y+h+12],'bottom'],
  [[n.x,n.y+h*.28],[n.x-12,n.y+h*.28],'left'],
  [[n.x+w,n.y+h*.28],[n.x+w+12,n.y+h*.28],'right']
 ]}
 for(const r of chosen){const a=positions.get(r.person_id),b=positions.get(r.related_id),sameBand=geometry.horizontal?Math.abs(a.x-b.x)<1:Math.abs(a.y-b.y)<1;let best=null,bestCost=Infinity;
  const tryPath=(points,pa,pb)=>{const middle=trim(points);if(middle.length<2)return;
   for(let i=1;i<middle.length;i++)if(blocked(middle[i-1],middle[i]))return;
   const all=trim([pa[0],...middle,pb[0]]);let cost=all.length*18;
   for(let i=1;i<all.length;i++){const x=all[i-1],y=all[i];cost+=Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1]);if(cost>=bestCost)return;for(const [c,d] of occupied){if(cross(x,y,c,d))cost+=15;if(overlaps(x,y,c,d))cost+=35}}
   if(sameBand&&r.kind==='sibling'){const preferred=geometry.horizontal?['left','right']:['top','bottom'];if(!preferred.includes(pa[2])||!preferred.includes(pb[2]))cost+=65}
   if(cost<bestCost){best=all;bestCost=cost}
  };
  const portA=ports(a),portB=ports(b);
  for(const pa of portA)for(const pb of portB){
   if(blocked(pa[0],pa[1],r.person_id)||blocked(pb[0],pb[1],r.related_id))continue;
   const x=pa[1],y=pb[1];
   tryPath([x,[y[0],x[1]],y],pa,pb);tryPath([x,[x[0],y[1]],y],pa,pb);
   const take=(arr,t)=>[...arr].sort((v,u)=>Math.abs(v-t)-Math.abs(u-t)).slice(0,10);
   for(const X of take(xs,(x[0]+y[0])/2))tryPath([x,[X,x[1]],[X,y[1]],y],pa,pb);
   for(const Y of take(ys,(x[1]+y[1])/2))tryPath([x,[x[0],Y],[y[0],Y],y],pa,pb);
  }
  // Rows have free cross-row corridors. Connect through an outer lane
  // if no short path exists, without drawing through an unrelated card.
  if(!best){const outerX=[Math.min(...xs)-12,Math.max(...xs)+12],outerY=[Math.min(...ys)-12,Math.max(...ys)+12];for(const pa of portA)for(const pb of portB){if(blocked(pa[0],pa[1],r.person_id)||blocked(pb[0],pb[1],r.related_id))continue;const x=pa[1],y=pb[1];for(const X of outerX)tryPath([x,[X,x[1]],[X,y[1]],y],pa,pb);for(const Y of outerY)tryPath([x,[x[0],Y],[y[0],Y],y],pa,pb)}}
  if(!best){unrouted.push(r);continue}
  const route={kind:r.kind,id:'extra:'+r.id,pairs:[[r.person_id,r.related_id]],lines:[path(best)],dots:[],former:false,exception:false,relation:r};routes.push(route);occupied.push(...segments(route));
 }
 return {routes,redundant,unrouted};
}

/** Visible cards with no rendered link are labeled instead of looking broken. */
export function isolatedCards(positions,routes,focus){
 const linked=new Set(routes.flatMap(r=>r.pairs.flat()));return [...positions.keys()].filter(id=>id!==focus&&!linked.has(id));
}
