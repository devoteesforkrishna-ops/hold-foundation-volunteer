import { describe,expect,it } from 'vitest'
import { activeAnswers,answerError,csvCell,personalSchema,selectionSchema,type Question } from '../../supabase/functions/_shared/model'
const question:Question={id:1,department_id:2,label:'Test?',type:'multi',options:['One','Other'],required:true,position:1,version:2}
describe('registration validation',()=>{
 it('requires contact fields and checks email and phone',()=>{
  const base={first_name:'Test',last_name:'Volunteer',email:'synthetic@example.test',phone:'+1 555 000 0000',city:'Test City',state:'',country:'US',profession:'',education:'',experience:'',motivation:'',contact:'Email'}
  expect(personalSchema.safeParse(base).success).toBe(true)
  for(const bad of [{email:'wrong'},{phone:'.......'},{city:''}]) expect(personalSchema.safeParse({...base,...bad}).success).toBe(false)
 })
 it('requires a primary department and a distinct secondary preference',()=>{
  const base={departments:[2,7],primary:2,secondary:7,flexible:false,leadership:false}
  expect(selectionSchema.safeParse(base).success).toBe(true)
  for(const bad of [{primary:3},{secondary:2},{departments:[2,2,7]}])expect(selectionSchema.safeParse({...base,...bad}).success).toBe(false)
 })
 it('accepts board-only, volunteer-only and combined preferences',()=>{
  const base={departments:[],primary:0,secondary:null,flexible:false,leadership:false}
  expect(selectionSchema.safeParse(base).success).toBe(false)
  expect(selectionSchema.safeParse({...base,board_role:'Treasurer'}).success).toBe(true)
  expect(selectionSchema.safeParse({...base,departments:[2],primary:2,board_role:'Secretary'}).success).toBe(true)
  expect(selectionSchema.safeParse({...base,board_role:'Unknown'}).success).toBe(false)
 })
 it('preserves valid answers and rejects obsolete or invalid choices',()=>{
  expect(answerError(question,{version:2,value:['Other'],other:'Test'})).toBeUndefined()
  for(const bad of [{version:1,value:['One']},{version:2,value:[]},{version:2,value:['Unknown']},{version:2,value:['One'],other:'Test'}])expect(answerError(question,bad)).toBeTruthy()
 })
 it('removes answers for deselected departments and unknown questions',()=>{
  const value={version:2,value:['One']}
  expect(activeAnswers({1:value,2:value,3:value},[question,{...question,id:2,department_id:7}],[2])).toEqual({1:value})
 })
 it('accepts an omitted, cleared or whitespace-only optional portfolio URL',()=>{
  const portfolio={...question,label:'Provide an optional portfolio URL.',type:'url',required:false}
  expect(answerError(portfolio)).toBeUndefined()
  for(const value of ['', '   ', 'https://example.test/portfolio']) {
   expect(answerError(portfolio,{version:2,value})).toBeUndefined()
  }
  expect(answerError(portfolio,{version:2,value:'invalid'})).toBeTruthy()
 })
})
describe('CSV output',()=>{
 it.each(['=1+1',' +SUM(1)','-1','@cmd','\tText','\nText','＝1'])('escapes a spreadsheet formula or control prefix %j',value=>expect(csvCell(value)).toBe('"\''+value+'"'))
 it('escapes quotes and commas',()=>expect(csvCell('Test, "A"')).toBe('"Test, ""A"""'))
})
