import {test} from 'node:test';import assert from 'node:assert/strict';import {auditFamily} from '../src/audit.js';
const p=[{id:'a',full_name:'A'},{id:'b',full_name:'B'}];const r=(id,person_id,related_id,kind='parent_child')=>({id,person_id,related_id,kind});
test('valid family',()=>assert.equal(auditFamily(p,[r('1','a','b')]).length,0));
test('cycle',()=>assert.ok(auditFamily(p,[r('1','a','b'),r('2','b','a')]).some(x=>x.type==='ancestry_cycle')));
test('reverse duplicate partner',()=>assert.ok(auditFamily(p,[r('1','a','b','partner'),r('2','b','a','partner')]).some(x=>x.type==='duplicate_relation')));
test('self and missing person',()=>assert.ok(auditFamily(p,[r('1','a','a'),r('2','a','z')]).some(x=>x.type==='missing_person')));
