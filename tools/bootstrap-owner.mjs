// Creates the first organization and prints a one-time invitation link. Run by a database owner, never by the app.
import pg from'pg';import{randomBytes,randomUUID,createHash}from'node:crypto';
const[email,organization]=process.argv.slice(2),base=process.env.APP_URL,url=process.env.DATABASE_URL;
if(!email||!organization||!base||!url){console.error('usage: DATABASE_URL=.. APP_URL=.. node tools/bootstrap-owner.mjs <email> <organization>');process.exit(1)}
const db=new pg.Client({connectionString:url});await db.connect();
const tenant=randomUUID(),role=randomUUID(),token=randomBytes(32).toString('base64url');
await db.query('BEGIN');
await db.query('INSERT INTO "Tenant"(id,name,"updatedAt") VALUES($1,$2,now())',[tenant,organization]);
await db.query(`INSERT INTO "Role"(id,"tenantId",name) VALUES($1,$2,'Owner')`,[role,tenant]);
await db.query('INSERT INTO "RolePermission" SELECT $1,id FROM "Permission"',[role]);
await db.query(`INSERT INTO "Invitation"("tenantId",email,"tokenHash","roleId","invitedBy","expiresAt") VALUES($1,$2,$3,$4,$5,now()+interval '1 day')`,[tenant,email.toLowerCase(),createHash('sha256').update(token).digest('hex'),role,randomUUID()]);
await db.query('COMMIT');await db.end();
console.log(`${base}/#/invite?tenant=${tenant}&token=${token}`);
