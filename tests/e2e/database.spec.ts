import { expect,test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { RegistrationPage } from './registration.page'
const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY
const enabled=Boolean(url&&key&&process.env.HOLD_TEST_PROJECT_URL===url)
test.skip(!enabled,'Requires an explicitly identified synthetic Supabase test project')
test('anonymous users cannot read volunteers or call privileged RPCs',async()=>{
 const db=createClient(url!,key!)
 expect((await db.from('volunteers').select('id')).error).toBeTruthy()
 expect((await db.rpc('admin_api',{op:'list'})).error).toBeTruthy()
 expect((await db.rpc('create_registration',{a:{},request_key:crypto.randomUUID()})).error).toBeTruthy()
})
test('shows both selected departments, preserves answers, and drops deselected answers from review',async({page})=>{
 const form=new RegistrationPage(page);await form.open();await form.personal();await form.next.click()
 await page.getByRole('checkbox',{name:'Education & Youth Development',exact:true}).check();await form.next.click()
 await expect(page.getByText('What subjects or skills can you teach?')).toBeVisible()
 await expect(page.getByText('Which platforms and tools are you familiar with?')).toHaveCount(0)
 await page.getByLabel('What subjects or skills can you teach?').fill('Synthetic science')
 await form.back.click();await page.getByRole('checkbox',{name:'Social Media & Communications',exact:true}).check();await form.next.click()
 await expect(page.getByLabel('What subjects or skills can you teach?')).toHaveValue('Synthetic science')
 await page.getByLabel('Provide an optional portfolio URL.').fill('https://synthetic.example.test')
 await form.back.click();await page.getByRole('checkbox',{name:'Social Media & Communications',exact:true}).uncheck();await form.next.click()
 await expect(page.getByLabel('Provide an optional portfolio URL.')).toHaveCount(0)
 await form.next.click();await form.availability();await form.next.click();await form.next.click()
 for(const box of await page.getByRole('checkbox').all())await box.check()
 await form.next.click();await expect(page.getByText('synthetic.example.test')).toHaveCount(0)
})
test('lead scope is enforced in the database',async()=>{
 const email=process.env.HOLD_TEST_LEAD_EMAIL,password=process.env.HOLD_TEST_LEAD_PASSWORD,target=process.env.HOLD_TEST_UNRELATED_ID
 test.skip(!email||!password||!target,'Requires a synthetic lead and unrelated volunteer fixture')
 const db=createClient(url!,key!,{auth:{persistSession:false}})
 expect((await db.auth.signInWithPassword({email:email!,password:password!})).error).toBeNull()
 expect((await db.rpc('admin_api',{op:'detail',args:{id:target}})).error).toBeTruthy()
 expect((await db.rpc('admin_api',{op:'configuration'})).error).toBeTruthy()
 expect((await db.rpc('admin_api',{op:'assignment',args:{id:target,department:1,value:'Assigned'}})).error).toBeTruthy()
})
test('administrator can sign in, filter, export and update a synthetic record',async({page})=>{
 const email=process.env.HOLD_TEST_ADMIN_EMAIL,password=process.env.HOLD_TEST_ADMIN_PASSWORD,reference=process.env.HOLD_TEST_REFERENCE
 test.skip(!email||!password||!reference,'Requires a synthetic super admin and application')
 await page.goto('/admin/login')
 await page.getByLabel('Email address').fill(email!);await page.getByLabel('Password').fill(password!)
 await page.getByRole('button',{name:'Sign in'}).click()
 await expect(page.getByRole('heading',{name:'Volunteer dashboard'})).toBeVisible()
 await page.getByText('Search and filter applications',{exact:true}).click()
 await page.getByLabel('Search applications').fill(reference!);await page.getByRole('button',{name:'Apply filters'}).click()
 const row=page.getByRole('row').filter({hasText:reference})
 await expect(row).toHaveCount(1)
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export CSV'}).click()
 expect((await download).suggestedFilename()).toMatch(/\.csv$/)
 await row.getByRole('link',{name:/Open application/}).click()
 await page.getByLabel('Application status').selectOption('Under Review')
 await page.getByRole('button',{name:'Update status'}).click()
 await expect(page.getByText('Saved.',{exact:true})).toBeVisible()
})
