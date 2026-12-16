import {useEffect, useState} from 'react'
import {newId} from './visitor.mjs'
export const catalog={
  money:{name:'정산',title:'영수증 정산',hint:'각자 쓴 만큼',art:'receipt',example:'친구들과 금요일 저녁',a:'저는 물만 마셔서 맥주값을 빼 주세요.',b:''},
  time:{name:'약속',title:'약속 판결',hint:'늦거나 어긋났을 때',art:'clock',example:'약속 장소까지 20분, 언제 알려야 할까?',a:'저녁 7시에 보기로 했는데 7시 20분에 왔어요. 출발할 때만 알려 줬어도 카페에 들어갔을 텐데요.',b:'버스가 늦어졌어요. 거의 도착한 줄 알고 연락을 미루다가 7시 10분이 돼서야 문자를 보냈어요.'},
  role:{name:'역할',title:'역할 분담',hint:'누가 어디까지 할지',art:'friends',example:'여행 준비를 다 했는데 설거지도 해야 할까?',a:'숙소와 교통편은 제가 다 예약했어요. 오늘은 식사 뒤에 좀 쉬고 싶어요.',b:'여행 준비를 도와준 건 고마워요. 다만 장보기와 요리는 제가 다 맡았어요. 뒷정리만은 같이 하고 싶어요.'},
  love:{name:'연애',title:'연애 판결',hint:'서로 마음이 다를 때',art:'heart',example:'데이트 중에 업무 연락을 받아도 될까?',a:'모처럼 만났는데 식사하는 동안 내내 휴대폰만 보고 있었어요. 저한테 집중했으면 해요.',b:'마감 때문에 답이 급했어요. 먼저 양해를 구하는 걸 깜빡했지만 데이트도 중요해요.'}
}
export type Kind=keyof typeof catalog
export const types=Object.keys(catalog) as Kind[]
export type Item={label:string,amount:number,payer:number,weights:number[]}
export type Draft={kind:Kind,people:string[],title:string,items:Item[],together:boolean,words:string[]}
export type Room=Draft & {id:string,me:number,version:number,created:number,verdict:null|{headline:string,reason:string,next:string},invites?:(string|null)[],joined:boolean[],approvals:boolean[]}
export type Entry={id:string, key:string, me:number,created:number,kind:Kind,title:string,status:string,version:number}
export type Group={title:string,people:string[]}
export type Score={id:string,selection:number|null,counts:number[]}
export const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
export const date=(n:number)=>new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric'}).format(n)
export function status(room:Room) {
  if(room.approvals.every(Boolean))return '합의 완료'
  if(room.verdict||room.kind==='money')return '동의 대기'
  return room.words.every(Boolean)?'판결 준비':'변론 대기'
}
export const go=(page:string)=>{location.hash=page}
export const toast=(message:string)=>window.dispatchEvent(new CustomEvent('messageToast',{detail:message}))
export const warn=(error:unknown)=>toast(error instanceof Error?error.message:'잠시 뒤에 다시 시도해 주세요.')
export async function copy(s:string,success='복사했어요'){
  try{await navigator.clipboard.writeText(s);toast(success)}
  catch{window.prompt('아래 내용을 복사해 주세요.',s)}
}
export function read<T>(key:string,init:T):T{
  try{return JSON.parse(localStorage.getItem('gj.'+key)??'null')??init}catch{return init}
}
export function write(key:string,value:unknown){
  try{localStorage.setItem('gj.'+key,JSON.stringify(value));window.dispatchEvent(new Event('changed'))}
  catch {toast('기기 저장 공간이 부족해요. 이 창을 닫으면 기록을 찾을 수 없어요.')}
}
export function useStored<T>(key:string,init:T) {
  const [state,set]=useState<T>(()=>read(key,init))
  useEffect(()=>{
    const refresh=()=>set(read(key,init))
    window.addEventListener('changed',refresh);window.addEventListener('storage',refresh)
    return ()=>{window.removeEventListener('changed',refresh);window.removeEventListener('storage',refresh)}
  },[key])
  return state
}
let activeVisitor=''
export function visitor(){
  if(activeVisitor)return activeVisitor
  const v=read('visitor','')
  if(typeof v==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v))return activeVisitor=v
  activeVisitor=newId()
  write('visitor',activeVisitor)
  return activeVisitor
}
export const historyList=()=>read<Entry[]>('history',[])
export function remember(r:Room,key:string){
  const {id,title,created,me,kind,version}=r
  const old=historyList()
  if(old.some(a=>a.id===id&&a.me===me&&a.version===version&&a.key===key))return
  write('history',[{id,me,title,key,kind,created,version,status:status(r)},...old.filter(a=>a.id!==id||a.me!==me)])
}
export function forget(entry:Entry){
  write('history',historyList().filter(e=>e.key!==entry.key))
}
export const roomLink=(r:Room|Entry)=>'case/'+r.id+'/'+r.me
export async function api<T>(action:string,body:object={},signal?:AbortSignal):Promise<T>{
  const response=await fetch('/api/service',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})})
  const data=await response.json().catch(()=>{throw Error('서버와 연결되지 않았어요. 잠시 후 다시 시도해 주세요.')})
  if(!response.ok)throw Object.assign(new Error(data.error||'다시 시도해 주세요.'),{status:response.status})
  return data
}
export function demo(kind:Kind):Draft{
  const {example,a,b}=catalog[kind]
  if(kind!=='money')return {kind,title:example,people:['지우','민호'],together:true,words:[a,b],items:[]}
  return {kind,title:'강릉에서 보낸 주말',people:['지우','민호','서연','하준'],words:[a,'','',''],together:true,
    items:[{label:'하룻밤 숙소',amount:160000,payer:0,weights:[1,1,1,1]},
      {label:'저녁 식사',amount:60000,payer:1,weights:[1,1,1,1]},
      {label:'생맥주',amount:24000,payer:2,weights:[0,1,1,1]},
      {label:'돌아오는 택시',amount:36000,payer:3,weights:[1,1,0,1]}]}
}
export const makeItem=(n:number,payer=0):Item=>({label:'',amount:0,payer,weights:Array(n).fill(1)})
export function saveGroup(title:string,people:string[]){
  const groups=read<Group[]>('groups',[])
  write('groups',[{title,people},...groups.filter(group=>group.title!==title)].slice(0,20))
  toast('마이에 모임을 저장했어요.')
}
export function validatePeople(people:string[]){
  const normalized=people.map(p=>p.trim())
  if(normalized.some(p=>!p)||new Set(normalized).size!==people.length)throw Error('참여자마다 다른 별명을 적어 주세요.')
  return normalized
}
