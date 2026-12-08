import {withDatabase} from '../lib/active-storage.js';
import {identity,createUser,passwordLogin} from '../lib/accounts.js';
import {database} from '../lib/database.js';
import {problem} from '../lib/repository.js';
export function accountsHandler(db=database()){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
   if(!db)throw problem(503,'Named accounts require a configured PostgreSQL database.');
   if(req.method!=='POST')throw problem(405,'Method not allowed');
   const action=req.body?.action;
   if(action==='login')return res.json(await passwordLogin(req,res,db));
   const admin=await identity(req,db);if(admin?.role!=='administrator')throw problem(403,'Administrator access required');
   if(action==='create')await createUser(db,req.body);
   else if(action==='disable'){
    if(req.body.id===admin.id)throw problem(409,'Use a different administrator to disable this account.');
    await db.transaction(async q=>{await q('UPDATE studio_users SET enabled=false WHERE id=$1',[req.body.id]);await q('DELETE FROM studio_sessions WHERE user_id=$1',[req.body.id])});
   }else if(action!=='list')throw problem(400,'Unknown account action');
   return res.json((await db.query('SELECT id,username,role,enabled FROM studio_users ORDER BY username')).rows);
  }catch(e){return res.status(e.httpStatus||500).json({error:e.httpStatus?e.message:'Account operation unavailable.'})}
 };
}
export default withDatabase((req,res,db)=>accountsHandler(db)(req,res));
