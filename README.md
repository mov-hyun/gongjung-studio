[![공정이 · 우리 사이의 작은 재판소. 내 몫은 공정하게, 우리 사이는 다정하게.](docs/cover.png)](https://gongjung-studio.vercel.app/)

<p align="center">
  <a href="https://gongjung-studio.vercel.app/"><strong>공정이 열기</strong></a>　·　
  <a href="https://gongjung-studio.vercel.app/#live/practice">예시로 체험하기</a>　·　
  <a href="https://gongjung-studio.vercel.app/#new">사건 접수하기</a>
</p>

## “같이 나누자”에 맥주값도 포함일까?

안주는 둘이 먹었고, 맥주는 한 사람만 마셨어요. 모임 전에 한 말은 딱 한마디, “오늘도 같이 나누자.” 둘은 같은 말을 어떻게 다르게 이해했을까요?

**공정이**는 정산부터 약속 시간, 역할 분담까지 일상의 작은 다툼을 풀어 주는 AI 중재 서비스예요. 각자의 이야기를 듣고 이유와 함께 해결책을 제안해요. **모두가 동의해야 합의가 확정돼요.**

[![공정이 연습 화면. 지우와 민수의 대화, 맥주값을 조정한 판결안, 두 사람이 동의한 뒤 확정된 송금액 17,000원](docs/settlement.png)](https://gongjung-studio.vercel.app/#live/practice)

> **우리 약속**　술값은 마신 사람끼리 나눠요.

민수가 낸 40,000원 중 안주값 34,000원은 반씩, 맥주값 6,000원은 마신 민수가 부담해요. 지우가 민수에게 보낼 돈은 **17,000원**이에요.

[연습 화면](https://gongjung-studio.vercel.app/#live/practice)에서 두 사람 모두 동의한 뒤 **다음 모임에 이 약속 적용해 보기**를 눌러 보세요. 이번에는 지우와 소라가 술을 마셨어요. 같은 약속을 적용하면 두 사람만 술값을 나눠 내요.

## 어떤 일이 있었나요?

| 사건 접수 | 공정이가 돕는 일 |
| --- | --- |
| [영수증 정산](https://gongjung-studio.vercel.app/#new/money) | “2차에 안 간 사람은 얼마를 내지?” 영수증에서 품목별로 함께한 사람과 비율을 고르면 누가 누구에게 얼마를 보낼지 계산해요. |
| [약속 판결](https://gongjung-studio.vercel.app/#new/time) | “20분 늦는다고 미리 말해 줬으면 좋았을 텐데.” 기다린 사람과 늦은 사람의 이야기를 듣고 다음엔 언제 연락할지 정해요. |
| [역할 분담](https://gongjung-studio.vercel.app/#new/role) | “숙소랑 교통편을 다 예약했는데 설거지도 내가 해?” 준비할 때 맡은 일까지 살펴보고 남은 일을 나눠요. |
| [연애 판결](https://gongjung-studio.vercel.app/#new/love) | “데이트 중에 업무 연락을 받아도 될까?” 각자 무엇이 신경 쓰였는지 확인하고 둘이 지킬 약속을 찾아요. |

## 함께 쓰는 방법

1. **이야기를 들려주세요.** [새 채팅](https://gongjung-studio.vercel.app/#live/chat)에서 한 기기를 돌려 쓰거나 [사건 접수](https://gongjung-studio.vercel.app/#new)에서 친구마다 전용 초대 링크를 보내세요.
2. **공정이의 제안을 확인하세요.** AI가 양쪽 이야기와 근거를 정리해요. 정산할 때는 계산기가 각자 낼 금액과 영수증 합계가 맞는지 확인해요.
3. **각자 동의해 주세요.** 의견이 다르면 다시 이야기해도 돼요. 내용을 고치면 이전 동의가 초기화되고, 바뀐 제안에 다시 동의해야 해요.

<details>
<summary><strong>기록과 공유 범위</strong></summary>

- 새 채팅은 새로고침하면 사라져요. 초대 링크로 참여한 사건은 처음 참여한 브라우저의 **내 판결**에서 개설 후 7일 동안 열 수 있어요.
- 초대 링크는 한 번만 등록할 수 있어요. 각자에게 해당하는 링크만 전달해 주세요.
- AI에 보내는 대화와 영수증에는 참여자들이 공유하기로 한 내용만 담아 주세요. [연습 모드](https://gongjung-studio.vercel.app/#live/practice)에서는 예시 대사로 AI 호출 없이 체험할 수 있어요.
- 모의 송금은 금액과 받는 사람을 확인하는 기능이에요. 실제 송금은 은행이나 송금 앱에서 진행해 주세요.

</details>

<details>
<summary><strong>로컬에서 실행하기</strong></summary>

Node.js 24에서 아래 명령을 실행한 뒤 터미널에 표시된 주소를 열어 주세요.

```sh
npm ci
npm run dev
```

키 없이 연습 모드와 수동 정산을 사용할 수 있어요. 로컬 서버는 기본적으로 사건을 메모리에 보관하므로 서버를 다시 시작하면 기록이 사라져요.

AI 중재와 영수증 인식에는 서버 환경 변수 `CODYSSEY_API_KEY`가 필요해요. 비공개 Vercel Blob을 연결하려면 `BLOB_READ_WRITE_TOKEN`을 설정하세요. 두 값 모두 서버에서만 사용하세요.

```sh
npm run check
npm run build
```

</details>
