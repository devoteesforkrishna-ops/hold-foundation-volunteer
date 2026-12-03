import type { Page } from '@playwright/test'
export class RegistrationPage {
 constructor(readonly page:Page){}
 async open(){await this.page.goto('/register')}
 get next(){return this.page.getByRole('button',{name:'Next',exact:true})}
 get back(){return this.page.getByRole('button',{name:'Back',exact:true})}
 async personal(email='synthetic@example.test'){
  for(const [label,value] of [['First name','Synthetic'],['Last name','Volunteer'],['Email address',email],['Phone number','555 010 0100'],['City','Test City'],['Country','United States']])await this.page.getByLabel(label).fill(value)
  await this.page.getByLabel('Preferred contact method').selectOption('Email')
 }
 async availability(){
  for(const [label,value] of [['Available hours per month','4–6'],['Weekday or weekend availability','Both'],['Volunteering preference','Hybrid'],['Commitment','Long-term'],['Attend team meetings','Yes'],['Participate in volunteer orientation','Yes'],['Collaborate with other departments','Yes'],['Preferred responsibility level','Team member']])await this.page.getByLabel(label).selectOption(value)
 }
}
