/* 터보 레이스 — UI, 로비, 기록, Gemini(라이벌 생성 · 레이스 해설)
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다(BYOK, 키는 localStorage에만). */
import { Race, fmt, COLORS, LAPS } from "./game.js";
import { TRACKS, DEFAULT_RIVALS, PLAYER_COLORS, DEMO_RIVALS, DEMO_THEME, DEMO_COMMENT } from "./data.js";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem("tr." + k)) ?? d; } catch { return d; } };
const state = {
  lang: Q.get("lang") || localStorage.getItem("tr.lang") || "ko",
  key: localStorage.getItem("tr.key") || "",
  model: localStorage.getItem("tr.model") || "gemini-4-neon",
  trackId: LS("track", "coast"), color: LS("color", "red"),
  rivals: LS("rivals", null), announcer: LS("ann", null), aiRivals: LS("aiRivals", false),
  best: LS("best", {}), last: null, comment: null,
};
if (DEMO) { state.rivals = DEMO_RIVALS.rivals; state.announcer = DEMO_RIVALS.announcer; state.aiRivals = true; }
if (!state.rivals) state.rivals = DEFAULT_RIVALS;
const t = (k) => I18N[state.lang][k] ?? k;
const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[state.lang] ?? o.ko ?? o.en ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const track = () => TRACKS.find((x) => x.id === state.trackId) || TRACKS[0];
const save = (k, v) => localStorage.setItem("tr." + k, JSON.stringify(v));
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2600); }

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 1) {
  if (!state.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature } };
  if (schema) Object.assign(body.generationConfig, { responseMimeType: "application/json", responseSchema: schema });
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return schema ? JSON.parse(out) : out;
}

const S = (description) => ({ type: "STRING", description });
const RIVAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    announcer: S("로비 장내 아나운서의 소개 멘트 1~2문장"),
    rivals: { type: "ARRAY", description: "라이벌 정확히 3명", items: { type: "OBJECT", properties: {
      name: S("짧은 레이서 닉네임(영문/한글 12자 이내, 실존 인물·브랜드 금지)"), team: S("가상의 팀 이름"),
      color: { type: "STRING", enum: Object.keys(COLORS) },
      style: { type: "STRING", enum: ["smooth", "aggressive", "tactical"] },
      skill: { type: "NUMBER", description: "0.86~0.98 실력(높을수록 빠름)" },
      intro: S("캐릭터 소개 한 문장"),
      taunts: { type: "OBJECT", description: "레이스 중 무전 대사(각 25자 이내)", properties: {
        start: S("출발 직후"), overtake: S("플레이어를 추월했을 때"), overtaken: S("플레이어에게 추월당했을 때"),
        finalLap: S("마지막 랩 진입"), win: S("우승했을 때"), lose: S("플레이어에게 졌을 때") },
        required: ["start", "overtake", "overtaken", "finalLap", "win", "lose"] },
    }, required: ["name", "team", "color", "style", "skill", "intro", "taunts"] } },
  },
  required: ["announcer", "rivals"],
};
const COMMENT_SCHEMA = {
  type: "OBJECT",
  properties: {
    headline: S("중계 헤드라인 한 줄"), recap: S("레이스 요약 실황 2~3문장"),
    highlights: { type: "ARRAY", items: { type: "STRING" }, description: "결정적 장면 3개" },
    tips: { type: "ARRAY", items: { type: "STRING" }, description: "다음 레이스 공략 팁 3개(구체적 수치 포함)" },
    rivalQuote: { type: "OBJECT", properties: { name: S("라이벌 이름"), quote: S("그 라이벌의 경기 후 한마디") }, required: ["name", "quote"] },
  },
  required: ["headline", "recap", "highlights", "tips", "rivalQuote"],
};

async function generateRivals() {
  const theme = $("#themeIn").value.trim(), out = $("#genOut");
  if (!state.key) {
    if (!DEMO) { toast(t("needKey")); openKey(); return; }
    $("#themeIn").value = L(DEMO_THEME); setRivals(DEMO_RIVALS.rivals, DEMO_RIVALS.announcer, true); out.textContent = "✨ " + L(DEMO_RIVALS.announcer); toast(t("demoGen")); return;
  }
  const btn = $("#genBtn"); btn.disabled = true; out.textContent = t("generating");
  try {
    const r = await gemini(`당신은 아케이드 3D 레이싱 게임의 캐스팅 디렉터입니다. 모든 텍스트는 ${t("lang")}로 쓰세요.
테마: "${theme || "개성 넘치는 스트리트 레이서들"}"
트랙: ${L(track().name)} — ${L(track().desc)}
플레이어 차 색은 ${state.color}이니 라이벌 3명은 서로 다른, 플레이어와도 다른 색을 고르세요.
세 명의 성향(style)은 smooth/aggressive/tactical을 하나씩 쓰고, 실력(skill)은 0.86~0.98 사이로 차이를 두세요(aggressive는 몸싸움·터보 남발, tactical은 후반 터보, smooth는 실수 없는 라인).
대사는 짧고 캐릭터가 살아 있게, 욕설·실존 인물·실존 브랜드 금지.`, RIVAL_SCHEMA);
    const rv = (r.rivals || []).slice(0, 3).map((x) => ({ ...x, skill: Math.max(0.84, Math.min(0.99, +x.skill || 0.9)), color: COLORS[x.color] ? x.color : "white" }));
    if (rv.length < 3) throw new Error("rivals < 3");
    setRivals(rv, r.announcer, true); out.textContent = "✨ " + r.announcer; toast(t("genDone"));
  } catch (e) { out.textContent = `${t("fail")}: ${e.message}`; }
  btn.disabled = false;
}
function setRivals(rv, ann, ai) {
  state.rivals = rv; state.announcer = ann; state.aiRivals = ai;
  if (!DEMO) { save("rivals", rv); save("ann", ann); save("aiRivals", ai); }
  loadRace(); renderLobby();
}

async function commentate(res) {
  state.last = res; renderStats();
  const box = $("#comment"); box.removeAttribute("data-i18n"); $("#commentBtn").hidden = false;
  const me = res.order.find((r) => r.player);
  const view = { name: t("you"), pos: res.pos, track: L(track().name), best: fmt(Math.min(...res.laps)), total: fmt(me.time), top: res.top, hits: res.hits, off: res.offTrack, turbo: res.turbo, overtakes: res.overtakes };
  if (!state.key) { showComment(DEMO_COMMENT[state.lang](view), true); return; }
  box.classList.add("muted"); box.textContent = t("commentating");
  try {
    const c = await gemini(`당신은 3D 아케이드 레이싱 중계진(캐스터+해설)입니다. ${t("lang")}로, 신나는 실황 톤으로 레이스를 정리하세요.
트랙: ${L(track().name)} (${LAPS}랩). 플레이어는 그리드 맨 뒤(4번째)에서 출발했습니다.
라이벌: ${state.rivals.map((r) => `${r.name}(${r.style}, 실력 ${r.skill})`).join(", ")}
결과(JSON): ${JSON.stringify({ finishOrder: res.order.map((r) => ({ pos: r.pos, name: r.player ? "PLAYER" : r.name, timeSec: +r.time.toFixed(2) })), playerLapTimesSec: res.laps.map((x) => +x.toFixed(2)), contacts: res.hits, offTrackSec: res.offTrack, topSpeedKmh: res.top, turboSec: res.turbo, overtakes: res.overtakes, autopilot: res.auto })}
tips는 랩타임·접촉·터보 사용량에 근거해 몇 초 단축 가능한지 수치로 제안하세요. rivalQuote는 위 라이벌 중 한 명의 말투로.`, COMMENT_SCHEMA, 0.9);
    showComment(c, false);
  } catch (e) { box.textContent = `${t("fail")}: ${e.message}`; }
}
function showComment(c, demo) {
  state.comment = { c, demo };
  const box = $("#comment"); box.classList.remove("muted");
  box.innerHTML = `<b class="hl">${demo ? `<span class="tag">${t("demoTag")}</span>` : ""}🎙️ ${esc(c.headline)}</b><p>${esc(c.recap)}</p>
    <ul>${(c.highlights || []).map((h) => `<li>🏁 ${esc(h)}</li>`).join("")}</ul>
    <ul class="tips">${(c.tips || []).map((h) => `<li>🛠️ ${esc(h)}</li>`).join("")}</ul>
    ${c.rivalQuote ? `<blockquote>📻 <b>${esc(c.rivalQuote.name)}</b> “${esc(c.rivalQuote.quote)}”</blockquote>` : ""}`;
  $("#resHead").textContent = c.headline;
}

/* ---------- 렌더링 ---------- */
const roster = () => [{ name: t("you"), team: "Player", color: state.color, style: "player", skill: 1 }, ...state.rivals.map((r) => ({ ...r, color: r.color === state.color ? PLAYER_COLORS.find((c) => c !== state.color && !state.rivals.some((x) => x.color === c)) : r.color }))];
const thumb = (pts) => {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), mx = Math.min(...xs), Mx = Math.max(...xs), mz = Math.min(...zs), Mz = Math.max(...zs);
  const d = pts.map(([x, z], i) => `${i ? "L" : "M"}${(54 - 4 - (x - mx) / (Mx - mx) * 46).toFixed(1)} ${(34 - 4 - (z - mz) / (Mz - mz) * 26).toFixed(1)}`).join("") + "Z";
  return `<svg viewBox="0 0 54 34"><rect width="54" height="34" rx="6" fill="#18181b"/><path d="${d}" fill="none" stroke="#f43f5e" stroke-width="3" stroke-linejoin="round"/></svg>`;
};
function renderTracks() {
  $("#trackList").innerHTML = TRACKS.map((c) => `<li data-id="${c.id}" class="${c.id === state.trackId ? "on" : ""}">${thumb(c.points)}
    <div><b>${esc(L(c.name))}</b><small>${esc(L(c.desc))}</small></div>
    <div class="t">${state.best[c.id] ? "⏱ " + fmt(state.best[c.id]) : `<span class="muted">${t("noBest")}</span>`}</div></li>`).join("");
}
function renderLobby() {
  $("#lobTrack").textContent = L(track().name);
  $("#lobAnn").textContent = state.announcer ? "🎤 " + L(state.announcer) : L(track().desc);
  const ro = roster();
  $("#drivers").innerHTML = ro.map((d, k) => `<div class="drv ${k === 0 ? "me" : ""}" style="--c:${COLORS[d.color]}">
    <div class="grid">P${[4, 1, 2, 3][k]}</div>
    <div class="av">${k === 0 ? "🧑‍✈️" : ["🦅", "🐺", "🦊"][k - 1]}</div>
    <b>${esc(d.name)}${k > 0 && state.aiRivals ? `<span class="tag">${t("aiTag")}</span>` : ""}</b><small>${esc(d.team)}</small>
    ${k === 0 ? `<p class="muted">${esc(t("controls").split(" · ")[0])}</p>` : `<div class="meta"><span class="sty">${t("styles")[d.style] || d.style}</span><span class="sk">${t("skill")} <i style="width:${Math.round((d.skill - 0.8) / 0.2 * 100)}%"></i></span></div><p>${esc(L(d.intro))}</p>`}
  </div>`).join("");
  $("#colorPick").innerHTML = PLAYER_COLORS.map((c) => `<button class="chip ${c === state.color ? "on" : ""}" data-c="${c}" style="background:${COLORS[c]}" aria-label="${c}"></button>`).join("");
}
function renderStats() {
  const s = state.last; if (!s) { $("#stats").innerHTML = ""; return; }
  const me = s.order.find((r) => r.player);
  $("#stats").innerHTML = [[t("position"), `P${s.pos}`], [t("totalTime"), fmt(me.time)], [t("bestLap"), fmt(Math.min(...s.laps))], [t("passes"), s.overtakes]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
}
function renderResults(res) {
  $("#resTable").innerHTML = res.order.map((r) => `<tr class="${r.player ? "me" : ""}"><td>${r.pos}</td><td><i style="background:${COLORS[r.color]}"></i>${esc(r.name)}</td><td>${fmt(r.time)}${r.est ? ` <small>(${t("est")})</small>` : ""}</td></tr>`).join("");
  if (!state.comment) $("#resHead").textContent = `P${res.pos} · ${L(track().name)}`;
}
function render() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어";
  $("#themeIn").placeholder = t("themePh");
  $("#autoBtn").textContent = race.auto ? t("stopAuto") : t("autopilot");
  $("#muteBtn").textContent = race.sfx.muted ? "🔇" : "🔊";
  $("#demoBar").hidden = !DEMO;
  renderTracks(); renderLobby(); renderStats();
  if (state.comment) showComment(state.comment.demo && state.last ? DEMO_COMMENT[state.lang](demoView()) : state.comment.c, state.comment.demo);
  if (race.results) renderResults(race.results);
}
const demoView = () => { const r = state.last, me = r.order.find((x) => x.player); return { name: t("you"), pos: r.pos, track: L(track().name), best: fmt(Math.min(...r.laps)), total: fmt(me.time), top: r.top, hits: r.hits, off: r.offTrack, turbo: r.turbo, overtakes: r.overtakes }; };

/* ---------- 게임 연결 ---------- */
let bannerT, radioT;
const race = new Race($("#game"), {
  t, mini: $("#mini"),
  hud: (h) => {
    $("#hPos").textContent = `${h.pos}/${h.n}`; $("#hLap").textContent = `${h.lap}/${h.laps}`; $("#hTime").textContent = fmt(h.time); $("#hBest").textContent = fmt(h.best);
    $("#hSpeed").textContent = h.speed; $("#hTurbo").style.width = Math.round(h.turbo * 100) + "%"; $("#game").classList.toggle("boost", !!h.boosting);
    $("#board").innerHTML = h.order.map((o, k) => `<li class="${o.player ? "me" : ""}"><b>${k + 1}</b><i style="background:${COLORS[o.color]}"></i>${esc(o.name)}</li>`).join("");
  },
  banner: (text, sub, ms) => { const b = $("#banner"); b.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}`; b.classList.add("on"); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("on"), ms); },
  radio: (d, line) => { const r = $("#radio"); r.style.setProperty("--c", COLORS[d.color]); r.innerHTML = `<span>📻 ${t("radio")} · <b>${esc(d.name)}</b></span>${esc(L(line))}`; r.classList.add("on"); clearTimeout(radioT); radioT = setTimeout(() => r.classList.remove("on"), 3200); },
  shake: () => race.shake(),
  state: (s) => { $("#lobby").hidden = true; $("#results").hidden = true; $("#game").dataset.state = s; },
  finish: (res) => {
    const me = res.order.find((r) => r.player);
    if (!res.auto && (!state.best[state.trackId] || me.time < state.best[state.trackId])) { state.best[state.trackId] = me.time; save("best", state.best); }
    state.comment = null; renderResults(res); $("#results").hidden = false; $("#game").dataset.state = "results"; renderTracks(); commentate(res);
  },
});
function loadRace() { race.load(track(), roster()); $("#lobby").hidden = false; $("#results").hidden = true; $("#game").dataset.state = "lobby"; }
function startRace() { $("#lobby").hidden = true; $("#results").hidden = true; race.start(); }
function toLobby() { loadRace(); renderLobby(); }
function selectTrack(id) { state.trackId = id; save("track", id); toLobby(); renderTracks(); }

/* ---------- 이벤트 ---------- */
function openKey() {
  $("#keyIn").value = state.key;
  const known = MODELS.includes(state.model); $("#modelSel").value = known ? state.model : "custom"; $("#modelIn").hidden = known; $("#modelIn").value = known ? "" : state.model;
  $("#keyDlg").showModal();
}
$("#modelSel").onchange = (e) => { $("#modelIn").hidden = e.target.value !== "custom"; };
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  state.key = $("#keyIn").value.trim();
  const sel = $("#modelSel").value; state.model = sel === "custom" ? ($("#modelIn").value.trim() || "gemini-4-neon") : sel;
  localStorage.setItem("tr.key", state.key); localStorage.setItem("tr.model", state.model); toast(t("saved"));
};
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("tr.lang", state.lang); render(); if (race.state === "lobby") loadRace(); };
$("#muteBtn").onclick = () => { race.sfx.setMuted(!race.sfx.muted); render(); };
$("#startBtn").onclick = (e) => { e.currentTarget.blur(); startRace(); };
$("#againBtn").onclick = (e) => { e.currentTarget.blur(); startRace(); };
$("#lobbyBtn").onclick = toLobby;
$("#restartBtn").onclick = (e) => { e.currentTarget.blur(); startRace(); };
$("#autoBtn").onclick = (e) => { e.currentTarget.blur(); race.setAuto(!race.auto); render(); };
$("#genBtn").onclick = generateRivals;
$("#resetRivals").onclick = () => { setRivals(DEFAULT_RIVALS, null, false); $("#genOut").textContent = ""; };
$("#commentBtn").onclick = () => state.last && commentate(state.last);
$("#trackList").addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) selectTrack(li.dataset.id); });
$("#colorPick").addEventListener("click", (e) => { const c = e.target.dataset.c; if (!c) return; state.color = c; save("color", c); loadRace(); renderLobby(); });
const GAME_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight"];
addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select")) return;
  if (GAME_KEYS.includes(e.code)) {
    e.preventDefault(); race.keys[e.code] = true;
    if (race.auto && e.code !== "Space" && !e.code.startsWith("Shift")) { race.auto = false; render(); }
    if (race.state === "lobby" && e.code.startsWith("Arrow")) startRace();
  }
  if (e.code === "KeyR") startRace();
  if (e.code === "Enter" && race.state === "lobby") startRace();
});
addEventListener("keyup", (e) => { race.keys[e.code] = false; });
addEventListener("blur", () => { race.keys = {}; });
document.querySelectorAll("#touch button").forEach((b) => {
  const k = b.dataset.k;
  const on = (e) => { e.preventDefault(); race.keys[k] = true; if (race.auto && k !== "boost") { race.auto = false; render(); } race.sfx.ensure(); };
  const off = (e) => { e.preventDefault(); race.keys[k] = false; };
  b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointerleave", off); b.addEventListener("pointercancel", off);
});

/* ---------- 시작 ---------- */
if (DEMO) $("#themeIn").value = L(DEMO_THEME);
window.__turbo = { race, state, startRace, toLobby, selectTrack, generateRivals, render }; // 디버그·녹화용
loadRace();
render();
