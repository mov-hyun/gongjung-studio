import test from 'node:test'
import assert from 'node:assert/strict'
import {exampleTurns,wordsFor,withTurns,isOriginal,sendTurn,verdictRequest,voteFor,afterStatement} from '../src/dialogue.mjs'
import {stories} from '../src/mediation.mjs'
delete process.env.BLOB_READ_WRITE_TOKEN
delete process.env.VERCEL
process.env.CODYSSEY_API_KEY='test-only'
const {handle}=await import('../api/service.js')
const s=stories[0]
const sample=withTurns({people:s.people,bill:s.bill,context:s.context},exampleTurns(s))
const custom={people:['하늘','바다'],context:''}
const first=withTurns(custom,sendTurn([],0,'어제 한참 기다렸어.'))
const question={speaker:1,message:'바다야, 약속 시간은 언제였어?',choices:['다섯 시','여섯 시'],state:'ask'}
const bot={speaker:-1,message:question.message,reply:question,example:false}
const ready={state:'ready',message:'둘이 다섯 시로 정했다는 건 같네. 판결로 정리할까?',speaker:null,choices:[]}
const call=(data,action='hear')=>handle({headers:{},socket:{remoteAddress:'unit-chat'}},{action,...data})
function model(t,out,verify=()=>{}){
  return t.mock.method(globalThis,'fetch',async(url,{body})=>{
    assert.equal(url,'https://copa.codyssey.kr/v1/messages')
    const {messages}=JSON.parse(body)
    verify(JSON.parse(messages[0].content[0].text))
    return Response.json({content:[{type:'text',text:JSON.stringify(out)}]})
  })
}
test('모든 예시는 직접 입력 없이 양측 말과 중재를 시작할 수 있다',()=>{
  for(const story of stories){
    const b=withTurns({people:story.people,context:story.context,bill:story.bill},exampleTurns(story))
    assert(b.words.every(Boolean))
    assert(isOriginal(b,story))
    assert(isOriginal(withTurns(b,[...b.turns,bot]),story))
    assert(!isOriginal({...b,context:'새로운 사실'},story))
  }
})
test('처음 직접 쓴 말은 본인의 예시만 교체하고 질문 이후의 답은 맥락을 보존한다',()=>{
  const revised=withTurns(sample,sendTurn(sample.turns,1,' 내가 맥주를 시켰어. '))
  assert.deepEqual(revised.words,[sample.words[0],'내가 맥주를 시켰어.'])
  assert(!isOriginal(revised,s))
  const replied=withTurns(sample,sendTurn([...sample.turns,bot],1,'글쎄'))
  assert.equal(replied.words[1],sample.words[1]+'\n글쎄')
  assert(!replied.words.join('').includes(question.message))
  assert(!isOriginal(replied,s))
})
test('한 명만 말하면 판결을 막고 아직 말하지 않은 사람의 답을 요청한다',async t=>{
  const m=model(t,ready)
  await assert.rejects(call(first,'mediate'),{publicStatus:400})
  assert.equal(m.mock.callCount(),0)
  const out=await call(first)
  assert.equal(out.state,'ask')
  assert.equal(out.speaker,1)
  assert.match(out.message,/바다/)
  assert.deepEqual(out.choices,[])
})
test('사실 확인에는 짧은 답도 진술로 남기고 판결을 제안한 뒤에만 요청으로 처리한다',()=>{
  assert(!verdictRequest('응','ask'))
  assert(verdictRequest('응!','ready'))
  assert(verdictRequest('@공정이 판결해 줘','ask'))
  assert(!verdictRequest('응, 근데 나는 한 잔도 안 마셨어','ready'))
  assert(!verdictRequest('판결에 동의 못 해','ready'))
  assert.equal(sendTurn(sample.turns,0,'잠깐만',true).length,sample.turns.length+1)
})
test('공정이의 실제 질문은 맥락으로 남고 제안된 답변은 선택 전까지 진술이 아니다',async t=>{
  model(t,question)
  const reply=await call(first)
  assert.deepEqual(reply,question)
  t.mock.restoreAll()
  const next=withTurns(custom,sendTurn([...first.turns,bot],reply.speaker,reply.choices[0]))
  model(t,ready,input=>{
    assert.deepEqual(input.대화_시간순,[
      {id:0,별명:'하늘',내용:'어제 한참 기다렸어.'},
      {공정이_이전질문:question.message},{id:1,별명:'바다',내용:'다섯 시'}])
    assert(!JSON.stringify(input).includes('여섯 시'))
  })
  assert.deepEqual(await call(next),ready)
})
test('중단이 필요한 응답은 답변이나 추가 심리를 권하지 않는다',async t=>{
  model(t,{...question,state:'stop',message:'지금은 안전이 먼저야.'})
  assert.deepEqual(await call(first),{state:'stop',message:'지금은 안전이 먼저야.',choices:[],speaker:null})
})
test('발언을 누락하거나 바꾼 요청과 없는 참여자, 너무 긴 대화는 AI에 보내지 않는다',async t=>{
  const m=model(t,ready)
  for(const turns of [[{speaker:2,message:'없는 사람'}],[bot],Array(33).fill(bot),[{speaker:1,message:'다른 내용'}]]){
    await assert.rejects(call({...sample,turns}))
  }
  assert.throws(()=>wordsFor(2,[{speaker:0,message:'테'.repeat(851)}]))
  assert.equal(m.mock.callCount(),0)
})

test('공정이가 지목한 사람의 답이 오면 다시 묻는 단계를 줄이되 빠진 진술이 있으면 기다린다',()=>{
  assert.equal(afterStatement(first,question,1),'hear')
  assert.equal(afterStatement(sample,question,0),'hear')
  assert.equal(afterStatement(sample,question,1),'mediate')
  assert.equal(afterStatement(sample,undefined,0),'hear')
  assert.equal(afterStatement(sample,{state:'ask',speaker:null},1),'mediate')
})
test('2~4명 모두 본인 이름으로 동의해야만 합의하며 의사 변경과 번복을 반영한다',()=>{
  for(const n of [2,3,4]){
    const blank=Array(n).fill(false)
    let seats=voteFor(blank,0)
    assert.equal(seats.agreed,false)
    assert.deepEqual(voteFor(seats.next,0).next,blank)
    for(let i=1;i<n;i++){
      seats=voteFor(seats.next,i)
      assert.equal(seats.agreed,i===n-1)
    }
    assert.deepEqual(blank,Array(n).fill(false))
    assert.throws(()=>voteFor(blank,n))
  }
})
test('실제 진술의 순서를 바꿔도 AI의 정산 기준은 선결제자·발언 순서에 의존하지 않도록 요청한다',async t=>{
  const b=withTurns(sample,[...sample.turns].reverse())
  const mock=model(t,{...s.practice,state:'offer'})
  await call(b,'mediate')
  const options=JSON.parse(mock.mock.calls[0].arguments[1].body)
  assert.match(options.system,/편들지 말고/)
  assert.match(options.system,/먼저 돈을 낸 사람일 뿐/)
  assert.match(options.system,/농담하지 마/)
  const transcript=JSON.parse(options.messages[0].content[0].text).대화_시간순
  assert.equal(transcript[0].내용,sample.turns.at(-1).message)
})

test('연습용 재판의 질문과 답변은 다섯 사례 모두 유효한 인물의 대사이며 AI 기록에 섞이지 않는다',()=>{
  for(const story of stories){
    const {seat,question,line}=story.rehearsal
    assert(story.people[seat])
    assert(question.includes(story.people[seat]))
    assert(line.trim().length>0)
    const turns=JSON.stringify(exampleTurns(story))
    assert(!turns.includes(question)&&!turns.includes(line))
  }
})
