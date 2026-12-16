// Chat bubbles are the source of truth. Grouped statements remain available
// to the original one-device intake flow, and never carry replaced lines.
export function exampleTurns(story){
  const lines=story.lines||story.words.map((message,speaker)=>({speaker,message}))
  return lines.map(({speaker,message})=>({speaker,message,example:true}))
}

export function wordsFor(count,turns){
  if(turns.length>32)throw Error('메시지는 32개까지 쓸 수 있어요. 기존 말풍선을 수정해 주세요.')
  const grouped=Array.from({length:count},()=>/** @type {string[]} */([]))
  for(const {speaker,message} of turns){
    // The judge can ask questions, but is never a participant or a witness.
    if(speaker===-1)continue
    if(!Number.isInteger(speaker)||!grouped[speaker]||!message.trim())throw Error('보낸 사람과 내용을 확인해 주세요.')
    grouped[speaker].push(message.trim())
  }
  const words=grouped.map(lines=>lines.join('\n'))
  if(words.some(w=>w.length>850))throw Error('한 사람당 850자까지 보낼 수 있어요. 내용을 줄여 주세요.')
  return words
}

export function sendTurn(turns,speaker,text,reviewing=false){
  const message=text.trim()
  if(!message)return turns
  const keep=reviewing||turns.some(t=>t.speaker===-1)
  return [...turns.filter(t=>keep||t.speaker!==speaker||!t.example),{speaker,message,example:false}]
}

export function withTurns(brief,turns){
  return {...brief,turns,words:wordsFor(brief.people.length,turns)}
}

// "응" answers a question until the judge actually asks for a verdict.
// Requesting a proposal never counts as a participant approving it.
export function verdictRequest(line,state){
  const words=line.trim().replace(/^@?공정이(야)?[,\s]*/,'').replace(/[\s.!?~。]+/g,'')
  return /^(이제)?(판결|중재)(해줘|해줘요|받기|내려줘|부탁해|해주세요)?$/.test(words)||
    (state==='ready'&&/^(응+|네+|ㅇㅇ|그래|좋아|해줘|부탁해|정리해줘|진행해줘|좋아요)$/.test(words))
}

export function isOriginal(brief,story){
  if(!brief.turns || brief.turns.some(t=>t.speaker>=0&&!t.example))return false
  return brief.context===story.context &&
    JSON.stringify(brief.people)===JSON.stringify(story.people) &&
    JSON.stringify(brief.bill)===JSON.stringify(story.bill) &&
    JSON.stringify(brief.turns.filter(t=>t.speaker>=0))===JSON.stringify(exampleTurns(story))
}

// A clarifying answer may trigger a proposal. Approval is a separate explicit action.
export function afterStatement(brief,reply,speaker) {
  if(!brief.words.every(Boolean))return 'hear'
  return reply?.state==='ask'&&(reply.speaker==null||reply.speaker===speaker)?'mediate':'hear'
}
export function voteFor(votes,seat) {
  if(!Number.isInteger(seat)||seat<0||seat>=votes.length||votes.length<2)throw Error('참여자를 확인해 주세요.')
  const next=votes.map((v,i)=>i===seat?!v:v)
  return {next,agreed:next.every(Boolean)}
}
