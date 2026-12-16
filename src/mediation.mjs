import {settle} from './math.mjs'

// IDs here are positions in the current group. Only the rule, never the old IDs,
// can be carried over to a different receipt.
export function distribution(count, bill, included) {
  const weights=Array.from({length:count},(_,i)=>Number(included.includes(i)))
  if (!included.length || weights.reduce((s,v)=>s+v,0)!==included.length)
    throw Error('항목을 나눌 사람을 확인해 주세요.')
  if (!Number.isSafeInteger(bill.total) || !Number.isSafeInteger(bill.charge) ||
      bill.total<bill.charge || bill.charge<=0 || bill.payer<0 || bill.payer>=count)
    throw Error('영수증 금액과 결제자를 확인해 주세요.')
  const rows=[{amount:bill.charge,weights,payer:bill.payer}]
  if(bill.total>bill.charge)rows.unshift({amount:bill.total-bill.charge,weights:Array(count).fill(1),payer:bill.payer})
  const result=settle(count,rows)
  if(result.total!==result.totals.reduce((t,r)=>t+r.share,0))throw Error('개인별 합산 금액이 맞지 않아요.')
  return result
}

// Each prepared example has a clearly labelled, local rehearsal script.
// Only the input fields are sent to the model, never the script.
const drinks={
  people:['지우','민수','소라','윤호'], rule:'술값은 마신 사람끼리 나눠요.',
  bill:{total:98000,label:'술값',charge:18000,payer:0,original:[0,1,2,3]},included:[0,2],
  detail:'이번에는 지우와 소라만 술을 마셨어요. 음식값 80,000원은 네 명이 함께 나눠요.'
}
export const stories=[
  {
    rehearsal:{seat:0,question:'지우야, “같이 나누자”는 말에 맥주값도 들어간다고 들었어?',line:'안주는 반반! 술값까지 나누자는 말은 없었어.'},
    id:'beer',name:'맥주값 6천 원',opening:'오늘의 증인은 영수증 한 장! ‘같이 나누자’에 맥주도 포함될까?', title:'안주는 둘이, 맥주는 혼자. 계산은 반반?',
    people:['지우','민수'],lines:[
      {speaker:1,message:'어제 정산 올렸어. 한번 봐 줄래?'},
      {speaker:0,message:'나 안주만 먹었는데 왜 맥주값 6천 원이 다 내 몫이야?'},
      {speaker:1,message:'어? 맥주는 나만 마셨는데 잘못 올렸네. 근데 술값도 반반 하기로 한 거 아냐?'}
    ],context:'모임 전에 둘이 한 말은 “오늘도 같이 나누자”였어요.',
    bill:{total:40000,label:'맥주',charge:6000,payer:1,original:[0]},
    practice:{headline:'안주는 반반, 맥주는 민수 몫으로!', common:'둘이 안주를 나눠 먹고 맥주는 민수만 마셨어요.',
      reason:'둘 다 먹은 안주는 반씩 나눠요. 술값도 나누겠다는 약속은 없었으니 맥주를 마신 민수가 부담해요.',
      promise:drinks.rule,included:[1]},again:drinks
  },
  {
    rehearsal:{seat:1,question:'민수야, 늦으면 감자튀김값도 낸다는 약속이 있었어?',line:'아니, 그냥 내가 셋이 나눌 거라고 생각했어.'},
    id:'fries',name:'사라진 감자튀김',opening:'감자튀김은 사라졌지만 영수증은 남았네. 먼저 누가 언제 왔는지부터 볼게.', title:'늦은 친구도 감자튀김값을 내야 할까?',
    people:['지우','민수','수민'],words:[
      '배고파도 수민이 기다리느라 메인 메뉴는 안 시켰어. 감자튀김은 민수랑 둘이 먹었어.',
      '기다리면서 먹었으니 사이드 하나쯤은 셋이 내는 줄 알았어.',
      '20분 늦은 건 미안해. 근데 도착했을 땐 감자튀김이 한 입도 안 남아 있었어.'
    ],context:'메인 요리는 셋이 먹었어요. 기다리는 동안 시킨 음식값을 늦은 사람이 내기로 정한 적은 없어요.',
    bill:{total:48000,label:'감자튀김',charge:12000,payer:0,original:[0,1,2]},
    practice:{headline:'지각은 인정, 감자튀김값은 별건!', common:'수민이 오기 전에 지우와 민수가 감자튀김을 다 먹었어요.',
      reason:'늦어서 미안한 마음은 사과로 전해요. 별도로 정한 약속이 없으니 감자튀김은 먹은 두 사람이 나눠요.',
      promise:'합류 전에 먹은 메뉴는 먼저 먹은 사람끼리 나눠요.',included:[0,1]},
    again:{people:['지우','민수','수민'],rule:'합류 전에 먹은 메뉴는 먼저 먹은 사람끼리 나눠요.',
      bill:{total:8000,label:'만두',charge:8000,payer:1,original:[0,1,2]},included:[1,2],
      detail:'이번엔 지우가 늦게 왔어요. 민수와 수민이 먼저 만두를 나눠 먹었어요.'}
  },
  {
    rehearsal:{seat:0,question:'수민아, 몇 분을 기다렸는지보다 더 아쉬운 게 있어?',line:'조금 늦어도 돼. 언제 올지만 알려 줬으면 좋겠어.'},
    id:'time',name:'6시쯤의 기준',opening:'오늘은 ‘쯤’을 증인석에 불렀어. 두 사람 시계에선 몇 시였는지 들어볼게.',title:'6시쯤 보자고 했는데, 6시 12분이면 지각일까?',
    people:['수민','하준'],words:[
      '난 6시까지 오는 줄 알고 기다렸어. 늦을 것 같으면 연락 한 번만 해 줬으면 좋겠어.',
      '6시쯤이라고 해서 조금 지나도 괜찮은 줄 알았어. 6시 12분에 도착했어.'
    ],context:'둘이 주고받은 말은 “6시쯤 보자”였어요. 몇 분까지 괜찮을지는 정하지 않았어요.',
    practice:{headline:'두 사람의 ‘쯤’이 달랐어요', common:'6시쯤 보기로 했고 하준은 6시 12분에 왔어요.',
      reason:'늦었다고 단정하기는 어려워요. 기다리는 사람은 언제 오는지 알면 마음이 놓일 거예요.',
      promise:'다음에는 도착 시각을 정하고, 늦어질 것 같으면 바로 연락해요.',included:[]}
  },
  {
    rehearsal:{seat:0,question:'윤호야, 소라가 요리한 뒤에 뒷정리를 나눠 맡는 건 어때?',line:'좋아. 그럼 그릇은 내가 씻을게.'},
    id:'role',name:'여행 뒷정리',opening:'접시는 잠깐 내려놔도 돼. 각자 맡았던 일부터 차례대로 들어볼게.',title:'숙소를 예약한 친구도 설거지를 해야 할까?',
    people:['윤호','소라'],words:[
      '이번 여행은 숙소랑 기차표를 내가 다 예약했어. 오늘 저녁에는 조금 쉬고 싶어.',
      '근데 난 장도 보고 요리도 했어. 설거지까지 나 혼자 하기는 힘들어.'
    ],context:'둘이 여행 중이고 저녁 식사를 마쳤어요. 설거지 담당은 아직 정하지 않았어요.',
    practice:{headline:'저녁 정리는 둘이 나눠서 해요',common:'윤호는 예약을, 소라는 장보기와 요리를 맡았어요.',
      reason:'준비도 요리도 시간이 드는 일이에요. 저녁은 윤호가 그릇을 씻고 소라는 남은 음식을 정리하면 함께 쉴 수 있어요.',
      promise:'다음에는 요리를 시작하기 전에 뒷정리 역할까지 정해요.',included:[]}
  },
  {
    rehearsal:{seat:1,question:'민수야, 운전하는 친구도 술값을 내기로 따로 정했어?',line:'아니, 오늘은 우리 셋이서만 마셨어.'},
    id:'dinner',name:'네 친구의 저녁',opening:'영수증이 꽤 길네. 오늘은 술값 한 줄만 증인석에 모실게.',title:'오늘 운전하는 친구도 술값을 내야 할까?',
    people:['지우','민수','서연','현우'],words:[
      '난 운전하느라 술은 안 마셨어. 음식값은 당연히 같이 낼게.',
      '평소대로 넷이 나누는 줄 알았어. 맥주는 나도 마셨어.',
      '나도 마셨어. 오늘 운전한 지우는 빼 주면 좋겠어.',
      '우리 셋만 마셨으니까 술값은 셋이 나눠도 좋아.'
    ],context:'삼겹살 72,000원과 냉면 16,000원은 넷이 함께 먹었어요. 오늘 술값 기준은 따로 정하지 않았어요.',
    bill:{total:112000,label:'술값',charge:24000,payer:1,original:[0,1,2,3]},
    practice:{headline:'같이 먹은 음식만 넷이 나눠요', common:'음식은 넷이, 술은 지우를 빼고 셋이 나눴어요.',
      reason:'평소에 똑같이 나눴어도 오늘은 지우가 운전했어요. 술값을 따로 떼어 마신 세 사람이 나눠요.',
      promise:drinks.rule,included:[1,2,3]},again:drinks
  }
]

export const jeju={
  title:'제주 2박 3일',people:['지우','민수','소라','윤호'],
  items:[
    {label:'숙소',amount:100000,payer:0,weights:[1,1,1,1]},
    {label:'저녁 식사',amount:36000,payer:0,weights:[1,1,1,1]},
    {label:'이동 비용',amount:20000,payer:1,weights:[1,1,1,1]},
    {label:'두 사람의 커피',amount:8000,payer:1,weights:[1,1,0,0]}
  ]
}
