import {useEffect,useRef,useState} from 'react'
import {ArrowRight,ChevronDown,Copy,Pause,PenLine,QrCode,RotateCcw,Square,Volume2} from 'lucide-react'
import {api,copy,go,toast,won} from './core'
import {Art,Checkmark,Logo,Modal,Next} from './ui'
import {AgainRound,numberEdits,Travel} from './LiveBill'
import {MockPay} from './MockPay'
import {type Brief,type Story,blank,Intake,sample,StageSwitch,validBrief} from './LiveIntake'
import {ChatStage} from './ChatStage'
import {isOriginal,voteFor,withTurns} from './dialogue.mjs'
import {distribution,stories} from './mediation.mjs'

type Verdict={state:'offer'|'ask'|'stop',headline:string,reason:string,common:string,promise:string,included:number[]}
type Proposal=Verdict&{source:'ai'|'practice',edited?:boolean,rule?:boolean}
const same=(a:number[],b:number[])=>a.length===b.length&&b.every(i=>a.includes(i))
const top=()=>window.scrollTo(0,0)
const shareUrl='https://gongjung-studio.vercel.app/#live'

function Listen({value}:{value:string}){
  const [speaking,say]=useState(false)
  const utterance=useRef<SpeechSynthesisUtterance|null>(null)
  function stop(){
    if(!utterance.current)return
    utterance.current.onend=null;utterance.current.onerror=null
    window.speechSynthesis.cancel()
    utterance.current=null
    say(false)
  }
  useEffect(()=>()=>stop(),[value])
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return null
  function speak(){
    if(utterance.current){stop();return}
    const u=new SpeechSynthesisUtterance(value)
    u.lang='ko-KR'
    const voices=window.speechSynthesis.getVoices()
    const korean=voices.find(v=>v.lang.startsWith('ko')&&v.localService)
    if(korean)u.voice=korean
    else if(voices.length){toast('이 기기에서 한국어 음성을 찾지 못했어요.');return}
    u.onend=()=>{say(false);utterance.current=null}
    u.onerror=()=>{say(false);utterance.current=null;toast('한국어 음성을 재생할 수 없어요. 화면의 글을 확인해 주세요.')}
    utterance.current=u
    say(true)
    window.speechSynthesis.speak(u)
  }
  return <button className="readAloud" onClick={speak}>{speaking?<><Square size={14}/>멈추기</>:<><Volume2 size={17}/>듣기</>}</button>
}

function Amend({decision,brief,commit,close}:{decision:Proposal,brief:Brief,commit:(v:Proposal)=>void,close:()=>void}){
  const [promise,edit]=useState(decision.promise)
  const [included,choose]=useState(decision.included)
  const {bill,people}=brief
  const changed=decision.promise!==promise.trim()||!same(included,decision.included)
  return <Modal title="함께 고칠 부분이 있나요?" close={close}>
    <p>바뀐 내용에는 모두 다시 동의해야 해요.</p>
    {bill&&<>
      <h3>{bill.label} {won(bill.charge)}을 나눌 사람</h3>
      {numberEdits(people,included,choose)}
      {included.length>0&&<div className="originalSplit">{distribution(people.length,bill,included).totals.map((v,i)=><span key={i}>{people[i]} {won(v.share)}</span>)}</div>}
    </>}
    <label className="livePromiseEdit">다음에 지킬 약속<textarea maxLength={200} value={promise} onChange={e=>edit(e.target.value)}/></label>
    <Next className="wide" disabled={!changed||!!bill&&!included.length||!promise.trim()} onClick={()=>commit({...decision,edited:true,promise:promise.trim(),included})}>수정하고 다시 동의받기</Next>
  </Modal>
}

function Offer({decision,brief,amend,hold,finish,retry}:{decision:Proposal,brief:Brief,amend:(v:Proposal)=>void,hold:()=>void,finish:()=>void,retry:(context:string)=>void}){
  const {people,bill}=brief
  const {state,headline,common,reason,promise,included,source,edited}=decision
  const [approved,tick]=useState<boolean[]>(people.map(()=>false))
  const [editing,edit]=useState(false),[detail,change]=useState('')
  const count=approved.filter(Boolean).length
  const headlineText=edited?'함께 고친 중재안이에요':headline
  const speech=[headlineText,common,edited?'':reason,bill&&state==='offer'?distribution(people.length,bill,included).totals.map((v,i)=>people[i]+' 님 '+won(v.share)).join(', '):'',promise].join('. ')
  if(state==='offer'){
    const before=bill?distribution(people.length,bill,bill.original):null
    const after=bill?distribution(people.length,bill,included):null
    const details=edited?'직접 수정':source==='practice'?'연습용 판결':'AI 판결안'
    const agree=(i:number)=>{
      const vote=voteFor(approved,i)
      tick(vote.next)
      if(vote.agreed)finish()
    }
    return <section className="rulingSheet" aria-label="판결과 동의">
      <div className="orderHeading">
        <div className="inline"><Art name="mini" size={32}/><b>재판장 공정이</b><span>{details}</span></div>
        <Listen value={speech}/>
      </div>
      <h2>{headlineText}</h2>
      {!edited&&<p className="finding">{reason}</p>}
      <div className="orderRule"><b>우리 약속</b><span>{promise}</span></div>
      <details className="evidence">
        <summary>판단 근거{bill?'와 계산 내역':''}<ChevronDown size={16}/></summary>
        <p><b>확인한 사실</b>　{common}</p>
        {bill&&after&&<>
          <div className="spread"><b>{bill.label} · {included.map(i=>people[i]).join(', ')}</b><span>{won(bill.charge)}</span></div>
          {bill.total>bill.charge&&<div className="spread"><b>함께 쓴 비용 · {people.length}명</b><span>{won(bill.total-bill.charge)}</span></div>}
          {people.map((p,i)=><div key={p} className="spread"><span>{p}</span><span>{after.parts.map(a=>won(a[i])).join(' + ')} = <b>{won(after.totals[i].share)}</b></span></div>)}
          <p>1원 미만은 나머지가 큰 순서로, 같으면 명단 순서로 배분해요.</p>
        </>}
      </details>
      <div className="spread voteTitle"><h3>{bill?'합계 '+won(bill.total):'이 약속, 괜찮나요?'}</h3><strong aria-live="polite">{count} / {people.length}명 동의</strong></div>
      <p className="voteHint">본인 이름을 눌러 주세요. 전원 동의하면 확정돼요.</p>
      <div className="orderVotes">
        {people.map((name,i)=>{
          const was=before?.totals[i].share, now=after?.totals[i].share
          return <button key={name} aria-pressed={approved[i]} aria-label={name+' 동의'} aria-describedby={'allocation-'+i} onClick={()=>agree(i)}>
            <Checkmark on={approved[i]}/><b>{name}</b>
            <span id={'allocation-'+i}>
              {was!=null&&now!==was&&<del>{won(was)}</del>}
              <strong>{now!=null?won(now):approved[i]?'동의했어요':'동의하기'}</strong>
            </span>
          </button>
        })}
      </div>
      <div className="orderOptions">
        <button onClick={()=>edit(true)}><PenLine size={16}/>이의 있어요</button>
        <button onClick={hold}><Pause size={16}/>보류하기</button>
      </div>
      {editing&&<Amend decision={decision} brief={brief} close={()=>edit(false)} commit={v=>{
        tick(people.map(()=>false));edit(false);amend(v);toast('수정한 안을 보고 다시 동의해 주세요.');top()
      }}/>}
    </section>
  }
  return <section className="rulingSheet">
    <div className="orderHeading"><b>공정이의 안내</b><Listen value={speech}/></div>
    <h2>{headlineText}</h2><p className="finding">{reason}</p>
    <div className="orderRule">{promise}</div>
    {state==='ask'?<>
      <textarea aria-label="추가로 확인한 사실" placeholder="함께 확인한 내용을 입력해 주세요." value={detail} maxLength={250} onChange={e=>change(e.target.value)}/>
      <p className="note">변론과 추가 확인 사항을 Claude로 보내요.</p>
      <Next className="wide" disabled={!detail.trim()} onClick={()=>retry(detail.trim())}>추가하고 다시 중재받기</Next>
      <button className="liveRehearse" onClick={hold}>보류하기</button>
    </>:<Next className="wide" onClick={hold}>여기서 마치기</Next>}
  </section>
}

function Complete({decision,brief,story,reopen}:{decision:Proposal,brief:Brief,story?:Story,reopen:()=>void}){
  const [next,show]=useState(false)
  useEffect(()=>{
    if(next)document.querySelector('.inCourt .liveHeading')?.scrollIntoView({block:'start'})
  },[next])
  const {people,bill}=brief
  const {promise,included,source,edited}=decision
  const result=bill?distribution(people.length,bill,included):null
  const rows=result?.transfers.map(t=>people[t.from]+' → '+people[t.to]+' '+won(t.amount))||[]
  const simulated=!!story
  const reuse=story?.again&&!edited&&same(included,story.practice.included)?{...story.again,rule:promise}:null
  const message=[simulated?'공정이 · 가상 사건 시연':'공정이 · 우리 약속',promise,...rows].join('\n')
  if(next&&reuse)return <AgainRound again={reuse}/>
  return <div className="liveDone">
    <section className="livePaper">
      <div className="stampArt"><Art name="judge" size={160}/><span>합의 완료</span></div>
      <span className="liveKicker">{source==='practice'?'연습용 예시 · ':simulated?'가상 사건 · ':''}{people.length}명 전원 동의</span>
      <h1>땅땅땅! 원만하게 합의했어요</h1>
      <p className="promiseQuote">{promise}</p>
      {result&&<div className="donePay"><h3>{rows.length?'보낼 금액':'추가로 보낼 금액이 없어요'}</h3>
        {result.transfers.map((t,i)=><div className="spread" key={i}><span className="inline">{people[t.from]}<ArrowRight size={15}/>{people[t.to]}</span><b>{won(t.amount)}</b></div>)}
        <MockPay transfers={result.transfers} people={people}/>
      </div>}
      {reuse&&<button className="nextExample" onClick={()=>{show(true);top()}}>다음 모임에 이 약속 적용해 보기<ArrowRight size={16}/></button>}
      <button className="copyPromise" onClick={()=>copy(message,'합의한 내용만 복사했어요.')}><Copy size={16}/>{rows.length?'송금 요청 문구 복사':'우리 약속 복사'}</button>
      <div className="dealAlternatives">
        <button onClick={reopen}><RotateCcw size={16}/>다시 논의하기</button>
      </div>
    </section>
  </div>
}

function Session({initial,reset,qr}:{initial:string,reset:()=>void,qr:()=>void}){
  const actual=initial==='now'
  const [story,choose]=useState<Story>(()=>stories.find(s=>s.id===initial)||stories[0])
  const [brief,update]=useState<Brief>(()=>actual?blank():initial==='chat'?{...blank(),free:true,turns:[]}:sample(story))
  const [phase,stage]=useState<'input'|'pending'|'offer'|'hold'|'done'>('input')
  const [decision,setDecision]=useState<Proposal>()
  const [error,fail]=useState('')
  const current=useRef<AbortController|null>(null)
  const dirty=actual||!isOriginal(brief,story)
  useEffect(()=>()=>{current.current?.abort();current.current=null},[])
  const reveal=(v:Proposal)=>{setDecision(v);stage('offer');top()}
  function practice(){
    if(dirty)return
    current.current?.abort()
    current.current=null
    fail('')
    reveal({...story.practice,state:'offer',source:'practice'})
  }
  function cancel(){
    current.current?.abort()
    current.current=null;stage('input');top()
  }
  async function submit(input:Brief){
    if(current.current)return
    const invalid=validBrief(input)
    if(invalid){fail(invalid);return}
    fail('');stage('pending');top()
    const request=new AbortController()
    current.current=request
    const timer=window.setTimeout(()=>request.abort(),47000)
    try{
      const res=await api<Verdict>('mediate',input,request.signal)
      if(current.current!==request)return
      if(!res?.state||!res.promise||!Array.isArray(res.included))throw Error('응답을 확인할 수 없어요.')
      if(!actual&&res.state==='ask'&&input.turns&&input.turns.length<30){
        const message=res.promise
        update(withTurns(input,[...input.turns,{speaker:-1,message,example:false,reply:{state:'ask',message,speaker:null,choices:[]}}]))
        stage('input');return
      }
      if(input.bill&&res.state==='offer')distribution(input.people.length,input.bill,res.included)
      // Only an unmodified example with a matching allocation can use the
      // corresponding reusable rule. The rationale and allocation are from Claude.
      const rule=isOriginal(input,story)&&res.state==='offer'&&story.again&&same(res.included,story.practice.included)
        ?story.again.rule:undefined
      reveal({...res,source:'ai',rule:!!rule,promise:rule||res.promise})
    }catch(err){
      if(current.current!==request)return
      const error=err as Error
      const notice=error.name==='AbortError'||error instanceof TypeError?'AI 연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.':error.message
      fail(notice);stage('input');top();toast(notice)
    }finally{
      window.clearTimeout(timer)
      if(current.current===request)current.current=null
    }
  }
  if(initial==='jeju')return <Travel/>
  if(phase==='hold')return <div className="liveDone"><section className="livePaper">
    <Art name="mini" size={108}/><h1>여기서 멈췄어요</h1><p>합의는 확정되지 않았어요. 작성한 내용은 내 판결에 남지 않아요.</p>
    <Next className="wide" onClick={reset}>새 중재 시작하기<ArrowRight size={18}/></Next></section></div>
  const proposal=phase==='offer'&&decision?<Offer decision={decision} brief={brief} amend={setDecision} hold={()=>{
    setDecision(undefined);update(blank());stage('hold');top()
  }} finish={()=>{stage('done');top()}} retry={note=>{
    const updated={...brief,context:(brief.context.slice(0,240)+'\n추가 확인 · '+note).trim()}
    update(updated);submit(updated)
  }}/>:null
  const done=phase==='done'&&decision?<Complete brief={brief} decision={decision} story={dirty?undefined:story} reopen={()=>{stage('offer');top()}}/>:null
  if(!actual)return <ChatStage startDemo={initial==='practice'} brief={brief} story={story} dirty={dirty} qr={qr}
    prior={decision?.source==='ai'&&!decision.edited?'아직 합의하지 않은 내 제안이야. '+decision.headline+' '+decision.promise:undefined}
    changeStory={v=>{choose(v);update(sample(v));setDecision(undefined);stage('input');fail('')}}
    update={v=>{update(v);setDecision(undefined);stage('input');fail('')}}
    phase={phase} stopped={decision?.state==='stop'} reset={reset} cancel={cancel} submit={submit} practice={practice} error={error}>
    {proposal||done}
  </ChatStage>
  if(phase==='pending')return <section role="status" className="liveWaiting thinking">
    <Art name="judge" size={234}/><div className="liveKicker">Claude · AI 중재 중</div>
    <h1>{brief.people.length}명의 이야기를 듣고 있어요</h1>
    <p>함께 확인한 사실과 서로 다르게 기억하는 부분을 살펴볼게요.</p>
    <div className="listening"><i/><i/><i/></div>
    {!dirty&&<button className="liveRehearse" onClick={practice}>기다리지 않고 연습용 결과 보기</button>}
    <button className="textButton" onClick={cancel}>입력 화면으로 돌아가기</button>
  </section>
  if(done||proposal)return done||proposal
  return <>
    <StageSwitch actual={actual}/>
    <Intake brief={brief} set={update} submit={()=>submit(brief)} error={error}/>
  </>
}

export function Live({initial}:{initial:string}){
  const [round,next]=useState(0)
  const [open,show]=useState(false)
  function reset(){if(initial==='jeju')go('live');else next(v=>v+1);top()}
  return <div className="liveRoot">
    <header><div className="wrap navInner"><div className="inline"><Logo/><span className="stageName">현장 중재</span></div>
      <div className="inline liveTools">
        <button onClick={()=>show(true)} aria-label="현장 중재 QR 코드"><QrCode size={18}/><span>체험 QR</span></button>
        <button onClick={()=>{if(initial!=='now'||confirm('작성한 내용과 동의를 지우고 새로 시작할까요?'))reset()}} aria-label="처음부터 다시 시작"><RotateCcw size={17}/><span>다시 시작</span></button>
      </div>
    </div></header>
    <main className="wrap liveMain"><Session key={round} initial={initial} reset={reset} qr={()=>show(true)}/></main>
    {open&&<Modal title="휴대폰으로 체험하기" close={()=>show(false)}><div className="mobileCode">
      <p>카메라로 코드를 찍으면 각자 새 중재를 열 수 있어요.</p>
      <img width="270" height="270" src="/art/live-qr.png" alt="현장 중재 바로가기 QR 코드"/>
      <button className="btn light wide" onClick={()=>copy(shareUrl,'체험 링크를 복사했어요.')}><Copy size={18}/>체험 링크 복사</button>
      <p className="note">이 화면의 사연과 동의 정보는 공유되지 않아요.</p>
    </div></Modal>}
  </div>
}
