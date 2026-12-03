import { useCallback,useEffect,useRef,useState,type FormEvent,type ReactNode } from 'react'
import { Link,Navigate,Route,Routes,useNavigate,useParams } from 'react-router-dom'
import { rpc,supabase } from '../../services/backend'
import { assignments,boardRoles,csvCell,hours,modes,questionTypes,skills,statuses,type Department,type Question,type Settings } from '../../../supabase/functions/_shared/model'
type Profile={user_id:string;role:'super_admin'|'application_admin'|'department_lead';department_id:number|null}
type Placement={id:number;department_id:number;name:string;preference:string;assignment:string}
type Row={id:string;reference:string;first_name:string;last_name:string;email:string;phone:string;status:string;created_at:string;leadership:boolean;hours:string;mode:string;board_role?:string;departments:Placement[]}
type Results={rows:Row[];total:number}
type Config={departments:Department[];questions:(Question&{active:boolean})[];settings:Settings;admins:Profile[]}
type ChartPoint={chart:string;label:string;count:number;department_id?:number|null}
type Details={volunteer:Record<string,unknown>;departments:Placement[];answers:{department_id:number;question_id:number;question_label:string;question_version:number;answer_value:{value:unknown;other?:string}}[];availability:Record<string,unknown>;skills:Record<string,unknown>;agreements:Record<string,unknown>|null;notes:{id:number;author_id:string;body:string;created_at:string}[]}
const api=<T,>(op:string,args:Record<string,unknown>={})=>rpc<T>('admin_api',{op,args})
const failure='The request could not be completed. Check your access and try again.'
const format=(x:unknown):string=>x==null?'':Array.isArray(x)?x.map(format).join(', '):typeof x==='boolean'?x?'Yes':'No':typeof x==='object'?JSON.stringify(x):String(x)
const date=(x:string)=>new Date(x).toLocaleDateString()
const opt=(items:string[])=>items.map(x=><option key={x}>{x}</option>)
const label=(x:string)=>x.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
function Field({name,children}:{name:string;children:ReactNode}){return <label className="field">{name}{children}</label>}
function Login({onLogin}:{onLogin:(p:Profile)=>void}){
 const navigate=useNavigate(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 async function login(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('')
  const fields=new FormData(e.currentTarget)
  try{
   if(!supabase)throw new Error()
   const result=await supabase.auth.signInWithPassword({email:String(fields.get('email')),password:String(fields.get('password'))})
   if(result.error)throw result.error
   onLogin(await api<Profile>('profile'));navigate('/admin',{replace:true})
  }catch{await supabase?.auth.signOut({scope:'local'});setError('Sign-in failed. Check your credentials or contact a super administrator.')}
  finally{setBusy(false)}
 }
 return <section className="section wrap form-wrap"><h1>Admin Login</h1><form className="card form-panel" onSubmit={login}><Field name="Email address"><input type="email" name="email" required autoComplete="username"/></Field><Field name="Password"><input type="password" name="password" required autoComplete="current-password"/></Field>{error&&<p className="error" role="alert">{error}</p>}<button className="button" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form></section>
}
const baseFilters={search:'',department:'',status:'',from:'',to:'',leadership:'',skill:'',hours:'',mode:'',archive:'',board_role:''}
const departmentColors=['#176d64','#275897','#974016','#773985','#406527','#a1304f','#4f52a0','#8b6018','#006477','#6a4b3d']
const chartOptions=['All selected departments','Primary department','Registration trends','Application status','Monthly availability','Skills']
function DashboardCharts({charts,departments}:{charts:ChartPoint[];departments:Department[]}){
 const [chart,setChart]=useState(chartOptions[0])
 const [selected,setSelected]=useState<ChartPoint>(),[page,setPage]=useState(0)
 const [results,setResults]=useState<Results>(),[error,setError]=useState(false)
 const applicants=useRef<HTMLElement>(null)
 const isDepartmentChart=chart==='All selected departments'||chart==='Primary department'
 const reported=charts.filter(point=>point.chart===chart)
 const points=isDepartmentChart?[...reported,...departments.filter(department=>department.active&&!reported.some(point=>point.department_id===department.id)).map(department=>({chart,label:department.name,count:0,department_id:department.id}))].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label)):reported
 const max=Math.max(1,...points.map(point=>point.count))
 useEffect(()=>{
  if(!selected?.department_id)return
  let current=true
  api<Results>('list',{department:selected.department_id,department_match:chart==='Primary department'?'primary':'selected',offset:page*20,sort:'name'})
   .then(value=>{if(current)setResults(value)})
   .catch(()=>{if(current)setError(true)})
  return()=>{current=false}
 },[selected,chart,page])
 function moveToPage(next:number){setResults(undefined);setError(false);setPage(next)}
 function choose(point:ChartPoint){
  if(selected?.department_id===point.department_id&&page===0&&results)return
  setResults(undefined);setError(false);setPage(0);setSelected({...point})
  if(window.matchMedia('(max-width:760px)').matches)applicants.current?.scrollIntoView({block:'start'})
 }
 return <section id="dashboard-charts" className="card dashboard-chart" aria-labelledby="dashboard-charts-title">
  <h2 id="dashboard-charts-title">Dashboard charts</h2>
  <Field name="Dashboard chart"><select value={chart} onChange={e=>{setSelected(undefined);moveToPage(0);setChart(e.target.value)}}>{opt(chartOptions)}</select></Field>
  <div className={isDepartmentChart?'department-chart-layout':undefined}>
   <div className="dashboard-chart-series">
    {points.length?points.map(point=>{
     const {label,count,department_id}=point
     const color=department_id?departmentColors[(department_id-1)%departmentColors.length]:'var(--teal)'
     const bar=<><span className="dashboard-chart-label"><span className="dashboard-chart-swatch" style={{backgroundColor:color}} aria-hidden="true"/>{label}</span><span className="dashboard-bar-track" aria-hidden="true"><span style={{width:(count/max*100)+'%',backgroundColor:color}}/></span><strong>{count}</strong></>
     return department_id?<button type="button" className="dashboard-bar-row" key={department_id} aria-pressed={selected?.department_id===department_id} onClick={()=>choose(point)}>{bar}</button>:<div className="dashboard-bar-row" key={label}>{bar}</div>
    }):<p>No data yet.</p>}
   </div>
   {isDepartmentChart&&<section ref={applicants} className="chart-applicants" aria-label="Department applicants">
    {selected?<><h3>{selected.label}</h3><p role="status">{results?results.total:selected.count} {(results?.total??selected.count)===1?'applicant':'applicants'}</p>
     {error?<p role="alert">{failure}</p>:!results?<p>Loading applicants…</p>:results.rows.length?<ul>{results.rows.map(row=><li key={row.id}><Link className="text-link" to={'/admin/volunteers/'+row.id}>{row.first_name} {row.last_name}</Link></li>)}</ul>:<p>No applicants selected this department.</p>}
     {(page>0||(results?.total??0)>20)&&<div className="buttons"><button type="button" className="button outline" disabled={!page} onClick={()=>moveToPage(page-1)}>Previous applicants</button><button type="button" className="button outline" disabled={!results||(page+1)*20>=results.total} onClick={()=>moveToPage(page+1)}>Next applicants</button></div>}
    </>:<p>Select a department to see its applicants.</p>}
   </section>}
  </div>
 </section>
}
function Dashboard({superAdmin,canReview,canExport,departments}:{superAdmin:boolean;canReview:boolean;canExport:boolean;departments:Department[]}){
 const [filters,setFilters]=useState(baseFilters),[applied,setApplied]=useState(baseFilters),[sort,setSort]=useState('newest'),[page,setPage]=useState(0)
 const [results,setResults]=useState<Results>(),[metrics,setMetrics]=useState<{summary:Record<string,number>;charts:ChartPoint[]}>(),[error,setError]=useState(''),[exporting,setExporting]=useState(false)
 const applicationsHeading=useRef<HTMLHeadingElement>(null)
 const approvedView=applied.status==='Approved'
 function showApplications(status:string){
  const next={...baseFilters,status}
  setFilters(next);setApplied(next);setPage(0)
  requestAnimationFrame(()=>applicationsHeading.current?.focus())
 }
 useEffect(()=>{let current=true;setResults(undefined);setError('');api<Results>('list',{...applied,sort,offset:page*20}).then(x=>{if(current)setResults(x)}).catch(()=>{if(current)setError(failure)});return()=>{current=false}},[applied,sort,page])
 useEffect(()=>{let current=true;api<typeof metrics>('metrics').then(x=>{if(current)setMetrics(x)}).catch(()=>{if(current)setError(failure)});return()=>{current=false}},[])
 async function download(){
  setExporting(true);setError('')
  try{
   const {rows,total}=await api<Results>('export',{...applied,sort})
   if(total>1000){setError('Narrow your filters to export 1,000 or fewer applications per file.');return}
   const columns=new Map(departments.map(department=>[department.id,department.name]))
   for(const row of rows)for(const department of row.departments){
    if(!columns.has(department.id))columns.set(department.id,department.name)
   }
   const lines=[
    ['Application ID','Name','Email','Phone','Primary department',...columns.values(),'Hours per month','Volunteering preference','Leadership','Registration date','Status',...(canReview?['Board officer role']:[])],
    ...rows.map(row=>{
     const values=rowValues(row)
     const selected=new Set(row.departments.filter(department=>department.preference!=='Assigned only').map(department=>department.id))
     const selections=Array.from(columns,([id,name])=>selected.has(id)?name:'')
     return [...values.slice(0,5),...selections,...values.slice(6)]
    }),
   ]
   const file=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
   const link=document.createElement('a');link.href=file;link.download='hold-volunteer-applications.csv';link.click();setTimeout(()=>URL.revokeObjectURL(file),1000)
  }catch{setError(failure)}finally{setExporting(false)}
 }
 function rowValues(r:Row){return [r.reference,r.first_name+' '+r.last_name,r.email,r.phone,r.departments.find(d=>d.preference==='Primary')?.name??'',r.departments.filter(d=>d.preference!=='Primary').map(d=>d.name).join(', '),r.hours,r.mode,format(r.leadership),date(r.created_at),r.status,...(canReview?[r.board_role??'']:[])]}
 const names:Record<keyof typeof filters,string>={search:'Search applications',department:'Department',status:'Application status',from:'From date',to:'Through date',leadership:'Leadership interest',skill:'Skill',hours:'Hours per month',mode:'Volunteering preference',archive:'Record view',board_role:'Board Officers'}
 const controls:Partial<Record<keyof typeof filters,ReactNode>>={department:departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>),status:opt(statuses),leadership:<><option value="true">Yes</option><option value="false">No</option></>,skill:opt(skills),hours:opt(hours),mode:opt(modes),archive:<option value="archived">Archived</option>,board_role:<><option value="any">Any board officer application</option>{opt([...boardRoles])}</>}
 return <><h1>Volunteer dashboard</h1>{metrics&&<><div className="metrics">{Object.entries(metrics.summary).map(([name,count])=>name==="Approved volunteers"?<button type="button" className="card metric-link" key={name} aria-pressed={approvedView} onClick={()=>showApplications("Approved")}><strong>{count}</strong>{name}</button>:<div className="card" key={name}><strong>{count}</strong>{name}</div>)}</div></>}
 <div className="applications-heading"><h2 ref={applicationsHeading} tabIndex={-1}>{approvedView?"Approved applications":"Applications"}</h2>{approvedView&&<button className="text-link" type="button" onClick={()=>showApplications("")}>Show all applications</button>}{metrics&&<a className="text-link" href="#dashboard-charts">View dashboard charts</a>}</div><details className="card application-filters"><summary>Search and filter applications</summary><form onSubmit={e=>{e.preventDefault();setPage(0);setApplied({...filters})}}><div className="fields">{(Object.keys(filters) as (keyof typeof filters)[]).filter(k=>k==='archive'?superAdmin:k==='board_role'?canReview:true).map(k=><Field key={k} name={names[k]}>{controls[k]?<select value={filters[k]} onChange={e=>setFilters({...filters,[k]:e.target.value})}><option value="">{k==='archive'?'Current':'Any'}</option>{controls[k]}</select>:<input value={filters[k]} type={k==='from'||k==='to'?'date':'search'} onChange={e=>setFilters({...filters,[k]:e.target.value})}/>}</Field>)}</div><button className="button">Apply filters</button></form></details>
 <div className="buttons"><Field name="Sort by"><select value={sort} onChange={e=>{setPage(0);setSort(e.target.value)}}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Last name</option><option value="status">Status</option></select></Field>{canExport&&<button className="button outline" onClick={download} disabled={exporting||(superAdmin&&!departments.length)}>{exporting?'Exporting…':'Export CSV'}</button>}</div>
 {error&&<p role="alert" className="error">{error}</p>}
 <div className="table-wrap"><table><thead><tr>{['Application','Status','Actions','Primary department','Other departments','Registered','Email','Phone','Hours','Preference','Leadership',...(canReview?['Board officer role']:[])].map(x=><th key={x} scope="col">{x}</th>)}</tr></thead><tbody>
 {results?.rows.map(r=>{
  const href='/admin/volunteers/'+r.id
  const [reference,name,email,phone,primary,other,monthly,mode,leadership,registered,status,boardRole]=rowValues(r)
  return <tr key={r.id}><th scope="row"><Link className="text-link" to={href}>{name}</Link><small className="application-reference">{reference}</small>{approvedView&&<small className="application-departments">{r.departments.map(department=>department.name).join(" · ")||"No departments listed"}</small>}</th><td>{status}</td><td><Link className="button outline" to={href}>Open application <span className="sr-only">{reference}</span></Link></td>{[primary,other,registered,email,phone,monthly,mode,leadership,...(canReview?[boardRole]:[])].map((v,i)=><td key={i}>{v||'—'}</td>)}</tr>
 })}
 {results?.rows.length===0&&<tr><td colSpan={canReview?12:11}>No applications match these filters.</td></tr>}
 </tbody></table></div>
 <div className="step-actions"><button className="button outline" disabled={!page} onClick={()=>setPage(page-1)}>Previous page</button><span role="status">{results?results.total+' applications':error?'':'Loading applications…'} · Page {page+1}</span><button className="button outline" disabled={!results||(page+1)*20>=results.total} onClick={()=>setPage(page+1)}>Next page</button></div>{metrics&&<DashboardCharts charts={metrics.charts} departments={departments}/>}</>
}
function Data({data}:{data:Record<string,unknown>}){return <dl className="review">{Object.entries(data).map(([name,value])=><div key={name}><dt>{label(name)}</dt><dd>{format(value)||'—'}</dd></div>)}</dl>}
function ActionForm({children,op,extra,done,caption='Save'}:{children?:ReactNode;op:string;extra?:Record<string,unknown>;done:()=>void;caption?:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false)
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setMessage('')
  const args:Record<string,unknown>={...Object.fromEntries(new FormData(e.currentTarget)),...extra}
  for(const name of ['active','required','privacy_approved'])if(e.currentTarget.elements.namedItem(name))args[name]=args[name]==='on'
  for(const name of ['activities','options'])if(typeof args[name]==='string')args[name]=String(args[name]).split('\n').map(x=>x.trim()).filter(Boolean)
  if(op==='settings'&&args.privacy_approved){
   const email=String(args.contact_email??'').trim()
   const notice=String(args.privacy_notice??'').trim()
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!notice){
    setFailed(true);setBusy(false)
    setMessage(!notice?'Enter a privacy notice before approving registration.':'Enter a valid contact email before approving registration.')
    return
   }
  }
  if(typeof args.social==='string'){
   try{
    const value:unknown=JSON.parse(args.social.trim()||'{}')
    if(!value||Array.isArray(value)||typeof value!=='object'||Object.values(value).some(x=>typeof x!=='string'||!/^https:\/\//i.test(x)))throw new Error()
    args.social=value
   }catch{
    setFailed(true);setBusy(false)
    setMessage('Enter social links as a JSON object with HTTPS URLs, or leave the field blank.')
    return
   }
  }
  try{await api(op,args);setFailed(false);setMessage('Saved.');done()}
  catch(error){
   setFailed(true)
   const code=error instanceof Error&&typeof error.cause==='string'&&/^[A-Z0-9]{5,8}$/.test(error.cause)?error.cause:undefined
   setMessage(op==='delete'?'Deletion requires an archived record past its retention period.':code?failure+' Error code '+code+'.':failure)
  }
  finally{setBusy(false)}
 }
 return <form className="subcard" onSubmit={save}>{children}<button className="button" disabled={busy}>{busy?'Saving…':caption}</button>{message&&<p role={failed?'alert':'status'} className={failed?'error':undefined}>{message}</p>}</form>
}
function Detail({superAdmin,canReview,departments}:{superAdmin:boolean;canReview:boolean;departments:Department[]}){
 const {id}=useParams()
 return <DetailContent key={id} id={id} superAdmin={superAdmin} canReview={canReview} departments={departments}/>
}
function DetailContent({id,superAdmin,canReview,departments}:{id?:string;superAdmin:boolean;canReview:boolean;departments:Department[]}){
 const navigate=useNavigate(),[data,setData]=useState<Details>(),[error,setError]=useState('')
 const [reviewPage,setReviewPage]=useState('profile')
 const reviewHeading=useRef<HTMLHeadingElement>(null)
 const [photo,setPhoto]=useState<string|null>(),[photoState,setPhotoState]=useState('')
 async function loadPhoto(){
  setPhotoState('Loading photo…')
  try{setPhoto(await rpc<string|null>('admin_volunteer_photo',{target:id}));setPhotoState('')}catch{setPhotoState('The photo could not be loaded.')}
 }
 const load=useCallback(()=>{api<Details>('detail',{id}).then(setData).catch(error=>{const code=error instanceof Error&&typeof error.cause==='string'?error.cause:undefined;setError('This application could not be opened.'+(code?' Error code '+code+'.':''))})},[id])
 useEffect(load,[load])
 if(!data||error)return <p role={error?'alert':'status'}>{error||'Loading application…'}</p>
 const v=data.volunteer
 const assignedDepartments=[...data.departments].sort((a,b)=>{
  const rank=(preference:string)=>preference==='Primary'?0:preference==='Secondary'?1:2
  return rank(a.preference)-rank(b.preference)||a.name.localeCompare(b.name)
 })
 const answerPages=assignedDepartments.map(department=>{
  const answers=data.answers.filter(answer=>answer.department_id===department.department_id)
  return {
   id:'department-'+department.department_id,
   title:department.name+' answers',
   content:answers.length?<div className="review-answer-list">{answers.map(answer=><div className="subcard" key={answer.question_id}><h3>{answer.question_label}</h3><p>{format(answer.answer_value.value)||'—'} {answer.answer_value.other}</p><small>Question version {answer.question_version}</small></div>)}</div>:<p>No answers were submitted for this department.</p>,
  }
 })
 const pages:{id:string;title:string;content:ReactNode}[]=[
  {id:'profile',title:'Application details',content:<>
   <Data data={Object.fromEntries(Object.entries(v).filter(([key])=>key!=='id'))}/>
   <div className="subcard"><h3>Volunteer photo</h3>
    {photo===undefined&&<button className="text-link" type="button" disabled={photoState==='Loading photo…'} onClick={()=>void loadPhoto()}>View volunteer photo</button>}
    {photoState&&<p role="status">{photoState}</p>}
    {photo===null&&<p>No photo was uploaded.</p>}
    {photo&&<img className="volunteer-photo" src={'data:image/jpeg;base64,'+photo} alt="Volunteer photo"/>}
   </div>
  </>},
  {id:'availability',title:'Availability',content:<Data data={data.availability}/>},
  {id:'skills',title:'Skills',content:<Data data={data.skills}/>},
  ...answerPages,
  ...(data.agreements?[{id:'agreements',title:'Agreements',content:<Data data={data.agreements}/>}]:[]),
  {id:'assignments',title:'Department assignments',content:<>
   {assignedDepartments.length===0&&<p>No departments selected or assigned.</p>}
   {assignedDepartments.map(d=><ActionForm key={d.department_id} op="assignment" extra={{id,department:d.department_id}} done={load} caption="Update assignment"><Field name={d.name+' · '+d.preference}><select name="value" defaultValue={d.assignment}>{opt(assignments)}</select></Field></ActionForm>)}
   {canReview&&<ActionForm op="assignment" extra={{id,value:'Assigned'}} done={load} caption="Assign department"><Field name="Department to assign"><select required name="department"><option value="">Select department</option>{departments.filter(d=>d.active&&!data.departments.some(p=>p.department_id===d.id)).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></ActionForm>}
  </>},
  {id:'notes',title:'Internal notes',content:<>
   {data.notes.map(note=><article className="subcard" key={note.id}><p>{note.body}</p><small>{date(note.created_at)} · {note.author_id}</small></article>)}
   <ActionForm op="note" extra={{id}} done={load} caption="Add note"><Field name="Private note"><textarea name="body" maxLength={3000} required/></Field></ActionForm>
  </>},
  ...(superAdmin?[{id:'record',title:'Manage record',content:<>
   <ActionForm op={v.archived_at?'restore':'archive'} extra={{id}} done={load} caption={v.archived_at?'Restore application':'Archive application'}><p>{v.archived_at?'Return this record to the current applications list.':'Remove this record from current applications.'}</p></ActionForm>
   {Boolean(v.archived_at)&&<ActionForm op="delete" extra={{id}} done={()=>navigate('/admin')} caption="Permanently delete application"><label className="check"><input type="checkbox" required/>I confirm permanent deletion after the retention period.</label></ActionForm>}
  </>}]:[]),
 ]
 const index=Math.max(0,pages.findIndex(page=>page.id===reviewPage))
 const current=pages[index]
 function go(pageId:string){
  setReviewPage(pageId)
  requestAnimationFrame(()=>reviewHeading.current?.focus())
 }
 return <>
  <Link className="text-link" to="/admin">Back to applications</Link>
  <h1>{format(v.first_name)} {format(v.last_name)}</h1>
  <p>{format(v.reference)} · <strong>{format(v.status)}</strong></p>
  {canReview&&v.status==='New'&&<ActionForm op="status" extra={{id,value:'Under Review'}} done={load} caption="Mark as under review"/>}
  {canReview&&<ActionForm op="status" extra={{id}} done={load} caption="Update status"><Field name="Application status"><select name="value" key={format(v.status)} defaultValue={format(v.status)}>{!superAdmin&&!['Under Review','Approved','Assigned'].includes(format(v.status))&&<option disabled>{format(v.status)}</option>}{opt(superAdmin?statuses:['Under Review','Approved','Assigned'])}</select></Field></ActionForm>}
  <section className="card application-review" aria-labelledby="application-review-heading">
   <div className="review-navigation">
    <Field name="Jump to review page"><select value={current.id} onChange={e=>go(e.target.value)}>{pages.map(page=><option key={page.id} value={page.id}>{page.title}</option>)}</select></Field>
    <span role="status">Page {index+1} of {pages.length}</span>
   </div>
   <h2 id="application-review-heading" ref={reviewHeading} tabIndex={-1}>{current.title}</h2>
   <div key={current.id}>{current.content}</div>
   <nav className="review-page-controls" aria-label="Application review pages">
    <button type="button" className="button outline" disabled={index===0} onClick={()=>go(pages[index-1].id)}>Previous page</button>
    <button type="button" className="button" disabled={index===pages.length-1} onClick={()=>go(pages[index+1].id)}>Next page</button>
   </nav>
  </section>
 </>
}
function Configuration({initial,reload}:{initial:Config;reload:()=>void}){
 const [tab,setTab]=useState('Departments')
 const s=initial.settings
 const department=(d?:Department)=><ActionForm op="department" extra={{id:d?.id}} done={reload}><div className="fields"><Field name="Department name"><input name="name" defaultValue={d?.name} required/></Field><Field name="Department lead"><input name="lead" defaultValue={d?.lead} required/></Field><Field name="Description"><textarea name="description" defaultValue={d?.description} required/></Field><Field name="Activities, one per line"><textarea name="activities" defaultValue={d?.activities.join('\n')} required/></Field><Field name="Display order"><input name="display_order" type="number" defaultValue={d?.display_order??initial.departments.length+1} required/></Field><label className="check"><input name="active" type="checkbox" defaultChecked={d?.active??true}/>Active</label></div></ActionForm>
 const question=(dept:number,q?:Config['questions'][number])=><ActionForm op="question" extra={{id:q?.id,department_id:dept}} done={reload}><div className="fields"><Field name="Question"><input name="label" defaultValue={q?.label} required/></Field><Field name="Answer type"><select name="type" defaultValue={q?.type??'short'}>{opt(questionTypes)}</select></Field><Field name="Options, one per line"><textarea name="options" defaultValue={q?.options.join('\n')}/></Field><Field name="Question order"><input name="position" type="number" defaultValue={q?.position??initial.questions.filter(x=>x.department_id===dept).length+1} required/></Field><label className="check"><input name="required" type="checkbox" defaultChecked={q?.required}/>Required</label><label className="check"><input name="active" type="checkbox" defaultChecked={q?.active??true}/>Active</label></div></ActionForm>
 return <><h1>Portal settings</h1><Field name="Settings area"><select value={tab} onChange={e=>setTab(e.target.value)}>{opt(['Departments','Website and privacy','Administrator permissions'])}</select></Field>
 {tab==='Departments'&&<><details className="card"><summary>Add a department</summary>{department()}</details>{initial.departments.map(d=><details className="card" key={d.id}><summary>{d.name}</summary>{department(d)}<h3>Registration questions</h3><details className="subcard"><summary>Add a question</summary>{question(d.id)}</details>{initial.questions.filter(q=>q.department_id===d.id).map(q=><details className="subcard" key={q.id}><summary>{q.label} · v{q.version}</summary>{question(d.id,q)}</details>)}</details>)}</>}
 {tab==='Website and privacy'&&<ActionForm op="settings" done={reload}><Field name="Contact email"><input name="contact_email" type="email" defaultValue={s.contact_email}/></Field><Field name="Contact phone"><input name="contact_phone" defaultValue={s.contact_phone}/></Field><Field name="Address"><textarea name="address" defaultValue={s.address}/></Field><Field name="Social links as a JSON object"><textarea name="social" defaultValue={JSON.stringify(s.social,null,2)}/></Field><Field name="About HOLD Foundation"><textarea name="about" defaultValue={s.about}/></Field><Field name="Official registration number"><input name="registration_number" defaultValue={s.registration_number}/></Field><Field name="Achievements"><textarea name="achievements" defaultValue={s.achievements}/></Field><Field name="Impact statistics"><textarea name="impact" defaultValue={s.impact}/></Field><Field name="Privacy notice"><textarea name="privacy_notice" defaultValue={s.privacy_notice} required/></Field><Field name="Archive retention days"><input name="retention_days" type="number" min="1" max="3650" defaultValue={s.retention_days} required/></Field><label className="check"><input name="privacy_approved" type="checkbox" defaultChecked={s.privacy_approved}/>I approve this privacy notice for public registration</label></ActionForm>}
 {tab==='Administrator permissions'&&<><ul>{initial.admins.map(p=><li key={p.user_id}>{p.user_id} · {p.role} {initial.departments.find(d=>d.id===p.department_id)?.name}</li>)}</ul><ActionForm op="permissions" done={reload}><Field name="Existing Supabase Auth user ID"><input name="user_id" required/></Field><Field name="Permission"><select name="role"><option value="department_lead">Department Lead</option><option value="application_admin">Application Admin</option><option value="super_admin">Super Admin</option><option value="remove">Remove access</option></select></Field><Field name="Assigned department for department leads"><select name="department_id"><option value="">None</option>{initial.departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></ActionForm></>}</>
}
function Audit(){const [logs,setLogs]=useState<Record<string,unknown>[]>(),[error,setError]=useState(false)
 useEffect(()=>{api<Record<string,unknown>[]>('audit').then(setLogs).catch(()=>setError(true))},[])
 return <><h1>Audit log</h1>{error?<p role="alert">{failure}</p>:logs?.length?logs.map(l=><article className="card" key={format(l.id)}><Data data={l}/></article>):<p>{logs?'No audit events yet.':'Loading audit events…'}</p>}</>}
export default function Admin(){
 const [profile,setProfile]=useState<Profile>(),[config,setConfig]=useState<Config>(),[departments,setDepartments]=useState<Department[]>([]),[configError,setConfigError]=useState(false)
 const elevated=profile?.role==='super_admin'
 const canReview=elevated||profile?.role==='application_admin'
 const reload=useCallback(()=>{setConfigError(false);if(elevated)api<Config>('configuration').then(x=>{setConfig(x);setDepartments(x.departments)}).catch(()=>setConfigError(true));else if(profile)rpc<{departments:Department[]}>('public_catalog').then(x=>setDepartments(x.departments.filter(d=>canReview||d.id===profile.department_id))).catch(()=>setConfigError(true))},[profile,elevated,canReview])
 useEffect(reload,[reload])
 async function logout(){setProfile(undefined);setConfig(undefined);setDepartments([]);await supabase?.auth.signOut({scope:'local'})}
 if(!profile)return <Routes><Route path="login" element={<Login onLogin={setProfile}/>}/><Route path="*" element={<Navigate replace to="/admin/login"/>}/></Routes>
 return <section className="section wrap"><nav className="admin-nav" aria-label="Administrator navigation"><Link className="text-link" to="/admin">Dashboard</Link>{elevated&&<><Link className="text-link" to="/admin/settings">Portal settings</Link><Link className="text-link" to="/admin/audit">Audit log</Link></>}<button className="text-link" onClick={logout}>Sign out</button></nav>{configError&&<p role="alert">{failure}</p>}<Routes><Route index element={<Dashboard superAdmin={elevated} canReview={canReview} canExport={profile.role!=='application_admin'} departments={departments}/>}/><Route path="volunteers/:id" element={<Detail superAdmin={elevated} canReview={canReview} departments={departments}/>}/>{elevated&&<><Route path="settings" element={config?<Configuration initial={config} reload={reload}/>:<p>Loading portal settings…</p>}/><Route path="audit" element={<Audit/>}/></>}<Route path="*" element={<Navigate replace to="/admin"/>}/></Routes></section>
}
