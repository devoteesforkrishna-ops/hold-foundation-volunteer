import { expect,test } from '@playwright/test'
import { RegistrationPage } from './registration.page'
const enabled=Boolean(process.env.HOLD_TEST_SUBMISSIONS==='true'&&process.env.HOLD_TEST_PROJECT_URL&&process.env.HOLD_TEST_PROJECT_URL===process.env.VITE_SUPABASE_URL&&process.env.VITE_TURNSTILE_SITE_KEY==='1x00000000000000000000AA')
test.skip(!enabled,'Requires the synthetic submission project and dummy Turnstile widget')
async function review(form:RegistrationPage,email:string){
 await form.open();await form.personal(email);await form.next.click()
 await form.page.getByRole('checkbox',{name:'Community Outreach & Service',exact:true}).check();await form.next.click()
 await form.next.click();await form.availability();await form.next.click();await form.next.click()
 for(const box of await form.page.getByRole('checkbox').all())await box.check()
 await form.next.click()
}
test('database-confirmed submission and duplicate response',async({page})=>{
 const email='synthetic-'+crypto.randomUUID()+'@example.test'
 const form=new RegistrationPage(page)
 await review(form,email)
 await page.getByRole('button',{name:'Submit Application'}).click({timeout:20000})
 await expect(page.getByRole('heading',{name:'Application received'})).toBeVisible({timeout:15000})
 await expect(page.getByRole('status').filter({hasText:'HOLD-'})).toBeVisible()
 await review(form,email)
 await page.getByRole('button',{name:'Submit Application'}).click({timeout:20000})
 await expect(page.getByRole('alert')).toContainText('already exists')
 await expect(page.getByRole('heading',{name:'Application received'})).toHaveCount(0)
})
test('network failure leaves the wizard ready to retry without a confirmation',async({page})=>{
 const form=new RegistrationPage(page)
 await page.route('**/functions/v1/submit', route=>route.abort())
 await review(form,'synthetic-failure@example.test')
 await page.getByRole('button',{name:'Submit Application'}).click({timeout:20000})
 await expect(page.getByRole('alert')).toBeVisible()
 await expect(page.getByRole('heading',{name:'Application received'})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Review and submit'})).toBeVisible()
})
