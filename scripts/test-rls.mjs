// Aplica las migraciones en un Postgres en memoria (PGlite) y prueba las
// politicas RLS como alumno y como admin: node scripts/test-rls.mjs

import { PGlite } from '@electric-sql/pglite'; import fs from 'fs';
const M=new URL('../supabase/migrations/', import.meta.url).pathname;
const db=new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon; create role authenticated; create role service_role;`);
for (const f of fs.readdirSync(M).sort().filter(f=>process.env.SIN4?!f.startsWith('0004'):true)){ try{ await db.exec(fs.readFileSync(M+f,'utf8')); console.log('ok',f);}catch(e){console.log('FALLO',f,e.message);process.exit(1)} }
const A='11111111-1111-1111-1111-111111111111',B='22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${A}','a@x.dev','{}'),('${B}','b@x.dev','{}');`);
const cols=(await db.query(`select column_name,is_nullable,column_default from information_schema.columns where table_name='profiles' and table_schema='public'`)).rows;
const prof=(await db.query('select count(*) c from public.profiles')).rows[0].c; if(prof==0){await db.exec(`insert into public.profiles(id,email,nombre,apellidos,rol) values ('${A}','a@x.dev','A','A','alumno'),('${B}','b@x.dev','B','B','admin')`);} else {await db.exec(`update public.profiles set rol='admin' where id='${B}'`);}
await db.exec(`grant usage on schema public, auth to authenticated; grant all on all tables in schema public to authenticated; grant usage, select on all sequences in schema public to authenticated; grant execute on all functions in schema auth to authenticated;`);
const as=async(uid,sql)=>{try{await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub','${uid}',true); ${sql}; commit;`);return 'OK'}catch(e){await db.exec('rollback');return 'ERR '+e.message.slice(0,80)}};
const q=async(uid,sql)=>{await db.exec('begin; set local role authenticated');await db.query(`select set_config('request.jwt.claim.sub','${uid}',true)`);try{const r=await db.query(sql);await db.exec('rollback');return r.rows}catch(e){await db.exec('rollback');return 'ERR '+e.message.slice(0,80)}};
const pcols=(await db.query(`select column_name from information_schema.columns where table_name='pedidos' and is_nullable='NO' and column_default is null`)).rows.map(r=>r.column_name);
console.log('pedidos NOT NULL sin default:',pcols.join(','));
console.log('alumno inserta pedido propio:', await as(A,`insert into public.pedidos(numero_pedido,cliente_id,estado,subtotal,iva_total,total,envio_email) values ('X1','${A}','pagado',0,0,0,'a@x.dev')`));
console.log('alumno lee perfiles:', JSON.stringify(await q(A,'select rol from public.profiles')));
console.log('admin lee perfiles:', JSON.stringify(await q(B,'select count(*) from public.profiles')));
console.log('alumno is_admin:', JSON.stringify(await q(A,'select public.is_admin()')));
