import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { HeartHandshake, GraduationCap, Users, Flower2, HandCoins, Calculator, Megaphone, ChartNoAxesCombined, Network, FileText, Heart, Compass, HandHeart, Menu, ArrowUpRight, Instagram } from 'lucide-react'
import { rpc, type Catalog } from './services/backend'
import catalog from './config/catalog.json'
import questions from './config/questions.json'
import Registration from './features/volunteer-registration/Registration'
import Admin from './features/admin/Admin'
import VolunteerSlideshow from './components/VolunteerSlideshow'
import { boardRoles } from '../supabase/functions/_shared/model'
import './styles/site.css'

const icons = [HeartHandshake,GraduationCap,Users,Flower2,HandCoins,Calculator,Megaphone,ChartNoAxesCombined,Network,FileText]
const links = [['Home','/'],['About Us','/about'],['Volunteer Opportunities','/opportunities'],['Become a Volunteer','/register'],['Apply for a Board Role','/board-officers'],['Contact Us','/contact']]
const values = [[Heart,'Love','We approach every person with compassion, dignity and respect.'],[Compass,'Devotion','We bring commitment and care to the work we share.'],[HandHeart,'Service','We put our time and talents to work for our communities.']] as const
const benefits = [
 [HandHeart,'Help your community','Support families, mentor young people, or help at community events.'],
 [Compass,'Build skills for your future','Gain hands-on experience you can bring to your résumé and interviews.'],
 [FileText,'Get recognition for your service','Ask your team lead about verified hours, certificates, or references.'],
] as const
function Brand() {return <Link to="/" className="brand"><img className="brand-logo" src="/hold-foundation-logo.png" alt="" width={56} height={56}/><span>HOLD Foundation<small>Love · Devotion · Service</small></span></Link>}
function Opportunities({data,full=false}:{data:Catalog;full?:boolean}) {
 return <section className="section wrap" id="opportunities"><div className="section-head"><div><span className="eyebrow">VOLUNTEER OPPORTUNITIES</span><h2>Find your place to serve</h2><p>Explore our departments and choose the work that speaks to you.</p></div>{!full&&<Link className="text-link" to="/opportunities">Explore opportunities <ArrowUpRight size={16}/></Link>}</div>
 <VolunteerSlideshow/>
 <div className="department-grid">{data.departments.map(d=>{const Icon=icons[d.id-1]??Users;return <article className="card department" key={d.id}><span className="tile"><Icon size={23}/></span><h3>{d.name}</h3><p>{d.description}</p><details open={full||undefined}><summary>Activities and department leads</summary><p>{d.lead}</p><ul>{d.activities.map(a=><li key={a}>{a}</li>)}</ul></details><Link to={'/register?department='+d.id} className="text-link">Join This Team <ArrowUpRight size={15}/></Link></article>})}</div></section>
}
function About({data}:{data:Catalog}) {return <section className="section wrap"><span className="eyebrow">ABOUT US</span><h2>Grounded in our values</h2><p className="readable">{data.settings?.about || 'HOLD Foundation brings people together to serve their communities. Our volunteer teams offer ways to share skills, learn from one another and contribute to work that matters.'}</p>{data.settings?.registration_number&&<p>Registration number {data.settings.registration_number}</p>}{data.settings?.achievements&&<div className="readable"><h3>Achievements</h3><p>{data.settings.achievements}</p></div>}{data.settings?.impact&&<div className="readable"><h3>Our impact</h3><p>{data.settings.impact}</p></div>}<div className="department-grid">{values.map(([Icon,title,copy])=><article className="card" key={title}><span className="tile"><Icon size={22}/></span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>}
function Contact({data}:{data:Catalog}) {const s=data.settings;return <section className="section wrap"><h1>Contact Us</h1>{s?.contact_email?<p><a href={'mailto:'+s.contact_email}>{s.contact_email}</a></p>:<p>Contact details will be available here when configured by HOLD Foundation.</p>}{s?.contact_phone&&<p>{s.contact_phone}</p>}{s?.address&&<p>{s.address}</p>}{Object.entries(s?.social??{}).filter(([,url])=>/^https:\/\//i.test(url)).map(([label,url])=><div key={label}><p><a className="text-link" href={url}>{label}</a></p>{label.toLowerCase()==="instagram"&&<p>Follow us on Instagram for kirtan and mantra meditation gatherings.</p>}</div>)}</section>}
function Home() {
 return <>
  <section className="hero home-hero">
   <div className="wrap hero-grid">
    <div>
     <span className="eyebrow shlok-kicker">INSPIRED BY THE BHAGAVAD GITA</span>
     <h1 className="home-shlok" lang="sa">सर्वभूतहिते रताः</h1>
     <figure className="home-inspiration">
      <blockquote cite="https://vedabase.io/en/library/bg/5/25/">
       <p className="shlok-transliteration" lang="sa-Latn">sarva-bhūta-hite ratāḥ</p>
       <p className="shlok-translation">“Devoted to the welfare of all living beings.”</p>
      </blockquote>
      <figcaption><a href="https://vedabase.io/en/library/bg/5/25/">Bhagavad Gita 5.25</a></figcaption>
     </figure>
     <p className="shlok-invitation">Let love be our intention, devotion our inspiration, and seva our dharma.</p>
     <p>Share your time, talents, and compassion to uplift lives and build a better community.</p>
     <div className="buttons">
      <Link className="button" to="/register">Become a Volunteer</Link>
      <Link className="button outline" to="/opportunities">Explore Seva Opportunities</Link>
     </div>
    </div>
    <img className="home-hero-image" src="/community-seva.png" alt="Three volunteers preparing food donations and school supplies" width={1672} height={941}/>
   </div>
  </section>
  <section className="wrap home-benefits" aria-labelledby="home-benefits-title">
   <h2 id="home-benefits-title">Why volunteer with HOLD Foundation?</h2>
   <ul>
    {benefits.map(([Icon,title,copy])=><li key={title}><Icon size={23} aria-hidden="true"/><div><h3>{title}</h3><p>{copy}</p></div></li>)}
   </ul>
  </section>
 </>
}
function BoardOfficers() {
 return <section className="section wrap form-wrap">
  <div className="card form-panel board-intro">
   <h1>Serve on the board</h1>
   <p className="readable">Help guide HOLD Foundation’s work. Express your interest in a board officer role and tell us what experience you’d bring.</p>
   <h2>Board officer roles</h2>
   <ul className="board-role-list">{boardRoles.map(role=><li key={role}>{role}</li>)}</ul>
   <Link className="button" to="/register?track=board">Start Board Officer Application</Link>
  </div>
 </section>
}
function App(){
 const [data,setData]=useState<Catalog>({departments:catalog,questions,settings:null})
 const [menu,setMenu]=useState(false)
 const location=useLocation()
 useEffect(()=>{if(location.pathname.startsWith('/admin'))return;let current=true;rpc<Catalog>('public_catalog').then(value=>{if(current)setData(value)}).catch(()=>{});return()=>{current=false}},[location.pathname])
 useEffect(()=>{window.scrollTo(0,0)},[location.pathname])
 return <><a className="skip" href="#main">Skip to content</a><header className="header"><div className="wrap nav"><Brand/><button className="menu" aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu/></button><nav aria-label="Main navigation" className={menu?'open':''}>{links.map(([label,to])=><Link key={to} to={to} aria-current={to===location.pathname?'page':undefined} onClick={()=>setMenu(false)}>{label}</Link>)}<Link to="/admin/login" className="login-link" onClick={()=>setMenu(false)}>Admin Login</Link></nav></div></header>
 <main id="main"><Routes><Route path="/" element={<Home/>}/><Route path="/about" element={<About data={data}/>}/><Route path="/opportunities" element={<Opportunities data={data} full/>}/><Route path="/register" element={<Registration key={location.search} data={data}/>}/><Route path="/board-officers" element={<BoardOfficers/>}/><Route path="/contact" element={<Contact data={data}/>}/><Route path="/admin/*" element={<Admin/>}/><Route path="*" element={<section className="section wrap"><h1>Page not found</h1><Link to="/">Return home</Link></section>}/></Routes></main>
 <footer><div className="wrap footer"><Brand/><div><Link to="/contact">Contact Us</Link>{data.settings?.contact_email&&<a href={'mailto:'+data.settings.contact_email}>{data.settings.contact_email}</a>}{Object.entries(data.settings?.social??{}).filter(([,url])=>/^https:\/\//i.test(url)).map(([name,url])=><div className="footer-social" key={name}><a className="footer-social-link" href={url}>{name.toLowerCase()==="instagram"&&<span className="instagram-icon"><Instagram size={18} aria-hidden="true"/></span>}{name}</a>{name.toLowerCase()==="instagram"&&location.pathname==="/"&&<p>Follow us on Instagram for kirtan and mantra meditation gatherings.</p>}</div>)}</div></div></footer></>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>)
