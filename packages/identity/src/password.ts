import{randomBytes,scrypt,timingSafeEqual}from'node:crypto';
// OWASP Password Storage scrypt profile N=2^14, r=8, p=5: same strength class as N=2^17 with 16 MiB instead of 128 MiB.
const N=16384,r=8,p=5,KEY=64;
const derive=(password:string,salt:Buffer)=>new Promise<Buffer>((ok,fail)=>scrypt(password.normalize('NFKC'),salt,KEY,{N,r,p,maxmem:64*1024*1024},(e,k)=>e?fail(e):ok(k)));
export async function hashPassword(password:string){const salt=randomBytes(16);return`s1$${salt.toString('base64url')}$${(await derive(password,salt)).toString('base64url')}`}
export async function verifyPassword({hash,password}:{hash:string;password:string}){
  const[v,salt,key]=hash.split('$');if(v!=='s1'||!salt||!key)return false;
  const expected=Buffer.from(key,'base64url');if(expected.length!==KEY)return false;
  return timingSafeEqual(await derive(password,Buffer.from(salt,'base64url')),expected);
}
