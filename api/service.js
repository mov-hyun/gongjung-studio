import { z } from 'zod'
import { fail,read,write,remove,update,digest,id,throttle } from '../server/data.mjs'
import { memberList,line,validItems,extract,judge,mediate,hear } from '../server/ai.mjs'
import { polls } from '../src/polls.mjs'

const kind=z.enum(['money','time','role','love'])
const token=z.string().regex(/^[a-zA-Z0-9_-]{24}$/)
const bill=z.array(line).min(1).max(40)
const statement=z.string().trim().max(850)
const open=z.object({
  title:z.string().trim().min(1).max(52), people:memberList, kind, together:z.boolean(),
  words:z.array(statement).min(2).max(12), items:z.array(line).max(40)
})
const forRoom=z.object({id:token,key:token})
const voted=z.object({visitor:z.string().uuid(),poll:z.enum(polls.map(p=>p.id)),option:z.int().min(0).max(1)})
const pathFor=roomId=>'cases/'+roomId+'.json'
const pollPath=p=>'votes/'+p+'.json'
const expiry=7*86400000
function verifyRoom(room){
  if(!room||room.created+expiry<Date.now())fail(404,'사건을 찾지 못했어요. 링크가 만료되었거나 삭제됐어요.')
}
function authorize(room,key){
  const me=room.seats.indexOf(digest(key))
  if(me<0)fail(403,'이미 사용한 초대장이거나 접근 권한이 없어요. 참여한 기기의 내 판결을 확인해 주세요.')
  return me
}
function actorFor(room,me,actor){
  return room.together?z.int().min(0).max(room.people.length-1).parse(actor??me):me
}
const changed=()=>fail(409,'내용이 바뀌었어요. 최신 내용을 확인하고 다시 시도해 주세요.')
function view(room,me){
  const {seats,invites, ...visible}=room
  // For invitations, hear each side independently before revealing the other account.
  if(!room.together && room.kind!=='money' && !room.words.every(Boolean))
    visible.words=room.words.map((message,i)=>i===me?message:'')
  return {...visible,me,joined:seats.map(Boolean),...(me===0?{invites}:{})}
}
async function votes(data) {
  const visitor=z.string().uuid().parse(data.visitor)
  const getScore=(poll,value={})=>{
    const own=digest(poll+visitor)
    return {id:poll,selection:value[own]??null, counts:Object.values(value).reduce((t,v)=>{t[v]++;return t},[0,0])}
  }
  if(data.action==='vote'){
    const {poll,option}=voted.parse(data)
    const record=await update(pollPath(poll),(old={})=>({...old,[digest(poll+visitor)]:option}),0)
    return [getScore(poll,record)]
  }
  return Promise.all(polls.slice(0,data.all?6:2).map(async p=>getScore(p.id,(await read(pollPath(p.id)))?.value)))
}
export async function handle(req,data) {
  throttle(req,'general',100)
  const action=z.string().parse(data.action)
  if(action==='votes'||action==='vote'){
    throttle(req,'vote',24)
    return votes(data)
  }
  if(action==='extract')return extract(req,data)
  if(action==='mediate')return mediate(req,data)
  if(action==='hear')return hear(req,data)
  if(action==='create') {
    throttle(req,'create',12)
    const draft=open.parse(data)
    const {people,words,kind,items,together}=draft
    if(people.length!==words.length || (!together&&words.slice(1).some(Boolean)))fail(400,'참여자와 발언을 확인해 주세요.')
    if(kind==='money'?(!items.length||!validItems(items,people)):(people.length!==2||items.length||!words[0]))
      fail(400,'참여자와 입력 내용을 확인해 주세요.')
    const key=id()
    const room={...draft,id:id(),version:1,contentVersion:1,created:Date.now(),verdict:null,
      seats:people.map((_,i)=>i===0?digest(key):null),
      invites:people.map((_,i)=>!i||together?null:id()), approvals:people.map(()=>false)}
    await write(pathFor(room.id),room)
    return {key,room:view(room,0)}
  }
  const access=forRoom.parse(data)
  const path=pathFor(access.id)
  if(action==='join'){
    const next=token.parse(data.next)
    const joined=await update(path,room=>{
      verifyRoom(room)
      const index=room.invites.indexOf(access.key)
      if(index<1)fail(403,'이미 사용한 초대장이에요. 참여한 브라우저에서 확인해 주세요.')
      if(room.seats.includes(digest(next))||room.invites.includes(next))fail(400,'새로고침 후 다시 시도해 주세요.')
      room.seats[index]=digest(next)
      room.invites[index]=null
      return room
    },7)
    return view(joined,authorize(joined,next))
  }
  // A new signature does not invalidate someone else's view of the same bill.
  // A new statement, revised bill or new verdict always invalidates old consent.
  if(action==='agree'){
    const agreed=await update(path,room=>{
      verifyRoom(room)
      const actor=actorFor(room,authorize(room,access.key),data.actor)
      const version=z.int().min(1).parse(data.version)
      if(version<(room.contentVersion??room.version)||version>room.version||(room.lastVote?.[actor]??0)>version)changed()
      if(room.kind!=='money'&&!room.verdict)fail(400,'먼저 판결문을 받아 주세요.')
      room.contentVersion??=room.version
      room.approvals[actor]=z.boolean().parse(data.agree)
      room.lastVote??={}
      room.lastVote[actor]=++room.version
      return room
    },7)
    return view(agreed,authorize(agreed,access.key))
  }
  const record=await read(path)
  verifyRoom(record?.value)
  const {value:room,etag}=record
  const index=room.invites.indexOf(access.key)
  if(index>=1&&action==='peek')return {name:room.people[index],host:room.people[0],kind:room.kind}
  const me=authorize(room,access.key)
  if(action==='read')return view(room,me)
  if(action==='delete'&&me===0){
    await remove(path,etag)
    return {deleted:true}
  }
  if(data.version!==room.version)changed()
  const actor=actorFor(room,me,data.actor)
  const money=room.kind==='money'
  const invalidate=()=>{room.approvals.fill(false);room.verdict=null}
  if(room.approvals.every(Boolean)){
    fail(409,'모두 동의한 사건이에요. 동의를 취소한 후에 수정할 수 있어요.')
  }else if(action==='say'){
    room.words[actor]=statement.min(1).parse(data.word)
    invalidate()
  }else if(action==='amend'&&money&&me===0){
    const items=bill.parse(data.items)
    if(!validItems(items,room.people))fail(400,'품목마다 결제자와 참여자를 확인해 주세요.')
    room.items=items
    invalidate()
  }else if(action==='judge'){
    if(!money&&!room.words.every(Boolean))fail(400,'두 사람의 이야기가 모두 필요해요.')
    if(room.verdict)return view(room,me)
    room.verdict=await judge(req,room)
    room.approvals.fill(false)
  }else fail(403,'이 요청은 처리할 수 없어요.')
  room.contentVersion=++room.version
  await write(path,room,etag)
  return view(room,me)
}

async function parse(req){
  if(req.body!==undefined){
    if(Buffer.isBuffer(req.body)||typeof req.body==='string')return JSON.parse(String(req.body))
    return req.body
  }
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>2650000)fail(413,'파일이 너무 커요. 작은 사진을 선택해 주세요.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export default async function serve(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json; charset=utf-8')
  try{
    if(req.method!=='POST')fail(405,'POST 요청만 지원해요.')
    if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'요청 형식을 확인해 주세요.')
    if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)fail(403,'공정이에서 열어 주세요.')
    if(Number(req.headers['content-length'])>2650000)fail(413,'파일이 너무 커요.')
    const data=await parse(req)
    if(!data||typeof data!=='object')fail(400,'입력 내용을 확인해 주세요.')
    const result=await handle(req,data)
    res.end(JSON.stringify(result))
  }catch(e){
    const invalid=e instanceof z.ZodError||e instanceof SyntaxError
    res.statusCode=e.publicStatus||(invalid?400:500)
    if(res.statusCode===500)console.error('service error',e.constructor?.name,e.code||'')
    res.end(JSON.stringify({error:e.publicStatus?e.message:invalid?'입력한 이름, 글자 수와 금액을 확인해 주세요.':'연결이 원활하지 않아요. 다시 시도해 주세요.'}))
  }
}
