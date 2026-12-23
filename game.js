/* 터보 레이스 — Three.js 레이싱 엔진
 * 트랙(스플라인 리본) · 테마 배경 · 플레이어 차량 물리 · AI 라이벌(레인 주행 + 추월) · 터보 · 순위 · 카메라 · 미니맵 */
import * as THREE from "three";

export const LAPS = 3;
export const ROAD_W = 16;
const N = 1200, HALF = ROAD_W / 2, WALL = HALF + 3.2;
const MAXV = 60, TURBO_V = 80, OFF_V = 30, KMH = 4.2;
export const COLORS = { red: "#ef4444", blue: "#3b82f6", green: "#22c55e", yellow: "#facc15", purple: "#a855f7", orange: "#f97316", cyan: "#06b6d4", pink: "#ec4899", white: "#e5e7eb", black: "#3f3f46" };
export const fmt = (t) => { if (t == null || !isFinite(t)) return "—"; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, "0")}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/* ---------- 절차적 텍스처 ---------- */
function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const roadTex = (dark) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = dark ? "#1c1c24" : "#3a3a40"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.fillStyle = dark ? "#e879f9" : "#f5f5f4"; g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h);
  g.fillStyle = dark ? "#22d3ee" : "#fde047"; g.fillRect(w / 2 - 3, 0, 6, h * 0.45);
});
const curbTex = () => canvasTex(16, 64, (g, w, h) => { g.fillStyle = "#dc2626"; g.fillRect(0, 0, w, h); g.fillStyle = "#fafafa"; g.fillRect(0, 0, w, h / 2); });
const checkerTex = () => canvasTex(256, 32, (g, w, h) => { const s = 16; for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) { g.fillStyle = (x + y) % 2 ? "#111" : "#fff"; g.fillRect(x * s, y * s, s, s); } }, false);
const bannerTex = (text, bg) => canvasTex(1024, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "italic 900 84px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4); }, false);
const padTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = "rgba(250,204,21,.25)"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fde047"; g.lineWidth = 14; g.lineCap = "round";
  for (const y of [30, 70, 110]) { g.beginPath(); g.moveTo(20, y); g.lineTo(64, y - 26); g.lineTo(108, y); g.stroke(); }
}, false);
const windowTex = () => canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = "#0b1020"; g.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 10) { const r = Math.random(); g.fillStyle = r < 0.45 ? ["#fde68a", "#67e8f9", "#f0abfc"][Math.floor(Math.random() * 3)] : "#151a2e"; g.fillRect(x, y, 6, 6); }
});
const labelTex = (text, color) => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = "rgba(10,10,20,.72)"; g.beginPath(); g.roundRect(4, 6, w - 8, h - 12, 18); g.fill();
  g.fillStyle = color; g.fillRect(16, 18, 10, 28); g.fillStyle = "#fff"; g.font = "800 30px system-ui,sans-serif"; g.textBaseline = "middle"; g.fillText(text.slice(0, 12), 36, h / 2 + 1);
}, false);

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

/* ---------- 테마 ---------- */
export const THEMES = {
  coast: { sky: "#8fd3ff", fog: "#bfe6ff", ground: "#e9d8a6", far: "#1d8fd1", wall: "#f8fafc", light: 2.6, scenery: "palm", fogNear: 160, fogFar: 520 },
  canyon: { sky: "#f6b26b", fog: "#f3c48d", ground: "#c2693a", far: "#9a4a25", wall: "#7c2d12", light: 2.8, scenery: "rock", fogNear: 150, fogFar: 480 },
  night: { sky: "#0b0820", fog: "#140c30", ground: "#111827", far: "#0b0820", wall: "#3b0764", light: 0.9, scenery: "city", dark: true, fogNear: 120, fogFar: 430 },
};

/* ---------- 트랙 ---------- */
class Track {
  constructor(points) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
    const pts = curve.getSpacedPoints(N);
    this.P = []; this.T = []; this.Nn = []; this.K = [];
    for (let i = 0; i < N; i++) this.P.push(pts[i].clone());
    for (let i = 0; i < N; i++) {
      const t = this.P[(i + 1) % N].clone().sub(this.P[(i - 1 + N) % N]).normalize();
      this.T.push(t); this.Nn.push(new THREE.Vector3(t.z, 0, -t.x));
    }
    let L = 0; for (let i = 0; i < N; i++) L += this.P[i].distanceTo(this.P[(i + 1) % N]);
    this.L = L; this.ds = L / N;
    for (let i = 0; i < N; i++) {
      const a = this.T[(i - 2 + N) % N], b = this.T[(i + 2) % N];
      this.K.push(Math.acos(clamp(a.dot(b), -1, 1)) / (4 * this.ds));
    }
    // 앞쪽 최대 곡률(AI 감속용)
    this.KA = this.K.map((_, i) => { let m = 0; for (let j = 0; j < 45; j++) m = Math.max(m, this.K[(i + j) % N]); return m; });
  }
  idx(s) { return ((Math.floor(s / this.ds) % N) + N) % N; }
  at(s, lat, out = new THREE.Vector3()) {
    const f = s / this.ds, i0 = ((Math.floor(f) % N) + N) % N, i1 = (i0 + 1) % N, u = f - Math.floor(f);
    out.lerpVectors(this.P[i0], this.P[i1], u);
    const n = this.Nn[i0]; out.x += n.x * lat; out.z += n.z * lat; return out;
  }
  heading(s) { const t = this.T[this.idx(s)]; return Math.atan2(t.x, t.z); }
  nearest(p, hint = -1) {
    let best = 1e18, bi = 0;
    const scan = (i) => { const q = this.P[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best) { best = d; bi = i; } };
    if (hint >= 0) for (let k = -50; k <= 50; k++) scan((hint + k + N) % N);
    if (hint < 0 || best > (WALL * 3) ** 2) for (let i = 0; i < N; i++) scan(i);
    const q = this.P[bi], n = this.Nn[bi];
    return { i: bi, lat: (p.x - q.x) * n.x + (p.z - q.z) * n.z, d: Math.sqrt(best) };
  }
}

function ribbon(track, off0, off1, y, vScale, uRep = 1) {
  const pos = [], uv = [], idx = [];
  let s = 0;
  for (let i = 0; i <= N; i++) {
    const k = i % N, p = track.P[k], n = track.Nn[k];
    pos.push(p.x + n.x * off0, y, p.z + n.z * off0, p.x + n.x * off1, y, p.z + n.z * off1);
    uv.push(0, s / vScale, uRep, s / vScale);
    if (i < N) { idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); s += track.ds; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function wallGeo(track, off, h) {
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const k = i % N, p = track.P[k], n = track.Nn[k]; pos.push(p.x + n.x * off, 0, p.z + n.z * off, p.x + n.x * off, h, p.z + n.z * off); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- 차량 ---------- */
function buildCar(color) {
  const g = new THREE.Group(), body = mat(color, { roughness: 0.3, metalness: 0.35 }), dark = mat("#111827", { roughness: 0.15, metalness: 0.5 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.BoxGeometry(2.3, 0.55, 4.6), body, 0, 0.62, 0);
  add(new THREE.BoxGeometry(2.1, 0.35, 1.5), body, 0, 0.75, 1.75).rotation.x = 0.12;
  add(new THREE.BoxGeometry(1.7, 0.55, 1.9), dark, 0, 1.12, -0.3);
  add(new THREE.BoxGeometry(2.5, 0.1, 0.6), body, 0, 1.35, -2.15);
  add(new THREE.BoxGeometry(0.12, 0.45, 0.2), dark, -0.9, 1.1, -2.15); add(new THREE.BoxGeometry(0.12, 0.45, 0.2), dark, 0.9, 1.1, -2.15);
  add(new THREE.BoxGeometry(0.4, 0.58, 4.62), mat("#ffffff", { roughness: 0.4 }), 0, 0.63, 0);
  const hl = new THREE.MeshBasicMaterial({ color: "#fff7cc" }), tl = new THREE.MeshBasicMaterial({ color: "#ff2d55" });
  add(new THREE.BoxGeometry(0.5, 0.16, 0.05), hl, -0.7, 0.68, 2.31); add(new THREE.BoxGeometry(0.5, 0.16, 0.05), hl, 0.7, 0.68, 2.31);
  add(new THREE.BoxGeometry(0.6, 0.14, 0.05), tl, -0.7, 0.72, -2.31); add(new THREE.BoxGeometry(0.6, 0.14, 0.05), tl, 0.7, 0.72, -2.31);
  const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.42, 14), wm = mat("#111", { roughness: 0.9 }), rim = mat("#d4d4d8", { metalness: 0.8, roughness: 0.3 });
  const wheels = [];
  for (const [x, z] of [[-1.15, 1.45], [1.15, 1.45], [-1.15, -1.45], [1.15, -1.45]]) {
    const piv = new THREE.Group(); piv.position.set(x, 0.5, z);
    const w = new THREE.Mesh(wg, wm); w.rotation.z = Math.PI / 2; piv.add(w);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.44, 8), rim); r.rotation.z = Math.PI / 2; piv.add(r);
    g.add(piv); wheels.push(piv);
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.35, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.06; g.add(sh);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.2, 10), new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.85 }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0, 0.6, -3.3); flame.visible = false; g.add(flame);
  g.userData = { wheels, flame };
  return g;
}

/* ---------- 효과음 (WebAudio 합성) ---------- */
export class Sfx {
  constructor() { this.muted = localStorage.getItem("tr.mute") === "1"; this.ctx = null; }
  ensure() {
    if (this.ctx || this.muted) return; try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx; this.master = c.createGain(); this.master.gain.value = 0.5; this.master.connect(c.destination);
    this.eng = c.createOscillator(); this.eng.type = "sawtooth"; this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 700;
    this.eg = c.createGain(); this.eg.gain.value = 0; this.eng.connect(this.lp).connect(this.eg).connect(this.master); this.eng.start();
  }
  setMuted(m) { this.muted = m; localStorage.setItem("tr.mute", m ? "1" : "0"); if (this.master) this.master.gain.value = m ? 0 : 0.5; if (!m) this.ensure(); }
  engine(v, on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.eng.frequency.setTargetAtTime(45 + Math.abs(v) * 2.6, t, 0.05); this.eg.gain.setTargetAtTime(on ? 0.07 : 0, t, 0.1); }
  beep(f = 660, d = 0.15, type = "square", vol = 0.2) {
    if (!this.ctx || this.muted) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + d);
    o.connect(g).connect(this.master); o.start(); o.stop(c.currentTime + d);
  }
  whoosh() { if (!this.ctx || this.muted) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(200, c.currentTime); o.frequency.exponentialRampToValueAtTime(1200, c.currentTime + 0.35); g.gain.setValueAtTime(0.15, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.4); o.connect(g).connect(this.master); o.start(); o.stop(c.currentTime + 0.4); }
  bump() { if (!this.ctx || this.muted) return; const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 0.15, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.3; s.buffer = b; s.connect(g).connect(this.master); s.start(); }
}

/* ---------- 레이스 ---------- */
export class Race {
  constructor(el, hooks) {
    this.el = el; this.hooks = hooks; this.keys = {}; this.auto = false; this.state = "lobby"; this.sfx = new Sfx();
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.ACESFilmicToneMapping; r.domElement.className = "gl"; el.prepend(r.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1400);
    this.hemi = new THREE.HemisphereLight("#ffffff", "#665544", 1.2); this.sun = new THREE.DirectionalLight("#fff3dc", 2.6); this.sun.position.set(-120, 200, -80);
    this.scene.add(this.hemi, this.sun);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.last = performance.now(); this.acc = 0; this.clock = 0;
    this.resize(); new ResizeObserver(() => this.resize()).observe(el);
    const loop = (t) => { const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  resize() { const w = this.el.clientWidth || 800, h = this.el.clientHeight || 500; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  load(def, roster) {
    this.def = def; this.th = THEMES[def.theme] || THEMES.coast;
    while (this.world.children.length) this.world.remove(this.world.children[0]);
    const th = this.th, tr = this.track = new Track(def.points);
    this.scene.background = new THREE.Color(th.sky); this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.sun.intensity = th.light; this.hemi.intensity = th.dark ? 0.7 : 1.2; this.hemi.color.set(th.dark ? "#a5b4fc" : "#ffffff");
    const W = this.world;
    // 지면
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9; tr.P.forEach((p) => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
    this.bounds = { minX, maxX, minZ, maxZ };
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, rad = Math.max(maxX - minX, maxZ - minZ) / 2 + 90;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ color: th.far })); far.rotation.x = -Math.PI / 2; far.position.y = -0.6; W.add(far);
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(rad, 64), mat(th.ground, { roughness: 1 })); gnd.rotation.x = -Math.PI / 2; gnd.position.set(cx, -0.05, cz); W.add(gnd);
    // 도로·연석·벽
    const rt = roadTex(th.dark); const road = new THREE.Mesh(ribbon(tr, HALF, -HALF, 0.02, 12), mat("#ffffff", { map: rt, roughness: 0.85 })); W.add(road);
    const ct = curbTex(); const cm = mat("#fff", { map: ct, roughness: 0.7 });
    W.add(new THREE.Mesh(ribbon(tr, HALF + 1.3, HALF, 0.05, 4), cm), new THREE.Mesh(ribbon(tr, -HALF, -HALF - 1.3, 0.05, 4), cm));
    const wm = th.dark ? new THREE.MeshBasicMaterial({ color: th.wall, side: THREE.DoubleSide }) : mat(th.wall, { side: THREE.DoubleSide, roughness: 0.5 });
    W.add(new THREE.Mesh(wallGeo(tr, WALL + 0.6, 1.1), wm), new THREE.Mesh(wallGeo(tr, -WALL - 0.6, 1.1), wm));
    if (th.dark) { const glow = new THREE.MeshBasicMaterial({ color: "#22d3ee", side: THREE.DoubleSide }); const a = new THREE.Mesh(ribbon(tr, HALF + 0.35, HALF - 0.05, 0.06, 4), glow), b = new THREE.Mesh(ribbon(tr, -HALF + 0.05, -HALF - 0.35, 0.06, 4), glow); W.add(a, b); }
    // 출발선 + 게이트
    const p0 = tr.P[0], h0 = Math.atan2(tr.T[0].x, tr.T[0].z);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 2.4), mat("#fff", { map: checkerTex() })); line.rotation.set(-Math.PI / 2, 0, h0); line.position.set(p0.x, 0.07, p0.z); W.add(line);
    const gate = new THREE.Group(); gate.position.copy(p0); gate.rotation.y = h0;
    const pm = mat("#27272a", { metalness: 0.6, roughness: 0.4 });
    for (const x of [-HALF - 2.5, HALF + 2.5]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), pm); pole.position.set(x, 4.5, 0); gate.add(pole); }
    const bn = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 6, 2.2, 0.5), [pm, pm, pm, pm, new THREE.MeshBasicMaterial({ map: bannerTex("TURBO RACE", "#e11d48") }), new THREE.MeshBasicMaterial({ map: bannerTex("TURBO RACE", "#e11d48") })]);
    bn.position.y = 9; gate.add(bn); W.add(gate);
    // 터보 패드
    this.pads = [];
    const cand = []; for (let i = 60; i < N - 60; i += 7) if (tr.KA[i] < 0.004) cand.push(i);
    const pick = [cand[Math.floor(cand.length * 0.15)], cand[Math.floor(cand.length * 0.5)], cand[Math.floor(cand.length * 0.82)]].filter((v) => v != null);
    const ptex = padTex();
    pick.forEach((i, k) => {
      const lat = [-3.5, 3.5, 0][k % 3], s = i * tr.ds, p = tr.at(s, lat);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 6), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false }));
      m.rotation.set(-Math.PI / 2, 0, tr.heading(s) + Math.PI); m.position.set(p.x, 0.08, p.z); W.add(m); this.pads.push({ s, lat, m });
    });
    this.scenery();
    // 차량
    this.cars = [];
    const grid = [[-30, 3.6], [-8, -3.6], [-15, 3.6], [-22, -3.6]];
    roster.forEach((d, k) => {
      const g = buildCar(COLORS[d.color] || d.color || "#ef4444"); W.add(g);
      const car = { id: k, d, g, player: k === 0, s: grid[k][0], lat: grid[k][1], laneT: grid[k][1], v: 0, total: grid[k][0], a: 0, steer: 0, turbo: 0.35, boostT: 0, fin: null, hitCD: 0, lastPos: 0, idx: 0, talkCD: 0 };
      if (car.player) { const p = tr.at(car.s, car.lat); car.x = p.x; car.z = p.z; car.a = tr.heading(car.s); car.idx = tr.idx(car.s); }
      else { const lt = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(d.name, COLORS[d.color] || "#fff"), depthTest: false, transparent: true })); lt.scale.set(7, 1.75, 1); lt.position.y = 3.6; lt.renderOrder = 5; g.add(lt); }
      this.cars.push(car);
    });
    this.player = this.cars[0];
    this.state = "lobby"; this.time = 0; this.countT = 0; this.results = null; this.events = []; this.offT = 0; this.hits = 0; this.topV = 0; this.lapTimes = []; this.lapStart = 0; this.turboUsed = 0; this.overtakes = 0;
    this.camInit = false; this.place(); this.updateCars(0); this.drawMiniBase(); this.emitHud();
  }

  scenery() {
    const tr = this.track, th = this.th, W = this.world, b = this.bounds;
    const rnd = mulberry(7 + this.def.points.length);
    const spots = [];
    for (let tries = 0; tries < 1400 && spots.length < 220; tries++) {
      const x = b.minX - 70 + rnd() * (b.maxX - b.minX + 140), z = b.minZ - 70 + rnd() * (b.maxZ - b.minZ + 140);
      const n = tr.nearest({ x, z }); if (n.d < WALL + 6) continue; spots.push([x, z, n.d]);
    }
    const dummy = new THREE.Object3D();
    const inst = (geo, m, list, fn) => { const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((s, i) => { fn(s, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); W.add(im); return im; };
    if (th.scenery === "palm") {
      const ps = spots.slice(0, 120);
      inst(new THREE.CylinderGeometry(0.35, 0.6, 9, 6), mat("#8b5e34"), ps, ([x, z]) => { dummy.position.set(x, 4.5, z); dummy.rotation.set(rnd() * 0.2, 0, rnd() * 0.2); dummy.scale.setScalar(0.8 + rnd() * 0.5); });
      inst(new THREE.ConeGeometry(4, 2.4, 7), mat("#15803d"), ps, ([x, z]) => { dummy.position.set(x, 9.2, z); dummy.rotation.set(0, rnd() * 3, 0); dummy.scale.set(1, 1, 1); });
      const hs = spots.slice(120, 170);
      inst(new THREE.BoxGeometry(8, 6, 8), mat("#fef3c7"), hs, ([x, z]) => { dummy.position.set(x, 3, z); dummy.rotation.set(0, rnd() * 3, 0); dummy.scale.set(1 + rnd(), 0.8 + rnd() * 0.6, 1 + rnd()); });
      inst(new THREE.ConeGeometry(6.5, 3.5, 4), mat("#f97316"), hs, ([x, z]) => { dummy.position.set(x, 7.2, z); dummy.rotation.set(0, Math.PI / 4, 0); dummy.scale.set(1.2, 1, 1.2); });
    } else if (th.scenery === "rock") {
      inst(new THREE.DodecahedronGeometry(6, 0), mat("#9a3412", { flatShading: true }), spots.slice(0, 90), ([x, z, d]) => { const s = 0.6 + rnd() * 1.6 + Math.min(2, d / 60); dummy.position.set(x, s * 2, z); dummy.rotation.set(rnd(), rnd() * 3, rnd()); dummy.scale.set(s, s * (0.8 + rnd() * 1.6), s); });
      inst(new THREE.CylinderGeometry(9, 12, 30, 7), mat("#b45309", { flatShading: true }), spots.filter((s) => s[2] > 50).slice(0, 18), ([x, z]) => { const s = 0.8 + rnd(); dummy.position.set(x, 15 * s, z); dummy.rotation.set(0, rnd() * 3, 0); dummy.scale.set(s, s, s); });
      const cac = spots.slice(90, 170);
      inst(new THREE.CylinderGeometry(0.55, 0.6, 5, 7), mat("#3f6212"), cac, ([x, z]) => { dummy.position.set(x, 2.5, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.8 + rnd() * 0.6); });
    } else {
      const wt = windowTex(); wt.repeat.set(2, 3);
      const bm = new THREE.MeshStandardMaterial({ color: "#1e1b4b", emissive: "#ffffff", emissiveMap: wt, emissiveIntensity: 0.9, map: wt, roughness: 0.6 });
      inst(new THREE.BoxGeometry(14, 1, 14), bm, spots.slice(0, 150), ([x, z, d]) => { const h = 14 + rnd() * 50 + Math.min(40, d / 2); dummy.position.set(x, h / 2, z); dummy.rotation.set(0, Math.round(rnd() * 4) * Math.PI / 2, 0); dummy.scale.set(0.6 + rnd() * 0.7, h, 0.6 + rnd() * 0.7); });
      // 가로등 네온 기둥
      const lamps = []; for (let i = 0; i < N; i += 40) lamps.push(i);
      inst(new THREE.BoxGeometry(0.5, 7, 0.5), new THREE.MeshBasicMaterial({ color: "#f0abfc" }), lamps, (i, k) => { const p = tr.at(i * tr.ds, (k % 2 ? 1 : -1) * (WALL + 2.2)); dummy.position.set(p.x, 3.5, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); });
    }
  }

  /* ----- 제어 ----- */
  start() {
    if (!this.track) return;
    this.load(this.def, this.cars.map((c) => c.d));
    this.state = "countdown"; this.countT = 3.2; this.sfx.ensure();
    this.hooks.state?.("countdown");
  }
  setAuto(v) { this.auto = v; }

  frame(dt) {
    if (!this.track) return;
    this.clock += dt;
    const step = 1 / 120; this.acc += dt;
    while (this.acc >= step) { this.acc -= step; this.update(step); }
    this.updateCars(dt); this.cameraUpdate(dt); this.drawMini();
    if (this.player) this.sfx.engine(this.player.v, this.state === "race" || this.state === "countdown" || this.state === "finished");
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    const st = this.state;
    if (st === "countdown") {
      const prev = Math.ceil(this.countT); this.countT -= dt; const now = Math.ceil(this.countT);
      if (now !== prev && now > 0) { this.hooks.banner?.(String(now), "", 700); this.sfx.beep(520, 0.18); }
      if (this.countT <= 0) { this.state = "race"; this.hooks.banner?.(this.hooks.t("go"), "", 900); this.sfx.beep(1040, 0.4); this.radio(this.rnd(1, 3), "start"); this.hooks.state?.("race"); }
      return;
    }
    if (st !== "race" && st !== "finished") return;
    this.time += dt;
    const tr = this.track;
    // 플레이어
    const p = this.player;
    if (!p.fin) this.drivePlayer(p, dt); else this.driveAuto(p, dt, true);
    // AI
    for (const c of this.cars) if (!c.player) this.driveAI(c, dt);
    // 충돌
    this.collide(dt);
    // 순위·랩
    for (const c of this.cars) {
      const laps = Math.floor(c.total / tr.L);
      if (c.lapsDone == null) c.lapsDone = Math.max(0, laps);
      if (laps > c.lapsDone && laps >= 1) {
        c.lapsDone = laps;
        if (c.player && !c.fin) {
          this.lapTimes.push(this.time - this.lapStart); this.lapStart = this.time;
          if (laps === LAPS - 1) { this.hooks.banner?.(this.hooks.t("finalLap"), "", 1300); this.sfx.beep(880, 0.3, "triangle"); const r = this.cars.filter((x) => !x.player); this.radio(r[Math.floor(this.clock * 7) % r.length].id, "finalLap"); }
          else if (laps < LAPS) this.hooks.banner?.(`${this.hooks.t("lap")} ${laps + 1}/${LAPS}`, fmt(this.lapTimes.at(-1)), 1100);
        }
      }
      if (!c.fin && c.total >= LAPS * tr.L) { c.fin = this.time; if (c.player) this.finishPlayer(); }
    }
    const before = this.order ? this.order.map((c) => c.id) : null;
    this.place();
    if (before && st === "race" && !p.fin) {
      const pb = before.indexOf(0), pa = this.order.findIndex((c) => c.player);
      if (pa < pb) { const passed = this.order[pa + 1]; if (!(passed.passedAt > this.time - 5)) this.overtakes++; passed.passedAt = this.time; this.radio(passed.id, "overtaken"); }
      else if (pa > pb) { const by = this.order[pa - 1]; this.radio(by.id, "overtake"); }
    }
    if (st === "finished") { this.postT -= dt; if (this.postT <= 0 || this.cars.every((c) => c.fin)) this.endRace(); }
    this.hudT = (this.hudT || 0) + dt; if (this.hudT > 0.1) { this.hudT = 0; this.emitHud(); }
  }
  rnd(a, b) { return a + Math.floor((this.clock * 9301 + 49297) % 233280 / 233280 * (b - a + 1)); }

  drivePlayer(c, dt) {
    if (this.auto) return this.driveAuto(c, dt, false);
    const k = this.keys;
    const thr = k.ArrowUp || k.KeyW || k.up ? 1 : 0, brk = k.ArrowDown || k.KeyS || k.down ? 1 : 0;
    const st = (k.ArrowLeft || k.KeyA || k.left ? 1 : 0) - (k.ArrowRight || k.KeyD || k.right ? 1 : 0);
    const turbo = !!(k.ShiftLeft || k.ShiftRight || k.Space || k.boost);
    this.physics(c, dt, thr, brk, st, turbo);
  }
  driveAuto(c, dt, cruise) {
    const tr = this.track, look = Math.max(10, c.v * 0.45);
    const tgt = tr.at(tr.idx(c.s) * tr.ds + look, c.laneT ?? 0);
    const diff = wrapA(Math.atan2(tgt.x - c.x, tgt.z - c.z) - c.a);
    const k = tr.KA[tr.idx(c.s)], vc = Math.sqrt(46 / Math.max(k, 1e-4));
    const want = Math.min(cruise ? 40 : MAXV + 2, vc);
    const kb = this.keys, manualT = !!(kb.ShiftLeft || kb.ShiftRight || kb.Space || kb.boost);
    const turbo = !cruise && ((c.turbo > 0.3 && k < 0.006 && c.v > 40) || manualT);
    this.physics(c, dt, c.v < want ? 1 : 0, c.v > want + 6 ? 1 : 0, clamp(diff * 3, -1, 1), turbo);
  }
  physics(c, dt, thr, brk, steerIn, turbo) {
    const tr = this.track;
    c.steer += (steerIn - c.steer) * Math.min(1, dt * 8);
    const n = tr.nearest({ x: c.x, z: c.z }, c.idx);
    const off = Math.abs(n.lat) > HALF + 1.2;
    if (off) this.offT += dt;
    c.boosting = (turbo && c.turbo > 0) || c.boostT > 0;
    if (turbo && c.turbo > 0 && c.boostT <= 0) { c.turbo = Math.max(0, c.turbo - dt * 0.38); this.turboUsed += dt; }
    c.boostT = Math.max(0, c.boostT - dt);
    c.turbo = Math.min(1, c.turbo + dt * 0.045);
    const vmax = off ? OFF_V : c.boosting ? TURBO_V : MAXV, acc = c.boosting ? 40 : 24;
    if (thr) c.v += c.v < vmax ? acc * dt * (1 - Math.max(0, c.v) / (vmax * 1.15)) : -18 * dt;
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 9 * dt);
    if (c.boostT > 0 && c.v < vmax) c.v += 30 * dt;
    if (brk) c.v -= (c.v > 0 ? 55 : 14) * dt;
    if (off && c.v > OFF_V) c.v -= 30 * dt;
    c.v = clamp(c.v, -14, TURBO_V + 4);
    const sr = 2.1 * clamp(Math.abs(c.v) / 16, 0, 1) * (1 - 0.3 * Math.min(1, Math.abs(c.v) / 75));
    c.a = wrapA(c.a + c.steer * sr * dt * Math.sign(c.v || 1));
    c.x += Math.sin(c.a) * c.v * dt; c.z += Math.cos(c.a) * c.v * dt;
    const m = tr.nearest({ x: c.x, z: c.z }, n.i);
    if (Math.abs(m.lat) > WALL) {
      const q = tr.P[m.i], nn = tr.Nn[m.i], sgn = Math.sign(m.lat);
      c.x = q.x + nn.x * sgn * WALL; c.z = q.z + nn.z * sgn * WALL;
      if (c.hitCD <= 0) { c.v *= 0.72; this.hits += c.player ? 1 : 0; this.sfx.bump(); c.hitCD = 0.6; this.hooks.shake?.(); }
      const th = tr.heading(m.i * tr.ds), d = wrapA(th - c.a); if (Math.abs(d) < Math.PI / 2) c.a = wrapA(c.a + d * 0.25);
    }
    c.hitCD -= dt;
    let dS = (m.i - c.idx) * tr.ds; if (dS < -tr.L / 2) dS += tr.L; if (dS > tr.L / 2) dS -= tr.L;
    c.total += dS; c.idx = m.i; c.s = m.i * tr.ds; c.lat = m.lat;
    // 터보 패드
    for (const p of this.pads) { let ds = c.s - p.s; if (ds > tr.L / 2) ds -= tr.L; if (Math.abs(ds) < 3.2 && Math.abs(c.lat - p.lat) < 3 && c.boostT <= 0) { c.boostT = 1.3; c.turbo = Math.min(1, c.turbo + 0.2); this.sfx.whoosh(); } }
    if (c.player) this.topV = Math.max(this.topV, c.v);
  }
  driveAI(c, dt) {
    const tr = this.track, d = c.d, sk = clamp(+d.skill || 0.9, 0.7, 1.05);
    const i = tr.idx(c.s), k = tr.KA[i];
    const aggr = d.style === "aggressive" ? 1.06 : d.style === "tactical" ? 0.98 : 1;
    let want = Math.min(MAXV * 0.97 * sk * aggr, Math.sqrt((48 * sk) / Math.max(k, 1e-4)));
    // 고무줄: 너무 앞서거나 뒤처지면 조정
    const gap = c.total - this.player.total;
    if (!this.player.fin) { if (gap > 120) want *= 0.93; else if (gap < -90) want *= 1.1; }
    // AI 터보(직선)
    c.boostT = Math.max(0, c.boostT - dt);
    c.turbo = Math.min(1, c.turbo + dt * 0.04);
    if (k < 0.004 && c.turbo > 0.6 && (d.style === "aggressive" || this.clock % 9 < 0.02 || gap < -30)) { c.boostT = 1.6; c.turbo -= 0.5; }
    if (c.boostT > 0) want = Math.max(want, Math.min(TURBO_V * 0.95, want * 1.25));
    if (c.fin) want = Math.min(want, 38);
    if (this.state === "race" || this.state === "finished") c.v += clamp(want - c.v, -40 * dt, 22 * dt);
    // 앞차 회피 레인 변경
    for (const o of this.cars) {
      if (o === c) continue; let ds = o.total - c.total;
      if (ds > 0 && ds < 14 && Math.abs(o.lat - c.lat) < 3.6) {
        if (o.v < c.v) { const alt = [-4.5, 0, 4.5].sort((a, b) => Math.abs(a - o.lat) > Math.abs(b - o.lat) ? -1 : 1)[0]; c.laneT = alt; }
        if (ds < 6) c.v = Math.min(c.v, o.v + 1);
      }
    }
    c.lat += clamp(c.laneT - c.lat, -4 * dt, 4 * dt);
    c.s += c.v * dt; c.total += c.v * dt; c.s = ((c.s % tr.L) + tr.L) % tr.L;
    for (const p of this.pads) { let ds = c.s - p.s; if (Math.abs(ds) < 2 && Math.abs(c.lat - p.lat) < 3) c.boostT = Math.max(c.boostT, 1); }
    c.boosting = c.boostT > 0;
  }
  collide() {
    const p = this.player;
    for (const c of this.cars) {
      if (c === p) continue;
      const pos = this.track.at(c.s, c.lat), dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 3.6 && d > 0.001) {
        const push = (3.6 - d) / 2;
        p.x += (dx / d) * push; p.z += (dz / d) * push;
        c.lat += Math.sign(c.lat - p.lat || 1) * push; c.laneT = clamp(c.lat + Math.sign(c.lat - p.lat || 1) * 2, -HALF + 2, HALF - 2);
        if (p.hitCD <= 0) { const dv = (p.v - c.v) * 0.3; p.v -= dv; c.v += dv; p.hitCD = 0.5; if (p.player) this.hits++; this.sfx.bump(); this.hooks.shake?.(); }
      }
    }
  }
  place() { this.order = [...this.cars].sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.total - a.total)); }
  radio(id, ev) { const c = this.cars[id]; if (!c || c.player || c.talkCD > this.clock) return; c.talkCD = this.clock + 7; const line = c.d.taunts?.[ev]; if (line) this.hooks.radio?.(c.d, line, ev); }

  finishPlayer() {
    const p = this.player;
    const pos = this.order.findIndex((c) => c.player) + 1;
    this.state = "finished"; this.postT = 6; this.sfx.beep(1320, 0.5, "triangle");
    this.hooks.banner?.(this.hooks.t("finish"), `P${pos}`, 2200);
    this.place();
  }
  endRace() {
    const tr = this.track;
    for (const c of this.cars) if (!c.fin) { const rem = LAPS * tr.L - c.total; c.fin = this.time + rem / Math.max(20, c.v); c.est = true; }
    this.place(); this.state = "results";
    const res = this.order.map((c, k) => ({ pos: k + 1, name: c.d.name, player: c.player, time: c.fin, color: c.d.color, est: !!c.est }));
    const winner = this.order[0];
    if (!winner.player) this.radio(winner.id, "win"); else { const r = this.order[1]; r.talkCD = 0; this.radio(r.id, "lose"); }
    this.results = { order: res, laps: this.lapTimes.slice(0, LAPS), pos: res.find((r) => r.player).pos, hits: this.hits, offTrack: +this.offT.toFixed(1), top: Math.round(this.topV * KMH), turbo: +this.turboUsed.toFixed(1), overtakes: this.overtakes, auto: this.auto };
    this.hooks.finish?.(this.results); this.emitHud();
  }

  /* ----- 그리기 ----- */
  updateCars(dt) {
    const tr = this.track, v3 = new THREE.Vector3();
    for (const c of this.cars) {
      if (!c.player) { tr.at(c.s, c.lat, v3); c.x = v3.x; c.z = v3.z; const h = tr.heading(c.s); c.a = h + (c.laneT - c.lat) * 0.02; }
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.a;
      c.g.rotation.z = -(c.steer || 0) * Math.min(1, Math.abs(c.v) / 60) * 0.05;
      const w = c.g.userData.wheels; w.forEach((p, k) => { p.children.forEach((m) => (m.rotation.x += c.v * dt * 1.8)); if (k < 2) p.rotation.y = (c.player ? c.steer : (c.laneT - c.lat) * 0.1) * 0.45; });
      const f = c.g.userData.flame; f.visible = !!c.boosting && this.state !== "lobby"; if (f.visible) f.scale.set(1, 0.7 + Math.random() * 0.6, 1);
    }
  }
  cameraUpdate(dt) {
    const cam = this.camera, p = this.player;
    if (this.state === "lobby") {
      const t = this.clock * 0.25, c = this.track.at(-15, 0);
      cam.position.set(c.x + Math.sin(t) * 26, 9 + Math.sin(t * 0.7) * 2, c.z + Math.cos(t) * 26); cam.lookAt(c.x, 1.2, c.z); return;
    }
    const fw = { x: Math.sin(p.a), z: Math.cos(p.a) };
    const dist = 13 + Math.min(4, Math.abs(p.v) / 20) + (p.boosting ? 2 : 0);
    const tx = p.x - fw.x * dist, tz = p.z - fw.z * dist, ty = 5.6;
    const k = Math.min(1, dt * 6);
    if (!this.camInit || this.state === "countdown" && this.countT > 3.1) { cam.position.set(tx, ty, tz); this.camInit = true; }
    cam.position.x += (tx - cam.position.x) * k; cam.position.y += (ty - cam.position.y) * k; cam.position.z += (tz - cam.position.z) * k;
    if (this.shakeT > 0) { this.shakeT -= dt; cam.position.x += (Math.random() - 0.5) * 0.6; cam.position.y += (Math.random() - 0.5) * 0.4; }
    cam.fov += ((p.boosting ? 74 : 62) - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix();
    cam.lookAt(p.x + fw.x * 9, 1.6, p.z + fw.z * 9);
  }
  shake() { this.shakeT = 0.25; }
  drawMiniBase() {
    const cv = this.hooks.mini; if (!cv) return; const b = this.bounds, W = cv.width, H = cv.height, pad = 10;
    const sc = Math.min((W - pad * 2) / (b.maxX - b.minX), (H - pad * 2) / (b.maxZ - b.minZ));
    this.mm = (x, z) => [W / 2 + (x - (b.minX + b.maxX) / 2) * sc * -1, H / 2 + (z - (b.minZ + b.maxZ) / 2) * sc * -1];
  }
  drawMini() {
    const cv = this.hooks.mini; if (!cv || !this.mm) return; const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
    g.lineJoin = "round"; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 5; g.beginPath();
    for (let i = 0; i <= N; i += 6) { const p = this.track.P[i % N], [x, y] = this.mm(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
    const [sx, sy] = this.mm(this.track.P[0].x, this.track.P[0].z); g.fillStyle = "#fff"; g.fillRect(sx - 4, sy - 4, 8, 8);
    for (const c of [...this.cars].reverse()) { const [x, y] = this.mm(c.x, c.z); g.fillStyle = COLORS[c.d.color] || "#fff"; g.beginPath(); g.arc(x, y, c.player ? 6 : 4.5, 0, 7); g.fill(); if (c.player) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); } }
  }
  emitHud() {
    const p = this.player, tr = this.track; if (!p) return;
    const pos = this.order.findIndex((c) => c.player) + 1;
    this.hooks.hud?.({ pos, n: this.cars.length, lap: clamp(Math.floor(Math.max(0, p.total) / tr.L) + 1, 1, LAPS), laps: LAPS, time: this.time, speed: Math.round(Math.abs(p.v) * KMH), turbo: p.turbo, boosting: p.boosting, best: this.lapTimes.length ? Math.min(...this.lapTimes) : null, order: this.order.map((c) => ({ name: c.d.name, color: c.d.color, player: c.player })) });
  }
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
