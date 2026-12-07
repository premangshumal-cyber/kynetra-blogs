import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, verifyBackup } from '../lib/backup.js';
const article={id:'stable',title:'বাংলা',slug:'বাংলা',status:'draft',html:'<table><tr><td>১</td></tr></table>'};
test('backup round trip retains bytes of saved fields and excludes unsaved edits',()=>{
  const source={articles:[article],ads:[],version:2};
  assert.deepEqual(verifyBackup(makeBackup({...source,unsavedArticle:{title:'local'}})),source);
});
test('corrupted backups and duplicate articles are refused',()=>{
  const backup=makeBackup({articles:[article],ads:[],version:0});
  backup.snapshot.articles=[];
  assert.throws(()=>verifyBackup(backup));
  assert.throws(()=>makeBackup({articles:[article,article],ads:[],version:0}));
});
