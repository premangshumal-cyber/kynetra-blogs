import postgres from 'postgres';
let client;
export function database() {
  if(!process.env.DATABASE_URL) return null;
  if(!client) client=postgres(process.env.DATABASE_URL,{max:2,prepare:false,idle_timeout:20,connect_timeout:10,ssl:'require'});
  const queryFor=connection=>async(text,params=[])=>({rows:await connection.unsafe(text,params)});
  return {query:queryFor(client), transaction:fn=>client.begin(tx=>fn(queryFor(tx))), close:()=>client.end()};
}

