/** Layout only: the caller decides which people and relationships are visible. */
export const TREE_GEOMETRY = Object.freeze({
  compact: Object.freeze({width:176,height:80,cross:192,step:112,horizontal:false}),
  vertical: Object.freeze({width:240,height:132,cross:292,step:280,horizontal:false}),
  horizontal: Object.freeze({width:240,height:132,cross:166,step:355,horizontal:true}),
  full: Object.freeze({width:240,height:132,cross:310,step:245,horizontal:false}),
});

const mean = xs => xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : 0;

export function layoutTree({rows,focus,mode,parents,children,partners,siblings=()=>[]}) {
  const geometry = TREE_GEOMETRY[mode] || TREE_GEOMETRY.compact;
  const people = new Map(rows.flat().map(p=>[p.id,p]));
  const ids = [...people.keys()];
  const idsOf = (fn,id) => [...new Set(fn(id).map(p=>p.id).filter(x=>people.has(x)))];
  const adj = new Map(ids.map(id=>[id,idsOf(partners,id)]));
  const rank = new Map([[focus,0]]), queue=[focus];
  for(let i=0;i<queue.length;i++){
    const id=queue[i], g=rank.get(id);
    for(const [list,d] of [[idsOf(parents,id),-1],[idsOf(children,id),1],[adj.get(id)||[],0],[idsOf(siblings,id),0]]){
      for(const x of list) if(!rank.has(x)){rank.set(x,g+d);queue.push(x)}
    }
  }
  // Unranked records remain visible in a separate area rather than disappearing
  // or being assigned a fictitious relation to the selected person.
  const unranked=ids.filter(id=>!rank.has(id));
  const levels=new Map();
  for(const id of ids){if(!rank.has(id))continue;const g=rank.get(id);if(!levels.has(g))levels.set(g,[]);levels.get(g).push(id)}
  const sorted=[...levels.keys()].sort((a,b)=>a-b);
  const placed=new Map();
  const order=(members,desired)=>{
    const left=new Set(members),blocks=[];
    while(left.size){
      const seed=[...left].sort((a,b)=>desired(a)-desired(b)||a.localeCompare(b))[0];
      const component=[],q=[seed];left.delete(seed);
      for(let i=0;i<q.length;i++){const id=q[i];component.push(id);for(const n of adj.get(id))if(left.has(n)){left.delete(n);q.push(n)}}
      const start=component.filter(id=>adj.get(id).filter(x=>component.includes(x)).length<=1).sort((a,b)=>desired(a)-desired(b)||a.localeCompare(b))[0]||seed;
      const chain=[start],rest=new Set(component.filter(x=>x!==start));
      while(rest.size){const next=adj.get(chain.at(-1)).find(x=>rest.has(x))||[...rest].sort()[0];chain.push(next);rest.delete(next)}
      blocks.push(chain);
    }
    return blocks.sort((a,b)=>mean(a.map(desired))-mean(b.map(desired))||a[0].localeCompare(b[0])).flat();
  };
  const put=(g,desired)=>{
    const ordered=order(levels.get(g)||[],desired),center=mean(ordered.map(desired));
    ordered.forEach((id,i)=>placed.set(id,{cross:center+(i-(ordered.length-1)/2)*geometry.cross,axis:(g-sorted[0])*geometry.step,rank:g}));
  };
  const seedOrder=new Map((rows.find(row=>row.some(x=>x.id===focus))||[]).map((x,i)=>[x.id,i*geometry.cross]));
  put(0,id=>seedOrder.get(id)||0);
  for(const g of sorted.filter(x=>x<0).reverse())put(g,id=>mean(idsOf(children,id).filter(x=>placed.has(x)).map(x=>placed.get(x).cross)));
  for(const g of sorted.filter(x=>x>0))put(g,id=>mean(idsOf(parents,id).filter(x=>placed.has(x)).map(x=>placed.get(x).cross)));
  const lastAxis=(sorted.at(-1)-sorted[0])*geometry.step;
  let otherAxis=null;
  if(unranked.length){
    otherAxis=lastAxis+geometry.step+90;
    const chunk=geometry.horizontal?8:12;
    for(let i=0;i<unranked.length;i+=chunk){
      const group=unranked.slice(i,i+chunk);
      group.forEach((id,j)=>placed.set(id,{cross:(j-(group.length-1)/2)*geometry.cross,axis:otherAxis+Math.floor(i/chunk)*geometry.step,rank:null}));
    }
  }
  const minCross=Math.min(0,...[...placed.values()].map(n=>n.cross)),positions=new Map();
  for(const [id,n] of placed){
    const cross=n.cross-minCross+35, axis=n.axis+35;
    positions.set(id,{x:geometry.horizontal?axis:cross,y:geometry.horizontal?cross:axis,person:people.get(id),rank:n.rank});
  }
  const W=Math.max(400,...[...positions.values()].map(n=>n.x+geometry.width+35));
  const H=Math.max(250,...[...positions.values()].map(n=>n.y+geometry.height+35));
  return {positions,W,H,geometry,otherAxis:otherAxis===null?null:otherAxis+35};
}
