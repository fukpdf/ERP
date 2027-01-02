// Minimal declarations; the full Workers types conflict with the Node types used by the rest of the workspace.
declare module 'cloudflare:workers'{export class DurableObject<E=unknown>{protected env:E;constructor(ctx:unknown,env:E)}}
interface DurableObjectNamespace{idFromName(name:string):unknown;get(id:unknown):{fetch(request:Request):Promise<Response>}}
interface Fetcher{fetch(request:Request):Promise<Response>}
