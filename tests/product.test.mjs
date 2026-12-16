import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {settle,split} from '../src/math.mjs'
delete process.env.BLOB_READ_WRITE_TOKEN
delete process.env.VERCEL
process.env.CODYSSEY_API_KEY='test-only'
const {handle}=await import('../api/service.js')
const {allocation}=await import('../server/ai.mjs')
const req={headers:{},socket:{remoteAddress:'localhost'}}
const call=(action,data)=>handle(req,{action,...data})
const base={title:'약속',people:['하늘','별'],words:['10분을 기다렸어요',''],kind:'time',items:[],together:false}
const bills=[{label:'식사',payer:0,weights:[1,1],amount:34000},{label:'맥주',payer:0,weights:[0,1],amount:6000}]
test('AI 설명에 비음주자의 제외 내역과 실제 부담액을 명시한다',()=>{
  const [driver,other]=allocation({...base,items:bills})
  assert.deepEqual(driver.이미_제외된_항목,['맥주'])
  assert.deepEqual(driver.현재_내는_항목,[{항목:'식사',확정된몫:17000}])
  assert.deepEqual(other.이미_제외된_항목,[])
  assert.equal(other.현재_내는_항목[1].확정된몫,6000)
})
test('식비와 비음주자를 구분하고 먼저 결제한 금액을 상계한다',()=>{
  const result=settle(2,bills)
  assert.deepEqual(result.totals,[{paid:40000,share:17000},{paid:0,share:23000}])
  assert.deepEqual(result.transfers,[{from:1,to:0,amount:23000}])
  assert.deepEqual(split(10000,[1,1,1]),[3334,3333,3333])
  assert.deepEqual(split(10000,[1,3,0]),[2500,7500,0])
})
test('각기 다른 인원, 가중치, 결제자에 대해 500개 정산의 합계와 송금액을 검산한다',()=>{
  for(let j=1;j<=500;j++){
    const n=2+j%11
    const items=Array.from({length:j%25+1},(_,i)=>({amount:(j*427831+i*33)%99999999+1,payer:(i+j)%n,weights:Array.from({length:n},(_,m)=>((m*11+i*j)%100))}))
    const {total,totals,transfers}=settle(n,items)
    assert.equal(total,totals.reduce((s,p)=>s+p.share,0))
    const net=totals.map(p=>p.paid-p.share)
    for(const {from,to,amount} of transfers){net[from]+=amount;net[to]-=amount}
    assert(net.every(n=>n===0))
  }
})
test('한 번 쓴 링크는 다시 사용할 수 없고, 친구는 다른 사람으로 발언하거나 삭제할 수 없다',async()=>{
  const {key,room}=await call('create',base)
  const access={id:room.id,key:room.invites[1]}
  assert.equal((await call('peek',access)).name,'별')
  await assert.rejects(call('read',access),{publicStatus:403})
  const next='a'.repeat(24)
  const guest={id:room.id,key:next}
  const joined=await call('join',{...access,next})
  assert(!joined.invites&&!joined.seats)
  assert.deepEqual(joined.words,['',''])
  assert.deepEqual((await call('read',guest)).words,['',''])
  assert.deepEqual((await call('read',{id:room.id,key})).words,base.words)
  await assert.rejects(call('join',{...access,next}),{publicStatus:403})
  const spoken=await call('say',{...guest,word:'길이 막혔어요.',actor:0,version:1})
  assert.deepEqual(spoken.words,[base.words[0],'길이 막혔어요.'])
  await assert.rejects(call('delete',{...guest,version:2}),{publicStatus:403})
  await assert.rejects(call('agree',{...guest,agree:true,version:2}),{publicStatus:400})
  await call('delete',{id:room.id,key})
  await assert.rejects(call('read',guest),{publicStatus:404})
})
test('동시 편집 충돌, 동의 초기화, 전원 동의 잠금',async()=>{
  const {room,key}=await call('create',{...base,kind:'money',items:bills,together:true})
  const session={id:room.id,key}
  const accepted=await call('agree',{...session,agree:true,version:1})
  assert.deepEqual(accepted.approvals,[true,false])
  await assert.rejects(call('agree',{...session,version:1,actor:0,agree:false}),{publicStatus:409})
  const revised=await call('amend',{...session,items:bills.slice(0,1),version:2})
  assert.deepEqual(revised.approvals,[false,false])
  await assert.rejects(call('agree',{...session,version:2,actor:1,agree:true}),{publicStatus:409})
  await Promise.all([0,1].map(actor=>call('agree',{...session,version:3,actor,agree:true})))
  const after=await call('read',session)
  assert.deepEqual(after.approvals,[true,true])
  await assert.rejects(call('amend',{...session,items:bills,version:5}),{publicStatus:409})
})
test('Anthropic 메시지의 형식, 승인 전 양측 입력, 판결 수신과 수정 시 무효화',async t=>{
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(url,'https://copa.codyssey.kr/v1/messages')
    assert.equal(init.headers['anthropic-version'],'2023-06-01')
    assert.equal(init.headers['x-api-key'],'test-only')
    const body=JSON.parse(init.body)
    assert.equal(body.model,'claude-sonnet-4')
    assert(body.max_tokens>0)
    return Response.json({content:[{type:'text',text:JSON.stringify({headline:'다음에는 먼저 출발해요',reason:'기다렸어요',next:'먼저 알려요'})}]})
  })
  const {room,key}=await call('create',{...base,together:true})
  const session={id:room.id,key}
  await assert.rejects(call('judge',{...session,version:1}),{publicStatus:400})
  await call('say',{...session,actor:1,version:1,word:'늦었어요'})
  const judged=await call('judge',{...session,version:2})
  assert.equal(judged.verdict.next,'먼저 알려요')
  assert.equal((await call('say',{...session,version:3,word:'그렇네요'})).verdict,null)
})
test('광장 투표는 중복 합산 없이 바꿀 수 있다',async()=>{
  const visitor=randomUUID()
  const submit=async option=>(await call('vote',{visitor,poll:'beer',option}))[0].counts
  assert.deepEqual(await submit(1),[0,1])
  assert.deepEqual(await submit(1),[0,1])
  assert.deepEqual(await submit(0),[1,0])
})
test('허위 결제자, 음수 금액, 중복된 별명을 거부한다',async()=>{
  for(const bad of [{payer:3},{amount:-1},{weights:[0,0]},{weights:[1,1,1]}]){
    await assert.rejects(call('create',{...base,kind:'money',items:[{...bills[0],...bad}]}))
  }
  await assert.rejects(call('create',{...base,people:['하늘',' 하늘']}))
})
