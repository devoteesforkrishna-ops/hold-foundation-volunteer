import { createClient } from '@supabase/supabase-js'
import type { Department,Question,Settings } from '../../supabase/functions/_shared/model'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = url && key ? createClient(url,key,{auth:{persistSession:false}}) : undefined
export type Catalog = {departments:Department[];questions:Question[];settings:Settings|null}
export async function rpc<T>(name:string,args:Record<string,unknown>={}) {
 if(!supabase) throw new Error('The portal database is not configured.')
 const {data,error}=await supabase.rpc(name,args)
 if(error) throw new Error('The request could not be completed. Check your access and try again.',{cause:error.code})
 return data as T
}
export async function submitApplication(body:unknown) {
 if(!url || !key) throw new Error('Online registration is currently unavailable.')
 const response=await fetch(url+'/functions/v1/submit',{method:'POST',headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
 const result=await response.json()
 if(!response.ok || typeof result.reference!=='string') throw new Error(result.message||'We could not confirm your application. Please try again.')
 return result.reference as string
}
