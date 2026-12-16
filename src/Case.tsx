import {useCallback,useEffect,useRef,useState} from 'react'
import {Check, ChevronRight, Copy, Link2, Pencil, RefreshCw, Scale, Share2, Trash2} from 'lucide-react'
import {api,catalog,copy,date,forget,go,historyList,remember,roomLink,status,toast,warn,type Kind,type Room,type Item} from './core'
import {checkItems,ItemEditor,Totals} from './Money'
import {Art,Checkmark,Heading,Next,Voice} from './ui'
import {ShareCard} from './Card'

type Ticket={name:string,host:string,kind:Kind}
export function Invite({id,secret}:{id:string,secret:string}){
  const [ticket,set]=useState<Ticket>(),[error,fail]=useState(''),[busy,run]=useState(false)
  useEffect(()=>{api<Ticket>('peek',{id,key:secret}).then(set).catch(e=>fail(e.message))},[id,secret])
  async function join(){
    const next=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
    try{
      run(true)
      const room=await api<Room>('join',{id,key:secret,next})
      remember(room,next)
      location.replace('#'+roomLink(room))
    }catch(e){fail((e as Error).message)}finally{run(false)}
  }
  return <main className="narrow"><div className="panel empty">
    <Art name="judge"/><h1>{ticket?ticket.name+'님, 초대장이 왔어요':error?'초대장을 확인해 주세요':'초대장을 여는 중이에요'}</h1>
    {ticket&&<p>{ticket.host}님이 {catalog[ticket.kind].title}에 초대했어요.<br/>한 번 열면 이 브라우저에서만 참여할 수 있어요.<br/>본인 별명이 맞으면 참여해 주세요.</p>}
    {error?<><p>{error}</p><Next onClick={()=>go('history')}>내 판결 보기</Next></>:ticket&&<Next onClick={join} loading={busy}>{ticket.name}님으로 참여</Next>}
  </div></main>
}
export function CasePage({id,member}:{id:string,member:number}){
  const entry=historyList().find(e=>e.id===id&&e.me===member)
  const key=entry?.key
  const [room,set]=useState<Room>(),[error,fail]=useState('')
  const [pending,run]=useState(''),[editing,edit]=useState<Item[]|null>(null)
  const [actor,as]=useState(member),[word,change]=useState(''),[addressing,talk]=useState(false)
  const seen=useRef(0),draftVersion=useRef(0)
  const receive=useCallback((r:Room)=>{
    if(r.version<seen.current||!key)return
    seen.current=r.version
    set(r);remember(r,key);fail('')
  },[key])
  const refresh=useCallback(async(show=false)=>{
    if(!key){fail('이 기기에 참여 기록이 없어요. 초대에 사용한 브라우저에서 열어 주세요.');return}
    try{receive(await api<Room>('read',{id,key}));if(show)toast('최신 내용을 확인했어요.')}
    catch(e){fail((e as Error).message)}
  },[id,key,receive])
  useEffect(()=>{refresh()},[refresh])
  const sync=!!room&&!room.together&&!pending&&!error
  useEffect(()=>{
    if(!sync)return
    const recheck=()=>{if(!document.hidden)refresh()}
    const interval=window.setInterval(recheck,8000)
    document.addEventListener('visibilitychange',recheck)
    return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',recheck)}
  },[sync,refresh])
  async function action(name:string,body:object={}){
    if(!room||pending)return
    try{
      run(name)
      const data=await api<Room>(name,{id,key,version:room.version,actor,...body})
      if(name==='delete'){
        if(entry)forget(entry)
        go('history');toast('사건을 삭제했어요.');return
      }
      receive(data)
      if(name==='say'||name==='amend'){talk(false);edit(null);toast('저장했어요. 새 내용으로 다시 동의해 주세요.')}
      if(name==='judge')window.requestAnimationFrame(()=>document.getElementById('verdict')?.scrollIntoView({behavior:'smooth',block:'center'}))
      if(name==='agree'&&data.approvals.every(Boolean))toast('모두 동의했어요. 사건을 마칩니다.')
    }catch(e){
      if((e as any)?.status===409){await refresh();edit(null);talk(false)}
      warn(e)
    }finally{run('')}
  }
  if(!room||error)return <main className="narrow"><div className="panel empty"><Art name="mini" size={78}/>
    <h2>{error||'사건을 확인하고 있어요'}</h2>{error&&<><Next onClick={()=>refresh(true)}>다시 확인</Next><a href="#history">내 판결로</a></>}</div></main>
  const {me,people,words,items,kind,verdict,approvals,title,invites,together,created}=room
  const money=kind==='money', approved=approvals.filter(Boolean).length, done=approved===people.length
  const canJudge=money||words.every(Boolean), working=!!pending, changed=room.version!==draftVersion.current
  const link=(secret:string)=>location.origin+location.pathname+'#invite/'+id+'/'+secret
  async function shareInvite(name:string,secret:string){
    try{
      await navigator.share({title:'공정이 초대장',text:name+'님 전용 초대장이에요. 다른 사람에게 전달하지 말아 주세요.',url:link(secret)})
    }catch(err){
      if((err as Error).name!=='AbortError')toast('공유 창을 열 수 없어요. 링크 복사를 이용해 주세요.')
    }
  }
  function sentence(){
    if(!verdict)return
    copy([title,verdict.headline,verdict.reason,verdict.next].join('\n\n'),'판결문을 복사했어요.')
  }
  const unlocked=!working&&!editing&&!addressing
  return <main className="narrow">
    <Heading title={title} desc={date(created)+' 접수 · '+catalog[kind].name+' · '+(together?'한 기기에서 함께':'친구 초대')} back="history" art={catalog[kind].art}/>
    <div className="spread rowStatus"><span className="tag">{status(room)}</span>{!together&&<button className="textButton" onClick={()=>refresh(true)}><RefreshCw size={15}/>8초마다 업데이트</button>}</div>
    {invites?.some(Boolean)&&<section className="panel">
      <h2>친구별 초대장</h2><p className="note">한 번만 쓸 수 있는 링크예요. 이름에 맞는 친구 한 명에게만 보내 주세요.</p>
      {people.map((name,i)=>i>0&&<div key={i} className="spread inviteRow"><b>{name}</b>
        {invites[i]?<div className="inline inviteTools">
          <button className="chip" onClick={()=>copy(link(invites[i]!),'초대 링크를 복사했어요. '+name+'님에게만 보내 주세요.')}><Link2 size={15}/>링크 복사</button>
          {typeof navigator.share==='function'&&<button aria-label={name+' 초대장 공유'} className="icon shareInvite" onClick={()=>shareInvite(name,invites[i]!)}><Share2 size={18}/></button>}
        </div>:<small>참여 중</small>}</div>)}
    </section>}
    {money&&<>
      {editing?<><ItemEditor people={people} items={editing} change={edit}/><div className="duo">
        <Next muted onClick={()=>edit(null)}>취소</Next><Next loading={working} onClick={()=>{
          if(changed){toast('새 의견이 들어왔어요. 확인 후 다시 수정해 주세요.');edit(null);return}
          try{checkItems(editing);action('amend',{items:editing})}catch(e){warn(e)}
        }}>수정하고 다시 동의받기</Next></div></>:
        <section className="panel">
          <div className="spread"><h2>함께 쓴 내역</h2>{!done&&me===0&&<button className="textButton" disabled={!unlocked} onClick={()=>{edit(items);draftVersion.current=room.version}}><Pencil size={15}/>수정</button>}</div>
          {items.map((row,i)=><div className="spread itemRead" key={i}><div><b>{row.label}</b><small>{people[row.payer]} 결제 · {people.flatMap((p,k)=>row.weights[k]?[p+(row.weights[k]>1?' ×'+row.weights[k]:'')]:[]).join(', ')}</small></div><b>{row.amount.toLocaleString('ko-KR')}원</b></div>)}
        </section>}
      <Totals people={people} items={editing||items} me={me} title={title} final={done} share={!editing}/>
    </>}
    <section className="panel">
      <div className="spread"><h2>각자의 이야기</h2><small>{words.filter(Boolean).length} / {people.length}</small></div>
      <p className="note">{money?'누락한 내역이나 바꾸고 싶은 기준을 알려 주세요. 금액은 접수한 사람이 수정할 수 있어요.':together?'두 입장이 모두 모이면 판결을 요청할 수 있어요.':'두 사람이 모두 변론을 마치면 서로의 글을 읽고 판결을 요청할 수 있어요.'}</p>
      {people.map((name,i)=><div className="speech" key={i}><div className="spread"><b>{name}</b>
        {(together||i===me)&&!done&&<button disabled={!unlocked} className="textButton" onClick={()=>{as(i);change(words[i]);talk(true);draftVersion.current=room.version}}>{words[i]?'수정':'변론하기'}<ChevronRight size={14}/></button>}</div>
        {addressing&&i===actor?<><Voice label={name+'의 이야기'} value={word} onChange={change} placeholder="어떤 일이 있었나요?"/>
          <p className="note">의견을 바꾸면 이전 판결과 동의가 초기화돼요.</p>
          <div className="duo"><Next muted onClick={()=>talk(false)}>취소</Next><Next disabled={!word.trim()||word.trim()===words[i]} loading={working} onClick={()=>action('say',{word})}>의견 저장</Next></div></>:
          <p>{words[i]||(money?'추가 의견이 없어요.':!together&&i!==me&&!words[me]?'내 변론을 마친 뒤 함께 확인해요.':'아직 이야기를 기다리고 있어요.')}</p>}</div>)}
    </section>
    {verdict?<section className="panel verdict" id="verdict" aria-live="polite">
      <div className="spread"><span className="tag"><Scale size={15}/>공정이의 AI 판결문</span><Art name="mini" size={46}/></div>
      <h2>{verdict.headline}</h2><p>{verdict.reason}</p><h3>이렇게 해 보면 어때요?</h3><p>{verdict.next}</p>
      <div className="cardButtons"><button className="textButton" onClick={sentence}><Copy size={16}/>판결문 복사</button><ShareCard room={room}/></div>
    </section>:!done&&<section className="panel judgment">
      <div className={pending==='judge'?'thinking':''}><Art name="judge"/></div><h2 aria-live="polite">{pending==='judge'?(money?'품목과 분담 기준을 비교하고 있어요':'두 사람의 이야기를 읽고 있어요'):money?'정산 기준을 설명해 드릴까요?':canJudge?'이제 공정이 차례예요':'변론을 기다리고 있어요'}</h2>
      <p>{money?'계산한 금액은 그대로 두고, 나눈 이유와 확인할 부분을 짚어 드려요.':'두 사람의 입장을 살펴보고 다음에 지킬 약속을 제안해요.'}</p>
      <Next className="wide" disabled={!canJudge||!unlocked} loading={pending==='judge'} onClick={()=>action('judge')}><Scale size={19}/>{pending==='judge'?'공정이가 생각하고 있어요':money?'AI 설명 받기':'AI 판결 받기'}</Next>
      <p className="note">사건 내용과 별명을 Claude로 보내요. 모두 동의한 내용만 전송해 주세요. {money?'설명을 받으면 이전 동의를 다시 받아요.':''}</p>
    </section>}
    {(verdict||money)&&<section className="panel">
      <div className="spread" aria-live="polite"><h2>{done?'모두 동의했어요':'이대로 괜찮나요?'}</h2><b>{approved} / {people.length}</b></div>
      <p className="note">{together?'기기를 돌려가며 각자 본인 이름 옆에서 동의해 주세요.':'자신의 이름 옆에서 동의해 주세요. 모두가 동의하면 사건이 마무리돼요.'}</p>
      {people.map((name,i)=><div className="spread inviteRow" key={i}><b>{name}</b>
        {together||me===i?<button className="agree" aria-pressed={approvals[i]} disabled={!unlocked} onClick={()=>action('agree',{actor:i,agree:!approvals[i]})}><Checkmark on={approvals[i]}/>{approvals[i]?'동의 취소':'동의하기'}</button>:<span className="inline">{approvals[i]&&<Check size={16}/>}{approvals[i]?'동의 완료':'대기 중'}</span>}
      </div>)}
    </section>}
    <p className="note center">공정이의 판결은 일상 속 합의 제안이에요. 최종 결정은 참여자에게 있어요.<br/>{date(created+7*86400000)}에 이 사건의 열람 기간이 끝나요.</p>
    {me===0&&<button className="textButton delete" disabled={working} onClick={()=>{if(window.confirm('모든 참여자에게서 이 사건과 판결문을 삭제할까요? 되돌릴 수 없어요.'))action('delete')}}><Trash2 size={15}/>사건 삭제</button>}
  </main>
}
