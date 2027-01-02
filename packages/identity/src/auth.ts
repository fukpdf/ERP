import{betterAuth}from'better-auth';
import{twoFactor}from'better-auth/plugins';
import{hashPassword,verifyPassword}from'./password.js';
export interface Mail{to:string;kind:'invitation'|'reset'|'verify';url:string}
export interface Mailer{send(mail:Mail):Promise<void>}
export interface AuthOptions{pool:unknown;secret:string;baseURL:string;mailer:Mailer;onEvent?:(event:string,identityId:string|null)=>Promise<void>}
export function createAuth(o:AuthOptions){
  if(o.secret.length<32)throw new Error('AUTH_SECRET must be at least 32 characters');
  const emit=async(e:string,id:string|null)=>{await o.onEvent?.(e,id)};
  return betterAuth({
    appName:'ERP',database:o.pool as never,secret:o.secret,baseURL:o.baseURL,trustedOrigins:[o.baseURL],
    emailAndPassword:{enabled:true,minPasswordLength:12,maxPasswordLength:128,autoSignIn:false,requireEmailVerification:true,
      password:{hash:hashPassword,verify:verifyPassword},revokeSessionsOnPasswordReset:true,resetPasswordTokenExpiresIn:1800,
      sendResetPassword:async({user,token})=>o.mailer.send({to:user.email,kind:'reset',url:`${o.baseURL}/#/reset?token=${encodeURIComponent(token)}`}),
      onPasswordReset:async({user})=>emit('password.reset',user.id)},
    emailVerification:{sendOnSignUp:false,sendVerificationEmail:async({user,url})=>o.mailer.send({to:user.email,kind:'verify',url})},
    session:{expiresIn:60*60*12,updateAge:60*60,freshAge:60*10},
    rateLimit:{enabled:true,storage:'database',window:60,max:100,customRules:{'/sign-in/email':{window:60,max:5},'/request-password-reset':{window:60,max:3},'/two-factor/*':{window:60,max:5}}},
    advanced:{database:{generateId:'uuid'},cookiePrefix:'erp',useSecureCookies:o.baseURL.startsWith('https:'),ipAddress:{ipAddressHeaders:['cf-connecting-ip']}},
    databaseHooks:{session:{create:{after:async s=>emit('session.created',s.userId)},delete:{after:async s=>emit('session.revoked',s.userId)}}},
    plugins:[twoFactor({issuer:'ERP'})],
  });
}
export type Auth=ReturnType<typeof createAuth>;
