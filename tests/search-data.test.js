import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchData} from '../web/search-data.js';
test('Search Console CSV uses exported rows, handles missing metrics and rejects bad input',()=>{
 const data=searchData('\ufeffTop queries,Clicks,Impressions,CTR,Position\r\n"data, science",1,5,20%,3\r\nchemistry,2,15,13.33%,7\r\n');
 assert.equal(data.total,3);assert.equal(data.views,20);assert.equal(data.ctr,'15.00%');assert.equal(data.position,'6.0');
 assert.equal(data.items[1].label,'data, science');
 assert.equal(searchData('Date,Clicks,Impressions\n2026-12-08,0,0').ctr,'—');
 assert.throws(()=>searchData('Date,Clicks,Impressions\n2026-12-08,4,0'));
 assert.throws(()=>searchData('username,password\nabc,test'));
});
