import pg from'pg';
import{membershipStore}from'../../../packages/core/src/index.js';
import{handle}from'./app.js';
interface Env{APP_ENV:string;HYPERDRIVE:{connectionString:string}}
const connect=async(env:Env)=>{const client=new pg.Client({connectionString:env.HYPERDRIVE.connectionString,connectionTimeoutMillis:1500});await client.connect();return client};
export default{
  fetch(request:Request,env:Env){
    return handle(request,{
      environment:env.APP_ENV,
      // No login exists yet, so every protected route answers 401 until Phase 2.
      authenticator:{authenticate:async()=>null},
      members:async()=>{const c=await connect(env);return{store:membershipStore(c),close:()=>c.end()}},
      checks:{database:async()=>{const c=await connect(env);try{await c.query('SELECT 1')}finally{await c.end()}}},
    });
  },
};
