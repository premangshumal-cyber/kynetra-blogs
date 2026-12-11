import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePortal} from '../lib/seo.js';
import {selectNotices} from '../lib/static-search.js';
const at=new Date('2026-12-10T18:30:01Z');
const row={id:'a',kind:'phd',region:'Assam',title:'National Testing Agency',heading:' national testing agency ',
 core:' national testing agency atmospheric science ',context:' geography ',document:' ',state:'published',
 publish_at:'2026-11-01T08:00:00Z',closes:'2026-12-11',terms:[{kind:'subject',id:1,name:'Atmospheric Science'},{kind:'subject',id:2,name:'Geography'}]};
test('static search keeps subject counts and filters while matching acronyms',()=>{
 const {record,facets}=selectNotices([row],{q:'NTA',kind:'phd',subject:'2',region:'Assam'},at);
 assert.equal(record.items.length,1);assert.equal(facets.counts.Geography,1);assert.equal(facets.counts['Atmospheric Science'],1);
 assert.equal(selectNotices([row],{q:'Climate Science'},at).record.items.length,1);
 assert.equal(selectNotices([row],{q:'NTA',region:'Goa'},at).record.items.length,0);
});
test('static archive changes on the Kolkata date boundary',()=>{
 const expired={...row,closes:'2026-12-10'};
 assert.equal(selectNotices([expired],{},at).record.items.length,0);
 assert.equal(selectNotices([expired],{archive:'1'},at).record.items[0].status,'archived');
 assert.equal(selectNotices([expired],{},new Date('2026-12-10T18:29:59Z')).record.items.length,1);
});

test('legacy nationwide facet resolves for public reads',()=>{
 assert.equal(parsePortal('/state-government-jobs/all-india',{},[]).region,'All India');
});
