import test from 'node:test';
import assert from 'node:assert/strict';
import {enquiryReply,desktopLink} from '../lib/enquiry-reply.js';
const row={id:'33111333-aaaa-4123-ad12-123451234567',created_at:'2025-12-31T20:00:00Z'};
const make=(fields={})=>enquiryReply({...row,document:{name:'মাল & Asha',email:'reader+1@example.org',subject:'Re: Admission #1 & fees?',message:'private incoming data',...fields}},'2026-12-31T20:00:00Z');
test('one recipient, personalised reply, blank writing space, IST reference and year',()=>{
 const r=make(),u=new URL(desktopLink(r)),body=u.searchParams.get('body');
 assert.equal(u.protocol,'mailto:');
 assert.equal(decodeURIComponent(u.pathname),'reader+1@example.org');
 assert.deepEqual([...u.searchParams.keys()],['subject','body']);
 assert.equal(u.searchParams.get('subject'),'Re: Admission #1 & fees? | Kynetra Academic & Careers [KYN-2026-33111333AAAA4123AD12123451234567]');
 assert.ok(body.includes(r.ref)&&body.includes('Dear মাল & Asha,')&&body.includes('© 2027'));
 assert.match(body,/Careers\.(\r\n){4}If you need/);
 assert.match(body,/Warm regards,\r\nKynetra Support Team/);
 assert.ok(body.includes('support@kynetra.in')&&body.includes('https://kynetra.in/privacy'));
 assert.doesNotMatch(body,/private incoming data|\{\{|\[Your response\]/);
});
test('bad addresses and header injection never add recipients',()=>{
 for(const email of ['one@x.in,other@y.in','a@x.in?bcc=z@z.in','a@x.in%0a','a@x.in\r\nBcc: x@y.in','one@x.in;two@y.in',''])assert.equal(make({email}),null);
 const url=new URL(desktopLink(make({subject:'A\nBcc: &bcc=other@test.invalid',name:'\n'})));
 assert.doesNotMatch(url.searchParams.get('subject'),/[\n\r]/);
 assert.equal(url.searchParams.has('bcc'),false);
 assert.match(url.searchParams.get('body'),/Dear Reader,/);
});
test('long UTF-8 inputs fit the desktop link budget without losing the reference or footer',()=>{
 const r=make({name:'অ'.repeat(90),subject:'য'.repeat(160),email:'a'.repeat(60)+'@example.org'});
 const url=new URL(desktopLink(r));
 assert.ok(url.href.length<=2000);
 assert.ok(url.searchParams.get('subject').includes(r.ref));
 assert.ok(url.searchParams.get('body').includes(r.copyright));
});
