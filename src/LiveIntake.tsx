import {useState} from 'react'
import {ArrowRight, EyeOff, LockKeyhole, MessagesSquare, Mic, Plus, Scale, X} from 'lucide-react'
import {validatePeople,won} from './core'
import {Next,Voice} from './ui'
import {type Bill,Receipt} from './LiveBill'
import {stories} from './mediation.mjs'

import {exampleTurns,withTurns} from './dialogue.mjs'
export type Followup={state:'ask'|'ready'|'stop',message:string,speaker:number|null,choices:string[]}
export type Turn={speaker:number,message:string,example:boolean,reply?:Followup}
export type Brief={people:string[],words:string[],context:string,bill?:Bill,turns?:Turn[],free?:boolean}
export type Story=(typeof stories)[number]
export const blank=():Brief=>({people:['하늘','바다'],words:['',''],context:''})
export function sample(s:Story):Brief{
  return withTurns({people:s.people,context:s.context,bill:s.bill},exampleTurns(s))
}
export function StageSwitch({actual}:{actual:boolean}){
  return <div className="stageSwitch">
    <a href="#live" aria-current={!actual?'page':undefined}><MessagesSquare size={16}/>채팅 중재</a>
    <a href="#live/now" aria-current={actual?'page':undefined}><Mic size={16}/>따로 변론</a>
  </div>
}

const digits=(s:string)=>Number(s.replace(/\D/g,'').slice(0,8))
export function BillInput({bill,people,set}:{bill:Bill,people:string[],set:(b:Bill)=>void}){
  const patch=(v:Partial<Bill>)=>set({...bill,...v})
  return <div className="liveMoney">
    <div className="liveMiniFields"><label>영수증 합계 (원)<input inputMode="numeric" value={bill.total?bill.total.toLocaleString('ko-KR'):''} placeholder="40,000" onChange={e=>patch({total:digits(e.target.value)})}/></label>
      <label>먼저 결제한 사람<select value={bill.payer} onChange={e=>patch({payer:Number(e.target.value)})}>{people.map((p,i)=><option key={i} value={i}>{p||i+1}</option>)}</select></label></div>
    <div className="liveMiniFields">
      <label>의견이 다른 항목<input maxLength={24} value={bill.label} placeholder="맥주" onChange={e=>patch({label:e.target.value})}/></label>
      <label>항목 금액 (원)<input inputMode="numeric" value={bill.charge?bill.charge.toLocaleString('ko-KR'):''} placeholder="6,000" onChange={e=>patch({charge:digits(e.target.value)})}/></label>
    </div>
    <label>기존 정산표의 부담자<select value={bill.original.length===people.length?'both':bill.original[0]} onChange={e=>patch({original:e.target.value==='both'?people.map((_,i)=>i):[Number(e.target.value)]})}>
      <option value="both">모두 균등하게</option>{people.map((p,i)=><option key={i} value={i}>{p||i+1}</option>)}
    </select></label>
    <p className="note">{bill.total>=bill.charge&&bill.total>0?'공동 비용 '+won(bill.total-bill.charge)+'은 모두 똑같이 나눠요.':'항목 금액은 영수증 합계 안에서 입력해 주세요.'}</p>
  </div>
}

export function validBrief(b:Brief){
  try{
    validatePeople(b.people)
    if(b.words.some(w=>!w.trim()))return '각자 한마디씩 적어 주세요.'
    if(b.bill&&(!b.bill.label.trim()||b.bill.charge<=0||b.bill.charge>b.bill.total))return '항목 이름과 영수증 금액을 확인해 주세요.'
    return ''
  }catch(e){return (e as Error).message}
}
export function Intake({brief,set,submit,error}:{brief:Brief,set:(b:Brief)=>void,submit:()=>void,error:string}){
  const [seat,select]=useState(brief.words[1]?1:0)
  const {people,words,bill,context}=brief
  const [ack,agree]=useState(false)
  const name=people[seat].trim()
  const patch=(b:Partial<Brief>)=>{agree(false);set({...brief,...b})}
  const valid=seat===0?validBrief({...brief,words:[words[0],'기다리는 중']}):validBrief(brief)
  const ticket=<section className="livePaper liveShared">
    <div className="spread"><h2>함께 확인한 내용</h2><small>선택</small></div>
    <p className="note">두 사람이 공유해도 좋은 약속이나 상황만 적어 주세요.</p>
    <textarea aria-label="함께 확인한 내용" placeholder="예) 6시쯤 카페에서 보기로 했어요." maxLength={500} value={context} onChange={e=>patch({context:e.target.value})}/>
    <button className="liveToggle" aria-expanded={!!bill} onClick={()=>patch({bill:bill?undefined:{payer:0,label:'',original:[0,1],charge:0,total:0}})}>
      {bill?<X size={17}/>:<Plus size={17}/>}{bill?'정산 빼기':'비용도 함께 나누기'}</button>
    {bill&&<BillInput people={people} bill={bill} set={b=>patch({bill:b})}/>}
  </section>
  return <>
    <div className="liveHeading"><span className="liveKicker">비공개 변론 · 한 기기에서 각자 최대 1분</span>
      <h1>{seat===0?'첫 번째 이야기를 들려주세요':'이제 두 번째 사람 차례예요'}</h1></div>
    <div className="liveGrid actualIntake">
      {seat===0?ticket:<section className="livePaper liveShared">
        <span className="liveKicker"><EyeOff size={16}/>첫 번째 이야기는 가렸어요</span>
        <h2>{people[0]} 님의 변론을 받았어요</h2>
        <p>{context||'앞사람의 말을 보지 않고, 내가 겪은 일을 들려주세요.'}</p>
        {bill&&<Receipt people={people} bill={bill}/>}
        <p className="note">함께 확인한 내용이 다르면 다시 입력해 주세요. 처음부터 두 사람의 동의를 다시 받아요.</p>
        <button className="textButton" onClick={()=>{if(confirm('작성한 두 사람의 변론을 지우고 첫 번째 사람부터 다시 시작할까요?')){patch({words:['','']});select(0);window.scrollTo(0,0)}}}>처음부터 다시 입력</button>
      </section>}
      <section className="livePaper liveSpeak" key={seat}>
        <div className="spread"><h2>나의 1분 변론</h2><b className="liveKicker">{seat+1} / 2</b></div>
        {seat===0?<div className="liveMiniFields">{people.map((p,i)=><label key={i}>{i?'상대 별명':'내 별명'}<input value={p} maxLength={12} autoComplete="off" onChange={e=>patch({people:people.map((v,j)=>i===j?e.target.value:v)})}/></label>)}</div>:
        <p className="note">{name} 님이 직접 입력해 주세요.</p>}
        <Voice label={name+'의 변론'} value={words[seat]} placeholder="어떤 일이 있었나요? 바라는 점도 함께 말해 주세요." onChange={s=>patch({words:words.map((w,i)=>i===seat?s:w)})}/>
        <label className="checkLine"><input type="checkbox" checked={ack} onChange={e=>agree(e.target.checked)}/>내 글을 Claude로 보내고 중재안을 함께 보는 데 동의해요.</label>
        <p className="note">실명과 민감한 내용은 빼 주세요. 변론 원문은 내 판결에 남지 않아요. 중재안에 내 말이 요약될 수 있어요.</p>
        {(error||valid&&words[seat].trim())&&<p className="error" role="alert">{error||valid}</p>}
        <Next className="wide" disabled={!ack||!!valid} onClick={()=>{
          if(seat===1){submit();return}
          set({...brief,people:validatePeople(people)});agree(false);select(1);window.scrollTo(0,0)
        }}>{seat===0?<>내 글 가리고 기기 넘기기<ArrowRight size={18}/></>:<><Scale size={19}/>AI 중재 받기</>}</Next>
      </section>
    </div>
    <div className="liveFoot"><a href="#live">예시 대화로 바로 체험하기</a></div>
    <div className="liveFoot"><LockKeyhole size={15}/>한 기기에서 진행해요. 각자 휴대폰을 쓰려면 <a href="#new">초대장으로 접수</a></div>
  </>
}
