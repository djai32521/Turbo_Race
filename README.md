# 🏁 터보 레이스 (Turbo Race)

> **Google AI Studio · Gemini API**와 **Three.js**로 만든 무료 3D 트랙 레이싱 게임
> 테마 한 줄이면 **Gemini가 AI 라이벌 3명**(이름·팀·주행 성향·실력·무전 대사)을 섭외해 로비에 세우고, 3랩 레이스가 끝나면 **AI 중계진이 해설과 공략 팁**을 줍니다.

**🔗 바로 플레이:** https://djai32521.github.io/Turbo_Race/
**🧪 API 키 없이 데모(미리 생성된 AI 라이벌·해설):** https://djai32521.github.io/Turbo_Race/?demo

![터보 레이스 로비 화면](docs/lobby_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🏎️ 3D 레이싱 | Three.js 스플라인 트랙 3랩, 4대 그리드(플레이어는 맨 뒤 출발), 순위·랩·베스트 랩·속도계·미니맵 HUD |
| 🗺️ 트랙 3종 | 제주 코스트 링(야자수·바다) · 레드 캐니언 러시(헤어핀) · 서울 나이트 스트리트(네온 시가지) |
| ⚡ 터보 | 게이지를 모아 Shift/Space로 부스트, 트랙 위 터보 패드, 부스트 시 FOV·화면 효과 |
| 🤖 AI 라이벌 주행 | 레인 주행 + 곡률 기반 감속 + 앞차 회피 추월 + 몸싸움. 성향(smooth/aggressive/tactical)·실력이 실제 속도·터보 사용에 반영 |
| ✨ AI 라이벌 로비 | 테마 → Gemini 구조화 출력(JSON)으로 라이벌 3명과 상황별 무전 대사(출발·추월·피추월·마지막 랩·승리·패배) 생성 |
| 🎙️ AI 레이스 해설 | 완주 후 순위·랩타임·접촉·터보 사용량을 Gemini가 헤드라인·하이라이트·공략 팁·라이벌 한마디로 정리 |
| 🕹️ 조작 | 키보드(방향키/WASD, Shift/Space 터보, R 재시작) · 모바일 터치 버튼 · 자동 주행 |
| 🔊 사운드 | WebAudio로 합성한 엔진음·카운트다운·부스트·충돌음, 음소거 버튼 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |
| 🔒 개인정보 | 서버 없음. API 키·기록·라이벌은 브라우저 localStorage에만 저장 |

## 사용 방법

1. 키 없이 바로 플레이할 수 있습니다. 로비에서 **레이스 시작**(또는 방향키/Enter)을 누르면 카운트다운 후 출발합니다.
2. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key** → 무료 키를 발급합니다.
3. 오른쪽 위 **API 키** 버튼에 붙여넣고 저장합니다. 모델은 기본값 **`gemini-4-neon`**(빠름) 그대로 두면 되고, `gemini-4-carbon`(최고 성능) · `gemini-helium`(가벼움) · 직접 입력도 고를 수 있습니다.
4. **AI 라이벌 로비**에 테마를 적고 **라이벌 만들기** → 로비에 새 라이벌 3명이 입장합니다.
5. 3랩을 완주하면 **AI 레이스 해설**에 중계 요약과 공략 팁이 나타납니다.

## 핵심 코드 — Gemini가 라이벌을 JSON으로 섭외

```js
const RIVAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    announcer: { type: "STRING" },
    rivals: { type: "ARRAY", items: { type: "OBJECT", properties: {
      name: { type: "STRING" }, team: { type: "STRING" },
      color: { type: "STRING", enum: ["red", "blue", "green", "yellow", "purple", "orange", "cyan", "pink", "white", "black"] },
      style: { type: "STRING", enum: ["smooth", "aggressive", "tactical"] },
      skill: { type: "NUMBER" },                     // 0.86~0.98 → AI 최고 속도·코너 속도에 곱해짐
      taunts: { type: "OBJECT", properties: { start: {}, overtake: {}, overtaken: {}, finalLap: {}, win: {}, lose: {} } }
    } } }
  }
};
// AI 주행: 앞쪽 45샘플의 최대 곡률 k로 코너 속도 계산
let want = Math.min(MAXV * 0.97 * skill * aggr, Math.sqrt((48 * skill) / k));
```

## 로컬 실행

빌드 과정이 없는 순수 HTML/CSS/JS(ES 모듈) 앱입니다. 모듈을 쓰므로 `file://`이 아니라 로컬 서버로 여세요.

```bash
git clone https://github.com/djai32521/Turbo_Race.git
cd Turbo_Race
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD + importmap(three@0.170.0)
game.js      Three.js 엔진: 스플라인 트랙 리본, 테마 배경, 차량 물리, AI 라이벌, 터보, 순위, 카메라, 미니맵, WebAudio 효과음
data.js      트랙 3종 · 기본 라이벌 · 데모용 AI 라이벌/해설
app.js       UI, 로비, 결과, 기록, Gemini 호출(라이벌 생성 · 레이스 해설)
i18n.js      한국어/영어 문구
styles.css   스타일 (반응형, 모바일 터치 버튼)
```

## 시리즈: AI Studio 게임 31선

12. 네온 스네이크 3D
13. **터보 레이스** ← 지금 보는 게임
14. 3D 인형뽑기

## 라이선스

MIT

---

### English

**Turbo Race** — a 3D track racer built with Three.js and Google AI Studio (Gemini API). Type a theme and Gemini casts three AI rivals (name, team, driving style, skill and situational radio lines) as structured JSON; their style and skill really change how they drive. Finish three laps and a Gemini commentary booth writes a headline, highlights and data-based tips. Default model `gemini-4-neon`. Playable without an API key (`?demo` adds pre-generated AI rivals and commentary). Korean by default, English via the top-right toggle.
