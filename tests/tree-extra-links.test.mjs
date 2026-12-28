import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExtraRoutes,selectExtraLinks,isolatedCards} from '../src/core/tree-extra-links.mjs';
import {separateCrossings} from '../src/core/tree-layout.mjs';
const geometry={width:180,height:90,horizontal:false};
const positions=new Map([['dad',{x:45,y:45}],['aunt',{x:500,y:45}],['mom',{x:270,y:45}],['child',{x:45,y:230}],['cousin',{x:500,y:230}],['unknown',{x:810,y:45}]]);
const primaryRoutes=[{id:'known',kind:'family',pairs:[['dad','child'],['mom','child']],lines:['M135 135 L135 230','M360 135 L360 180','M135 180 L360 180'],dots:[]}];
const r=(id,person_id,related_id,kind,status='confirmed')=>({id,person_id,related_id,kind,status,metadata:{}});
const relations=[r('one','dad','aunt','sibling'),r('two','child','cousin','declared_kin'),r('redundant','dad','mom','sibling'),r('rejected','dad','unknown','sibling','rejected'),r('hidden','dad','not-visible','sibling')];
test('necessary links connect visible isolated cards without inventing missing parents',()=>{
 const {chosen,redundant}=selectExtraLinks({positions,primaryRoutes,relations,focus:'child'});
 assert.deepEqual(chosen.map(r=>r.id).sort(),['one','two']);assert.equal(redundant,1);
 const all=selectExtraLinks({positions,primaryRoutes,relations,focus:'child',showAll:true});assert.deepEqual(all.chosen.map(r=>r.id).sort(),['one','redundant','two']);
 const result=buildExtraRoutes({positions,geometry,primaryRoutes,relations,focus:'child'});
 assert.equal(result.unrouted.length,0);assert.deepEqual(isolatedCards(positions,[...primaryRoutes,...result.routes],'child'),['unknown']);
 for(const route of result.routes){assert.ok(relations.some(r=>r.id===route.relation.id));assert.equal(route.pairs.length,1);for(const d of route.lines){const pts=[...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(x=>[+x[1],+x[2]]);for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i-1],[X,Y]=pts[i];assert.ok(x===X||y===Y);
  for(const n of positions.values()){const hit=x===X?x>n.x+.1&&x<n.x+geometry.width-.1&&Math.max(y,Y)>n.y+.1&&Math.min(y,Y)<n.y+geometry.height-.1:y>n.y+.1&&y<n.y+geometry.height-.1&&Math.max(x,X)>n.x+.1&&Math.min(x,X)<n.x+geometry.width-.1;assert.ok(!hit,'extra link crossed a card')}
 }}}
});
test('supplemental crossing is cut while main lineage remains continuous',()=>{
 const base={id:'p',kind:'family',lines:['M50 0 L50 100'],pairs:[],dots:[]};
 const extra={id:'s',kind:'sibling',lines:['M0 50 L100 50'],pairs:[],dots:[]};
 const [a,b]=separateCrossings([base,extra]);
 assert.deepEqual(a.displayLines,base.lines);assert.deepEqual(b.displayLines,['M0 50 L46 50','M54 50 L100 50']);
});
