import {useState} from 'react'
import {ArrowRight, BookOpen, Plus, X} from 'lucide-react'
import {api,catalog,demo,go,read,remember,roomLink,saveGroup,types,useStored,validatePeople,warn,type Kind,type Room,type Draft,type Group} from './core'
import {AIItems,checkItems,ItemEditor,Totals} from './Money'
import {Art,Heading,Next,Row,Voice} from './ui'

export function Pick(){
  return <main className="narrow"><Heading title="어떤 일인가요?" desc="공정이에게 들려줄 이야기를 골라 주세요." back="home"/>
    <div className="panel rows">{types.map(k=><Row key={k} left={<Art name={catalog[k].art} size={56}/>} title={catalog[k].title} hint={catalog[k].hint} onClick={()=>go('new/'+k)}/>)}</div>
  </main>
}
export function Start({kind,groupNo}:{kind:Kind,groupNo:string}){
  const money=kind==='money',cat=catalog[kind]
  const groups=useStored<Group[]>('groups',[])
  const nickname=read('nickname','')
  const [form,setForm]=useState<Draft>(()=>{
    const g=groups[Number(groupNo)]
    const people=money&&g?g.people:[nickname,'']
    return {kind,title:money&&g?g.title:'',people,together:false,words:people.map(()=>''),items:[]}
  })
  const {title,people,together,words,items}=form
  const [busy,setBusy]=useState(false),[save,setSave]=useState(false),[error,setError]=useState('')
  const [extracting,extractState]=useState(false),[scans,resetScan]=useState(0)
  const patch=(change:Partial<Draft>)=>{setError(''); setForm(prev=>({...prev,...change}))}
  const changeItems=(items:Draft['items'])=>patch({items})
  function removeMember(n:number){
    if(items.some(row=>row.payer===n)&&!window.confirm('이 사람이 결제한 내역을 첫 번째 사람에게 옮길까요?'))return
    patch({people:people.filter((_,i)=>i!==n),words:words.filter((_,i)=>i!==n),items:items.map(row=>({...row,weights:row.weights.filter((_,i)=>i!==n),payer:row.payer===n?0:row.payer>n?row.payer-1:row.payer}))})
  }
  async function create(){
    try{
      const names=validatePeople(people)
      if(!title.trim())throw Error('사건에 짧은 제목을 붙여 주세요.')
      if(money)checkItems(items)
      if(!money&&(!words[0].trim()||(together&&!words[1].trim())))throw Error(together?'두 사람의 입장을 모두 적어 주세요.':'먼저 나의 입장을 적어 주세요.')
      setBusy(true)
      const {room,key}=await api<{room:Room,key:string}>('create',{...form,people:names,words:words.map((s,i)=>!together&&i?'':s)})
      remember(room,key)
      if(save)saveGroup(title.trim(),names)
      go(roomLink(room))
    }catch(e){setError((e as Error).message);warn(e)}finally{setBusy(false)}
  }
  function fillExample(){
    if((title||items.length||words.some(Boolean)||people.slice(1).some(Boolean))&&!window.confirm('작성 중인 내용 대신 예시를 불러올까요?'))return
    resetScan(n=>n+1);setSave(false);patch(demo(kind))
  }
  return <main className="narrow">
    <Heading back="new" title={cat.title} desc={money?'몇 차를 가든, 누가 먼저 냈든 한 번에 나눠요.':'각자의 이야기를 듣고 공정이가 합의안을 제안해요.'} art={cat.art}/>
    <fieldset disabled={busy||extracting}>
    <button className="example" onClick={fillExample}><BookOpen size={19}/><span>{money?'친구들과의 여행 정산':'두 사람의 변론'} 예시 불러오기</span><ArrowRight size={18}/></button>
    <section className="panel">
      <label className="label">사건 이름<input maxLength={52} placeholder={cat.example} value={title} onChange={e=>patch({title:e.target.value})}/></label>
      <div className="spread groupTitle"><strong>참여자 {money&&<em>{people.length}명</em>}</strong>
        {money&&groups.length>0&&<label className="select"><select value="" aria-label="모임 불러오기" onChange={e=>{
          const g=groups[Number(e.target.value)]
          if(!g||((items.length||title)&&!window.confirm('기존 입력을 지우고 모임을 불러올까요?')))return
          patch({people:g.people,words:g.people.map(()=>''),items:[],title:g.title})
        }}><option value="" disabled>모임 불러오기</option>{groups.map((g,i)=><option key={i} value={i}>{g.title}</option>)}</select></label>}
      </div>
      <div className="names">{people.map((p,i)=><div key={i}>
        <input aria-label={i?'참여자 '+(i+1):'내 별명'} placeholder={i?'친구 '+i+' 별명':'내 별명'} value={p} maxLength={12} onChange={e=>patch({people:people.map((v,k)=>i===k?e.target.value:v)})}/>
        {money&&i>0&&people.length>2&&<button className="icon" aria-label={'참여자 '+(i+1)+' 제외'} onClick={()=>removeMember(i)}><X size={16}/></button>}
      </div>)}
      {money&&people.length<12&&<button className="addName" onClick={()=>patch({people:[...people,''],words:[...words,''],items:items.map(item=>({...item,weights:[...item.weights,1]}))})}><Plus size={16}/>친구 추가</button>}</div>
      {money&&<label className="checkLine"><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/>다음에도 쓸 모임으로 이 기기에 저장</label>}
      <div className="segment"><button aria-pressed={!together} onClick={()=>patch({together:false})}>친구 초대하기</button><button aria-pressed={together} onClick={()=>patch({together:true})}>한 기기에서 함께</button></div>
      <p className="note">{together?'이 기기를 돌려가며 각자 입력하고 동의해요. 따로 링크를 보내지 않아요.':'접수 후 친구마다 전용 링크가 생겨요. 각자 기기에서 의견을 남기고 동의해요.'}</p>
    </section>
    </fieldset>
    {money?<><AIItems key={scans} people={people} items={items} change={changeItems} onBusy={extractState}/>
      <fieldset disabled={busy||extracting}>
      <ItemEditor people={people} items={items} change={changeItems}/>
      <Totals people={people} items={items}/></fieldset></>:
      (together?[0,1]:[0]).map(i=><section className="panel" key={i}>
        <h2>{people[i]||(!i?'나':'친구')}의 이야기</h2>
        <p className="note">직접 겪은 일을 적거나 목소리로 들려주세요.</p>
        <Voice label={(i?'친구':'나')+'의 입장'} value={words[i]} placeholder={i?cat.b:cat.a} onChange={v=>patch({words:words.map((w,j)=>i===j?v:w)})}/>
      </section>)}
    <div className="commit">
      <p>이 사건은 참여자끼리만 보고, 7일 동안 열 수 있어요. 상대방의 동의를 받고 민감한 정보는 빼 주세요.</p>
      {error&&<p className="error" role="alert">{error}</p>}
      <Next className="wide" onClick={create} disabled={extracting} loading={busy}>{busy?'접수 중이에요':together?(money?'정산표 확인하기':'변론 확인하기'):'접수하고 친구 초대하기'}<ArrowRight size={19}/></Next>
    </div>
  </main>
}
