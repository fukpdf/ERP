import pg from'pg';
import{DurableObject}from'cloudflare:workers';
import{membershipStore}from'../../../packages/core/src/index.js';
import{createAuth,handleApi,type Mailer}from'../../../packages/identity/src/index.js';
import{handle}from'./app.js';
interface Env{APP_ENV:string;APP_URL:string;AUTH_SECRET?:string;HYPERDRIVE:{connectionString:string};AUTH_HYPERDRIVE:{connectionString:string};API:DurableObjectNamespace;ASSETS?:Fetcher}
const connect=async(connectionString:string)=>{const c=new pg.Client({connectionString,connectionTimeoutMillis:2000});await c.connect();return c};
/**
 * Runs authentication and API work. On the Free plan a Worker request has 10 ms of CPU, too little for a
 * safe password hash; a SQLite-backed Durable Object request is documented at 30 s.
 */
export class ApiObject extends DurableObject<Env>{
  async fetch(request:Request):Promise<Response>{
    const env=this.env;
    const[app,authDb]=await Promise.all([connect(env.HYPERDRIVE.connectionString),connect(env.AUTH_HYPERDRIVE.connectionString)]);
    const pool=new pg.Pool({connectionString:env.AUTH_HYPERDRIVE.connectionString,max:3});
    // No email provider has been approved. Only the local environment stores messages, for testing.
    const mailer:Mailer={async send(m){if(env.APP_ENV!=='local')throw new Error('No email provider configured');await authDb.query('INSERT INTO auth.dev_mail(recipient,kind,url) VALUES($1,$2,$3)',[m.to,m.kind,m.url])}};
    try{
      const auth=createAuth({pool,secret:env.AUTH_SECRET??'',baseURL:env.APP_URL,mailer});
      const response=await handleApi(request,{auth,app,authDb,mailer,baseURL:env.APP_URL});
      return new Response(await response.arrayBuffer(),response);
    }finally{await Promise.allSettled([app.end(),authDb.end(),pool.end()])}
  }
}
const shard=(s:string)=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return`api-${Math.abs(h)%16}`};
export default{
  fetch(request:Request,env:Env){
    const path=new URL(request.url).pathname;
    if(path.startsWith('/api/auth/')||(path.startsWith('/api/v1/')&&path!=='/api/v1/modules')){
      // Spread callers over 16 objects so one object is not a bottleneck.
      return env.API.get(env.API.idFromName(shard(request.headers.get('cf-connecting-ip')??'local'))).fetch(request);
    }
    return handle(request,{
      environment:env.APP_ENV,authenticator:{authenticate:async()=>null},
      members:async()=>{const c=await connect(env.HYPERDRIVE.connectionString);return{store:membershipStore(c),close:()=>c.end()}},
      checks:{database:async()=>{const c=await connect(env.HYPERDRIVE.connectionString);try{await c.query('SELECT 1')}finally{await c.end()}}},
    });
  },
};
