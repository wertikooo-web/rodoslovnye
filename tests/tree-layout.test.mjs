import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutTree,TREE_GEOMETRY} from '../src/core/tree-layout.mjs';

const person=id=>({id});
const rows=[['grandfather','grandmother'],['father','mother'],['focus','spouse','sister'],['child','other']].map(r=>r.map(person));
const relationships=[['grandfather','father'],['grandmother','father'],['father','focus'],['mother','focus'],['father','sister'],['mother','sister'],['focus','child'],['spouse','child']];
const couples=[['grandfather','grandmother'],['father','mother'],['focus','spouse']];
const parents=id=>relationships.filter(r=>r[1]===id).map(r=>person(r[0]));
const children=id=>relationships.filter(r=>r[0]===id).map(r=>person(r[1]));
const partners=id=>couples.filter(r=>r.includes(id)).map(r=>person(r.find(x=>x!==id)));
const get=mode=>layoutTree({rows,focus:'focus',mode,parents,children,partners});

test('every geometry retains the same people, including unranked records',()=>{
  for(const mode of Object.keys(TREE_GEOMETRY)){
    const l=get(mode);
    assert.equal(l.positions.size,9);
    assert.equal(l.positions.get('other').rank,null);
    assert.ok(l.otherAxis>0);
  }
});
test('horizontal generations extend left to right; partners share a column',()=>{
  const {positions:p}=get('horizontal');
  assert.ok(p.get('grandfather').x<p.get('father').x);
  assert.ok(p.get('father').x<p.get('focus').x);
  assert.ok(p.get('focus').x<p.get('child').x);
  assert.equal(p.get('focus').x,p.get('spouse').x);
  assert.notEqual(p.get('focus').y,p.get('spouse').y);
});
test('vertical generations extend top to bottom and compact cards are smaller',()=>{
  const a=get('vertical'),b=get('compact');
  assert.ok(a.positions.get('father').y<a.positions.get('focus').y);
  assert.ok(a.positions.get('focus').y<a.positions.get('child').y);
  assert.ok(a.geometry.width>b.geometry.width);
  assert.ok(a.geometry.height>b.geometry.height);
  assert.ok(b.positions.get('child').y-b.positions.get('focus').y < a.positions.get('child').y-a.positions.get('focus').y);
});
test('layouts have no overlapping cards or out-of-bounds positions',()=>{
  for(const mode of Object.keys(TREE_GEOMETRY)){
    const {positions,geometry:g,W,H}=get(mode),ns=[...positions.values()];
    for(const [i,a] of ns.entries()){
      assert.ok(a.x>=0&&a.y>=0&&a.x+g.width<=W&&a.y+g.height<=H);
      for(const b of ns.slice(i+1))assert.ok(a.x+g.width<=b.x||b.x+g.width<=a.x||a.y+g.height<=b.y||b.y+g.height<=a.y);
    }
  }
});


import {buildFamilyRoutes} from '../src/core/tree-layout.mjs';
test('a parental couple has one shared sibling rail; horizontal uses the same logic',()=>{
 for(const mode of Object.keys(TREE_GEOMETRY)){
  const {positions,geometry}=get(mode);
  const routes=buildFamilyRoutes({positions,geometry,parents,partners});
  const family=routes.find(r=>r.kind==='family'&&r.pairs.some(([a,b])=>a==='father'&&b==='focus'));
  assert.ok(family);assert.equal(family.pairs.length,4);assert.equal(family.lines.length,4);assert.equal(family.dots.length,1);
  assert.ok(!family.exception);
  for(const r of routes)for(const line of r.lines){
   const coords=[...line.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(x=>[Number(x[1]),Number(x[2])]);
   for(let i=1;i<coords.length;i++){const [x,y]=coords[i-1],[X,Y]=coords[i];assert.ok(x===X||y===Y,'orthogonal path');
    for(const n of positions.values()){
     const hit=x===X?x>n.x+.1&&x<n.x+geometry.width-.1&&Math.max(y,Y)>n.y+.1&&Math.min(y,Y)<n.y+geometry.height-.1:y>n.y+.1&&y<n.y+geometry.height-.1&&Math.max(x,X)>n.x+.1&&Math.min(x,X)<n.x+geometry.width-.1;
     assert.ok(!hit,'route crosses a card: '+r.id+' '+n.person.id);
    }
   }
  }
 }
});
test('half siblings get independent rails and no invented partner relationship',()=>{
 const people=['a','b','c','d','e','f'].map(person);
 const rel=[['a','d'],['b','d'],['a','e'],['c','e'],['a','f'],['c','f']];
 const pa=id=>rel.filter(r=>r[1]===id).map(r=>person(r[0])),ch=id=>rel.filter(r=>r[0]===id).map(r=>person(r[1])),par=id=>id==='a'?[person('b'),person('c')]:['b','c'].includes(id)?[person('a')]:[];
 const l=layoutTree({rows:[people],focus:'a',mode:'vertical',parents:pa,children:ch,partners:par});
 const r=buildFamilyRoutes({...l,parents:pa,partners:par});const fam=r.filter(x=>x.kind==='family');
 assert.equal(fam.length,2);assert.equal(r.filter(x=>x.kind==='union').length,2);
 assert.equal(fam.filter(x=>x.pairs.some(([a,b])=>b==='d')).length,1);
 assert.ok(fam.every(x=>new Set(x.pairs.map(p=>p[1])).size<=2));
});
import {separateCrossings} from '../src/core/tree-layout.mjs';
test('unrelated crossing has a gap, its own family junction stays continuous',()=>{
 const a={id:'a',kind:'family',pairs:[],dots:[],lines:['M0 50 L100 50','M20 20 L20 50']},b={id:'b',kind:'family',pairs:[],dots:[],lines:['M70 10 L70 90']};
 const [x,y]=separateCrossings([a,b]);
 assert.deepEqual(x.displayLines,['M0 50 L66 50','M74 50 L100 50','M20 20 L20 50']);assert.deepEqual(y.displayLines,b.lines);
});
