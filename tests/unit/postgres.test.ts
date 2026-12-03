import { readFile,readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { afterAll,beforeAll,expect,it } from 'vitest'
import { agreements,type Application } from '../../supabase/functions/_shared/model'

const db=new PGlite()
const primary='00000000-0000-4000-8000-000000000001'
const lead='00000000-0000-4000-8000-000000000002'
const visitor='00000000-0000-4000-8000-000000000003'
const request='00000000-0000-4000-8000-000000000004'
let volunteerId:string
const application:Application={
 personal:{first_name:'Synthetic',last_name:'Volunteer',email:'synthetic@example.test',phone:'555 010 0100',city:'Test City',state:'',country:'United States',profession:'',education:'',contact:'Email',experience:'',motivation:''},
 selection:{departments:[2,7],primary:2,secondary:7,flexible:false,leadership:true},
 answers:{7:{version:1,value:['Youth mentorship']},35:{version:1,value:['Facebook']}},
 availability:{hours:'4–6',days:['Saturday'],schedule:'Weekends',mode:'Hybrid',commitment:'Long-term',start_date:'',meetings:'Yes',orientation:'Yes',collaboration:'Yes',responsibility:'Team member'},
 skills:{selected:['Teaching'],additional:'',resources:'',projects:'',comments:''},agreements:agreements.map(()=>true),privacy_version:1,
}
async function rpc<T>(fn:string,query:string,params:unknown[]=[]){
 return (await db.query<{result:T}>('select public.'+fn+'('+query+') as result',params)).rows[0].result
}
const register=(data:Application,key=request)=>rpc<{reference?:string;code?:string}>('create_registration','$1::jsonb,$2::uuid',[JSON.stringify(data),key])
const admin=<T,>(op:string,args:Record<string,unknown>={})=>rpc<T>('admin_api','$1,$2::jsonb',[op,JSON.stringify(args)])
async function assume(role:'authenticated'|'anon'|'service_role',id=''){
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role)
}
beforeAll(async()=>{
 await db.exec(`
 create role anon;create role authenticated;create role service_role;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 insert into auth.users values ('${primary}'),('${lead}'),('${visitor}');
 `)
 const dir=new URL('../../supabase/migrations/',import.meta.url)
 for(const migration of (await readdir(dir)).sort())await db.exec(await readFile(new URL(migration,dir),'utf8'))
 await db.query("insert into public.admin_profiles values ($1,'super_admin',null),($2,'department_lead',2)",[primary,lead])
},20000)
afterAll(async()=>{await db.close()})
it('seeds 10 departments and 54 questions and denies anonymous personal data access',async()=>{
 await assume('anon')
 const catalog=await rpc<{departments:unknown[];questions:unknown[];settings:{privacy_approved:boolean}}>('public_catalog','')
 expect(catalog.departments).toHaveLength(10);expect(catalog.questions).toHaveLength(54);expect(catalog.settings.privacy_approved).toBe(false)
 await expect(db.query('select * from public.volunteers')).rejects.toThrow(/permission denied/)
 await expect(admin('list')).rejects.toThrow(/permission denied/)
 await expect(register(application)).rejects.toThrow(/permission denied/)
})
it('gates registration, commits all related rows, and prevents email duplicates',async()=>{
 await assume('service_role');expect((await register(application)).code).toBe('closed')
 await db.exec('reset role;update public.site_settings set contact_email=\'test@example.test\',privacy_approved=true')
 await assume('service_role');expect((await register({...application,privacy_version:2})).code).toBe('changed')
 const created=await register(application)
 expect(created.reference).toMatch(/^HOLD-/)
 expect(await register(application)).toEqual(created)
 expect((await register({...application,personal:{...application.personal,email:'SYNTHETIC@example.test'}},crypto.randomUUID())).code).toBe('duplicate')
 await db.exec('reset role')
 const {rows:[row]}=await db.query<{id:string;departments:number;answers:number;availability:number;skills:number;agreements:number}>(`
  select id,(select count(*)::int from public.volunteer_departments) departments,
  (select count(*)::int from public.volunteer_answers) answers,(select count(*)::int from public.volunteer_availability) availability,
  (select count(*)::int from public.volunteer_skills) skills,(select count(*)::int from public.volunteer_agreements) agreements from public.volunteers
 `)
 volunteerId=row.id;expect(row).toMatchObject({departments:2,answers:2,availability:1,skills:1,agreements:1})
 expect((await db.query('select agreement_version from public.volunteer_agreements')).rows).toEqual([{agreement_version:2}])
})
it('rolls back the whole registration if a related row fails',async()=>{
 await assume('service_role')
 await expect(register({...application,personal:{...application.personal,email:'rollback@example.test'},availability:{...application.availability,start_date:'invalid'}},crypto.randomUUID())).rejects.toThrow()
 await db.exec('reset role')
 expect((await db.query("select id from public.volunteers where email='rollback@example.test'")).rows).toHaveLength(0)
})
it('enforces department access, scopes answers and exports, and audits admin writes',async()=>{
 await assume('authenticated',visitor);await expect(admin('list')).rejects.toThrow()
 await assume('authenticated',lead)
 const detail=await admin<{answers:{department_id:number}[];departments:{department_id:number}[]}>('detail',{id:volunteerId})
 expect(detail.answers.map(a=>a.department_id)).toEqual([2]);expect(detail.departments.map(d=>d.department_id)).toEqual([2])
 await expect(admin('assignment',{id:volunteerId,department:7,value:'Assigned'})).rejects.toThrow()
 await expect(admin('configuration')).rejects.toThrow()
 const results=await admin<{total:number;rows:{departments:{id:number}[]}[]}>('export')
 expect(results.total).toBe(1);expect(results.rows[0].departments.map(d=>d.id)).toEqual([2])
 await admin('assignment',{id:volunteerId,department:2,value:'Assigned'})
 await admin('note',{id:volunteerId,body:'Synthetic note'})
 await assume('authenticated',primary)
 await admin('status',{id:volunteerId,value:'Approved'})
 const list=await admin<{total:number}>('list',{search:'SYNTHETIC',status:'Approved',skill:'Teaching',department:'7'})
 expect(list.total).toBe(1)
 const metrics=await admin<{summary:Record<string,number>;charts:{chart:string;label:string;count:number}[]}>('metrics')
 expect(metrics.summary['Approved volunteers']).toBe(1)
 expect(metrics.charts.filter(x=>x.chart==='Primary department')).toHaveLength(1)
 expect(metrics.charts.filter(x=>x.chart==='All selected departments')).toHaveLength(2)
 expect((await admin<{action:string}[]>('audit')).map(x=>x.action)).toEqual(expect.arrayContaining(['export','assignment','note','status']))
})
it('preserves edited question history and enforces archive retention',async()=>{
 await assume('authenticated',primary)
 await admin('question',{id:7,department_id:2,label:'Updated question',type:'multi',options:['New choice'],required:false,position:1,active:false})
 const detail=await admin<{answers:{question_id:number;question_label:string;question_version:number}[]}>('detail',{id:volunteerId})
 expect(detail.answers.find(a=>a.question_id===7)).toMatchObject({question_version:1,question_label:'Which educational activities are you interested in?'})
 await admin('archive',{id:volunteerId})
 await expect(admin('delete',{id:volunteerId})).rejects.toThrow()
 await assume('authenticated',lead);await expect(admin('detail',{id:volunteerId})).rejects.toThrow()
 await assume('authenticated',primary);await admin('restore',{id:volunteerId})
})
it('enforces a database-backed submission rate limit',async()=>{
 await assume('service_role')
 for(let i=0;i<12;i++)expect(await rpc('submission_rate','$1',['synthetic-bucket'])).toBe(true)
 expect(await rpc('submission_rate','$1',['synthetic-bucket'])).toBe(false)
})
it('saves website settings and approves privacy with a valid contact email',async()=>{
 await assume('authenticated',primary)
 await admin('settings',{
  contact_email:'admin@example.test',contact_phone:'',address:'Synthetic address',social:{},about:'',
  registration_number:'',achievements:'',impact:'',privacy_notice:'Synthetic privacy notice',
  privacy_approved:true,retention_days:'365',
 })
 const catalog=await rpc<{settings:unknown}>('public_catalog','')
 expect(catalog.settings).toMatchObject({contact_email:'admin@example.test',privacy_approved:true})
})
it('records a board-only application and restricts board interest to super admins',async()=>{
 const boardApplication:Application={
  ...application,privacy_version:2,
  personal:{...application.personal,email:'synthetic-board@example.test'},
  selection:{departments:[],primary:0,secondary:null,flexible:false,leadership:false,board_role:'Treasurer'},
  answers:{},
 }
 await assume('service_role')
 expect((await register(boardApplication,crypto.randomUUID())).reference).toMatch(/^HOLD-/)
 await assume('authenticated',primary)
 const list=await admin<{total:number;rows:{id:string;board_role:string}[]}>('list',{board_role:'any'})
 expect(list.total).toBe(1)
 expect(list.rows[0].board_role).toBe('Treasurer')
 const detail=await admin<{volunteer:{board_role:string}}>('detail',{id:list.rows[0].id})
 expect(detail.volunteer.board_role).toBe('Treasurer')
 await assume('authenticated',lead)
 await expect(admin('detail',{id:list.rows[0].id})).rejects.toThrow()
 expect((await admin<{total:number}>('list',{board_role:'any'})).total).toBe(0)
})
it('stores private photo data with the application and enforces department scope',async()=>{
 const photo=' /9j/AAAAAAAA/9k='.trim()
 await assume('service_role')
 const created=await register({...application,privacy_version:2,photo,personal:{...application.personal,email:'synthetic-photo@example.test'}},crypto.randomUUID())
 expect(created.reference).toMatch(/^HOLD-/)
 await assume('authenticated',primary)
 const list=await admin<{rows:{id:string}[]}>('list',{search:created.reference})
 const target=list.rows[0].id
 expect(await rpc('admin_volunteer_photo','$1::uuid',[target])).toBe(photo)
 await assume('authenticated',lead)
 expect(await rpc('admin_volunteer_photo','$1::uuid',[target])).toBe(photo)
 await assume('authenticated',visitor)
 await expect(rpc('admin_volunteer_photo','$1::uuid',[target])).rejects.toThrow()
 await assume('anon')
 await expect(rpc('admin_volunteer_photo','$1::uuid',[target])).rejects.toThrow()
 await expect(db.query('select jpeg from public.volunteer_photos')).rejects.toThrow()
})
it('lets an application admin review, approve and assign without granting super-admin access',async()=>{
 await assume('authenticated',primary)
 await admin('permissions',{user_id:visitor,role:'application_admin'})
 await assume('authenticated',visitor)
 const list=await admin<{total:number}>('list')
 expect(list.total).toBeGreaterThan(0)
 expect(await admin('detail',{id:volunteerId})).toHaveProperty('volunteer')
 await admin('status',{id:volunteerId,value:'Under Review'})
 await admin('status',{id:volunteerId,value:'Approved'})
 await admin('assignment',{id:volunteerId,department:3,value:'Assigned'})
 const details=await admin<{volunteer:{status:string};departments:{department_id:number;assignment:string}[]}>('detail',{id:volunteerId})
 expect(details.volunteer.status).toBe('Approved')
 expect(details.departments).toContainEqual(expect.objectContaining({department_id:3,assignment:'Assigned'}))
 await expect(admin('status',{id:volunteerId,value:'Withdrawn'})).rejects.toThrow()
 for(const op of ['configuration','permissions','export','audit','archive','restore','delete']){
  await expect(admin(op,{id:volunteerId})).rejects.toThrow()
 }
 expect((await admin<{total:number}>('list',{archive:'archived'})).total).toBe(0)
 expect((await admin<{total:number}>('list',{department:2,department_match:'primary'})).total).toBeGreaterThan(0)
 expect((await admin<{total:number}>('list',{department:7,department_match:'primary'})).total).toBe(0)
 expect((await admin<{total:number}>('list',{department:7,department_match:'selected'})).total).toBeGreaterThan(0)
 expect((await admin<{total:number}>('list',{department:3,department_match:'selected'})).total).toBe(0)
})
