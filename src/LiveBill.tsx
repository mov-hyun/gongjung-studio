import {useState} from 'react'
import {ArrowRight, Check, ChevronDown, ChevronRight, Coins, ReceiptText, RefreshCcw} from 'lucide-react'
import {won} from './core'
import {Art,Next} from './ui'
import {distribution,jeju,stories} from './mediation.mjs'
import {settle} from './math.mjs'
import {MockPay} from './MockPay'

export type Bill={total:number,charge:number,payer:number,label:string,original:number[]}
export type PeopleBill={people:string[],bill:Bill}
type Again=NonNullable<(typeof stories)[number]['again']>

export function Receipt({people,bill}:PeopleBill){
  const before=distribution(people.length,bill,bill.original)
  return <div className="liveReceipt">
    <div className="spread"><strong><ReceiptText size={18}/>정산 요청서</strong><small>{people[bill.payer]} 결제</small></div>
    {bill.total>bill.charge&&<div className="spread"><span>공동 비용 · {people.length}명</span><b>{won(bill.total-bill.charge)}</b></div>}
    <div className="spread"><span>{bill.label} · {bill.original.length===people.length?'모두':bill.original.map(i=>people[i]).join(', ')}</span><b>{won(bill.charge)}</b></div>
    <div className="spread receiptTotal"><b>총액</b><strong>{won(bill.total)}</strong></div>
    <div className="originalSplit">{people.map((p,i)=><span key={i}>{p} {won(before.totals[i].share)}</span>)}</div>
  </div>
}

export function Comparison({people,bill,included}:{people:string[],bill:Bill,included:number[]}) {
  const before=distribution(people.length,bill,bill.original)
  const after=distribution(people.length,bill,included)
  return <div className="liveCompare">
    <div className="spread"><h3>{bill.label} 분담</h3><span className="inline totalCheck"><Check size={16}/>합계 {won(bill.total)}</span></div>
    <p>{won(bill.charge)}을 {included.map(i=>people[i]).join(', ')}{included.length===1?' 님이 부담해요.':' 님이 나눠요.'}</p>
    <div className="liveNumbers"><small>참여자</small><small>기존</small><small>제안</small></div>
    {people.map((p,i)=><div key={p} className="liveNumbers"><b>{p}</b>
      <span>{won(before.totals[i].share)}</span><strong>{won(after.totals[i].share)}</strong></div>)}
    <details><summary>항목별 계산 보기<ChevronDown size={16}/></summary>
      {people.map((p,i)=><div key={p} className="spread"><span>{p}</span><b>{after.parts.map(a=>won(a[i])).join(' + ')}</b></div>)}
      <p className="note">{bill.charge<bill.total?'공동 비용을 먼저 나누고, '+bill.label+' 부담액을 더했어요. ':''}1원 미만은 나머지가 큰 순서로, 같으면 명단 순서로 배분해요.</p>
    </details>
  </div>
}

export function numberEdits(people:string[],included:number[],set:(v:number[])=>void){
  return <div className="liveChips">{people.map((p,i)=><button key={i} aria-pressed={included.includes(i)}
    onClick={()=>set(included.includes(i)?included.filter(n=>i!==n):[...included,i].sort((a,b)=>a-b))}>
    {included.includes(i)&&<Check size={16}/>}{p}</button>)}</div>
}

export function AgainRound({again}:{again:Again}){
  const {people,bill}=again
  const [included,set]=useState(again.included)
  const [apply,toggle]=useState(false)
  return <>
    <div className="liveHeading"><span className="liveKicker">다음 모임 · 가상 영수증</span>
      <h1>이번엔 함께한 사람이 달라요</h1></div>
    <div className="liveGrid">
      <section className="livePaper">
        <h2>지난번에 정한 기준</h2>
        <p className="promiseQuote">{again.rule}</p>
        <p>{again.detail}</p>
        <h3>{bill.label} {won(bill.charge)}을 나눌 사람</h3>
        {numberEdits(people,included,v=>{set(v);toggle(false)})}
        <Next className="wide" muted={apply} disabled={!included.length} onClick={()=>toggle(!apply)}>
          {apply?<><RefreshCcw size={18}/>다시 똑같이 나누기</>:<>지난 약속 적용하기<ArrowRight size={18}/></>}
        </Next>
      </section>
      <section className="livePaper" aria-live="polite">
        {apply?<><p className="liveKicker">약속 적용 후</p><Comparison people={people} bill={bill} included={included}/></>:<>
          <h2>똑같이 나누면</h2><Receipt people={people} bill={bill}/></>}
        <p className="note">다음 모임에선 참여자가 다시 확인해요. 이 예시는 기기에 저장되지 않아요.</p>
        <TripLink/>
      </section>
    </div>
  </>
}

export function TripLink(){
  return <a className="tripLink" href="#live/jeju"><Coins size={19}/>제주 여행 합산 보기 <ChevronRight size={18}/></a>
}
export function Travel(){
  const {items,people}=jeju
  const {transfers,totals,total}=settle(people.length,items)
  const count=items.reduce((sum,row)=>sum+settle(people.length,[row]).transfers.length,0)
  const send=transfers.reduce((s,v)=>s+v.amount,0)
  return <>
    <div className="liveHeading"><span className="liveKicker">제주 2박 3일 · 4인 가상 여행</span><h1>영수증은 여러 장, 정산은 한 번에</h1></div>
    <div className="liveGrid">
      <section className="livePaper">
        <div className="spread"><h2>먼저 낸 내역</h2><strong>{won(total)}</strong></div>
        {items.map(item=><div className="tripLine spread" key={item.label}><span>{item.label}<small>{people[item.payer]} 결제 · {item.weights.every(Boolean)?'다 같이':'지우와 민수'}</small></span><b>{won(item.amount)}</b></div>)}
        <details className="tripDetail"><summary>개인별 몫과 결제액<ChevronDown size={16}/></summary>
          {totals.map((v,i)=><p key={i}>{people[i]} 몫 {won(v.share)} · 결제 {won(v.paid)}</p>)}</details>
      </section>
      <section className="livePaper travelSummary">
        <div className="spread"><div><small>영수증별 송금</small><b>{count}건</b></div><ArrowRight/><div><small>합산 후</small><b>{transfers.length}건</b></div><Art name="receipt" size={86}/></div>
        <div className="spread"><h3>보낼 금액</h3><strong>{won(send)}</strong></div>
        {transfers.slice().sort((a,b)=>a.from-b.from).map(t=><div key={t.from} className="spread"><span className="inline">{people[t.from]}<ArrowRight size={16}/>{people[t.to]}</span><b>{won(t.amount)}</b></div>)}
        <MockPay people={people} transfers={transfers.slice().sort((a,b)=>a.from-b.from)}/>
        <div className="liveCallout"><b>모임 합산 패스 · 30일 2,900원</b>
          <p>네 명이면 한 명당 725원이에요. 가격 제안 예시로, 결제나 송금은 진행되지 않아요.</p></div>
        <a className="tripLink" href="#live">현장 중재로 돌아가기<ChevronRight size={16}/></a>
      </section>
    </div>
  </>
}
