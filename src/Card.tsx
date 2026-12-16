import {useEffect,useState} from 'react'
import {Download, Share2} from 'lucide-react'
import {catalog,date,warn,type Room} from './core'
import {Modal,Next} from './ui'

// Draw a shareable copy on the device. No access token, raw statements or receipt photos.
async function picture(room:Room){
  if(!room.verdict)throw Error('판결문이 아직 없어요.')
  const {headline,reason,next}=room.verdict
  const img=new Image()
  img.src='/art/judge.webp'
  await Promise.all([img.decode(),document.fonts.ready])
  const c=document.createElement('canvas')
  const ctx=c.getContext('2d')!
  const width=1080
  const font=(size:number,weight:number)=>{ctx.font=weight+' '+size+'px "Pretendard Variable", sans-serif'}
  function lines(value:string,size:number,weight:number){
    font(size,weight)
    const result:string[]=[]
    let row=''
    for(const word of value.trim().split(/\s+/)){
      if(row&&ctx.measureText(row+' '+word).width>900){result.push(row);row=''}
      if(row)row+=' '
      for(const char of word){
        if(ctx.measureText(row+char).width>900){result.push(row);row=''}
        row+=char
      }
    }
    if(row)result.push(row)
    return result
  }
  const a=lines(headline,68,820),b=lines(reason,41,490),d=lines(next,43,670)
  c.width=width;c.height=650+a.length*89+b.length*66+d.length*67
  ctx.fillStyle='#f3f4f6';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='#0b0c0d';ctx.beginPath()
  if(typeof ctx.roundRect==='function')ctx.roundRect(32,32,1016,c.height-64,62)
  else ctx.rect(32,32,1016,c.height-64)
  ctx.fill()
  ctx.drawImage(img,672,48,340,225)
  ctx.fillStyle='#00dca6';font(56,850);ctx.fillText('공정이',94,143)
  ctx.fillStyle='#c5c9d2';font(33,590);ctx.fillText(catalog[room.kind].name+'  ·  '+date(room.created),96,207)
  let y=363
  function block(rows:string[],size:number,weight:number,step:number,color:string){
    font(size,weight);ctx.fillStyle=color
    for(const row of rows){ctx.fillText(row,92,y);y+=step}
  }
  block(a,68,820,89,'#fff')
  y+=16;block(b,41,490,66,'#d8dce3')
  y+=20;ctx.fillStyle='#545960';ctx.fillRect(94,y,892,2)
  y+=86;block(['공정이의 제안'],35,650,76,'#00dca6')
  block(d,43,670,67,'#fff')
  ctx.fillStyle='#a6aab3';font(30,520)
  ctx.fillText('AI 판결문   ·   '+(room.approvals.every(Boolean)?'합의 완료':'합의 전'),94,c.height-99)
  const blob=await new Promise<Blob|null>(resolve=>c.toBlob(resolve,'image/png'))
  if(!blob)throw Error('이미지를 준비하지 못했어요. 판결문 복사를 이용해 주세요.')
  return new File([blob],'공정이-판결문.png',{type:'image/png'})
}
export function ShareCard({room}:{room:Room}){
  const [card,set]=useState<{url:string,file:File,shareable:boolean}>(),[busy,run]=useState(false)
  const url=card?.url
  useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
  function close(){set(undefined)}
  async function render(){
    run(true)
    try{
      const file=await picture(room)
      const shareable=typeof navigator.share==='function'&&!!navigator.canShare?.({files:[file]})
      set({url:URL.createObjectURL(file),file,shareable})
    }catch(e){warn(e)}finally{run(false)}
  }
  async function share(){
    if(!card)return
    try{await navigator.share({files:[card.file]})}
    catch(e){if((e as Error).name!=='AbortError')set({...card,shareable:false})}
  }
  return <><button className="textButton" disabled={busy} onClick={render}><Download size={17}/>{busy?'만드는 중':'판결 카드'}</button>
    {card&&<Modal title="판결 카드" close={close}>
      <div className="shareCard"><img src={card.url} alt="저장할 AI 판결 카드 미리보기"/><p className="note">별명과 사건 내용이 들어갈 수 있어요. 함께한 사람에게만 공유해 주세요.</p>
      {card.shareable&&<Next className="wide" onClick={share}><Share2 size={17}/>카드 공유하기</Next>}
      <a className={'btn wide'+(card.shareable?' light':'')} download={card.file.name} href={card.url}><Download size={17}/>이미지 저장</a>
      <Next muted className="wide" onClick={close}>닫기</Next></div>
    </Modal>}
  </>
}
