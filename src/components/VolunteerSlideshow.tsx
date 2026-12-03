import { useEffect,useRef,useState } from 'react'
import { ChevronLeft,ChevronRight,Pause,Play } from 'lucide-react'

const photos=[
 {file:'donation-ceremony.webp',alt:'A group presents a ceremonial donation check on a decorated stage'},
 {file:'community-seva.webp',alt:'Volunteers prepare food donations and school supplies'},
 {file:'relief-handover.webp',alt:'A group presents a Nepal flood relief donation at the consulate'},
 {file:'flood-relief.webp',alt:'Volunteers at an outdoor Nepal flood relief fundraiser'},
 {file:'relief-fundraiser.webp',alt:'A group gathers at an evening Nepal relief fundraising event'},
]
const reducedMotion='(prefers-reduced-motion: reduce)'
const advance=(index:number,direction:number)=>(index+direction+photos.length)%photos.length

export default function VolunteerSlideshow(){
 const [index,setIndex]=useState(0)
 const [playing,setPlaying]=useState(()=>!window.matchMedia(reducedMotion).matches)
 const touch=useRef<{x:number;y:number}|null>(null)

 useEffect(()=>{
  const preference=window.matchMedia(reducedMotion)
  const pauseForReducedMotion=(event:MediaQueryListEvent)=>{if(event.matches)setPlaying(false)}
  preference.addEventListener('change',pauseForReducedMotion)
  return ()=>preference.removeEventListener('change',pauseForReducedMotion)
 },[])

 useEffect(()=>{
  if(!playing)return
  const timeout=window.setTimeout(()=>setIndex(advance(index,1)),5000)
  return ()=>window.clearTimeout(timeout)
 },[index,playing])

 useEffect(()=>{
  const next=new Image()
  next.src='/volunteers/'+photos[advance(index,1)].file
 },[index])

 const photo=photos[index]
 return <section className="volunteer-gallery" aria-label="Volunteer events slideshow">
  <div className="gallery-frame"
   onTouchStart={event=>{
    const point=event.touches[0]
    touch.current=event.touches.length===1&&point?{x:point.clientX,y:point.clientY}:null
   }}
   onTouchCancel={()=>{touch.current=null}}
   onTouchEnd={event=>{
    const start=touch.current
    const end=event.changedTouches[0]
    touch.current=null
    if(!start||!end)return
    const x=end.clientX-start.x
    const y=end.clientY-start.y
    if(Math.abs(x)>=45&&Math.abs(x)>Math.abs(y))setIndex(current=>advance(current,x<0?1:-1))
   }}>
   <img src={'/volunteers/'+photo.file} alt={photo.alt} draggable={false}/>
  </div>
  <div className="gallery-controls">
   <button type="button" aria-label="Previous photo" onClick={()=>setIndex(current=>advance(current,-1))}><ChevronLeft aria-hidden="true"/></button>
   <span aria-live={playing?'off':'polite'} aria-atomic="true">{index+1} / {photos.length}</span>
   <button type="button" aria-label="Next photo" onClick={()=>setIndex(current=>advance(current,1))}><ChevronRight aria-hidden="true"/></button>
   <button type="button" aria-label={playing?'Pause slideshow':'Play slideshow'} onClick={()=>setPlaying(current=>!current)}>{playing?<Pause aria-hidden="true"/>:<Play aria-hidden="true"/>}</button>
  </div>
 </section>
}
