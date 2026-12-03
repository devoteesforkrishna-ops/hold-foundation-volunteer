import { expect,test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

for(const role of ['super_admin','application_admin'] as const)test(role+' can review one department at a time',async({page})=>{
 test.skip(!process.env.VITE_SUPABASE_URL,'Run with the frontend Supabase URL to exercise the intercepted admin UI.')
 const id='00000000-0000-4000-8000-000000000001'
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
 await page.route('**/auth/v1/token?**',route=>route.fulfill({
  headers,json:{access_token:'fixture-token',refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user:{id,email:'admin@example.test'}},
 }))
 await page.route('**/rest/v1/rpc/admin_api',async route=>{
  const {op,args}=route.request().postDataJSON()??{}
  const departments=[
   {id:1,department_id:1,name:'Community Outreach',preference:'Primary',assignment:'Interested'},
   {id:2,department_id:2,name:'Education',preference:'Secondary',assignment:'Interested'},
  ]
  const row={id,reference:'HOLD-FIXTURE',first_name:'Synthetic',last_name:'Volunteer',status:'New',departments,created_at:'2026-12-01'}
  const responses:Record<string,unknown>={
   profile:{user_id:id,role,department_id:null},
   configuration:{departments:[...departments,{id:3,name:'Finance'},{id:4,name:'Community Relations'}]},
   metrics:{summary:{'Total registrations':1,'Approved volunteers':1},charts:[
    {chart:'All selected departments',label:'Community Outreach',count:1,department_id:1},
    {chart:'All selected departments',label:'Education',count:1,department_id:2},
   ]},
   list:{total:1,rows:[args?.status==='Approved'?{...row,first_name:'Approved',status:'Approved'}:row]},
   export:{total:1,rows:[{...row,departments:[...departments,{id:4,name:'Community Relations',preference:'Assigned only'}]}]},
   detail:{volunteer:row,departments,availability:{hours:'1–3'},skills:{selected:[]},agreements:null,notes:[],
    answers:[
     {department_id:1,question_id:1,question_label:'Outreach experience?',question_version:1,answer_value:{value:'Food drive'}},
     {department_id:2,question_id:2,question_label:'Teaching experience?',question_version:1,answer_value:{value:'Tutoring'}},
    ]},
  }
  await route.fulfill({headers,json:responses[op]??{}})
 })
 await page.goto('/admin/login')
 await page.getByLabel('Email address').fill('admin@example.test')
 await page.getByLabel('Password').fill('synthetic-password')
 await page.getByRole('button',{name:'Sign in'}).click()
 await page.getByRole('button',{name:/Approved volunteers/}).click()
 await expect(page.getByRole('heading',{name:'Approved applications'})).toBeFocused()
 const approved=page.getByRole('row').filter({hasText:'Approved Volunteer'})
 await expect(approved.getByRole('link',{name:'Approved Volunteer'})).toBeVisible()
 await expect(approved.getByText('Community Outreach · Education',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Show all applications'}).click()
 if(role==='application_admin'){
  await expect(page.getByRole('link',{name:'Portal settings'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Export CSV'})).toHaveCount(0)
 }
 if(role==='super_admin'){
  const first=page.getByRole('button',{name:'Community Outreach 1'})
  const second=page.getByRole('button',{name:'Education 1'})
  await expect(first.locator('.dashboard-chart-swatch')).not.toHaveCSS('background-color',await second.locator('.dashboard-chart-swatch').evaluate(element=>getComputedStyle(element).backgroundColor))
  await first.click()
  const applicants=page.getByRole('region',{name:'Department applicants'})
  await expect(applicants.getByText('1 applicant',{exact:true})).toBeVisible()
  await expect(applicants.getByRole('link',{name:'Synthetic Volunteer'})).toBeVisible()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export CSV'}).click()
  const path=await (await download).path()
  const [header,row]= (await readFile(path,'utf8')).split('\r\n')
  const columns=header.replace(/^\uFEFF/,'').split(',')
  const values=row.split(',')
  expect(values[columns.indexOf('"Community Outreach"')]).toBe('"Community Outreach"')
  expect(values[columns.indexOf('"Education"')]).toBe('"Education"')
  expect(values[columns.indexOf('"Finance"')]).toBe('""')
  expect(values[columns.indexOf('"Community Relations"')]).toBe('""')
 }
 await page.getByRole('link',{name:/Open application/}).click()
 await expect(page.getByRole('heading',{name:'Application details'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Mark as under review'})).toBeVisible()
 await page.getByLabel('Jump to review page').selectOption('department-1')
 await expect(page.getByRole('heading',{name:'Community Outreach answers',exact:true})).toBeFocused()
 await expect(page.getByText('Food drive',{exact:true})).toBeVisible()
 await expect(page.getByText('Tutoring',{exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'Next page'}).click()
 await expect(page.getByRole('heading',{name:'Education answers',exact:true})).toBeFocused()
 await expect(page.getByText('Tutoring',{exact:true})).toBeVisible()
 await expect(page.getByText('Food drive',{exact:true})).toHaveCount(0)
 if(role==='application_admin'){
  await expect(page.getByLabel('Application status').locator('option')).toHaveText(['New','Under Review','Approved','Assigned'])
  await page.getByLabel('Jump to review page').selectOption('assignments')
  await expect(page.getByRole('button',{name:'Assign department',exact:true})).toBeVisible()
 }
})
