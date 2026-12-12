import test from 'node:test';
import assert from 'node:assert/strict';
import {collectLocalLinks,verifyLocalLinks} from '../scripts/static-links.mjs';
test('release validates internal page and media paths before deployment',()=>{
 const targets=new Set();
 collectLocalLinks(targets,'<a href="/">Home</a><a href="/section/?q=s">Search</a><img src="/api/media?id=file.png"><a href="https://other.example/x">Link</a>','index.html','https://kynetra.in');
 assert.deepEqual([...targets],['','section','media/file.png']);
 const files={'index.html':true,'section/index.html':true,'media/file.png':true};
 assert.doesNotThrow(()=>verifyLocalLinks(targets,files));
 delete files['section/index.html'];
 assert.throws(()=>verifyLocalLinks(targets,files),/Missing internal release target/);
});
