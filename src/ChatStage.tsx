
import {Fragment,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowRight,ArrowUp,Check,ChevronDown,ChevronRight,CirclePlay,Ellipsis,Gavel,Mic,Paperclip,Plus,QrCode,ReceiptText,RotateCcw,SquarePen,Trash2,X} from 'lucide-react'
import {api,validatePeople,warn,won} from './core'
import {Art,Logo,Modal,Next,Voice} from './ui'
import {BillInput,blank,validBrief,type Brief,type Story,type Turn,type Followup} from './LiveIntake'
import {stories} from './mediation.mjs'
import {afterStatement,sendTurn,withTurns,verdictRequest} from './dialogue.mjs'
type Props={
  brief:Brief,story:Story,dirty:boolean,changeStory:(v:Story)=>void,update:(v:Brief)=>void,
  submit:(v:Brief)=>void,practice:()=>void,error:string,children:ReactNode,phase:string,
  startDemo:boolean,qr:()=>void,cancel:()=>void,reset:()=>void,stopped:boolean,prior?:string
}
function ChatIcon({name}:{name:string}){return <img src={'/art/chat/'+name+'.svg'} alt="" draggable={false}/>}
function JudgeLine({children,live=false,cue}:{children:ReactNode,live?:boolean,cue?:string}){
  return <div className="roomLine judgeLine">
    <div className="roomFace"><Art name="mini" size={32}/></div>
    <div className="roomSpeech">
      <div className="whoLine">재판장 공정이 {live&&<span>AI</span>}{cue&&<b className="hearingCue">{cue}</b>}</div>
      <div className="judgeText">{children}</div>
    </div>
  </div>
}
function EditDetails({brief,close,save}:{brief:Brief,close:()=>void,save:(v:Brief)=>void}){
  const [edit,set]=useState(brief),[error,fail]=useState('')
  const {context,bill,people}=edit
  function ok(){
    try{
      const names=validatePeople(people)
      const invalid=validBrief({...edit,words:people.map(()=>'확인')})
      if(invalid){fail(invalid);return}
      set({...edit,people:names})
      save({...edit,people:names,context:context.trim(),bill:bill?{...bill,label:bill.label.trim()}:undefined})
    }catch(err){fail((err as Error).message)}
  }
  return <Modal title="대화 정보와 영수증" close={close}>
    <div className="chatSettings">
      <div className="liveMiniFields">{people.map((p,i)=><label key={i}>참여자 {i+1} 별명
        <input maxLength={12} value={p} autoComplete="off" onChange={e=>set({...edit,people:people.map((v,j)=>i===j?e.target.value:v)})}/></label>)}</div>
      <label>함께 확인한 내용 <small>선택</small>
        <textarea aria-label="함께 확인한 내용" value={context} maxLength={500} placeholder="둘이 공유해도 좋은 상황만 적어 주세요." onChange={e=>set({...edit,context:e.target.value})}/>
      </label>
      <button className="liveToggle" aria-expanded={!!bill} onClick={()=>set({...edit,bill:bill?undefined:{total:0,charge:0,payer:0,label:'',original:people.map((_,i)=>i)}})}>
        {bill?<X size={17}/>:<Plus size={17}/>}{bill?'정산 빼기':'비용도 함께 나누기'}
      </button>
      {bill&&<BillInput people={people} bill={bill} set={b=>set({...edit,bill:b})}/>}
      {error&&<p role="alert" className="error">{error}</p>}
      <Next className="wide" onClick={ok}>대화에 반영하기</Next>
    </div>
  </Modal>
}

function EditLine({name,turn,remove,commit,close}:{name:string,turn?:Turn,remove:()=>void,commit:(s:string)=>void,close:()=>void}){
  const [word,set]=useState(turn?.message||'')
  return <Modal title={name+(turn?'의 메시지':'의 1분 변론')} close={close}>
    <p>{turn?'말풍선 내용을 직접 수정해 보세요.':'내 목소리만 들려주세요. 글로 바뀐 내용을 확인한 뒤 보내요.'}</p>
    <Voice label={name+' 메시지 수정'} value={word} onChange={set} placeholder="내가 겪은 일을 들려주세요."/>
    <Next className="wide" disabled={!word.trim()} onClick={()=>commit(word.trim())}>{turn?'수정하기':'채팅에 보내기'}</Next>
    {turn&&<button className="removeTurn" onClick={remove}><Trash2 size={16}/>메시지 지우기</button>}
  </Modal>
}


export function ChatStage({brief,story,startDemo,dirty,changeStory,update,submit,practice,error,children,qr,cancel,phase,reset,stopped,prior}:Props){
  const {people,context,bill,turns=[],free}=brief
  const [demo,rehearse]=useState(startDemo)
  const [acted,act]=useState(false)
  const script=story.rehearsal
  const [speaker,select]=useState(0),[text,type]=useState('')
  const [editing,edit]=useState<number|null>(null)
  const [detail,open]=useState(false),[menu,more]=useState(false)
  const [hint,notify]=useState(''),[hearing,listen]=useState(false)
  const [hearError,problem]=useState('')
  const req=useRef<AbortController|null>(null)
  const log=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),card=useRef<HTMLDivElement>(null)
  const last=turns.at(-1)
  const response=last?.reply
  const spoke=turns.some(t=>t.speaker===-1)
  const replacing=!spoke&&phase!=='offer'&&turns.some(t=>t.speaker===speaker&&t.example)
  const wrote=!!text.trim()
  const selected=editing==null?undefined:turns[editing]
  const example=turns.some(t=>t.example)
  const untouched=!dirty&&!wrote
  const pending=phase==='pending'
  const busy=hearing||pending
  const closed=phase==='done'||stopped||response?.state==='stop'
  const offered=phase==='offer'
  const ready=brief.words.every(Boolean)
  const title=free?'우리 중재방':({beer:'회식 정산방',fries:'감자튀김 정산방',time:'약속 중재방',dinner:'저녁 정산방',role:'역할 중재방'} as Record<string,string>)[story.id]
  const settings=()=>open(true)
  useEffect(()=>{if(closed){type('');notify('')}},[closed])
  const anyUser=brief.words.some(Boolean)
  useEffect(()=>()=>{req.current?.abort();req.current=null},[])
  useEffect(()=>{
    const area=input.current
    if(!area)return
    area.style.height='auto'
    area.style.height=Math.min(93,Math.max(42,area.scrollHeight))+'px'
  },[text,phase])
  useLayoutEffect(()=>{
    const el=log.current
    if(!el)return
    // A dialog can restore focus after mount. Position the ruling against the scrollport,
    // regardless of the offset parent, font load or mobile keyboard height.
    const align=()=>{
      if(card.current){
        card.current.style.minHeight=Math.max(0,el.clientHeight-26)+'px'
        el.scrollTop+=card.current.getBoundingClientRect().top-el.getBoundingClientRect().top-8
      }else el.scrollTop=el.scrollHeight
    }
    align()
    const id=window.requestAnimationFrame(align)
    const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(align)
    resize?.observe(el)
    return ()=>{cancelAnimationFrame(id);resize?.disconnect()}
  },[turns,phase,hearing,hearError,error,hint,demo,acted])
  useEffect(()=>{
    // Follow the on-screen keyboard without moving the chat's header or send button.
    const viewport=window.visualViewport
    const shell=log.current?.closest<HTMLElement>('.courtShell')
    if(!viewport||!shell)return
    const sync=()=>{
      if(viewport.scale!==1)return
      const stick=log.current&&log.current.scrollHeight-log.current.scrollTop-log.current.clientHeight<24
      shell.style.setProperty('--vv-height',viewport.height+'px')
      shell.style.setProperty('--vv-top',viewport.offsetTop+'px')
      if(stick&&log.current)log.current.scrollTop=log.current.scrollHeight
    }
    sync();viewport.addEventListener('resize',sync);viewport.addEventListener('scroll',sync)
    return ()=>{viewport.removeEventListener('resize',sync);viewport.removeEventListener('scroll',sync)}
  },[])
  function choose(value:string){
    if(busy)return
    if(!closed&&(wrote||(dirty&&(anyUser||context||bill)))&&!confirm('현재 채팅을 지우고 다른 대화방을 열까요?'))return
    const next=stories.find(s=>s.id===value)
    if(next)changeStory(next)
    else update({...blank(),turns:[],free:true})
    rehearse(false);act(false);more(false);select(0);type('');notify('');problem('')
  }
  function demoMode(on:boolean){
    // A labelled rehearsal stays out of the API transcript and never sends participant text.
    if(dirty||wrote)return
    abortReply()
    changeStory(story);more(false);problem('');notify('');rehearse(on);act(false);select(0)
  }
  function restart(){
    if((wrote||dirty&&anyUser)&&!confirm('작성한 대화와 동의를 지우고 다시 시작할까요?'))return
    reset()
  }
  function actError(e:unknown){
    const err=e as Error
    problem(err.name==='AbortError'||err instanceof TypeError?'응답이 늦어지고 있어. 한 번 더 불러 줄래?':err.message)
  }
  async function hear(b:Brief){
    if(req.current||pending)return
    if(!b.words.some(Boolean)){notify('먼저 한 사람의 이야기를 보내 주세요.');input.current?.focus();return}
    if((b.turns?.length||0)>30){notify('지금까지 모인 의견으로 판결을 받아 주세요.');return}
    const controller=new AbortController()
    req.current=controller;listen(true);problem('');notify('')
    const timer=window.setTimeout(()=>controller.abort(),47000)
    try{
      const reply=await api<Followup>('hear',b,controller.signal)
      if(req.current!==controller)return
      const message:Turn={speaker:-1,message:reply.message,example:false,reply}
      update(withTurns(b,[...(b.turns||[]),message]))
      if(reply.speaker!==null)select(reply.speaker)
    }catch(err){if(req.current===controller)actError(err)}
    finally{window.clearTimeout(timer);if(req.current===controller){req.current=null;listen(false)}}
  }
  function abortReply(){
    if(pending){cancel();return}
    req.current?.abort();req.current=null;listen(false)
  }
  function addLine(line:string){
    try{
      const history=offered&&prior&&turns.length<30
        ?[...turns,{speaker:-1,message:prior,example:false}]
        :turns
      const b:Brief=withTurns(brief,sendTurn(history,speaker,line,offered))
      update(b);type('');notify('');problem('');edit(null)
      const missing=b.words.findIndex(v=>!v.trim())
      select(missing>=0?missing:(speaker+1)%people.length)
      return b
    }catch(e){warn(e)}
  }
  function send(line=text){
    if(closed||busy)return
    const content=line.trim().replace(/^@공정이\s*/,'')
    if(!content||content==='공정이'){
      if(!offered){type('');hear(brief)}
      return
    }
    if(!offered&&verdictRequest(line,response?.state)){
      type('');edit(null)
      if(ready)submit(brief)
      else hear(brief)
      return
    }
    const b=addLine(content)
    if(!b)return
    if(!offered&&afterStatement(b,response,speaker)==='mediate')submit(b)
    else hear(b)
  }
  function ask(){
    if(closed||busy)return
    if(wrote&&verdictRequest(text,response?.state)){send();return}
    const next=wrote?addLine(text):brief
    if(!next)return
    if(!next.words.every(Boolean)){hear(next);return}
    submit(next)
  }
  function revise(next:Brief,lines:Turn[]){
    try{
      const b:Brief=withTurns(next,lines.filter(t=>t.speaker!==-1))
      update(b);edit(null);open(false);notify('');problem('')
    }catch(e){warn(e)}
  }
  function sendVoice(value:string){
    if(editing===-1){edit(null);send(value);return}
    if(selected){
      if(value===selected.message){edit(null);return}
      revise(brief,turns.map((t,i)=>i===editing?{speaker:t.speaker,message:value,example:false}:t))
    }
  }
  const recheck=()=>{more(false);qr()}
  const waiting=busy&&!closed
  const stage=phase==='done'?2:offered||pending?1:0
  const status=closed&&phase!=='done'?'중재 보류':(['변론','판결','합의'][stage])
  const label=demo?'AI 없이 연습':!dirty?'예시 사건':example?'예시 포함':'현장 재판'
  const subtitle=!example||free?'서로의 얘기를 끝까지 들을게요.':story.title
  const steps=<ol className="trialSteps" aria-label="재판 진행">
    {['변론','판결','합의'].map((x,i)=><li aria-current={stage===i?'step':undefined} key={x}>
      {i<stage||phase==='done'?<Check size={15} strokeWidth={2.7}/>:<span>{'0'+(i+1)}</span>}{stage===i?status:x}</li>)}
  </ol>
  const dialogs=<>
    {editing!==null&&<EditLine name={people[selected?.speaker??speaker]} turn={selected} close={()=>edit(null)}
      commit={sendVoice} remove={()=>revise(brief,turns.filter((_,i)=>i!==editing))}/>}
    {detail&&<EditDetails brief={brief} close={()=>open(false)} save={b=>revise(b,turns)}/>}
    {menu&&<Modal title="재판 메뉴" close={()=>more(false)}>
      <div className="roomMenu">
        <button disabled={busy} onClick={()=>choose('custom')}><Plus size={18}/>새 채팅 시작하기</button>
        {!demo&&ready&&!busy&&!children&&!closed&&<button onClick={()=>{more(false);ask()}}><Gavel size={18}/>{wrote?'보내고 바로 판결 받기':'바로 AI 판결 받기'}</button>}
        {!demo&&untouched&&!busy&&!children&&!closed&&<button onClick={()=>demoMode(true)}><CirclePlay size={18}/>AI 없이 연습</button>}
        <button onClick={recheck}><QrCode size={18}/>체험 QR 코드</button>
        <button onClick={()=>{more(false);restart()}}><RotateCcw size={18}/>처음부터 다시 시작</button>
        <a href="#live/now"><Mic size={18}/>따로 변론하기</a>
        <b>예시 사건</b>
        {stories.map(s=><button key={s.id} onClick={()=>choose(s.id)} disabled={busy}>{s.name}<ChevronRight size={17}/></button>)}
        <a href="#live/jeju">제주 여행 합산 · 모의 송금<ChevronRight size={17}/></a>
      </div>
    </Modal>}
  </>
  const speakerPicker=<label className="speakerPicker">
    <span>{people[speaker]}</span><ChevronDown size={14}/>
    <select aria-label="말할 사람" value={speaker} disabled={busy}
      onChange={e=>{select(Number(e.target.value));notify('')}}>{people.map((p,i)=><option value={i} key={i}>{p}</option>)}</select>
  </label>
  const begin=turns.findIndex(t=>!t.example)
  const insertAt=begin<0?turns.length:begin
  const contextNote=<>
    {(bill||context)&&<button className="caseAttachment" onClick={settings} disabled={busy||closed||demo} aria-label={bill?'영수증과 참여자 확인':'함께 확인한 내용'}>
      <span className="attachIcon">{bill?<ReceiptText size={20}/>:<Paperclip size={18}/>}</span>
      <span>{bill&&<><b>영수증 · {won(bill.total)}</b><small>{bill.label} {won(bill.charge)} · {people[bill.payer]} 결제</small></>}
        {context&&<span className="fact">{context}</span>}</span>
      {!closed&&<ChevronRight size={16}/>}
    </button>}
    {!demo&&<JudgeLine>{!dirty?story.opening:'재판장 공정이야. 한 사람씩 무슨 일이 있었는지 들려줘. 다 듣고 나서 제안할게.'}</JudgeLine>}
  </>
  const question=response?.state==='ask'
  const quick=question&&response.speaker===speaker&&response.choices.length>0
  const canStart=anyUser&&!spoke&&!wrote
  const canDecide=ready&&!wrote&&(response?.state==='ready'||(spoke&&!response)||question&&!response.choices.length)
  return <div className="courtShell">
    <aside className="caseRail" aria-label="사건 정보">
      <div className="spread"><Logo/><button onClick={qr} aria-label="체험 QR"><QrCode size={20}/>체험 QR</button></div>
      <div className="bench">
        <div className="caseType">{label}</div>
        <h2>{subtitle}</h2>
        <Art name="judge"/>
      </div>
      {steps}
    </aside>
    <div className="courtRoom">
      <div className="courtBar">
        <a className="backRoom" href="#home" aria-label="홈으로 돌아가기"><ChatIcon name="back"/></a>
        <div className="roomName">
          <h1>{title}</h1><small>{people.join(' · ')} · 공정이</small>
        </div>
        <div className="courtTools">
          {!free&&!busy&&!children&&<button onClick={()=>choose('custom')} aria-label="새 채팅" title="새 채팅"><SquarePen size={20}/></button>}
          <button onClick={()=>more(true)} aria-label="재판 메뉴" title="재판 메뉴"><Ellipsis size={23}/></button>
        </div>
      </div>
      <div className="mobileStage"><span>{label}</span>{steps}</div>
      <div ref={log} className="courtScroll" role="log" aria-label="사건 대화" aria-live="polite">
        <div className="courtStream">
          {insertAt===0&&contextNote}
          {turns.map((t,i)=><Fragment key={i}>
            {t.speaker===-1?<JudgeLine live cue={t.reply?.speaker!=null?people[t.reply.speaker]+'에게':t.reply?.state==='ready'?'판결 준비':undefined}>{t.message}</JudgeLine>:<div className={'roomLine '+(t.speaker===0?'self':'')}>
              {t.speaker!==0&&<div className="roomFace" aria-hidden="true">{Array.from(people[t.speaker])[0]}</div>}
              <div className="roomSpeech">
                {(i===0||t.speaker!==turns[i-1].speaker)&&<div className="whoLine">{people[t.speaker]}{dirty&&t.example&&<span>예시</span>}</div>}
                <button disabled={busy||closed||demo} title="메시지 수정" aria-label={people[t.speaker]+' 메시지 '+(i+1)+' 수정'} onClick={()=>edit(i)}>{t.message}</button>
              </div>
            </div>}
            {i===insertAt-1&&contextNote}
          </Fragment>)}
          {demo&&<>
            <JudgeLine cue={'연습 · '+people[script.seat]+'에게'}>{script.question}</JudgeLine>
            {!acted?<div className="answerPrompts">
              <button onClick={()=>{act(true);practice()}}><b>{people[script.seat]}</b>{script.line}<ArrowRight size={16}/></button>
            </div>:<div className={'roomLine '+(script.seat===0?'self':'')}>
              <div className="roomSpeech"><div className="whoLine">{people[script.seat]}<span>연습 대사</span></div>
                <button disabled>{script.line}</button></div></div>}
          </>}
          {waiting&&<JudgeLine>
            <div className="inline">{pending?'양쪽 변론을 정리하는 중':'공정이가 입력 중'}<span className="listening"><i/><i/><i/></span></div>
          </JudgeLine>}
          {(hearError||error)&&!demo&&!children&&!busy&&<div className="courtError" role="alert">{hearError||error}
            <button onClick={()=>hearError?hear(brief):ask()}>다시 시도</button>
            {untouched&&<button onClick={()=>demoMode(true)}>AI 없이 연습</button>}</div>}
          {!demo&&!busy&&!children&&!closed&&!error&&!hearError&&<>
            {quick&&!wrote&&<div className="answerPrompts" role="group" aria-label={people[speaker]+'의 답변 예시'}>
              {response.choices.map((s,i)=><button key={i} onClick={()=>send(s)}>{s}</button>)}
            </div>}
            {(canStart||canDecide)&&<div className="judgeActions">
              <button className="startHearing" onClick={()=>canDecide?ask():send()}>
                <Gavel size={18}/>{canDecide?'AI 판결 받기':dirty?'공정이 부르기':'재판 시작하기'}<ArrowRight size={16}/>
              </button>
            </div>}
          </>}
          {waiting&&<div className="judgeActions"><button onClick={abortReply}>기다리기 중단</button>
            {untouched&&<button onClick={()=>demoMode(true)}>AI 없이 연습</button>}</div>}
          {children&&<div className="inCourt" ref={card}>
            {children}
          </div>}
        </div>
      </div>
      <div className="courtComposer">
        {demo?<div className="practiceBar"><span>예시 대사만 사용해요</span><button onClick={()=>demoMode(false)}>연습 끝내기</button></div>:!closed?<>
          <div className="chatDock">
            {speakerPicker}
            <button className="smallTool" aria-label="영수증과 별명 수정" title="영수증과 별명 수정" disabled={busy} onClick={settings}><Paperclip size={18}/></button>
            <textarea ref={input} value={text} readOnly={busy} rows={1} aria-label={people[speaker]+' 메시지'} maxLength={850}
              placeholder={offered?'이의가 있으면 말해 줘':busy?'공정이가 듣고 있어요':response?.state==='ready'?'“응” 하면 판결할게':question?'내 입장 말하기':free?'무슨 일이 있었어?':'내 이야기 입력하기'}
              onChange={e=>{type(e.target.value);notify('')}}
              onKeyDown={e=>{
                if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){
                  e.preventDefault();if(!busy&&wrote)send()
                }
              }}/>
            <button className="smallTool" aria-label="1분 음성 변론" disabled={busy} onClick={()=>edit(-1)}><Mic size={20}/></button>
            <button className="submitTurn" aria-label="메시지 전송" disabled={busy||!wrote} onClick={()=>send()}><ArrowUp size={21} strokeWidth={2.5}/></button>
          </div>
          <div className="chatDisclosure">{hint||(
            offered?'새로 말하면 동의가 초기화되고 AI가 다시 들어요.':
            wrote&&replacing?people[speaker]+'의 예시만 바꾸고 Claude에 보내요.':
            question?'직접 쓰거나 답을 골라 주세요. 답변을 AI에 보내요.':
            '전송한 대화는 Claude가 읽고 답해요.')}</div>
        </>:<button className="newCourt" onClick={()=>choose('custom')}><Plus size={18}/>새 채팅 시작하기</button>}
      </div>
    </div>
    {dialogs}
  </div>
}
