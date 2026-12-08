import test from 'node:test';
import assert from 'node:assert/strict';
import {reader,decorate} from '../lib/reader.js';
const a={id:'one',slug:'field-note',title:'Field note',status:'published',html:'<h1>Field note</h1><h2>Catchment</h2><p>Research</p>',updatedAt:'2026-12-07T00:00:00Z',category:'Geography'};
test('public reader includes canonical article, body and outline in first HTML response',()=>{
 const r=reader({route:'/article/field-note',articles:[a],article:a});assert.equal(r.status,200);assert.match(r.body,/application\/ld\+json/);assert.match(r.body,/https:\/\/kynetra.in\/article\/field-note/);assert.match(r.body,/href="#section-1"/);
 assert.equal((r.body.match(/<h1>/g)||[]).length,1);assert.match(r.body,/<p>Research<\/p>/);
});
test('unknown article has HTTP 404 and retired slug can redirect',()=>{
 assert.equal(reader({route:'/article/missing'}).status,404);
 assert.deepEqual(reader({route:'/article/old',redirect:a}),{status:308,location:'/article/field-note'});
});
test('homepage with one publication contains only real titles and sections',()=>{
 const r=reader({route:'/',articles:[a]});assert.match(r.body,/Field note/);assert.doesNotMatch(r.body,/Trending|Most read/);
});
