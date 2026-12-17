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
