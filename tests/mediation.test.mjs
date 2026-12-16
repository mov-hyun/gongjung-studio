import test from 'node:test'
import assert from 'node:assert/strict'
import {distribution,stories,jeju} from '../src/mediation.mjs'
import {settle} from '../src/math.mjs'
import {exampleTurns,withTurns} from '../src/dialogue.mjs'
delete process.env.BLOB_READ_WRITE_TOKEN
delete process.env.VERCEL
process.env.CODYSSEY_API_KEY='test-only'
const {handle}=await import('../api/service.js')
const brief=withTurns({people:stories[0].people,context:stories[0].context,bill:stories[0].bill},exampleTurns(stories[0]))
const call=(data=brief)=>handle({headers:{},socket:{remoteAddress:'test-live'}},{action:'mediate',...data})
const sample={state:'offer',...stories[0].practice}
function mockAI(t,output){
  return t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://copa.codyssey.kr/v1/messages')
    const {messages}=JSON.parse(options.body)
    const input=JSON.parse(messages[0].content[0].text)
    assert.equal(input.발언.length,2)
    assert.equal(input.발언[1].id,1)
    assert(!JSON.stringify(input).includes(sample.headline))
    return Response.json({content:[{type:'text',text:JSON.stringify(output)}]})
  })
}

test('시연용 세 영수증에서 전후 합계, 개인별 금액과 다음 모임의 담당자가 맞다',()=>{
  const amounts=[
    [[23000,17000],[17000,23000],[29000,20000,29000,20000]],
    [[16000,16000,16000],[18000,18000,12000],[0,4000,4000]],
    [[28000,28000,28000,28000],[22000,30000,30000,30000],[29000,20000,29000,20000]]
  ]
  const shares=(scene,ids)=>distribution(scene.people.length,scene.bill,ids).totals.map(v=>v.share)
  stories.filter(s=>s.bill).forEach((story,i)=>{
    const next=story.again
    assert.deepEqual([shares(story,story.bill.original),shares(story,story.practice.included),shares(next,next.included)],amounts[i])
  })
  assert.deepEqual(distribution(2,brief.bill,[1]).transfers,[{from:0,to:1,amount:17000}])
  assert.deepEqual(distribution(2,brief.bill,[0,1]).totals.map(p=>p.share),[20000,20000])
  for(const ids of [[-1],[0,0],[],[2]])assert.throws(()=>distribution(2,brief.bill,ids))
})

test('제주 여행 건별 송금 10건을 93,000원 3건으로 합산한다',()=>{
  assert.equal(jeju.items.reduce((n,row)=>n+settle(4,[row]).transfers.length,0),10)
  const transfers=settle(4,jeju.items).transfers.sort((a,b)=>a.from-b.from)
  assert.deepEqual(transfers.map(p=>p.amount),[15000,39000,39000])
  assert(transfers.every(t=>t.to===0))
})

test('두 진술과 영수증만 모델에 보내고, AI가 임의로 추가한 금액을 무시한다',async t=>{
  mockAI(t,{...sample,charge:9999999,headline:'맥주값은 사 준 사람 몫'})
  assert.deepEqual(await call(),{...sample,headline:'맥주 6,000원은 민수 몫'})
})

test('결제한 지우와 마신 민수가 다르면 판결 제목, 이유와 분담금에 민수 몫으로 표시한다',async t=>{
  mockAI(t,{...sample,basis:'drink',headline:'술은 사 준 사람 몫',reason:'결제자가 부담해요.',promise:'계산한 사람이 내요.'})
  const bill={...brief.bill,payer:0}
  const result=await call({...brief,bill})
  assert.equal(result.headline,'맥주 6,000원은 민수 몫')
  assert.equal(result.reason,'함께 쓴 34,000원은 각자 17,000원씩 내요. 술을 마신 사람은 민수 님뿐이에요.')
  assert.equal(result.promise,'술값은 마신 사람끼리 나눠요.')
  assert.deepEqual(distribution(2,bill,result.included).totals.map(v=>v.share),[17000,23000])
})

test('함께 내기로 합의한 두 사람을 모두 술을 마신 사람으로 설명하지 않는다',async t=>{
  const promise='맥주값도 둘이 반씩 내요.'
  mockAI(t,{...sample,basis:'agreement',included:[1,0],promise})
  const result=await call({...brief,turns:undefined,words:['나는 안 마셨지만 반씩 내기로 했어.','응, 반씩 내자.']})
  assert.equal(result.headline,'맥주 6,000원은 지우·민수 공동 부담')
  assert.match(result.reason,/약속/)
  assert.doesNotMatch(result.reason,/마신/)
  assert.equal(result.promise,promise)
  assert.deepEqual(distribution(2,brief.bill,result.included).totals.map(v=>v.share),[20000,20000])
})

test('참여자가 없거나 금액과 인덱스가 틀리면 AI에 전송하지 않는다',async t=>{
  const fetch=mockAI(t,sample)
  for(const d of [{words:['하나만']},{words:['하나',' ']},{people:['이름','이름']},
    ...[{charge:50000},{total:0},{original:[0,0]},{original:[]},{original:[2]},{payer:2}].map(values=>({bill:{...brief.bill,...values}}))]){
    await assert.rejects(call({...brief,...d}))
  }
  assert.equal(fetch.mock.callCount(),0)
})

test('모델이 없는 참여자의 비용을 정하면 결과로 넘기지 않는다',async t=>{
  mockAI(t,{...sample,included:[0,2]})
  await assert.rejects(call(),{publicStatus:502})
})
for(const state of ['ask','stop']){
  test(state+' 상태에서는 분담자가 포함된 제안이 나오지 않는다',async t=>{
    mockAI(t,{...sample,state})
    const result=await call()
    assert.equal(result.state,state)
    assert.deepEqual(result.included,[])
  })
}
