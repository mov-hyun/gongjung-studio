import {useRef,useState,type ChangeEvent} from 'react'
import {ArrowRight, Camera, Check, ChevronDown, Copy, ImagePlus, Minus, Plus, Sparkles, Trash2, X} from 'lucide-react'
import {api,copy,makeItem,toast,validatePeople,warn,won,type Item} from './core'
import {Next,Voice} from './ui'
import {settle} from './math.mjs'
import {MockPay} from './MockPay'

async function shrink(file:File){
  if(file.size>20000000)throw Error('20MB 이하의 사진을 선택해 주세요.')
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode().catch(()=>{throw Error('읽을 수 없는 사진이에요. JPEG 또는 PNG 사진을 올려 주세요.')})
    const scale=Math.min(1,1500/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale)
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',.85)
  }finally{URL.revokeObjectURL(url)}
}
export function AIItems({people,items,change,onBusy}:{people:string[],items:Item[],change:(v:Item[])=>void,onBusy:(v:boolean)=>void}){
  const [photo,setPhoto]=useState(''),[hint,setHint]=useState(''),[payer,setPayer]=useState(0)
  const [busy,setBusy]=useState(false),[review,setReview]=useState('')
  const file=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null)
  const pay=payer>=people.length?0:payer
  async function loadPhoto(event:ChangeEvent<HTMLInputElement>){
    const selected=event.target.files?.[0]
    event.target.value=''
    if(!selected)return
    try{setPhoto(await shrink(selected));setReview('')}catch(err){warn(err)}
  }
  async function extract(){
    try{
      const names=validatePeople(people)
      if(!hint.trim()&&!photo){file.current?.click();return}
      setBusy(true);onBusy(true);setReview('')
      const result=await api<{items:Item[],total?:number}>('extract',{people:names,hint,image:photo?photo.split(',')[1]:undefined,payer:pay})
      const total=result.items.reduce((s,i)=>s+i.amount,0)
      const filled=items.filter(r=>r.label||r.amount)
      if(filled.length+result.items.length>40)throw Error('한 번에 40개까지 정산할 수 있어요.')
      change([...filled,...result.items])
      setHint('');setPhoto('')
      setReview(result.total&&result.total!==total?'영수증 합계 '+won(result.total)+'과 읽은 품목 합계 '+won(total)+'이 달라요. 할인과 빠진 금액을 확인해 주세요.':result.items.length+'개 항목, '+won(total)+'을 추가했어요. 금액과 참여자를 꼭 확인해 주세요.')
    }catch(e){warn(e)}finally{setBusy(false);onBusy(false)}
  }
  return <section className="panel">
    <div className="spread"><h2>영수증 읽기</h2><span className="tag"><Sparkles size={14}/> AI</span></div>
    <fieldset disabled={busy}>
    <input hidden type="file" ref={file} accept="image/*" onChange={loadPhoto}/>
    <input hidden type="file" ref={camera} accept="image/*" capture="environment" onChange={loadPhoto}/>
    {photo?<div className="photo"><img src={photo} alt="선택한 영수증"/><button aria-label="사진 지우기" className="icon" onClick={()=>setPhoto('')}><X/></button></div>:
    <div className="photoActions">
      <button className="upload camera" onClick={()=>camera.current?.click()}><Camera size={25}/>영수증 촬영</button>
      <button className="upload" onClick={()=>file.current?.click()}><ImagePlus size={25}/>사진 선택</button>
    </div>}
    <div className="spread pay"><strong>결제한 사람</strong><Payer people={people} value={pay} onChange={setPayer}/></div>
    <Voice label="결제 내역과 나눌 기준" value={hint} onChange={setHint} placeholder={photo?'예) 하준은 2차부터 왔고, 맥주는 지우와 민호만 마셨어요.':'사진 없이 말해도 돼요. 예) 피자 3만 원은 다 같이, 음료 4천 원은 나만.'}/>
    </fieldset>
    <p className="note">개인정보를 가려 주세요. 사진과 입력한 글, 별명을 Claude로 보내 품목을 읽어요. 공정이는 사진을 저장하지 않아요.</p>
    <Next className="wide" onClick={extract} disabled={!photo&&!hint.trim()} loading={busy}><Sparkles size={18}/>{busy?'내역을 읽고 있어요':'AI로 품목 나누기'}</Next>
    {review&&<p className="notice" role="status">{review}</p>}
  </section>
}
function Payer({people,value,onChange}:{people:string[],value:number,onChange:(n:number)=>void}){
  return <label className="select"><select aria-label="결제자" value={value} onChange={e=>onChange(+e.target.value)}>{people.map((p,i)=><option key={i} value={i}>{p||'참여자 '+(i+1)}</option>)}</select><ChevronDown size={15}/></label>
}
export function checkItems(items:Item[]){
  if(!items.length||items.some(i=>!i.label.trim()||!i.amount||!i.weights.some(Boolean)))throw Error('품목별 이름과 금액을 적고 한 명 이상 선택해 주세요.')
}
export function ItemEditor({people,items,change}:{people:string[],items:Item[],change:(v:Item[])=>void}){
  const [fine,setFine]=useState<number[]>([])
  function patch(k:number,p:Partial<Item>){change(items.map((r,i)=>i===k?{...r,...p}:r))}
  return <section className="panel">
    <div className="spread"><h2>결제 내역 <em>{items.length}</em></h2><b>{won(items.reduce((s,r)=>s+r.amount,0))}</b></div>
    <p className="note">함께한 사람만 선택해요. 먹은 양이 다르면 비율을 바꿀 수 있어요.</p>
    {items.map((row,k)=>{
      const detailed=fine.includes(k)||row.weights.some(n=>n>1)
      const weight=(index:number,n:number)=>patch(k,{weights:row.weights.map((w,i)=>i===index?n:w)})
      return <div className="entry" key={k}>
        <div className="fields">
          <input placeholder="품목 또는 차수" aria-label={'품목 '+(k+1)} maxLength={36} value={row.label} onChange={e=>patch(k,{label:e.target.value})}/>
          <label className="amount"><input placeholder="0" inputMode="numeric" aria-label={'금액 '+(k+1)} value={row.amount?row.amount.toLocaleString('ko-KR'):''} onChange={e=>patch(k,{amount:Number(e.target.value.replace(/\D/g,'').slice(0,8))})}/></label>
          <button className="icon" aria-label="항목 삭제" onClick={()=>change(items.filter((_,i)=>k!==i))}><Trash2 size={18}/></button>
        </div>
        <div className="spread pay"><small>결제자</small><Payer people={people} value={row.payer} onChange={payer=>patch(k,{payer})}/></div>
        <div className="chips">
          {people.map((p,i)=><button key={i} className={'chip '+(row.weights[i]?'selected':'')} aria-pressed={!!row.weights[i]} onClick={()=>weight(i,row.weights[i]?0:1)}>{row.weights[i]>0&&<Check size={14}/>}{p||'참여자 '+(i+1)}</button>)}
          <button className="textButton fine" onClick={()=>{
            if(detailed){patch(k,{weights:row.weights.map(w=>w?1:0)});setFine(fine.filter(n=>n!==k))}
            else setFine([...fine,k])
          }}>{detailed?'균등하게':'비율 조정'}</button>
        </div>
        {detailed&&<div className="weights">{people.map((p,i)=>row.weights[i]>0&&<div className="spread" key={i}><span>{p}</span>
          <div className="stepper"><button className="icon" disabled={row.weights[i]<=1} aria-label={p+' 비율 줄이기'} onClick={()=>weight(i,row.weights[i]-1)}><Minus size={14}/></button>
          <b>{row.weights[i]}몫</b><button className="icon" disabled={row.weights[i]>=99} aria-label={p+' 비율 높이기'} onClick={()=>weight(i,row.weights[i]+1)}><Plus size={14}/></button></div></div>)}</div>}
      </div>
    })}
    <Next muted className="wide" disabled={items.length>=40} onClick={()=>change([...items,makeItem(people.length,items[items.length-1]?.payer??0)])}><Plus size={19}/>직접 항목 추가</Next>
  </section>
}
export function Totals({people,items,me=0,title='정산 내역',final=false,share=false}:{people:string[],items:Item[],me?:number,title?:string,final?:boolean,share?:boolean}){
  if(!items.length||items.some(r=>!r.weights.some(Boolean)||!r.amount))return null
  const {total,totals,parts,transfers}=settle(people.length,items)
  const message=[title+(final?' · 합의 완료':' · 확인 중'),'총액 '+won(total),...totals.map((p,i)=>people[i]+' 몫 '+won(p.share)), '',...transfers.map(t=>people[t.from]+' → '+people[t.to]+' '+won(t.amount))].join('\n')
  return <section className="panel">
    <div className="spread"><h2>각자의 몫</h2><strong>{won(total)}</strong></div>
    <p className="note">이름을 누르면 항목별 계산이 보여요. 1원 미만은 소수점이 큰 순서로, 같으면 명단 순서로 배분해요.</p>
    <div className="totals">{totals.map((p,i)=><details key={i}>
      <summary><span>{people[i]} {i===me&&<em>나</em>}</span><b>{won(p.share)}</b><ChevronDown size={17}/></summary>
      <div className="breakdown">{items.map((r,k)=>r.weights[i]>0&&<div className="spread" key={k}><span>{r.label} · {r.weights[i]}/{r.weights.reduce((s,v)=>s+v,0)}몫</span><b>{won(parts[k][i])}</b></div>)}
        <div className="spread"><span>이미 결제한 금액</span><b>{won(p.paid)}</b></div></div>
    </details>)}</div>
    <div className="transfers"><h3>{final?'송금할 금액':'예상 송금액'}</h3>
      {!transfers.length&&<p>이미 각자 낼 만큼 결제했어요.</p>}
      {transfers.map((t,k)=><div className="spread" key={k}><span>{people[t.from]} <ArrowRight size={15}/> {people[t.to]}</span><b>{won(t.amount)}</b></div>)}
    </div>
    {final&&<MockPay people={people} transfers={transfers}/>}
    {share&&<><Next muted className="wide" onClick={()=>copy(message,'정산 내역을 복사했어요.')}><Copy size={16}/>정산 내역 복사</Next>
      <p className="note">실제 송금은 사용 중인 은행 앱에서 진행해 주세요.</p></>}
  </section>
}
