/** Family-first geometry and shared relationship junctions. No data is mutated. */
export const TREE_GEOMETRY=Object.freeze({
 compact:Object.freeze({width:170,height:76,cross:206,step:152,horizontal:false}),
 vertical:Object.freeze({width:218,height:108,cross:270,step:208,horizontal:false}),
 horizontal:Object.freeze({width:218,height:108,cross:150,step:326,horizontal:true}),
 full:Object.freeze({width:218,height:108,cross:270,step:208,horizontal:false}),
});
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:0;
const unique=xs=>[...new Set(xs)];
const pair=(a,b)=>JSON.stringify([a,b].sort());
const key=ids=>JSON.stringify([...ids].sort());
const familyGroups=(ids,parents)=>{const map=new Map();for(const id of ids){const ps=unique(parents(id)).sort();if(!ps.length)continue;const k=key(ps);if(!map.has(k))map.set(k,{id:k,parents:ps,children:[]});map.get(k).children.push(id)}return [...map.values()]};
export function layoutTree({rows,focus,mode,parents,children,partners,siblings=()=>[]}){
 const g=TREE_GEOMETRY[mode]||TREE_GEOMETRY.compact;
 const people=new Map(rows.flat().map(p=>[p.id,p])),ids=[...people.keys()];
 const idsOf=(fn,id)=>unique(fn(id).map(p=>p.id).filter(x=>x!==id&&people.has(x)));
 const ps=new Map(ids.map(id=>[id,idsOf(parents,id)])),cs=new Map(ids.map(id=>[id,idsOf(children,id)]));
 const adj=new Map(ids.map(id=>[id,idsOf(partners,id)]));
 const rank=new Map(),queue=[];if(people.has(focus)){rank.set(focus,0);queue.push(focus)}
 for(let i=0;i<queue.length;i++){const id=queue[i],r=rank.get(id);
  for(const [list,d] of [[ps.get(id),-1],[cs.get(id),1],[adj.get(id),0],[idsOf(siblings,id),0]])for(const x of list||[])if(!rank.has(x)){rank.set(x,r+d);queue.push(x)}
 }
 const unranked=ids.filter(id=>!rank.has(id)),levels=new Map();
 for(const id of ids){if(!rank.has(id))continue;const r=rank.get(id);if(!levels.has(r))levels.set(r,[]);levels.get(r).push(id)}
 const ranks=[...levels.keys()].sort((a,b)=>a-b),placed=new Map();
 const families=familyGroups(ids,id=>ps.get(id));
 const seedIndex=new Map((rows.find(row=>row.some(x=>x.id===focus))||[]).map((p,i)=>[p.id,i*g.cross]));
 const stable=(a,b)=>a.localeCompare(b,'en');
 // Keep spouse components contiguous; order inside a chain by actual union edges.
 function blocks(members,desired){
  const left=new Set(members),result=[];
  while(left.size){const seed=[...left].sort((a,b)=>desired(a)-desired(b)||stable(a,b))[0],component=[seed];left.delete(seed);
   for(let i=0;i<component.length;i++)for(const n of adj.get(component[i])||[])if(left.has(n)){left.delete(n);component.push(n)}
   const rest=new Set(component),start=component.filter(id=>adj.get(id).filter(x=>rest.has(x)).length<=1).sort((a,b)=>desired(a)-desired(b)||stable(a,b))[0]||seed;
   const chain=[start];rest.delete(start);while(rest.size){const n=adj.get(chain.at(-1)).filter(v=>rest.has(v)).sort((a,b)=>desired(a)-desired(b)||stable(a,b))[0]||[...rest].sort((a,b)=>desired(a)-desired(b)||stable(a,b))[0];chain.push(n);rest.delete(n)}
   if(chain.length>1&&desired(chain[0])>desired(chain.at(-1)))chain.reverse();result.push(chain);
  }return result;
 }
 // Parent and sibling groups influence the desired position of whole blocks,
 // rather than sorting each child independently.
 function place(r,reference){
  const members=levels.get(r)||[];if(!members.length)return;
  const desired=id=>reference(id);
  const bs=blocks(members,desired);const siblingKey=b=>{const keys=b.filter(id=>ps.get(id).length).map(id=>key(ps.get(id)));return keys.length?keys[0]:null};
  const groups=new Map();for(const b of bs){const k=siblingKey(b)||'single:'+b[0];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b)}
  const cohorts=[...groups.values()].map(group=>({group,aim:mean(group.flat().map(desired))})).sort((a,b)=>a.aim-b.aim||stable(a.group[0][0],b.group[0][0]));
  // Pack each cohort close to its actual parents. A backwards pass removes
  // excess drift when neighboring families compete for the same space.
  let last=-Infinity;const spans=[];
  for(const {group,aim} of cohorts){group.sort((a,b)=>mean(a.map(desired))-mean(b.map(desired))||stable(a[0],b[0]));const ordered=group.flat(),span=(ordered.length-1)*g.cross;const start=Math.max(aim-span/2,last+g.cross+12);spans.push({ordered,start,aim,span});last=start+span}
  for(let i=spans.length-2;i>=0;i--){const a=spans[i],b=spans[i+1];a.start=Math.min(a.start,b.start-g.cross-12-a.span)}
  const shift=mean(spans.map(a=>a.aim-a.start-a.span/2));
  for(const a of spans)a.ordered.forEach((id,i)=>placed.set(id,{cross:a.start+i*g.cross+shift,rank:r}));
 }
 const ref=(ids,id)=>{const values=ids.filter(x=>placed.has(x)).map(x=>placed.get(x).cross);return values.length?mean(values):placed.get(id)?.cross??seedIndex.get(id)??0};
 if(levels.has(0))place(0,id=>seedIndex.get(id)??0);
 for(const r of ranks.filter(x=>x<0).reverse())place(r,id=>ref(cs.get(id),id));
 for(const r of ranks.filter(x=>x>0))place(r,id=>ref(ps.get(id),id));
 // Refine both sides without shifting the central family; use relationship
 // intervals to prefer orders with fewer crossings.
 const score=()=>{let crossings=0,length=0;const rails=new Map();for(const f of families){const pa=f.parents.filter(id=>placed.has(id)),ch=f.children.filter(id=>placed.has(id));if(!pa.length||!ch.length)continue;const a=mean(pa.map(id=>placed.get(id).cross));for(const id of ch){const b=placed.get(id),r=placed.get(pa[0]).rank;if(b.rank!==r+1)continue;length+=Math.abs(a-b.cross);if(!rails.has(r))rails.set(r,[]);rails.get(r).push({a,b:b.cross,f:f.id})}}
 for(const arr of rails.values())for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){const x=arr[i],y=arr[j];if(x.f!==y.f&&(x.a-y.a)*(x.b-y.b)<0)crossings++}return crossings*100000+length};
 let best=new Map(placed),bestScore=score();
 for(let i=0;i<4;i++){for(const r of (i%2?ranks:[...ranks].reverse())){if(r===0)continue;place(r,id=>ref(i%2?ps.get(id):cs.get(id),id))}const s=score();if(s<bestScore){bestScore=s;best=new Map(placed)}else{placed.clear();for(const [id,v] of best)placed.set(id,v)}}
 placed.clear();for(const [id,v] of best)placed.set(id,v);
 // Reserve a separate rail lane in each generation gap, including two-union families.
 const axis=new Map();let cursor=42;const size=g.horizontal?g.width:g.height;
 for(const r of ranks){axis.set(r,cursor);const count=families.filter(f=>f.parents.some(id=>rank.get(id)===r)&&f.children.some(id=>rank.get(id)===r+1)).length;cursor+=Math.max(g.step,size+44+count*12)}
 let otherAxis=null;
 if(unranked.length){otherAxis=cursor+50;const chunk=g.horizontal?8:12;unranked.forEach((id,i)=>{const row=Math.floor(i/chunk),n=Math.min(chunk,unranked.length-row*chunk);placed.set(id,{rank:null,cross:(i%chunk-(n-1)/2)*g.cross,axis:otherAxis+row*g.step})})}
 const minCross=Math.min(0,...[...placed.values()].map(n=>n.cross)),positions=new Map();
 for(const [id,n] of placed){const c=n.cross-minCross+48,a=n.rank===null?n.axis:axis.get(n.rank);positions.set(id,{x:g.horizontal?a:c,y:g.horizontal?c:a,person:people.get(id),rank:n.rank})}
 return {positions,geometry:g,otherAxis,W:Math.max(400,...[...positions.values()].map(n=>n.x+g.width+48)),H:Math.max(250,...[...positions.values()].map(n=>n.y+g.height+48))};
}

/** Each family gets one sibling rail, isolated from other families by a lane.
 * All coordinates are expressed as cross-generation/along-generation so
 * horizontal and vertical modes use the identical rules.
 */
export function buildFamilyRoutes({positions,geometry:g,parents,partners,formerPartner=()=>false}){
 const horizontal=g.horizontal,extent=horizontal?g.height:g.width,depth=horizontal?g.width:g.height;
 const ns=new Map([...positions].map(([id,n])=>[id,{id,c:horizontal?n.y:n.x,a:horizontal?n.x:n.y,rank:n.rank}]));
 const known=(fn,id)=>unique(fn(id).map(x=>x.id).filter(x=>ns.has(x)&&x!==id));
 const families=familyGroups([...ns.keys()],id=>known(parents,id));
 const result=[],unions=new Map(),partnerKeys=new Set(),coord=(c,a)=>horizontal?[a,c]:[c,a];
 const path=(points)=>points.map((p,i)=>(i?'L':'M')+coord(...p).map(x=>Math.round(x*100)/100).join(' ')).join(' ');
 const center=n=>n.c+extent/2,mid=n=>n.a+depth/2;
 const add=(kind,id,pairs,lines,dots=[],former=false,exception=false)=>result.push({kind,id,pairs,lines,dots:dots.map(p=>coord(...p)),former,exception});
 const rowObstructed=(l,r)=>[...ns.values()].some(n=>n!==l&&n!==r&&n.c<r.c&&n.c+extent>l.c+extent&&n.a<Math.max(mid(l),mid(r))+2&&n.a+depth>Math.min(mid(l),mid(r))-2);
 // Track unusual generation links separately. A safe outside route avoids
 // drawing a connector through any intervening card.
 const outside=(a,b,index=0)=>{const c=Math.min(...[...ns.values()].map(n=>n.c))-18-(index%4)*7;const low=a.a+depth+12,high=b.a-12;return [[center(a),a.a+depth],[center(a),low],[c,low],[c,high],[center(b),high],[center(b),b.a]]};
 for(const id of ns.keys())for(const other of known(partners,id)){const k=pair(id,other);if(partnerKeys.has(k))continue;partnerKeys.add(k);let l=ns.get(id),r=ns.get(other);if(l.c>r.c)[l,r]=[r,l];const sameRow=Math.abs(l.a-r.a)<1,gap=r.c-l.c-extent,clear=sameRow&&gap>=12&&!rowObstructed(l,r);const former=formerPartner(id,other);
  if(clear){const c=(l.c+extent+r.c)/2,a=mid(l);unions.set(k,{c,a});add('union',k,[[id,other]],[path([[l.c+extent,a],[r.c,a]])]) ;result.at(-1).former=former}
  else{const c=Math.min(l.c,r.c)-12,a=Math.min(l.a,r.a)-12;add('union',k,[[id,other]],[path([[center(l),l.a],[center(l),a],[c,a],[center(r),a],[center(r),r.a]])],[],former,true)}
 }
 const groupsByGap=new Map(),exceptions=[];
 for(const f of families){const ps=f.parents.map(id=>ns.get(id)),cs=f.children.map(id=>ns.get(id));
  if(ps.every(n=>n.rank!==null&&n.rank===ps[0].rank&&Math.abs(n.a-ps[0].a)<1)&&cs.every(n=>n.rank===ps[0].rank+1&&Math.abs(n.a-cs[0].a)<1)&&cs[0].a-ps[0].a-depth>=28){const k=ps[0].rank;if(!groupsByGap.has(k))groupsByGap.set(k,[]);groupsByGap.get(k).push({f,ps,cs})}
  else exceptions.push({f,ps,cs});
 }
 for(const groups of groupsByGap.values()){
  const ports=new Map();for(const group of groups){const {f,ps,cs}=group;group.union=ps.length===2?unions.get(f.id):null;group.aim=mean(cs.map(center));if(!group.union)for(const p of ps){if(!ports.has(p.id))ports.set(p.id,[]);ports.get(p.id).push(group)}}
  const sourcePort=(p,group)=>{const list=ports.get(p.id)||[];list.sort((a,b)=>a.aim-b.aim||a.f.id.localeCompare(b.f.id));return center(p)+(list.indexOf(group)-(list.length-1)/2)*Math.min(12,extent/Math.max(2,list.length+1))};
  for(const group of groups){group.sources=group.union?[group.union.c]:group.ps.map(p=>sourcePort(p,group));group.targets=group.cs.map(center);group.lo=Math.min(...group.sources,...group.targets);group.hi=Math.max(...group.sources,...group.targets)}
  // Two overlapping family rails can be placed in either order. Choose
  // the order that causes fewer stem/rail crossings, and reuse a lane only
  // when the families have disjoint intervals.
  const inside=(x,g)=>x>g.lo+1&&x<g.hi-1;
  const aboveCost=(a,b)=>a.targets.filter(x=>inside(x,b)).length+b.sources.filter(x=>inside(x,a)).length;
  const overlap=(a,b)=>a.lo<b.hi+10&&b.lo<a.hi+10;
  groups.sort((a,b)=>(a.hi-a.lo)-(b.hi-b.lo)||a.lo-b.lo||a.f.id.localeCompare(b.f.id));
  for(let pass=0;pass<groups.length;pass++){let moved=false;for(let i=0;i<groups.length-1;i++){const a=groups[i],b=groups[i+1];if(overlap(a,b)&&aboveCost(b,a)<aboveCost(a,b)){groups[i]=b;groups[i+1]=a;moved=true}}if(!moved)break}
  let laneCount=0;
  for(let i=0;i<groups.length;i++){const q=groups[i];q.lane=Math.max(0,...groups.slice(0,i).filter(p=>overlap(p,q)).map(p=>p.lane+1));laneCount=Math.max(laneCount,q.lane+1)}
  for(const q of groups){const {f,ps,cs,union,sources,targets,lo,hi,lane}=q,bottom=ps[0].a+depth,top=cs[0].a;const rail=bottom+16+(top-bottom-32)*(lane+1)/(laneCount+1);
   const lines=[],dots=[];if(union){lines.push(path([[union.c,union.a],[union.c,rail]]));dots.push([union.c,union.a])}else ps.forEach((p,i)=>lines.push(path([[sources[i],p.a+depth],[sources[i],rail]])));
   if(hi>lo)lines.push(path([[lo,rail],[hi,rail]]));targets.forEach((c,i)=>lines.push(path([[c,rail],[c,cs[i].a]])));
   add('family',f.id,ps.flatMap(p=>cs.map(c=>[p.id,c.id])),lines,dots);
  }
 }
 for(const {f,ps,cs} of exceptions)for(const p of ps)for(const c of cs)add('family',f.id+':'+p.id+':'+c.id,[[p.id,c.id]],[path(outside(p,c,result.length))],[],false,true);
 return result;
}

/** At a crossing of unrelated lines, break the cross-generation rail
 * around the through-stem. Actual junctions remain continuous. This prevents
 * four-way intersections from visually implying a new family relationship.
 */
export function separateCrossings(routes,horizontal=false,radius=4){
 const segments=[];
 const decode=line=>[...line.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(x=>[Number(x[1]),Number(x[2])]);
 for(const route of routes)for(const [lineIndex,line] of route.lines.entries()){
  const pts=decode(line);for(let i=1;i<pts.length;i++)segments.push({route,lineIndex,i:i-1,a:pts[i-1],b:pts[i]});
 }
 const isExtra=r=>r.kind==='sibling'||r.kind==='declared_kin';
 const preferredAxis=horizontal?1:0;
 for(const s of segments){
  const extra=isExtra(s.route);
  const xAxis=extra?(s.a[0]===s.b[0]?1:0):preferredAxis,yAxis=1-xAxis;
  if((!extra&&s.route.kind!=='family')||s.a[yAxis]!==s.b[yAxis]||s.a[xAxis]===s.b[xAxis])continue;
  const cuts=[],lo=Math.min(s.a[xAxis],s.b[xAxis]),hi=Math.max(s.a[xAxis],s.b[xAxis]),level=s.a[yAxis];
  for(const t of segments){if(t.route===s.route||(!extra&&t.route.kind!=='family')||(extra&&isExtra(t.route)&&xAxis!==preferredAxis)||t.a[xAxis]!==t.b[xAxis]||t.a[yAxis]===t.b[yAxis])continue;const at=t.a[xAxis];if(at>lo+radius&&at<hi-radius&&level>Math.min(t.a[yAxis],t.b[yAxis])+1&&level<Math.max(t.a[yAxis],t.b[yAxis])-1)cuts.push(at)}
  if(!cuts.length)continue;const sorted=unique(cuts).sort((a,b)=>a-b),ranges=[];for(const c of sorted){const l=c-radius,r=c+radius;const last=ranges.at(-1);if(last&&l<last[1])last[1]=Math.max(last[1],r);else ranges.push([l,r])}
  const pieces=[];let from=lo;for(const [l,r] of ranges){if(l>from)pieces.push([from,l]);from=r}if(from<hi)pieces.push([from,hi]);s.pieces=pieces.map(([l,r])=>{const a=[0,0],b=[0,0];a[xAxis]=l;b[xAxis]=r;a[yAxis]=b[yAxis]=level;return 'M'+a.join(' ')+' L'+b.join(' ')});
 }
 const output=new Map();for(const s of segments){if(!output.has(s.route.id+'|'+s.route.kind))output.set(s.route.id+'|'+s.route.kind,[]);output.get(s.route.id+'|'+s.route.kind).push(...(s.pieces||['M'+s.a.join(' ')+' L'+s.b.join(' ')]))}
 return routes.map(route=>({...route,displayLines:output.get(route.id+'|'+route.kind)||route.lines}));
}

