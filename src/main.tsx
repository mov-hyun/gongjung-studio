import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,ArrowUpRight,Bell,Check,ChevronRight,Plus,ClipboardList,Gavel,House,MessagesSquare,QrCode,Scale,UserRound, X} from 'lucide-react'
import {api,catalog,date,forget,go,read,remember,roomLink,toast,types,useStored,visitor,warn,write,type Entry,type Group,type Kind,type Room,type Score} from './core'
import {polls} from './polls.mjs'
import {Art,Heading,HeroArt,Logo,Modal,Next,Row,Toast} from './ui'
import {CasePage,Invite} from './Case'
import {Pick,Start} from './Start'
import {Live} from './Live'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './style.css'
import './live.css'
import './chat.css'

const nav=[
  {id:'home',title:'홈',Icon:House},{id:'history',title:'내 판결',Icon:Scale},
  {id:'new',title:'사건 접수',Icon:Plus},{id:'square',title:'광장',Icon:MessagesSquare},{id:'my',title:'마이',Icon:UserRound}
]
function Navigation({page,bottom=false}:{page:string,bottom?:boolean}){
  return <nav className={bottom?'bottomNav':'topNav'} aria-label={bottom?'모바일 메뉴':'메인 메뉴'}>{nav.map(({id,title,Icon})=><a key={id} href={'#'+id} aria-current={page===id?'page':undefined}>
    {bottom&&<Icon size={23} strokeWidth={page===id?2.45:1.85}/>}<span>{title}</span></a>)}</nav>
}
function MobileLink(){
  const [open,setOpen]=useState(false)
  return <>
    <button className="openMobile" aria-label="휴대폰에서 열기" title="휴대폰에서 열기" onClick={()=>setOpen(true)}><QrCode size={18}/><span>휴대폰에서 열기</span></button>
    {open&&<Modal title="휴대폰에서 열기" close={()=>setOpen(false)}>
      <div className="mobileCode">
        <p>휴대폰 카메라로 QR 코드를 찍어<br/>공정이 홈을 열어 보세요.</p>
        <img src="/art/mobile-qr.png" width="230" height="230" alt="공정이 홈으로 연결되는 QR 코드"/>
        <a href="https://gongjung-studio.vercel.app/">gongjung-studio.vercel.app</a>
        <p className="note">친구의 사건에 참여하려면 나에게 온 초대 링크를 열어 주세요.</p>
      </div>
    </Modal>}
  </>
}
function Alerts({close}:{close:()=>void}){
  const entries=useStored<Entry[]>('history',[])
  const [ready,set]=useState(false)
  useEffect(()=>{
    Promise.allSettled(entries.slice(0,6).map(async e=>{
      const r=await api<Room>('read',{id:e.id,key:e.key});remember(r,e.key)
    })).then(()=>set(true))
  },[])
  return <Modal title="내 사건 소식" close={close}>
    {!entries.length?<div className="empty"><Art name="mini" size={82}/><h3>아직 접수한 사건이 없어요</h3><p>친구의 변론과 동의 현황을 여기서 확인할 수 있어요.</p></div>:
      <>{!ready&&<p>최신 상태를 확인하고 있어요.</p>}{entries.slice(0,6).map(e=><Row title={e.title} hint={Date.now()-e.created>=604800000?'열람 기간 만료':e.status} key={e.key} onClick={()=>{close();go(roomLink(e))}}/>)}</>}
  </Modal>
}
function Square({home=false}:{home?:boolean}){
  const [scores,set]=useState<Record<string,Score>>({}),[filter,choose]=useState('all'),[voting,busy]=useState('')
  function load(data:Score[]){set(old=>({...old,...Object.fromEntries(data.map(s=>[s.id,s]))}))}
  useEffect(()=>{
    let live=true
    const refresh=async()=>{
      try {
        const scores=await api<Score[]>('votes',{visitor:visitor(),all:!home})
        if(live)load(scores)
      }catch{/* Optional poll data must never prevent the main screen from opening. */}
    }
    refresh()
    return ()=>{live=false}
  },[home])
  async function vote(poll:string,option:number){
    if(voting)return
    try{busy(poll);load(await api<Score[]>('vote',{visitor:visitor(),poll,option}));toast('투표했어요. 다른 의견을 고르면 바꿀 수 있어요.')}
    catch(e){warn(e)}finally{busy('')}
  }
  const list=home?polls.slice(0,2):polls.filter(p=>filter==='all'||p.kind===filter)
  return <section className="square">
    {home?<div className="spread sectionTitle"><h2>오늘의 광장</h2><a href="#square">전체 보기<ChevronRight size={17}/></a></div>:
    <><Heading title="공정이 광장" desc="일상에서 마주치는 애매한 순간들. 여러분이라면 어떻게 할 건가요?"/>
      <div className="chips filters">{['all',...types].map(k=><button className={'chip '+(filter===k?'selected':'')} key={k} onClick={()=>choose(k)}>{k==='all'?'전체':catalog[k as Kind].name}</button>)}</div></>}
    <div className="polls">{list.map(p=>{
      const score=scores[p.id],n=score?.counts.reduce((a,b)=>a+b,0)||0
      const voted=score?.selection!=null, left=voted?Math.round(100*score.counts[0]/n):0
      return <article key={p.id} className="poll">
        <div className="spread"><span className="category">{catalog[p.kind as Kind].name}</span><small>{n?n+'명 참여':'첫 투표를 기다려요'}</small></div>
        <h3>{p.title}</h3>{!home&&<p>{p.body}</p>}
        <div className="pollChoices">{p.options.map((opt,i)=>{
          const mine=score?.selection===i,percent=i?100-left:left
          return <button className={mine?'mine':''} disabled={!!voting} key={opt} aria-pressed={mine} onClick={()=>vote(p.id,i)}>
            {voted&&<i style={{width:percent+'%'}}/>}<span>{mine&&<Check size={16}/>}{opt}</span>{voted&&<b>{percent}%</b>}
          </button>
        })}</div>
      </article>
    })}</div>
    {!home&&<p className="note center">공정이가 준비한 가상 사연이에요. 투표는 이 브라우저에서 한 표씩 집계돼요.</p>}
  </section>
}
function Home(){
  return <main className="wrap home">
    <section className="hero">
      <div className="heroCopy">
        <h1>이의 있습니다<span>!</span></h1>
        <p>정산부터 지각까지, 양쪽 이야기 다 들어볼게요.</p>
        <div className="heroActions">
          <a className="btn primaryCTA" href="#live"><Gavel size={20}/>재판 체험하기</a>
          <a className="btn primaryCTA" href="#new">사건 접수하기<ArrowRight size={18}/></a>
        </div>
      </div>
      <HeroArt/>
    </section>
    <section aria-label="사건별 바로가기" className="shortcuts">{types.map(k=>{
      const c=catalog[k]
      return <a key={k} href={'#new/'+k}><Art name={c.art} size={65}/><div><h2>{c.title}</h2><small>{c.hint}</small></div><ChevronRight size={18}/></a>
    })}</section>
    <Square home/>
  </main>
}
function History(){
  const entries=useStored<Entry[]>('history',[])
  const [tab,setTab]=useState('전체')
  const [checking,set]=useState(false)
  function refresh(){
    set(true)
    Promise.allSettled(entries.slice(0,12).filter(e=>Date.now()-e.created<604800000).map(async e=>{
      const r=await api<Room>('read',{id:e.id,key:e.key});remember(r,e.key)
    })).then(()=>set(false))
  }
  useEffect(()=>{refresh()},[])
  const filtered=entries.filter(e=>tab==='전체'||(tab==='완료')===(e.status==='합의 완료'))
  return <main className="narrow">
    <Heading title="내 판결" desc="이 브라우저에서 참여한 사건을 7일 동안 열 수 있어요."/>
    <div className="spread filters"><div className="chips">{['전체','진행 중','완료'].map(t=><button key={t} className={'chip '+(tab===t?'selected':'')} onClick={()=>setTab(t)}>{t}</button>)}</div>
      <button className="textButton" onClick={refresh} disabled={checking}>{checking?'확인 중':'새로고침'}</button></div>
    {filtered.length?<div className="panel rows">{filtered.map(e=><div className="spread hist" key={e.key}>
      <Row title={e.title} hint={date(e.created)+' · '+(Date.now()-e.created>=604800000?'열람 기간 만료':e.status)} left={<Art name={catalog[e.kind].art} size={52}/>} onClick={()=>go(roomLink(e))}/>
      <button className="icon" aria-label="기기에서 기록 지우기" onClick={()=>{if(confirm('이 기기에서 지우면 다시 들어갈 수 없어요. 서버에 있는 사건은 유지돼요. 목록에서 지울까요?'))forget(e)}}><X size={16}/></button></div>)}</div>:
      <div className="panel empty"><Art name="judge"/><h2>{entries.length?'여기에 해당하는 사건이 없어요':'첫 사건을 기다리고 있어요'}</h2><p>마음에 걸리는 일이 있다면 공정이에게 들려주세요.</p></div>}
    <Next className="wide" onClick={()=>go('new')}>새 사건 접수하기<ArrowRight size={18}/></Next>
  </main>
}
function Me(){
  const groups=useStored<Group[]>('groups',[])
  const [name,rename]=useState(read('nickname','')),[info,set]=useState(false)
  return <main className="narrow"><Heading title="마이" desc="내 별명과 자주 만나는 친구들을 관리해요."/>
    <section className="panel"><div className="profile"><Art name="mini" size={76}/><div><h2>{name.trim()||'나의 별명'}</h2><p className="note">새 사건의 첫 번째 참여자로 들어가요.</p></div></div>
    <div className="nameEdit"><input aria-label="내 별명" placeholder="별명을 입력하세요" value={name} maxLength={12} onChange={e=>rename(e.target.value)}/><Next onClick={()=>{write('nickname',name.trim());toast('이 기기에 저장했어요.')}}>저장</Next></div></section>
    <section className="panel"><h2>저장한 모임</h2>
      {groups.length?groups.map((g,i)=><div className="spread hist" key={i}><Row title={g.title} hint={g.people.join(', ')} onClick={()=>go('new/money/'+i)}/><button className="icon" aria-label="모임 지우기" onClick={()=>{if(confirm('저장한 모임 명단을 지울까요?'))write('groups',groups.filter((_,k)=>i!==k))}}><X size={17}/></button></div>):<p>정산할 때 모임을 저장해 두면 다음에 명단을 다시 쓸 필요가 없어요.</p>}
      <Next muted className="wide" onClick={()=>go('new/money')}>새 정산 시작하기<ArrowUpRight size={18}/></Next>
    </section>
    <section className="panel rows"><Row title="내 판결 보기" left={<ClipboardList/>} onClick={()=>go('history')}/><Row title="개인정보와 AI 이용 안내" left={<Scale/>} onClick={()=>set(true)}/></section>
    {info&&<Modal title="개인정보와 AI 이용 안내" close={()=>set(false)}>
      <h3>누가 볼 수 있나요?</h3><p>접수한 사람과 초대에 참여한 사람은 이름과 의견, 결제 내역, 판결을 함께 볼 수 있어요. 링크를 처음 연 사람이 해당 이름으로 참여할 수 있으니 개인 메시지로만 보내 주세요.</p>
      <h3>어디에 저장하나요?</h3><p>사건은 Vercel 비공개 저장소에 보관하고, 접수 후 7일까지만 열 수 있어요. 저장 데이터는 마지막 변경 7일 후 만료돼요. 접수한 사람은 사건 화면에서 전체 기록을 삭제할 수 있어요.</p>
      <p>현장 중재는 별도 사건을 만들지 않아요. 의견과 합의는 현재 화면에서만 사용해요. AI를 요청하면 입력한 글과 금액이 Claude로 전송돼요.</p>
      <p>이 기기에는 참여 키, 이름, 사건 제목, 목록과 모임이 남아요. 브라우저 데이터를 지우면 접근 권한도 사라져요. 광장에는 브라우저별 익명 식별값과 선택지만 저장해요.</p>
      <h3>AI는 어떻게 쓰나요?</h3><p>AI 버튼을 누르면 품목 추출에는 사진과 설명, 판결에는 사건 내용과 별명이 Claude로 전송돼요. 당사자 동의를 받고 실명과 개인정보는 빼 주세요. 음성은 브라우저가 글로 변환해요. 공정이는 음성 원본과 영수증 사진을 보관하지 않아요.</p>
      <p>AI는 실수할 수 있어요. 금액을 직접 확인해 주세요. 갈등 조정은 일상적인 제안이며 법적 효력이 없어요.</p>
    </Modal>}
  </main>
}
export function App(){
  const [path,set]=useState(()=>typeof location==='undefined'?'':location.hash.slice(1)),[alert,show]=useState(false)
  useEffect(()=>{
    const viewport=window.visualViewport
    if(!viewport)return
    const adjust=()=>{
      const editing=document.activeElement?.matches('input,textarea,select')
      const covered=viewport.height<window.innerHeight-115&&viewport.scale<=1.05
      document.documentElement.classList.toggle('keyboardOpen',!!editing&&covered)
    }
    viewport.addEventListener('resize',adjust)
    document.addEventListener('focusin',adjust)
    document.addEventListener('focusout',adjust)
    return ()=>{
      viewport.removeEventListener('resize',adjust)
      document.removeEventListener('focusin',adjust)
      document.removeEventListener('focusout',adjust)
      document.documentElement.classList.remove('keyboardOpen')
    }
  },[])
  useEffect(()=>{
    document.documentElement.dataset.gongjungReady='true'
    const warning=document.getElementById('boot-error')
    if(warning)warning.hidden=true
    const changed=()=>{set(location.hash.slice(1));show(false);window.scrollTo(0,0)}
    window.addEventListener('hashchange',changed)
    return ()=>window.removeEventListener('hashchange',changed)
  },[])
  const [route,arg,extra]=path.split('/')
  if(route==='live')return <><Live key={path} initial={arg}/><Toast/></>
  const current=['invite','case'].includes(route)?'history':route||'home'
  let screen
  if(route==='history')screen=<History/>
  else if(route==='new')screen=types.includes(arg as Kind)?<Start kind={arg as Kind} groupNo={extra}/>:<Pick/>
  else if(route==='square')screen=<main className="wrap"><Square/></main>
  else if(route==='my')screen=<Me/>
  else if(route==='invite')screen=<Invite id={arg} secret={extra}/>
  else if(route==='case')screen=<CasePage id={arg} member={+extra}/>
  else screen=<Home/>
  return <>
    <header><div className="wrap navInner"><Logo/><Navigation page={current}/><div className="actions">
      <MobileLink/>
      <button className="icon" aria-label="내 사건 소식" onClick={()=>show(true)}><Bell size={23} strokeWidth={1.9}/></button>
      <a className="avatar" href="#my" aria-label="프로필"><Art name="mini" size={35}/></a>
    </div></div></header>
    <div className="screen" key={path}>{screen}</div>
    <Navigation page={current} bottom/>
    {alert&&<Alerts close={()=>show(false)}/>}
    <Toast/>
  </>
}
if (!import.meta.env.SSR) {
  createRoot(document.getElementById('root')!,{
    onUncaughtError(error){
      console.error(error)
      const warning=document.getElementById('boot-error')
      if(warning)warning.hidden=false
    }
  }).render(<App/>)
}
