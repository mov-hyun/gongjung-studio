import test from 'node:test'
import assert from 'node:assert/strict'
import {newId} from '../src/visitor.mjs'
test('브라우저가 randomUUID를 제공하지 않아도 광장 투표용 UUID가 만들어진다',()=>{
  const source={getRandomValues:a=>crypto.getRandomValues(a)}
  const one=newId(source)
  assert.match(one,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  assert.notEqual(one,newId(source))
})
test('기존 브라우저의 UUID 함수를 우선 사용한다',()=>{
  assert.equal(newId({randomUUID:()=>'native'}),'native')
})
