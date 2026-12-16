import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,Check,ChevronRight,Copy,LoaderCircle,Mic,Square,X} from 'lucide-react'
import {QRCodeSVG} from 'qrcode.react'
import {copy,go,toast} from './core'

export function ShareCode({live=false}:{live?:boolean}){
  const url=new URL(live?'/#live':'/',window.location.origin)
  if(['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(url.hostname)){
    return <p>지금 주소는 이 기기에서만 열려요. QR 코드를 만들려면 휴대폰에서도 접속할 수 있는 주소로 공정이를 열어 주세요.</p>
  }
  return <>
    <p>{live?'카메라로 코드를 찍으면 각자 새 중재를 열 수 있어요.':'휴대폰 카메라로 QR 코드를 찍어 공정이 홈을 열어 보세요.'}</p>
    <QRCodeSVG className="shareCode" value={url.href} size={246} marginSize={4} level="Q"
      title={live?'현장 중재 바로가기 QR 코드':'공정이 홈으로 연결되는 QR 코드'}/>
    {live?<button className="btn light wide" onClick={()=>copy(url.href,'체험 링크를 복사했어요.')}><Copy size={18}/>체험 링크 복사</button>
      :<a href={url.href}>{url.host}</a>}
  </>
}

export function Logo(){
  return <a className="logo" href="#home" aria-label="공정이 홈">
    <svg viewBox="0 0 40 36" fill="currentColor" aria-hidden="true"><circle cx="20" cy="6" r="4.1"/><rect x="3" y="5" width="34" height="3.4" rx="1.7"/><path d="M8.5 8 2 22M8.5 8l6.4 14M31.5 8 25 22M31.5 8 38 22M20 8v22" fill="none" stroke="currentColor" strokeWidth="2.35" strokeLinejoin="round"/><path d="M0 21h17a8.5 8.5 0 0 1-17 0M23 21h17a8.5 8.5 0 0 1-17 0"/><rect x="13.5" y="30" width="13" height="3.5" rx="1.75"/></svg>공정이
  </a>
}
export function Art({name,size}:{name:string,size?:number}){
  return <img draggable="false" width={size} height={size} className={'art art-'+name} src={'/art/'+name+'.webp'} alt=""/>
}
export function HeroArt(){
  return <div className="heroArt" aria-hidden="true"><div className="shadow"/><Art name="judge"/>{[0,1,2].map(n=><svg className={'glint glint'+n} viewBox="0 0 40 40" key={n}><path fill="currentColor" d="M20 0C22 14 26 18 40 20C26 22 22 26 20 40C18 26 14 22 0 20C14 18 18 14 20 0"/></svg>)}</div>
}
export function Toast(){
  const [text,set]=useState('')
  useEffect(()=>{
    let t=0
    const show=(e:Event)=>{set((e as CustomEvent).detail);clearTimeout(t);t=window.setTimeout(()=>set(''),3400)}
    window.addEventListener('messageToast',show)
    return ()=>{window.removeEventListener('messageToast',show);clearTimeout(t)}
  },[])
  return text?<div className="toast" role="status">{text}</div>:null
}
export function Heading({title,desc,back,art}:{title:string,desc?:string,back?:string,art?:string}){
  return <div className="topTitle">{back&&<button className="textButton" onClick={()=>go(back)}><ArrowLeft size={17}/>돌아가기</button>}
    <div className="spread"><div><h1>{title}</h1>{desc&&<p>{desc}</p>}</div>{art&&<Art name={art} size={78}/>}</div></div>
}
export function Next({children,onClick,disabled=false,loading=false,muted=false,className=''}:{children:ReactNode,onClick:()=>void,disabled?:boolean,loading?:boolean,muted?:boolean,className?:string}){
  return <button className={'btn '+(muted?'light ':'')+className} onClick={onClick} disabled={disabled||loading}>
    {loading?<LoaderCircle className="spin" size={20}/>:null}{children}</button>
}
export function Row({title,hint,onClick,left}:{title:string,hint?:string,onClick:()=>void,left?:ReactNode}){
  return <button className="linkRow" onClick={onClick}>{left}<span><b>{title}</b>{hint&&<small>{hint}</small>}</span><ChevronRight size={19}/></button>
}
export function Modal({title,close,children}:{title:string,close:()=>void,children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
    <div className="dialogIn"><div className="spread"><h2>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X/></button></div>{children}</div>
  </dialog>
}
export function Voice({value,onChange,placeholder,label}:{value:string,onChange:(v:string)=>void,placeholder:string,label:string}){
  const [seconds,set]=useState(0)
  const active=useRef<any>(null)
  const timer=useRef(0)
  const input=useRef<HTMLTextAreaElement>(null)
  const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
  useEffect(()=>()=>{if(active.current){active.current.onresult=null;active.current.onend=null;active.current.onerror=null;active.current.abort()}clearInterval(timer.current)},[])
  function stop(){
    active.current?.stop()
    clearInterval(timer.current)
    set(0)
  }
  function start(){
    if(seconds){stop();return}
    if(!Speech){input.current?.focus();toast('키보드의 마이크나 글 입력을 이용해 주세요.');return}
    if(!window.confirm('본인 목소리만 입력해 주세요. 브라우저의 음성 인식 서비스로 음성이 전송될 수 있어요. 공정이에는 변환한 글만 남아요.'))return
    const r=new Speech()
    r.lang='ko-KR';r.continuous=true;r.interimResults=true
    r.onresult=(event:any)=>{
      const words=Array.from(event.results,(part:any)=>part[0].transcript).join(' ')
      onChange((value+(value?' ':'')+words).slice(0,850))
    }
    r.onend=()=>{set(0);clearInterval(timer.current);active.current=null}
    r.onerror=()=>toast('마이크 권한과 음성 인식 지원 여부를 확인해 주세요.')
    try{
      r.start();active.current=r
      let left=60;set(left)
      timer.current=window.setInterval(()=>{if(--left<=0)stop();else set(left)},1000)
    }catch{toast('음성 인식을 시작하지 못했어요.')}
  }
  return <div className="voice">
    <textarea aria-label={label} ref={input} placeholder={placeholder} maxLength={850} value={value} readOnly={!!seconds} onChange={e=>onChange(e.target.value)}/>
    <div className="spread"><button type="button" className={'chip '+(seconds?'selected':'')} onClick={start}>
      {seconds?<Square size={13} fill="currentColor"/>:<Mic size={16}/>}{seconds?'멈추기 · '+seconds+'초':Speech?'1분 변론':'음성 입력 안내'}
    </button><small>{value.length} / 850</small></div></div>
}
export function Checkmark({on}:{on:boolean}){return <span className={'mark '+(on?'checked':'')}>{on&&<Check size={15} strokeWidth={3}/>}</span>}
