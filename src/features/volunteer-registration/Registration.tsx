import { useEffect,useRef,useState } from 'react'
import { useForm, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link,useSearchParams } from 'react-router-dom'
import { applicationSchema,activeAnswers,answerError,agreements,boardRoles,skills,hours,days,schedules,modes,commitments,responsibilities,choices,type Application,type Question } from '../../../supabase/functions/_shared/model'
import { submitApplication,type Catalog } from '../../services/backend'
import { preparePhoto } from './photo'

const titles=['Personal information','Select departments','Department questions','Availability and commitment','Skills and resources','Volunteer agreement','Review and submit']
const personal=[['first_name','First name'],['last_name','Last name'],['email','Email address','email'],['phone','Phone number','tel'],['city','City'],['state','State'],['country','Country'],['profession','Profession'],['education','Educational background','long'],['contact','Preferred contact method','select'],['experience','Previous volunteer experience','long'],['motivation','Motivation for joining HOLD Foundation','long']] as const
const availability=[['hours','Available hours per month',hours],['schedule','Weekday or weekend availability',schedules],['mode','Volunteering preference',modes],['commitment','Commitment',commitments],['meetings','Attend team meetings',choices],['orientation','Participate in volunteer orientation',choices],['collaboration','Collaborate with other departments',choices],['responsibility','Preferred responsibility level',responsibilities]] as const
const skillsText=[['additional','Additional skills'],['resources','Professional connections or resources'],['projects','Proposed new projects'],['comments','Additional comments']] as const
const requiredPersonal=['first_name','last_name','email','phone','city','country','contact']
const defaults:Application={personal:{first_name:'',last_name:'',email:'',phone:'',city:'',state:'',country:'',profession:'',education:'',contact:'',experience:'',motivation:''},selection:{departments:[],primary:0,secondary:null,flexible:false,leadership:false},answers:{},availability:{hours:'',days:[],schedule:'',mode:'',commitment:'',start_date:'',meetings:'',orientation:'',collaboration:'',responsibility:''},skills:{selected:[],additional:'',resources:'',projects:'',comments:''},agreements:agreements.map(()=>false),privacy_version:0}
const toggle=<T,>(list:T[],item:T)=>list.includes(item)?list.filter(x=>x!==item):[...list,item]
function Options({items,value,change,label}:{items:string[];value:string[];change:(x:string[])=>void;label:string}){return <fieldset className="field wide"><legend>{label}</legend><div className="checks">{items.map(item=><label className="check" key={item}><input type="checkbox" checked={value.includes(item)} onChange={()=>change(toggle(value,item))}/>{item}</label>)}</div></fieldset>}
type TurnstileApi={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void}
let script:Promise<void>|undefined
function Turnstile({onToken,attempt}:{onToken:(token:string)=>void;attempt:number}){
 const root=useRef<HTMLDivElement>(null)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
  let live=true;let widget:string|undefined
  const host=window as Window & {turnstile?:TurnstileApi}
  script??=new Promise<void>((resolve,reject)=>{const el=document.createElement('script');el.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';el.async=true;el.onload=()=>resolve();el.onerror=()=>{script=undefined;el.remove();reject()};document.head.append(el)})
  script.then(()=>{if(live&&root.current&&host.turnstile)widget=host.turnstile.render(root.current,{sitekey:import.meta.env.VITE_TURNSTILE_SITE_KEY,action:'volunteer_apply',callback:onToken,'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')})}).catch(()=>{if(live)setFailed(true)})
  return ()=>{live=false;if(widget!==undefined)host.turnstile?.remove(widget)}
 },[onToken,attempt])
 return <><div ref={root}/>{failed&&<p role="alert">Verification could not load. Reload the page or check your network connection.</p>}</>
}
export default function Registration({data}:{data:Catalog}){
 const [params]=useSearchParams()
 const [step,setStep]=useState(0),[error,setError]=useState(''),[reference,setReference]=useState(''),[token,setToken]=useState(''),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false)
 const [boardInterest,setBoardInterest]=useState(params.get('track')==='board')
 const [photoBusy,setPhotoBusy]=useState(false)
 const [photoError,setPhotoError]=useState('')
 const heading=useRef<HTMLHeadingElement>(null),request=useRef(crypto.randomUUID()),inflight=useRef(false)
 const form=useForm<Application>({resolver:zodResolver(applicationSchema),defaultValues:defaults})
 const value=form.watch()
 const initial=useRef(false)
 const settings=data.settings
 const ready=Boolean(settings?.privacy_approved&&settings.contact_email&&settings.privacy_notice&&import.meta.env.VITE_TURNSTILE_SITE_KEY)
 const selected=data.departments.filter(d=>value.selection.departments.includes(d.id))
 const qs=data.questions.filter(q=>value.selection.departments.includes(q.department_id))
 useEffect(()=>{if(settings)form.setValue('privacy_version',settings.privacy_version)},[settings,form])
 useEffect(()=>{const id=Number(params.get('department'));if(!initial.current&&data.departments.some(d=>d.id===id)){initial.current=true;form.setValue('selection.departments',[id]);form.setValue('selection.primary',id)}},[params,data.departments,form])
 function go(next:number){setError('');setToken('');setStep(next);requestAnimationFrame(()=>heading.current?.focus())}
 async function choosePhoto(file:File){
  setPhotoBusy(true);setPhotoError('')
  try{form.setValue('photo',await preparePhoto(file))}
  catch(error){setPhotoError(error instanceof Error?error.message:'Choose another photo or continue without one.')}
  finally{setPhotoBusy(false)}
 }
 async function advance(){
  setError('')
  const paths:Partial<Record<number,FieldPath<Application>>>={0:'personal',1:'selection',3:'availability',4:'skills',5:'agreements'}
  if(step===1&&boardInterest&&!value.selection.board_role){setError('Choose the board officer role you are applying for.');return}
  const path=paths[step]
  if(path && !(await form.trigger(path,{shouldFocus:true}))){setError(step===5?'Acknowledge each agreement to continue.':step===1?'Select a board officer role or choose at least one department and a primary preference.':'Check the required fields and try again.');return}
  const invalid=step===2?qs.find(q=>answerError(q,value.answers[q.id])):undefined
  if(invalid){setError(invalid.label+' '+answerError(invalid,value.answers[invalid.id]));return}
  go(step+1)
 }
 async function submit(){
  if(inflight.current||!ready||!token)return
  const payload=applicationSchema.safeParse({...form.getValues(),answers:activeAnswers(form.getValues().answers,data.questions,form.getValues().selection.departments)})
  if(!payload.success){setError('Check the application details before submitting.');return}
  inflight.current=true;setBusy(true);setError('')
  try {setReference(await submitApplication({application:payload.data,token,request_id:request.current}));form.reset()}
  catch(e){setError(e instanceof Error && e.name==='Error'?e.message:'We could not confirm your application. Please check your connection and try again.');setToken('');setAttempt(x=>x+1)}
  finally{inflight.current=false;setBusy(false)}
 }
 function field(name:FieldPath<Application>,label:string,type='text',options?:string[],required=false){
  const state=form.getFieldState(name,form.formState)
  return <label key={name} className={'field '+(type==='long'?'wide':'')}>{label}{required?' *':''}
   {options?<select {...form.register(name)} aria-invalid={state.invalid}><option value="">Select an option</option>{options.map(o=><option key={o}>{o}</option>)}</select>:type==='long'?<textarea maxLength={2000} {...form.register(name)} aria-invalid={state.invalid}/>:<input type={type} {...form.register(name)} aria-invalid={state.invalid}/>}
   {state.error&&<span className="error">{typeof state.error.message==='string'?state.error.message:'Check this field.'}</span>}</label>
 }
 function question(q:Question){
  const answer=value.answers[q.id],v=answer?.value
  const update=(next:string|string[],other?:string)=>form.setValue(`answers.${q.id}`,{version:q.version,value:next,other})
  const opts=q.type==='choice'?choices:q.options
  const label=q.label+(q.required?' *':'')
  return <div key={q.id}>{q.type==='multi'?<Options label={label} items={opts} value={Array.isArray(v)?v:[]} change={next=>update(next,next.includes('Other')?answer?.other:undefined)}/>:['radio','choice'].includes(q.type)?<fieldset className="field"><legend>{label}</legend><div className="checks">{opts.map(o=><label className="check" key={o}><input type="radio" name={'question-'+q.id} checked={v===o} onChange={()=>update(o,o==='Other'?answer?.other:undefined)}/>{o}</label>)}</div></fieldset>:<label className="field">{label}{q.type==='select'?<select value={String(v??'')} onChange={e=>update(e.target.value)}><option value="">Select an option</option>{opts.map(o=><option key={o}>{o}</option>)}</select>:q.type==='long'?<textarea maxLength={2000} value={String(v??'')} onChange={e=>update(e.target.value)}/>:<input type={q.type==='phone'?'tel':q.type==='short'?'text':q.type} maxLength={q.type==='short'?120:500} value={String(v??'')} onChange={e=>update(e.target.value)}/>}</label>}{(v==='Other'||(Array.isArray(v)&&v.includes('Other')))&&<label className="field">Other details (optional)<input maxLength={500} value={answer?.other??''} onChange={e=>update(v,e.target.value)}/></label>}</div>
 }
 const photoPreview=value.photo?<img className="volunteer-photo" src={'data:image/jpeg;base64,'+value.photo} alt="Selected volunteer photo"/>:null
 const display=(x:unknown)=>Array.isArray(x)?x.join(', '):typeof x==='boolean'?(x?'Yes':'No'):String(x??'')
 const review=(entries:[string,unknown][]) => <dl className="review">{entries.map(([label,x])=><div key={label}><dt>{label}</dt><dd>{display(x)||'—'}</dd></div>)}</dl>
 if(reference)return <section className="section wrap form-wrap"><h1>Application received</h1><p role="status">Your application reference is <strong>{reference}</strong>.</p><p>Thank you for your interest in serving with HOLD Foundation! We sincerely appreciate your willingness to contribute your time, skills and passion. Our team will review your application and contact you regarding suitable volunteer opportunities. Together, through Love, Devotion and Service, we can create a meaningful impact.</p><Link className="button" to="/">Return home</Link></section>
 return <section className="section wrap form-wrap"><h1>{params.get('track')==='board'?'Board Officers Application':'Become a Volunteer'}</h1>{!ready&&<p role="status">Online submission opens after HOLD Foundation configures its contact details and approves the privacy notice.</p>}<form className="card form-panel" noValidate onSubmit={e=>{e.preventDefault();void(step===6?submit():advance())}}><span>Step {step+1} of {titles.length}</span><progress className="progress" value={step+1} max={titles.length} aria-label="Registration progress"/><h2 ref={heading} tabIndex={-1}>{titles[step]}</h2>
 {step===0&&<><p>Fields marked * are required.</p><div className="fields">{personal.map(([name,label,type])=>field(`personal.${name}`,label,type,type==='select'?['Email','Phone']:undefined,requiredPersonal.includes(name)))}</div><div className="subcard"><label className="field">Upload volunteer photo<input type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help" disabled={photoBusy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choosePhoto(file)}}/></label><p id="photo-help">Choose a JPEG, PNG, or WebP up to 12 MB. We resize it for upload. Authorized administrators can view it when reviewing your application.</p>{photoBusy&&<p role="status">Preparing photo…</p>}{photoError&&<p role="alert" className="error">{photoError}</p>}{photoPreview}{value.photo&&<button className="text-link" type="button" disabled={photoBusy} onClick={()=>{form.setValue('photo',undefined);setPhotoError('')}}>Remove photo</button>}</div></>}
 {step===1&&<><div className="subcard"><label className="check"><input type="checkbox" checked={boardInterest} onChange={e=>{setBoardInterest(e.target.checked);if(!e.target.checked)form.setValue('selection.board_role',undefined)}}/>Board Officers</label>{boardInterest&&<label className="field">Board officer role<select value={value.selection.board_role??''} onChange={e=>form.setValue('selection.board_role',boardRoles.find(role=>role===e.target.value))}><option value="">Choose a role</option>{boardRoles.map(role=><option key={role}>{role}</option>)}</select></label>}</div><div className="fields">{data.departments.map(d=><label key={d.id} className="card check"><input type="checkbox" checked={value.selection.departments.includes(d.id)} onChange={()=>{const picked=toggle(value.selection.departments,d.id);form.setValue('selection.departments',picked);if(!picked.includes(value.selection.primary))form.setValue('selection.primary',picked[0]??0);if(value.selection.secondary===d.id||value.selection.secondary===(picked[0]??0)&&!picked.includes(value.selection.primary))form.setValue('selection.secondary',null)}}/>{d.name}</label>)}</div><label className="field">Primary department *<select aria-label="Primary department" aria-required="true" value={value.selection.primary} onChange={e=>{const id=+e.target.value;form.setValue('selection.primary',id);if(id===value.selection.secondary)form.setValue('selection.secondary',null)}}><option value={0}>Select primary department</option>{selected.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label className="field">Secondary preference<select aria-label="Secondary preference" value={value.selection.secondary??''} onChange={e=>form.setValue('selection.secondary',+e.target.value||null)}><option value="">None</option>{selected.filter(d=>d.id!==value.selection.primary).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label className="check"><input type="checkbox" {...form.register('selection.flexible')}/>I can serve wherever needed</label><label className="check"><input type="checkbox" {...form.register('selection.leadership')}/>I am interested in leadership opportunities</label></>}
 {step===2&&selected.length===0&&<p>There are no department questions for this Board Officers application.</p>}
 {step===2&&selected.map(d=><details key={d.id} className="subcard" open><summary>{d.name}</summary>{qs.filter(q=>q.department_id===d.id).map(question)}</details>)}
 {step===3&&<div className="fields">{availability.map(([name,label,opts])=>field(`availability.${name}`,label,'select',opts,true))}{field('availability.start_date','Preferred start date','date')}<Options label="Available days" items={days} value={value.availability.days} change={x=>form.setValue('availability.days',x)}/></div>}
 {step===4&&<><Options label="Skills" items={skills} value={value.skills.selected} change={x=>form.setValue('skills.selected',x)}/>{skillsText.map(([name,label])=>field(`skills.${name}`,label,'long'))}</>}
 {step===5&&<><div className="subcard"><h3>Privacy notice</h3><p>{settings?.privacy_notice||'An approved privacy notice will be published before submissions open.'}</p><p>If you upload a photo, HOLD Foundation stores it with your application for authorized administrators to view during review.</p>{settings?.contact_email&&<p>For removal requests, email <a className="text-link" href={'mailto:'+settings.contact_email}>{settings.contact_email}</a>.</p>}</div>{agreements.map((a,i)=><label className="check" key={a}><input type="checkbox" checked={value.agreements[i]} onChange={e=>form.setValue(`agreements.${i}`,e.target.checked)}/>{a}</label>)}</>}
 {step===6&&<>{[
  <>{review(personal.map(([n,label])=>[label,value.personal[n]]))}{photoPreview&&<><h3>Volunteer photo</h3>{photoPreview}</>}</>,
  review([['Board officer role',value.selection.board_role],['Selected departments',selected.map(d=>d.name)],['Primary department',selected.find(d=>d.id===value.selection.primary)?.name],['Secondary department',selected.find(d=>d.id===value.selection.secondary)?.name],['Flexible',value.selection.flexible],['Leadership interest',value.selection.leadership]]),
  <>{selected.map(d=><div key={d.id}><h3>{d.name}</h3>{review(qs.filter(q=>q.department_id===d.id).map(q=>[q.label,[display(value.answers[q.id]?.value),value.answers[q.id]?.other].filter(Boolean).join(' — ')]))}</div>)}</>,
  review([...availability.map(([n,label]):[string,unknown]=>[label,value.availability[n]]),['Available days',value.availability.days],['Preferred start date',value.availability.start_date]]),
  review([['Skills',value.skills.selected],...skillsText.map(([n,label]):[string,unknown]=>[label,value.skills[n]])]),
  review(agreements.map((a,i)=>[a,value.agreements[i]])),
 ].map((part,i)=><details className="subcard" key={i} open><summary>{titles[i]}</summary>{part}<button type="button" className="text-link" disabled={busy} onClick={()=>go(i)}>Edit {titles[i].toLowerCase()}</button></details>)}{ready&&<Turnstile onToken={setToken} attempt={attempt}/>}</>}
 {error&&<div role="alert" className="error">{error}</div>}<div className="step-actions">{step>0?<button className="button outline" type="button" disabled={busy} onClick={()=>go(step-1)}>Back</button>:<span/>}<button className="button" type="submit" disabled={photoBusy||(step===6&&(!ready||!token||busy))}>{step===6?(busy?'Submitting…':'Submit Application'):'Next'}</button></div>
 </form></section>
}
