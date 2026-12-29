// Offline, deterministic score manifest assembly. Never contacts a database,
// downloads a model, publishes a commit, or reads a secret. The caller supplies
// a separately verified live public catalogue and preview cosine score matrix.
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {concepts,model} from '../lib/discovery/model.js';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function fail(message){throw Error(message)}
function fields(v,keys){return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))}
export function generateScoreModule(catalogue,matrix,topics=concepts,expectedModel=model){
 if(!Array.isArray(catalogue)||!catalogue.length||catalogue.length>5000)fail('Expected bounded nonempty public catalogue');
 const byId=new Map();for(const entry of catalogue){
  if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string'||!uuid.test(entry[0])||!Number.isSafeInteger(entry[1])||entry[1]<1||byId.has(entry[0]))fail('Invalid or duplicate public ID/revision');
  byId.set(...entry);
 }
 if(!fields(matrix,['model','topics'])||matrix.model!==expectedModel||!Array.isArray(matrix.topics)||matrix.topics.length!==topics.length)fail('Model or topic mismatch');
 const ids=[...byId.keys()].sort(),allowed=new Set(topics),byTopic=new Map();
 for(const entry of matrix.topics){
  if(!Array.isArray(entry)||entry.length!==2||!allowed.has(entry[0])||byTopic.has(entry[0])||!Array.isArray(entry[1])||entry[1].length!==ids.length)fail('Invalid topic or coverage');
  const rows=new Map();for(const row of entry[1]){
   if(!Array.isArray(row)||row.length!==3||!byId.has(row[0])||byId.get(row[0])!==row[1]||rows.has(row[0])||!Number.isInteger(row[2])||Math.abs(row[2])>1000000)fail('Stale, extra, duplicate or invalid score');
   rows.set(row[0],row[2]);
  }
  if(rows.size!==ids.length)fail('Missing score');byTopic.set(entry[0],ids.map(id=>rows.get(id)));
 }
 return '// E5 Small q8, cosine similarity in millionths. Public notice IDs and revisions only.\nexport const notices='+JSON.stringify(ids.map(id=>[id,byId.get(id)]))+';\nexport const scores=new Map([\n'+topics.map(topic=>JSON.stringify([topic,byTopic.get(topic)])).join(',\n')+'\n]);\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==5)fail('Usage: node scripts/refresh-score-manifest.mjs public-catalogue.json preview-scores.json candidate-scores.js');
 const [catalogue,matrix]=await Promise.all(process.argv.slice(2,4).map(async p=>JSON.parse(await readFile(p,'utf8'))));
 // Refuse to silently overwrite an existing release file. Review candidate and
 // compare live IDs/revisions again before explicitly replacing it in a PR.
 await writeFile(process.argv[4],generateScoreModule(catalogue,matrix),{flag:'wx'});
 console.log('Candidate written; review and rerun live catalogue comparison before release.');
}
