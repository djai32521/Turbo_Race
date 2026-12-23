/* 터보 레이스 — 내장 트랙 · 기본 라이벌 · ?demo용 미리 생성된 Gemini 결과 */
export const TRACKS = [
  { id: "coast", theme: "coast", name: { ko: "제주 코스트 링", en: "Jeju Coast Ring" }, desc: { ko: "야자수와 바다를 따라 도는 고속 링. 초보자 추천", en: "A fast ring along palms and sea. Great for beginners" },
    points: [[0, -110], [90, -115], [150, -80], [160, -10], [120, 40], [140, 100], [90, 140], [20, 120], [-30, 70], [-90, 110], [-150, 80], [-160, 0], [-120, -70], [-70, -105]] },
  { id: "canyon", theme: "canyon", name: { ko: "레드 캐니언 러시", en: "Red Canyon Rush" }, desc: { ko: "붉은 협곡의 헤어핀 두 개. 브레이크 타이밍이 승부", en: "Two hairpins in a red canyon. Braking decides it" },
    points: [[0, -120], [110, -130], [170, -90], [150, -30], [70, -20], [60, 30], [150, 50], [170, 120], [90, 150], [-10, 110], [-60, 140], [-150, 120], [-170, 40], [-110, 0], [-160, -60], [-110, -120]] },
  { id: "night", theme: "night", name: { ko: "서울 나이트 스트리트", en: "Seoul Night Street" }, desc: { ko: "네온 빌딩 사이 직각 코너 시가지 서킷", en: "A neon street circuit of right-angle corners" },
    points: [[-140, -100], [0, -105], [140, -100], [150, -20], [60, -10], [50, 60], [140, 70], [140, 130], [0, 135], [-60, 120], [-70, 40], [-140, 30]] },
];

export const PLAYER_COLORS = ["red", "blue", "yellow", "green", "purple", "orange", "cyan", "pink"];

const T = (ko, en) => ({ ko, en });
export const DEFAULT_RIVALS = [
  { name: "Vega", team: "Comet Works", color: "blue", style: "smooth", skill: 0.93,
    intro: T("깔끔한 라인의 교과서. 실수가 거의 없다.", "Textbook lines, almost no mistakes."),
    taunts: { start: T("라인만 지키면 이긴다.", "Hold the line, take the win."), overtake: T("실례, 지나갈게!", "Excuse me, coming through!"), overtaken: T("좋은 추월이네. 하지만 아직이야.", "Nice pass. Not over yet."), finalLap: T("마지막 랩, 집중!", "Final lap. Focus."), win: T("완벽한 레이스였어.", "A clean race."), lose: T("다음엔 내 차례야.", "Next one is mine.") } },
  { name: "Rook", team: "Iron Badger", color: "green", style: "aggressive", skill: 0.95,
    intro: T("코너 안쪽을 절대 양보하지 않는 싸움꾼.", "A brawler who never gives up the inside."),
    taunts: { start: T("비켜, 내가 간다!", "Out of my way!"), overtake: T("느려! 너무 느려!", "Too slow!"), overtaken: T("어딜! 바로 따라간다!", "Hey! I'm right behind you!"), finalLap: T("터보 전부 쏟아붓는다!", "Dumping all my turbo!"), win: T("역시 내가 최고지!", "Told you I'm the best!"), lose: T("…이번 판은 봐준 거야.", "…I went easy on you.") } },
  { name: "Mika", team: "Paper Kite", color: "pink", style: "tactical", skill: 0.91,
    intro: T("후반에 터보를 아껴 두는 전략가.", "A strategist who saves turbo for the end."),
    taunts: { start: T("초반은 양보할게.", "You can have the start."), overtake: T("계산대로야.", "Right on schedule."), overtaken: T("흥미로운 선택이네.", "Interesting choice."), finalLap: T("이제 아껴 둔 터보를 쓸 시간.", "Time to spend the saved turbo."), win: T("데이터는 거짓말을 안 해.", "Data never lies."), lose: T("변수를 하나 놓쳤네.", "Missed a variable.") } },
];

// ?demo: "80년대 부산 항구 야간 레이서 크루" 테마로 Gemini가 만든 라이벌 예시
export const DEMO_THEME = T("80년대 부산 항구의 야간 스트리트 레이서 크루", "An 80s night street-racing crew from Busan harbor");
export const DEMO_RIVALS = {
  announcer: T("오늘 밤 항구의 전설들이 모였습니다! 바닷바람보다 빠른 자가 왕관을 씁니다!", "Tonight the harbor legends gather! Whoever outruns the sea breeze takes the crown!"),
  rivals: [
    { name: "Gull", team: "Pier 7 Night Shift", color: "white", style: "smooth", skill: 0.94,
      intro: T("새벽 부두 화물차 사이를 누비던 전 퀵배송 기사. 라인이 부드럽다.", "An ex-courier who weaved between dawn dock trucks. Silky lines."),
      taunts: { start: T("갈매기는 바람을 타지, 거스르지 않아.", "Gulls ride the wind, they don't fight it."), overtake: T("부두 끝까지 내 뒤만 봐.", "Enjoy my tail lights to the pier."), overtaken: T("파도는 다시 밀려와.", "The tide always comes back."), finalLap: T("등대가 보인다, 마지막이다.", "I see the lighthouse. Last lap."), win: T("오늘 밤 항구는 내 거야.", "The harbor is mine tonight."), lose: T("다음 물때엔 안 질 거야.", "Next tide, I win.") } },
  { name: "Anchor", team: "Rust Crane Club", color: "orange", style: "aggressive", skill: 0.96,
      intro: T("크레인 기사 출신의 힘 대결 마니아. 몸싸움을 즐긴다.", "A former crane operator who loves shoulder-to-shoulder fights."),
      taunts: { start: T("닻 내려! 아무도 못 지나가!", "Drop anchor! Nobody passes!"), overtake: T("항구에선 무거운 놈이 이긴다!", "Heavy wins at the harbor!"), overtaken: T("감히 내 앞을?!", "You dare pass me?!"), finalLap: T("엔진 터져도 간다!", "Even if the engine blows!"), win: T("쇳덩이의 승리다!", "Victory of iron!"), lose: T("체인이 끊어졌을 뿐이야…", "The chain just snapped…") } },
    { name: "Neon Jae", team: "Arcade 1987", color: "purple", style: "tactical", skill: 0.92,
      intro: T("오락실 레이싱 게임 최고 점수 보유자. 터보를 계산해서 쓴다.", "Holds the high score on every arcade racer. Spends turbo by the numbers."),
      taunts: { start: T("동전 넣었다. 게임 시작.", "Coin inserted. Game start."), overtake: T("하이스코어 갱신!", "New high score!"), overtaken: T("컨티뉴? 당연하지.", "Continue? Of course."), finalLap: T("보너스 스테이지 입장.", "Entering the bonus stage."), win: T("이니셜 입력 중… J-A-E.", "Entering initials… J-A-E."), lose: T("게임 오버…는 아직 아니야.", "Game over… not yet.") } },
  ],
};

export const DEMO_COMMENT = {
  ko: (v) => ({
    headline: `${v.pos === 1 ? "항구의 새 왕관!" : `P${v.pos} — 끝까지 이어진 접전`} ${v.track}의 밤이 뜨거웠습니다`,
    recap: `${v.name} 선수, 그리드 맨 뒤에서 출발해 ${v.overtakes}번의 추월로 최종 ${v.pos}위! 베스트 랩 ${v.best}, 최고 속도 ${v.top}km/h를 찍었습니다. 벽과 차량 접촉은 ${v.hits}회, 코스 이탈 ${v.off}초 — 터보는 총 ${v.turbo}초 사용했습니다.`,
    highlights: ["첫 랩 직선에서 터보 패드를 밟고 단숨에 두 대 추월", "마지막 랩, Anchor와의 몸싸움에서 안쪽 라인 사수", `총 기록 ${v.total}로 체커기`],
    tips: ["헤어핀 진입 전 0.3초 일찍 브레이크 → 탈출 속도가 더 빨라집니다(약 0.4초 단축)", "터보는 코너 탈출 직후 직선에서 — 패드와 겹치지 않게 아껴 쓰세요", "앞차 바로 뒤에 붙지 말고 한 차선 옆에서 추월 각을 잡으세요"],
    rivalQuote: { name: "Anchor", quote: "다음엔 크레인으로 길을 막아 버릴 거야!" },
  }),
  en: (v) => ({
    headline: `${v.pos === 1 ? "A new harbor king!" : `P${v.pos} — a fight to the flag`} on a hot night at ${v.track}`,
    recap: `${v.name} started dead last on the grid and made ${v.overtakes} passes to finish P${v.pos}! Best lap ${v.best}, top speed ${v.top} km/h. ${v.hits} contacts, ${v.off}s off track, and ${v.turbo}s of turbo used.`,
    highlights: ["Hit the boost pad on lap one and blew past two cars", "Held the inside line against Anchor on the final lap", `Took the flag with a total of ${v.total}`],
    tips: ["Brake 0.3s earlier into hairpins for a faster exit (~0.4s gain)", "Fire turbo right after corner exits, not on top of boost pads", "Don't sit right behind a car — line up one lane over to pass"],
    rivalQuote: { name: "Anchor", quote: "Next time I'm blocking the road with a crane!" },
  }),
};
