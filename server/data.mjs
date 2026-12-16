import { get, put, del, BlobPreconditionFailedError } from '@vercel/blob'
import { randomBytes,createHash } from 'node:crypto'

export const id = () => randomBytes(18).toString('base64url')
export const digest = key => createHash('sha256').update(key).digest('hex')
export function fail(status,message){throw Object.assign(new Error(message),{publicStatus:status})}
const local = !process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN
const memory = new Map()
export async function read(path) {
  if(local) return structuredClone(memory.get(path))
  // Brotli responses carry a weak ETag that the Blob write API does not accept.
  const response=await get(path,{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}})
  if (!response) return
  return {value:await new Response(response.stream).json(),etag:response.blob.etag.replace(/^W\//,'')}
}
export async function write(path,value,etag,ttlDays=7) {
  if(local) {
    if (memory.get(path)?.etag!==etag)fail(409,'다른 사람이 먼저 수정했어요. 다시 확인해 주세요.')
    memory.set(path,{value:structuredClone(value),etag:id()})
    return
  }
  try {
    await put(path,JSON.stringify(value),{
      access:'private',addRandomSuffix:false, contentType:'application/json',
      ...(etag?{ifMatch:etag,allowOverwrite:true}:{}), ...(ttlDays?{ttlDays}:{})
    })
  }catch(e){
    if(e instanceof BlobPreconditionFailedError || /precondition|already exists/i.test(e.message))
      fail(409,'다른 사람이 먼저 수정했어요. 다시 확인해 주세요.')
    throw e
  }
}
export async function remove(path,etag){
  if(local)memory.delete(path)
  else try {await del(path,{ifMatch:etag})}
  catch(e){
    if(e instanceof BlobPreconditionFailedError)fail(409,'다른 사람이 먼저 수정했어요. 확인 후 다시 삭제해 주세요.')
    throw e
  }
}
// Short, optimistic retries for votes and shared quotas. Never replay model requests.
export async function update(path,mutate,ttl) {
  for(let n=0;n<8;n++){
    const current = await read(path)
    const value=mutate(current?.value)
    try{await write(path,value,current?.etag,ttl); return value}
    catch(e){
      if(e.publicStatus!==409||n===7)throw e
      await new Promise(resolve=>setTimeout(resolve,15+Math.random()*Math.min(800,45*2**n)))
    }
  }
}
const recent = new Map()
export function throttle(req,service,limit) {
  const address=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||'local').split(',')[0]
  const key=digest(service+address)
  const now=Date.now()
  if(recent.size>5000)for(const [k,v] of recent)if(v.until<now)recent.delete(k)
  const bucket=recent.get(key)
  if(!bucket||bucket.until<now)recent.set(key,{count:1,until:now+60000})
  else if(++bucket.count>limit)fail(429,'요청이 많아요. 1분 뒤 다시 시도해 주세요.')
  return address
}
export async function quota(req){
  const address=throttle(req,'ai',8)
  const day=new Date(Date.now()+9*3600000).toISOString().slice(0,10)
  const user=digest(day+'|'+address+'|'+process.env.CODYSSEY_API_KEY).slice(0,20)
  const cap=Math.max(1,Number.parseInt(process.env.AI_DAILY_LIMIT,10)||100)
  await update('quota/'+day+'.json',(value={count:0,users:{}})=>{
    if(value.count>=cap)fail(429,'오늘의 AI 이용량을 모두 썼어요. 직접 정산은 계속할 수 있어요.')
    if((value.users[user]||0)>=35)fail(429,'이 네트워크의 오늘 AI 이용 한도에 도달했어요.')
    value.count++
    value.users[user]=(value.users[user]||0)+1
    return value
  },2)
}
