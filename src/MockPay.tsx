import {useState} from 'react'
import {ArrowRight,Check,ChevronRight,MessageCircle,RotateCcw,ShieldCheck} from 'lucide-react'
import {won} from './core'
import {Modal} from './ui'

type Transfer={from:number,to:number,amount:number}
type Props={people:string[],transfers:Transfer[]}

// A local interaction prototype. No payment API, wallet URL, credentials or ledger.
export function MockPay({people,transfers}:Props){
  if(!transfers.length)return null
  return <PayFlow people={people} transfers={transfers} key={JSON.stringify([people,transfers])}/>
}

function PayFlow({people,transfers}:Props){
  const [done,mark]=useState<number[]>([])
  const [index,choose]=useState<number|null>(null)
  const [visible,show]=useState(false)
  const [sent,complete]=useState(false)
  const multiple=transfers.length>1
  const finished=done.length===transfers.length
  const current=index===null?null:transfers[index]
  function open(){
    choose(multiple?null:0)
    complete(!multiple&&finished)
    show(true)
  }
  function close(){show(false);choose(null);complete(false)}
  function send(){
    if(index===null||done.includes(index))return
    mark(old=>old.includes(index)?old:[...old,index])
    complete(true)
  }
  return <div className="payDemo">
    <button className={'payEntry'+(finished?' payComplete':'')} onClick={open}>
      {finished?<Check size={20} strokeWidth={3}/>:<MessageCircle size={20} fill="currentColor"/>}
      {finished?'모의 송금 완료':multiple&&done.length?'모의 송금 계속하기':'카카오페이 모의 송금'}
      {multiple&&<span>{done.length}/{transfers.length}</span>}<ChevronRight size={18}/>
    </button>
    <div className="payCaption">체험 전용 · 실제 카카오페이 연결이나 이체는 없어요.</div>
    {visible&&<Modal title="카카오페이 모의 송금" close={close}>
      <div className="paySheet">
        {current?<div className="payContent" role="status" key={sent?'done':'confirm'}>
          {sent?<div className="paySeal"><Check size={39} strokeWidth={3}/></div>:<div className="paySeal payFace">{Array.from(people[current.to])[0]}</div>}
          <div className="payHint">{sent?'모의 송금 완료':people[current.to]+' 님에게'}</div>
          <strong className="payAmount">{won(current.amount)}</strong>
          <div className="payRoute"><span>{people[current.from]}</span><ArrowRight size={17}/><span>{people[current.to]}</span></div>
          <div className="payDetails">
            <div><span>보내는 사람</span><b>{people[current.from]}</b></div>
            <div><span>받는 사람</span><b>{people[current.to]}</b></div>
            <div><span>송금 수단</span><b>체험용 페이머니</b></div>
          </div>
          <div className="paySafety"><ShieldCheck size={17}/>{sent?'체험을 마쳤어요. 실제 돈은 이동하지 않았어요.':'모의 송금이에요. 실제 돈이 빠져나가지 않아요.'}</div>
          {sent?<button className="payEntry" onClick={()=>{
            if(multiple&&!finished){choose(null);complete(false)}else close()
          }}>{multiple&&!finished?'남은 모의 송금 보기':'확인'}</button>:
            <button className="payEntry" onClick={send}>{won(current.amount)} 모의 송금하기</button>}
          {sent&&<button className="payQuiet" onClick={()=>{
            mark(prev=>prev.filter(n=>n!==index));complete(false)
          }}><RotateCcw size={15}/>이 송금 다시 체험하기</button>}
          {!sent&&<button className="payQuiet" onClick={()=>{if(multiple)choose(null);else close()}}>{multiple?'목록으로':'취소'}</button>}
        </div>:<>
          <div className="payHint">체험할 송금을 선택하세요</div>
          <div className="payCaption">각자 보낼 금액만 확인해요. 실제 이체는 없어요.</div>
          {transfers.map((t,i)=><button className="paySelect" key={i} onClick={()=>{choose(i);complete(done.includes(i))}}>
            <span>{people[t.from]} → {people[t.to]}{done.includes(i)&&<small>모의 송금 완료</small>}</span><b>{won(t.amount)}</b><ChevronRight size={17}/>
          </button>)}
          <button className="payQuiet" onClick={close}>닫기</button>
        </>}
      </div>
    </Modal>}
  </div>
}
