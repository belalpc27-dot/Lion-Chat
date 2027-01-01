// Crash demo engine (artist's PSDs crash_desktop_1920x1080.psd + crash_mobile_v2_1080x1920.psd, built by
// build_demo.py). Pages: index.html (desktop, MODE "desktop") and mobile.html (MODE "mobile").
// Synced with server-authoritative Global Crash clock (/api/games/rsg-crash/* + WS rsg-crash-event).
"use strict";
const __sfx = (fn, ...a) => { try { const s = window.RSGSFX || (window.parent !== window && window.parent.RSGSFX); if (s && s[fn]) s[fn](...a); } catch (e) {} };
const __SFX_MILES = [2, 5, 10, 20, 50, 100];
let __sfxCd = -1, __sfxMile = 0, __sfxRate = 0;
const MODE = window.MODE || "desktop", MOB = MODE === "mobile";
const M = window.MANIFEST, S = M.scene, U = MOB ? M.ui_m : M.ui, L = U.layout, V = "?v=" + window.ASSET_V;
const cv = document.getElementById("c"), g = cv.getContext("2d");
const CW = cv.width, CH = cv.height;
const FX = S.field.x, FY = S.field.y, FW = S.field.w, FH = S.field.h;
const SF = MOB ? { x: L.field.x + 3, y: L.field.y + 3, w: L.field.w - 6, h: L.field.h - 6 } : { x: FX, y: FY, w: FW, h: FH };
const ZOOM = MOB ? 1.8 : 1;
const FOCUS = { x: 543 - SF.x, y: 857 - SF.y };
const VW = SF.w / ZOOM, VH = SF.h / ZOOM;
let VX = FX, VY = FY;
const fc = document.createElement("canvas"); fc.width = SF.w; fc.height = SF.h;
const f = fc.getContext("2d");
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

// ------------------------------------------------------------------ assets
const IMG = {};
function load(key, file) {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => { IMG[key] = im; ok(); };
    im.onerror = ok;
    im.src = "assets/" + file + V;
  });
}
const FONTS = [["RajB", "fonts/Rajdhani-Bold.ttf"], ["RajS", "fonts/Rajdhani-SemiBold.ttf"]];
const FAM = { "Rajdhani-Bold": "RajB", "Rajdhani-SemiBold": "RajS" };

// ------------------------------------------------------------------ PSD text: size + baseline fitted to the glyph box
const FIT = {};
function fit(key) {
  if (FIT[key]) return FIT[key];
  const l = L[key], fam = FAM[l.font] || "RajB";
  g.font = `100px ${fam}`;
  const m = g.measureText(l.text), a = m.actualBoundingBoxAscent || 70, d = m.actualBoundingBoxDescent || 15;
  const size = 100 * l.h / (a + d);
  return (FIT[key] = { font: `${size.toFixed(1)}px ${fam}`, base: l.y + l.h - d * size / 100, cx: l.x + l.w / 2, x: l.x, color: l.color });
}
function text(key, str, o = {}) {
  if (!L[key]) return;
  const t = fit(key);
  g.save();
  g.font = t.font; g.fillStyle = o.color || t.color; g.globalAlpha = o.alpha ?? 1;
  g.textAlign = o.align || "center"; g.textBaseline = "alphabetic";
  const x = (o.align === "left" ? t.x : t.cx) + (o.dx || 0), y = t.base + (o.dy || 0);
  if (o.maxW) g.fillText(str, x, y, o.maxW);
  else g.fillText(str, x, y);
  g.restore();
}
const ui = (key, dx = 0, dy = 0) => { const s = U[key]; if (s && IMG["ui_" + key]) g.drawImage(IMG["ui_" + key], s.x + dx, s.y + dy); };

// ------------------------------------------------------------------ world / camera
let camX = 0, camUpG = 0, camUp = 0, cloudT = 0;
const PX = { sky: [0.03, 0.45], sun: [0.03, 0.45], stars: [0.05, 0.45], planets: [0.12, 0.45], sats: [0.45, 0.7],
             clouds: [0.25, 0.5], city: [0.35, 0.6], ground: [1, 1] };
const off = (k) => (k === "ground" ? [-camX, camUpG] : [-camX * PX[k][0], camUp * PX[k][1]]);
let skyTop = "rgb(39,16,71)";

function band(n, span, make) {
  const arr = [];
  for (let i = 0; i < n; i++) arr.push(Object.assign({ x: FX + (i + Math.random() * 0.8) * span / n }, make(true)));
  return { arr, span, make };
}
function wrapBand(b, layer, up = false) {
  const [dx, dy] = off(layer);
  for (const o of b.arr) {
    if (up && o.y + dy > VY + VH + 60) {
      Object.assign(o, b.make(false)); o.y = VY - dy - o.h * o.s - rnd(80, 1600); continue;
    }
    if (o.x + dx + o.w * o.s < VX - 60) { o.x += b.span; Object.assign(o, b.make(false)); }
    else if (o.x + dx > VX - 60 + b.span) { o.x -= b.span; Object.assign(o, b.make(false)); }
  }
}
const CUBES = ["cube_01", "cube_02", "cube_03", "cube_04", "cube_05", "cube_06"];
const cubes = band(11, 2300, () => {
  const k = CUBES[Math.floor(Math.random() * CUBES.length)];
  return { k, w: S[k].w, h: S[k].h, y: rnd(225, 560), s: rnd(0.6, 1.35), r: rnd(-0.45, 0.45),
           ph: rnd(0, 6.28), amp: rnd(7, 16), per: rnd(2.6, 4.2) };
});
const CLOUDS = ["cloud_01", "cloud_02", "cloud_03"];
const clouds = band(4, 2600, () => {
  const k = CLOUDS[Math.floor(Math.random() * 3)];
  return { k, w: S[k].w, h: S[k].h, y: rnd(220, 520), s: rnd(0.7, 1.15), drift: rnd(4, 10) };
});
const PLANETS = ["planet_01", "planet_02", "planet_03"];
const planets = band(4, 2800, () => {
  const k = PLANETS[Math.floor(Math.random() * 3)];
  const s = rnd(0.35, 0.9);
  return { k, w: S[k].w, h: S[k].h, y: rnd(-650, -120) - S[k].h * s, s };
});
const SATS = ["sat_01", "sat_02"];
const sats = band(3, 2400, () => {
  const k = SATS[Math.floor(Math.random() * 2)];
  return { k, w: S[k].w, h: S[k].h, y: rnd(-760, -120), s: rnd(0.6, 1), r: rnd(-0.4, 0.4), spin: rnd(-0.12, 0.12) };
});
const SKY_SPAN = 3000, SKY_V = 1260;
const skyStars = Array.from({ length: 170 }, () => ({ x: rnd(0, SKY_SPAN), y: rnd(-640, 620), s: rnd(0.55, 1), ph: rnd(0, 6.28), per: rnd(1.4, 3.6) }));
const starDot = document.createElement("canvas"); starDot.width = starDot.height = 24;
{ const c = starDot.getContext("2d");
  c.shadowColor = "#ffd6ff"; c.shadowBlur = 8; c.fillStyle = "#fff4ff"; c.beginPath(); c.arc(12, 12, 3.1, 0, 6.29); c.fill(); }
const stars = S.stars.map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2, r: s.w / 2 + 0.6, ph: rnd(0, 6.28), per: rnd(1.6, 3.2) }));

// ------------------------------------------------------------------ floor grid
const HOR = S.bg_front.y, GB = FY + FH;
const VPX = FX + FW / 2, GF = 252, CELL = 1.5;
function lineColor(xb, a) {
  const t = Math.min(1, Math.abs(xb - VPX) / 1100);
  return `rgba(${Math.round(64 + 191 * t)},${Math.round(245 - 165 * t)},${Math.round(255 - 35 * t)},${a})`;
}
function grid() {
  const fy = camUp * PX.sky[1], vy = HOR + fy, bot = GB + fy,
    zN = GF / (GB - HOR), ppu = GF / zN;
  if (vy > VY + VH) return;
  const offU = (camX / ppu) % CELL;
  f.save();
  f.beginPath(); f.rect(VX, vy + 2, VW, Math.max(bot, VY + VH) - vy + 400); f.clip();
  f.shadowBlur = 8;
  for (let z = zN * 0.4; z < 60; z *= 1.32) {
    const y = vy + GF / z, a = Math.min(1, 2.0 / z + 0.15), w = Math.max(1, 2.6 * zN / z);
    const gr = f.createLinearGradient(FX, 0, FX + FW, 0);
    gr.addColorStop(0, lineColor(-200, a)); gr.addColorStop(0.5, lineColor(VPX, a)); gr.addColorStop(1, lineColor(2200, a));
    f.strokeStyle = gr; f.shadowColor = lineColor(VPX, a * 0.8); f.lineWidth = w;
    f.beginPath(); f.moveTo(VX, y); f.lineTo(VX + VW, y); f.stroke();
  }
  for (let i = -60; i <= 60; i++) {
    const X = i * CELL - offU, xb = VPX + X * ppu;
    if (xb < -4600 || xb > 6600) continue;
    const col = lineColor(xb, 1), gr = f.createLinearGradient(0, bot, 0, vy);
    gr.addColorStop(0, col); gr.addColorStop(0.85, lineColor(xb, 0.35)); gr.addColorStop(1, lineColor(xb, 0));
    f.strokeStyle = gr; f.shadowColor = col; f.lineWidth = 3;
    const k = 1 + 600 / (bot - vy);
    f.beginPath(); f.moveTo(VPX + (xb - VPX) * k, vy + (bot - vy) * k); f.lineTo(VPX + (xb - VPX) * 0.02, vy + 4); f.stroke();
  }
  f.restore();
}

// ------------------------------------------------------------------ rocket
const SHIP = S.r_ship, C0 = { x: SHIP.x + SHIP.w / 2, y: SHIP.y + SHIP.h / 2 };
const A0 = -0.37;
const NOZ = { x: -98, y: 8 };
const TARGET = { x: 1360, y: 330 };
const ship = { x: C0.x, y: C0.y, a: A0, vis: true, alpha: 1, onPad: true, jx: 0, jy: 0 };
let padDX = 0, padAlpha = 1, padAnchor = 0, graph = null, focus = { x: C0.x, y: C0.y };
const SUN_DX = MOB ? Math.round(C0.x - FOCUS.x / ZOOM + VW / 2 - 351) : 0;
const parts = [], debris = [];

function nozzle() {
  const c = Math.cos(ship.a), s = Math.sin(ship.a);
  return { x: ship.x + ship.jx + NOZ.x * c - NOZ.y * s, y: ship.y + ship.jy + NOZ.x * s + NOZ.y * c, c, s };
}
function puff(x, y, big) {
  parts.push({ kind: "smoke", x, y, vx: rnd(-90, -20), vy: rnd(-30, 25), r: rnd(6, 12) * (big ? 1.6 : 1), gr: rnd(30, 60),
               life: rnd(0.7, 1.2), t: 0, col: Math.random() < 0.5 ? "205,190,255" : "160,150,220" });
}
function spark(x, y, c, s, power) {
  parts.push({ kind: "spark", x, y, vx: -c * rnd(250, 480) * power + rnd(-40, 40), vy: -s * rnd(250, 480) * power + rnd(-40, 40),
               r: rnd(1.5, 3.2), life: rnd(0.2, 0.45), t: 0, col: Math.random() < 0.5 ? "120,245,255" : "190,250,255" });
}
function flame(power, t) {
  const n = nozzle(), L0 = (70 + Math.sin(t * 47) * 9 + Math.random() * 14) * power;
  f.save();
  f.globalCompositeOperation = "lighter";
  f.translate(n.x, n.y); f.rotate(ship.a + Math.PI);
  const layers = [[1.0, 26, "rgba(40,110,255,0.45)"], [0.72, 17, "rgba(40,235,255,0.75)"], [0.42, 9, "rgba(230,255,255,0.95)"]];
  for (const [k, w, col] of layers) {
    const len = L0 * k, ww = w * (0.75 + 0.25 * power);
    const gr = f.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0, col); gr.addColorStop(1, "rgba(40,180,255,0)");
    f.fillStyle = gr;
    f.beginPath(); f.moveTo(-4, -ww / 2);
    f.quadraticCurveTo(len * 0.45, -ww * 0.62, len, 0); f.quadraticCurveTo(len * 0.45, ww * 0.62, -4, ww / 2);
    f.closePath(); f.fill();
  }
  const glow = f.createRadialGradient(0, 0, 0, 0, 0, 46 * power);
  glow.addColorStop(0, "rgba(120,240,255,0.55)"); glow.addColorStop(1, "rgba(120,240,255,0)");
  f.fillStyle = glow; f.beginPath(); f.arc(0, 0, 46 * power, 0, 6.29); f.fill();
  f.restore();
}
function drawShip() {
  if (!ship.vis || !IMG.r_ship) return;
  f.save();
  f.globalAlpha = ship.alpha;
  f.translate(ship.x + ship.jx, ship.y + ship.jy); f.rotate(ship.a - A0);
  f.drawImage(IMG.r_ship, -SHIP.w / 2, -SHIP.h / 2);
  f.restore();
}
function explode() {
  const n = { x: ship.x, y: ship.y };
  parts.push({ kind: "flash", x: n.x, y: n.y, life: 0.45, t: 0 });
  for (let i = 0; i < 70; i++) {
    const a = rnd(0, 6.29), v = rnd(80, 620);
    parts.push({ kind: "fire", x: n.x, y: n.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(4, 15), life: rnd(0.35, 1.0), t: 0,
                 col: ["255,255,255", "130,248,255", "255,216,58", "255,120,60", "255,58,140"][Math.floor(rnd(0, 5))] });
  }
  for (let i = 0; i < 14; i++) puff(n.x + rnd(-30, 30), n.y + rnd(-20, 20), true);
  const K = 8, R = 200, a0 = rnd(0, 1);
  for (let i = 0; i < K; i++) {
    const aa = a0 + (i / K) * 6.283, ab = a0 + ((i + 1) / K) * 6.283 + 0.02, am = (aa + ab) / 2, v = rnd(220, 520);
    debris.push({ poly: [[0, 0], [Math.cos(aa) * R, Math.sin(aa) * R], [Math.cos(am) * R * 1.1, Math.sin(am) * R * 1.1], [Math.cos(ab) * R, Math.sin(ab) * R]],
                  x: ship.x, y: ship.y, vx: Math.cos(am) * v + 120, vy: Math.sin(am) * v - 120, a: ship.a - A0, va: rnd(-7, 7), t: 0, life: rnd(1.1, 1.7) });
  }
  ship.vis = false;
}
function stepFx(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t > p.life) { parts.splice(i, 1); continue; }
    if (p.vx !== undefined) { const dr = p.kind === "fire" ? Math.pow(0.08, dt) : Math.pow(0.4, dt); p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.kind === "smoke") p.r += p.gr * dt;
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.t += dt;
    if (d.t > d.life) { debris.splice(i, 1); continue; }
    d.vy += 820 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt;
  }
}
function drawFx() {
  for (const p of parts) {
    const k = p.t / p.life;
    if (p.kind === "smoke") {
      f.fillStyle = `rgba(${p.col},${0.42 * (1 - k)})`; f.beginPath(); f.arc(p.x, p.y, p.r, 0, 6.29); f.fill();
    } else if (p.kind === "flash") {
      const r = 40 + 260 * ease(k), gr = f.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - k)})`); gr.addColorStop(0.35, `rgba(130,245,255,${0.6 * (1 - k)})`); gr.addColorStop(1, "rgba(255,80,160,0)");
      f.save(); f.globalCompositeOperation = "lighter"; f.fillStyle = gr; f.beginPath(); f.arc(p.x, p.y, r, 0, 6.29); f.fill(); f.restore();
    } else {
      f.save(); f.globalCompositeOperation = "lighter";
      f.fillStyle = `rgba(${p.col},${1 - k})`; f.beginPath(); f.arc(p.x, p.y, p.r * (p.kind === "fire" ? 1 - 0.6 * k : 1), 0, 6.29); f.fill();
      f.restore();
    }
  }
  if (!IMG.r_ship) return;
  for (const d of debris) {
    f.save();
    f.globalAlpha = 1 - clamp((d.t - d.life + 0.5) / 0.5, 0, 1);
    f.translate(d.x, d.y); f.rotate(d.a);
    f.beginPath(); d.poly.forEach(([x, y], i) => (i ? f.lineTo(x, y) : f.moveTo(x, y))); f.closePath(); f.clip();
    f.drawImage(IMG.r_ship, -SHIP.w / 2, -SHIP.h / 2);
    f.restore();
  }
}

const GX = 110, GA = 700;
function drawGraph(col) {
  if (!graph || graph.pts.length < 2) return;
  f.save();
  f.beginPath();
  graph.pts.forEach((q, i) => (i ? f.lineTo(q.x - camX, q.y + camUpG) : f.moveTo(q.x - camX, q.y + camUpG)));
  f.strokeStyle = `rgb(${col})`; f.lineWidth = 5; f.lineCap = "round"; f.lineJoin = "round";
  f.shadowColor = `rgb(${col})`; f.shadowBlur = 16; f.stroke();
  f.restore();
}

// ------------------------------------------------------------------ global game state
let WAIT_SEC = 15, LAUNCH_SEC = 1.3, TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
const REWIND = 1.5;
let AFTER = 3.2;
let GROWTH = 0.07, MAX_MULT = 40;
const NCHIP = Object.keys(L).filter((k) => /^chip\d+$/.test(k)).length;
let phase = "wait", pt = 0, mult = 1, history = [];
const BET_STEPS = (window.RSG_BRIDGE && window.RSG_BRIDGE.betSteps) || [100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000];
const MIN_BET = BET_STEPS[0], MAX_BET = BET_STEPS[BET_STEPS.length - 1];
let balance = 0, balanceLoaded = false, defaultBetAdjusted = false, popup = null, toastState = null, shake = 0, time = 0, rewind = null;
const panels = [1, 2].map((n) => ({
  n, bet: 1000, state: "idle", stake: 0, betId: null, betRoundId: 0, busy: false, auto: false, acOn: false, acAt: 2
}));
const AC_STEPS = [1.5, 2, 3, 5, 10];
const fmt = (v) => (window.RSG_BRIDGE ? window.RSG_BRIDGE.fmtCoins(v) : Math.floor(Number(v) || 0).toLocaleString("en-US"));
const fmtShort = (v) => (window.RSG_BRIDGE && window.RSG_BRIDGE.fmtCoinsShort ? window.RSG_BRIDGE.fmtCoinsShort(v) : fmt(v));
const __bridge = () => window.RSG_BRIDGE || null;
const showToast = (msg) => { toastState = { msg: String(msg || ""), t: 0 }; };
const syncDefaultBets = () => {
  if (defaultBetAdjusted || !balanceLoaded || balance <= 0) return;
  defaultBetAdjusted = true;
  if (balance < panels[0].bet) {
    const affordable = [...BET_STEPS].reverse().find((s) => s <= balance) || MIN_BET;
    for (const p of panels) if (p.state === "idle") p.bet = affordable;
  }
};

// Synchronized global server state tracking
let globalRoundId = 0, serverPhase = "wait", serverPhaseStartedAt = 0, serverPhaseEndsAt = 0;
let serverRoundStartedAt = 0, serverClockOffsetMs = 0, lastServerStateAt = 0, stateSyncInFlight = false;
let liveBets = [], totalBetsCount = 0;
let myRoundBet = null; // Single non-cancelled bet for globalRoundId (queued | active | cashed | crashed)
let serverAutoBetFiredRound = 0;
let actionInFlight = false;
const myWonRounds = new Set(), serverPoppedBetIds = new Set();
const serverNow = () => Date.now() - serverClockOffsetMs;
const getWaitRemainingSec = () => {
  if (phase !== "wait") return 0;
  if (serverPhaseEndsAt > 0) return Math.max(0, (serverPhaseEndsAt - serverNow()) / 1000);
  return Math.max(0, WAIT_SEC - pt);
};
const hasBetThisRound = () => Boolean(
  (myRoundBet && myRoundBet.roundId === globalRoundId && myRoundBet.status !== "cancelled") ||
  panels.some((p) => p.state !== "idle" && p.betRoundId === globalRoundId)
);
const isBettingOpen = () => phase === "wait" && globalRoundId > 0 && getWaitRemainingSec() > 0.05;
const canCancelPanel = (p) => p.state === "queued" && isBettingOpen() && p.betRoundId === globalRoundId && !p.busy && !actionInFlight;
const canEditPanelControls = (p) => p.state === "idle" && !p.busy && !actionInFlight && !hasBetThisRound();

function resetRocket() {
  ship.x = C0.x; ship.y = C0.y; ship.a = A0; ship.vis = true; ship.onPad = true; ship.jx = ship.jy = 0;
  padDX = 0; graph = null;
}

function syncWorldFromFlyElapsed(elapsedSec) {
  const el = Math.max(0, elapsedSec);
  const m = Math.min(MAX_MULT, Math.exp(GROWTH * el));
  const rise = C0.y - TARGET.y;
  const H = GA * (m - 1);
  ship.x = Math.min(C0.x + GX * el, TARGET.x);
  ship.y = C0.y - Math.min(H, rise);
  camUpG = Math.max(0, H - rise);
  camUp = camUpG * 0.4;
  // Integrate approximate camera horizontal run from t = 0..el
  let simCamX = 0;
  const steps = Math.max(8, Math.min(48, Math.ceil(el * 12)));
  const stepDt = el / steps;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const ti = i * stepDt;
    const mi = Math.min(MAX_MULT, Math.exp(GROWTH * ti));
    const hi = GA * (mi - 1);
    const sx = Math.min(C0.x + GX * ti, TARGET.x);
    const sy = C0.y - Math.min(hi, rise);
    const ug = Math.max(0, hi - rise);
    if (i > 0) simCamX += (100 + 120 * Math.log(mi)) * stepDt;
    if (sx - C0.x > 200 || pts.length) {
      pts.push({ x: sx + simCamX, y: sy - ug });
    }
  }
  camX = simCamX;
  padAnchor = 0;
  padDX = -camX;
  ship.onPad = false;
  ship.vis = true;
  graph = { pts };
  if (pts.length >= 2) {
    const p1 = pts[pts.length - 2], p2 = pts[pts.length - 1];
    ship.a = clamp(Math.atan2(p2.y - p1.y, p2.x - p1.x), -1.15, -0.3);
  }
  focus = { x: ship.x, y: ship.y };
  if (MOB) { VX = focus.x - FOCUS.x / ZOOM; VY = focus.y - FOCUS.y / ZOOM; }
}

function triggerPopupForBet(m, winAmount, betAmount, betId, roundId) {
  if (betId) {
    if (serverPoppedBetIds.has(betId)) return;
    serverPoppedBetIds.add(betId);
  }
  if (roundId) myWonRounds.add(roundId);
  const multVal = Number(m) || mult || 1;
  const profit = Math.max(0, (Number(winAmount) || 0) - (Number(betAmount) || 0));
  popup = { t: 0, m: multVal, profit };
  __sfx("play", "U8");
  __sfx("play", multVal >= 10 ? "U2" : "U1");
}

function enterCrashPhase(forcedMult) {
  if (phase === "crash") return;
  if (typeof forcedMult === "number" && isFinite(forcedMult) && forcedMult >= 1) mult = forcedMult;
  phase = "crash"; pt = 0; shake = 0.35;
  __sfx("loop", "C3", false);
  __sfx("play", "C7");
  const hadActive = panels.some((p) => p.state === "active" || (p.state === "queued" && p.betRoundId === globalRoundId));
  if (hadActive) __sfx("play", "U3");
  for (const p of panels) {
    if (p.state === "active" || (p.state === "queued" && p.betRoundId === globalRoundId)) {
      if (myRoundBet && myRoundBet.betId === p.betId && myRoundBet.status !== "cashed") {
        myRoundBet = Object.assign({}, myRoundBet, { status: "crashed", winAmount: 0 });
      }
      p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0; p.busy = false;
    }
  }
}

function applyServerState(st) {
  if (!st || typeof st.roundId !== "number") return;
  lastServerStateAt = Date.now();
  if (typeof st.serverTime === "number" && isFinite(st.serverTime)) {
    serverClockOffsetMs = Date.now() - st.serverTime;
  }
  if (typeof st.waitMs === "number" && st.waitMs > 0) {
    WAIT_SEC = st.waitMs / 1000;
    TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
  }
  if (typeof st.launchMs === "number" && st.launchMs > 0) {
    LAUNCH_SEC = st.launchMs / 1000;
    TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
  }
  if (typeof st.afterMs === "number" && st.afterMs > 0) {
    AFTER = st.afterMs / 1000;
  }
  if (typeof st.growth === "number" && st.growth > 0) GROWTH = st.growth;
  if (typeof st.maxMult === "number" && st.maxMult > 1) MAX_MULT = st.maxMult;
  if (typeof st.balance === "number" && isFinite(st.balance)) {
    balance = st.balance;
    balanceLoaded = true;
    syncDefaultBets();
  }

  const prevRoundId = globalRoundId;
  const prevPhase = phase;
  const roundChanged = prevRoundId !== 0 && prevRoundId !== st.roundId;
  if (roundChanged) {
    myRoundBet = null;
    for (const p of panels) {
      if (p.betRoundId && p.betRoundId !== st.roundId && !p.busy) {
        p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0;
      }
    }
  }

  liveBets = Array.isArray(st.bets) ? st.bets : [];
  totalBetsCount = Number(st.totalBetsCount) || liveBets.length;

  const b = __bridge();
  const myUid = Number(b && b.getUserId ? b.getUserId() : 0);

  // Detect any newly cashed bets (manual or server auto-cashout) in liveBets
  for (const lb of liveBets) {
    if (!lb) continue;
    const isMine = (myUid > 0 && Number(lb.userId) === myUid) || panels.some((p) => p.betId && p.betId === lb.betId);
    if (isMine && Number(lb.roundId) === st.roundId && lb.status !== "cancelled") {
      if (!myRoundBet || myRoundBet.betId === lb.betId || myRoundBet.roundId !== st.roundId) {
        myRoundBet = Object.assign({}, myRoundBet || {}, lb);
      } else if (lb.status === "cashed" || lb.status === "crashed") {
        myRoundBet = Object.assign({}, myRoundBet, lb);
      }
    }
    if (lb.status !== "cashed") continue;
    if (isMine && !serverPoppedBetIds.has(lb.betId)) {
      for (const p of panels) {
        if (p.betId === lb.betId) {
          p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0; p.busy = false;
        }
      }
      myRoundBet = Object.assign({}, myRoundBet || {}, lb, { status: "cashed" });
      triggerPopupForBet(lb.cashoutMult, lb.winAmount, lb.betAmount, lb.betId, lb.roundId);
      // Sync wallet right away when server auto-cashout fires
      if (b) {
        b.api("/api/games/rsg-crash/session", "GET").then((d) => {
          if (d && typeof d.balance === "number") { balance = d.balance; balanceLoaded = true; }
          if (d && d.state) applyServerState(d.state);
        }).catch(() => {});
      }
    }
  }

  // Authoritative reconciliation of myBets / myRoundBet when present in HTTP responses
  if (Array.isArray(st.myBets)) {
    const serverCurrent = st.myBets.find((mb) => Number(mb.roundId) === st.roundId && mb.status !== "cancelled") || null;
    myRoundBet = serverCurrent ? Object.assign({}, serverCurrent) : null;
    for (const p of panels) {
      const live = st.myBets.find((mb) => Number(mb.roundId) === st.roundId && Number(mb.panelId) === p.n && (mb.status === "active" || mb.status === "queued"));
      if (live) {
        p.betId = live.betId;
        p.stake = Number(live.betAmount) || p.stake || p.bet;
        p.betRoundId = Number(live.roundId) || st.roundId;
        p.state = live.status === "active" ? "active" : "queued";
        if (typeof live.autoTargetMult === "number" && live.autoTargetMult >= 1.05) {
          p.acOn = true;
          p.acAt = live.autoTargetMult;
        }
      } else if (!p.busy) {
        p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0;
      }
    }
  } else if (st.myRoundBet && Number(st.myRoundBet.roundId) === st.roundId && st.myRoundBet.status !== "cancelled") {
    myRoundBet = Object.assign({}, st.myRoundBet);
  }

  if (Array.isArray(st.history)) {
    history = st.history.slice(-NCHIP).map((item) => {
      const m = Number(item.crashAt) || 1;
      const rid = Number(item.roundId) || 0;
      return { roundId: rid, m, win: m >= 2.0, wonBet: myWonRounds.has(rid) };
    });
  }

  globalRoundId = st.roundId;
  serverPhase = st.phase || "wait";
  serverPhaseStartedAt = Number(st.phaseStartedAt) || serverNow();
  serverPhaseEndsAt = Number(st.phaseEndsAt) || (serverPhaseStartedAt + WAIT_SEC * 1000);
  if (st.flightStartedAt) serverRoundStartedAt = Number(st.flightStartedAt);

  const nowS = serverNow();

  if (serverPhase === "wait") {
    const elSec = Math.max(0, (nowS - serverPhaseStartedAt) / 1000);
    pt = clamp(elSec, 0, WAIT_SEC);
    if (prevPhase !== "wait" || prevRoundId !== globalRoundId) {
      phase = "wait";
      mult = 1;
      camX = 0; camUpG = 0; rewind = null;
      resetRocket();
      padAlpha = prevRoundId === 0 ? 1 : 0;
      if (prevRoundId && prevRoundId !== globalRoundId) {
        for (const bd of [planets, sats]) for (const o of bd.arr) Object.assign(o, bd.make(false));
        // Pull authenticated session at start of every new round to guarantee wallet & myBets sync
        if (b && myUid > 0 && !Array.isArray(st.myBets)) {
          fetchGlobalState(true);
        }
      }
    }
  } else if (serverPhase === "launch") {
    const elSec = Math.max(0, (nowS - serverPhaseStartedAt) / 1000);
    pt = clamp(elSec, 0, LAUNCH_SEC);
    if (prevPhase !== "launch" || prevRoundId !== globalRoundId) {
      phase = "launch";
      mult = 1;
      camX = 0; camUpG = 0; rewind = null;
      resetRocket();
      padAlpha = 1;
    }
  } else if (serverPhase === "fly") {
    const startMs = serverRoundStartedAt || serverPhaseStartedAt || nowS;
    serverRoundStartedAt = startMs;
    const elapsedSec = Math.max(0, (nowS - startMs) / 1000);
    if (prevPhase !== "fly" || prevRoundId !== globalRoundId) {
      phase = "fly";
      pt = elapsedSec;
      for (const p of panels) {
        if (p.state === "queued" && p.betRoundId === globalRoundId) p.state = "active";
      }
      if (myRoundBet && myRoundBet.roundId === globalRoundId && myRoundBet.status === "queued") {
        myRoundBet = Object.assign({}, myRoundBet, { status: "active" });
      }
      __sfxMile = 0; __sfxRate = 0;
      if (elapsedSec < 0.45 && prevPhase === "launch") {
        padAnchor = camX; ship.onPad = false; ship.vis = true;
        graph = { pts: [] };
        __sfx("play", "C2");
        __sfx("loop", "C3", true);
      } else {
        syncWorldFromFlyElapsed(elapsedSec);
        __sfx("loop", "C3", true);
      }
    } else {
      pt = elapsedSec;
    }
    mult = Math.min(MAX_MULT, Math.exp(GROWTH * elapsedSec));
  } else if (serverPhase === "crash") {
    const crashMult = Number(st.crashAt) || Number(st.lastCrashMult) || mult || 1;
    const elSec = Math.max(0, (nowS - serverPhaseStartedAt) / 1000);
    if (prevPhase !== "crash" || prevRoundId !== globalRoundId) {
      if (prevPhase !== "fly" && elSec < 1.2) {
        syncWorldFromFlyElapsed(Math.max(0.05, Math.log(Math.max(1, crashMult)) / GROWTH));
      }
      enterCrashPhase(crashMult);
      pt = clamp(elSec, 0, AFTER);
      if (elSec >= 0.4) ship.vis = false;
    } else {
      mult = crashMult;
    }
  }
}

function fetchGlobalState(withAuthSession) {
  const b = __bridge();
  if (!b || stateSyncInFlight) return;
  stateSyncInFlight = true;
  const req = withAuthSession
    ? b.api("/api/games/rsg-crash/session", "GET")
    : b.api("/api/games/rsg-crash/state", "GET", undefined, { public: true });
  req.then((d) => {
    stateSyncInFlight = false;
    if (!d) return;
    if (typeof d.balance === "number") { balance = d.balance; balanceLoaded = true; syncDefaultBets(); }
    if (d.state) applyServerState(d.state);
    else if (typeof d.roundId === "number") applyServerState(d);
  }).catch(() => {
    stateSyncInFlight = false;
  });
}

// ------------------------------------------------------------------ panel actions
function cashout(p, autoTargetMult) {
  if (p.state !== "active" || phase !== "fly" || p.busy || actionInFlight || !p.betId || !__bridge()) return;
  p.busy = true;
  actionInFlight = true;
  const stake = p.stake, betId = p.betId, rid = p.betRoundId || globalRoundId;
  const reqMult = typeof autoTargetMult === "number" ? autoTargetMult : undefined;
  __bridge().api("/api/games/rsg-crash/cashout", "POST", { betId, autoTargetMult: reqMult }).then((data) => {
    p.busy = false;
    actionInFlight = false;
    if (typeof data.balance === "number") { balance = data.balance; balanceLoaded = true; }
    if (data && data.state) applyServerState(data.state);
    if (data && !data.crashed && Number(data.winAmount) > 0) {
      const m = Number(data.multiplier) || mult;
      const winAmt = Number(data.winAmount);
      p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0;
      myRoundBet = { betId, roundId: rid, panelId: p.n, betAmount: stake, status: "cashed", cashoutMult: m, winAmount: winAmt };
      triggerPopupForBet(m, winAmt, stake, betId, rid);
    } else if (data && data.crashed) {
      p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0;
      if (myRoundBet && myRoundBet.betId === betId) {
        myRoundBet = Object.assign({}, myRoundBet, { status: "crashed", winAmount: 0 });
      }
      const cm = Number(data.crashAt) || mult;
      if (phase === "fly") enterCrashPhase(cm);
    }
  }).catch((err) => {
    p.busy = false;
    actionInFlight = false;
    showToast((err && err.message) || "Cashout failed");
    fetchGlobalState(true);
  });
}

function placeBet(p) {
  if (p.state !== "idle" || p.busy || actionInFlight) return;
  if (!__bridge()) { showToast("Not connected"); return; }
  if (!isBettingOpen()) {
    showToast("Betting closed — wait next round");
    return;
  }
  if (hasBetThisRound()) {
    showToast("1 bet per round only");
    return;
  }
  if (balance < p.bet) {
    p.auto = false;
    showToast(balanceLoaded ? "Not enough points" : "Syncing balance...");
    return;
  }
  p.busy = true;
  actionInFlight = true;
  const amount = Math.floor(p.bet);
  const body = { betAmount: amount, panelId: p.n };
  if (p.acOn && p.acAt >= 1.05) body.autoTargetMult = p.acAt;
  __bridge().api("/api/games/rsg-crash/bet", "POST", body).then((data) => {
    p.busy = false;
    actionInFlight = false;
    if (typeof data.balance === "number") { balance = data.balance; balanceLoaded = true; }
    p.betId = data.betId;
    p.stake = Number(data.betAmount) || amount;
    p.betRoundId = Number(data.roundId) || globalRoundId;
    p.state = "queued";
    myRoundBet = {
      betId: data.betId,
      roundId: p.betRoundId,
      panelId: p.n,
      betAmount: p.stake,
      autoTargetMult: typeof data.autoTargetMult === "number" ? data.autoTargetMult : (p.acOn ? p.acAt : null),
      status: "queued",
      cashoutMult: null,
      winAmount: 0,
    };
    __sfx("play", "C8");
    if (data && data.state) applyServerState(data.state);
  }).catch((err) => {
    p.busy = false;
    actionInFlight = false;
    p.auto = false;
    showToast((err && err.message) || "Bet failed");
    fetchGlobalState(true);
  });
}

function pressMain(p) {
  if (p.busy || actionInFlight) return;
  if (p.state === "active") {
    if (phase !== "fly") return;
    return cashout(p);
  }
  __sfx("play", "U4");
  if (p.state === "queued") {
    if (!canCancelPanel(p)) {
      showToast("Bet locked — round starting");
      return;
    }
    if (!p.betId || !__bridge()) return;
    p.busy = true;
    actionInFlight = true;
    __bridge().api("/api/games/rsg-crash/cancel", "POST", { betId: p.betId }).then((data) => {
      p.busy = false;
      actionInFlight = false;
      if (typeof data.balance === "number") { balance = data.balance; balanceLoaded = true; }
      p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0; p.auto = false;
      myRoundBet = null;
      if (data && data.state) applyServerState(data.state);
    }).catch((err) => {
      p.busy = false;
      actionInFlight = false;
      showToast((err && err.message) || "Cancel failed");
      fetchGlobalState(true);
    });
    return;
  }
  placeBet(p);
}

function toggleAuto(p) {
  const next = !p.auto;
  // Strict 1-bet-per-round: enable auto-bet on at most 1 panel at a time
  if (next) {
    for (const other of panels) {
      if (other.n !== p.n) other.auto = false;
    }
  }
  p.auto = next;
  __sfx("play", p.auto ? "U7" : "U6");
  if (p.auto && isBettingOpen() && !hasBetThisRound() && p.state === "idle" && !p.busy && !actionInFlight) {
    serverAutoBetFiredRound = globalRoundId;
    placeBet(p);
  }
}
function toggleAutoCash(p) {
  if (!canEditPanelControls(p)) {
    showToast(hasBetThisRound() ? "Auto collect locked for this round" : "Wait for next round");
    return;
  }
  p.acOn = !p.acOn;
  __sfx("play", "U6");
}
function stepAutoCash(p) {
  if (!canEditPanelControls(p)) {
    showToast(hasBetThisRound() ? "Auto collect locked for this round" : "Wait for next round");
    return;
  }
  p.acAt = AC_STEPS[(AC_STEPS.indexOf(p.acAt) + 1) % AC_STEPS.length];
  __sfx("play", "U6");
}
function adjust(p, how) {
  if (!canEditPanelControls(p)) return;
  __sfx("play", "U5");
  const idx = BET_STEPS.findIndex((s) => s >= p.bet);
  let v = p.bet;
  if (how === "minus") v = BET_STEPS[Math.max(0, (idx === -1 ? BET_STEPS.length - 1 : idx) - 1)];
  else if (how === "plus") v = BET_STEPS[Math.min(BET_STEPS.length - 1, idx === -1 ? BET_STEPS.length - 1 : (BET_STEPS[idx] > p.bet ? idx : idx + 1))];
  else if (how === "min") v = MIN_BET;
  else if (how === "max") v = Math.max(MIN_BET, Math.min(MAX_BET, Math.floor(balance || MAX_BET)));
  else if (how === "half") v = Math.floor(p.bet / 2);
  else if (how === "dbl") v = Math.floor(p.bet * 2);
  p.bet = Math.floor(clamp(v, MIN_BET, MAX_BET));
}

// ------------------------------------------------------------------ update loop
function update(dt) {
  time += dt; pt += dt;

  // Fallback heartbeat sync if WS hasn't pushed recently
  const nowMs = Date.now();
  const staleMs = phase === "fly" ? 450 : 1000;
  if (nowMs - lastServerStateAt > staleMs && !stateSyncInFlight) {
    fetchGlobalState(false);
  }

  if (phase === "wait" || phase === "launch") {
    const __cs = Math.floor(phase === "wait" ? pt : WAIT_SEC + pt);
    if (__cs !== __sfxCd) { __sfxCd = __cs; if (__cs > 0 && __cs < Math.ceil(TOTAL_PREP_SEC)) __sfx("play", "C1"); }
  } else __sfxCd = -1;

  let ground = 0;
  if (phase === "wait") {
    pt = Math.min(WAIT_SEC, pt);
    // Strict 1-bet-per-round auto-bet: fire ONLY during open wait phase on at most 1 panel
    if (isBettingOpen() && !hasBetThisRound() && !actionInFlight && serverAutoBetFiredRound !== globalRoundId) {
      const autoPanel = panels.find((p) => p.auto && p.state === "idle" && !p.busy);
      if (autoPanel) {
        serverAutoBetFiredRound = globalRoundId;
        placeBet(autoPanel);
      }
    }
  } else if (phase === "launch") {
    pt = Math.min(LAUNCH_SEC, pt);
    const k = clamp(pt / LAUNCH_SEC, 0, 1);
    const amp = 1 + 3.5 * k;
    ship.jx = rnd(-amp, amp); ship.jy = rnd(-amp, amp);
    if (Math.random() < dt * 30) { const n = nozzle(); puff(n.x + rnd(-6, 6), n.y + rnd(-4, 10)); }
    if (Math.random() < dt * 14) puff(rnd(S.r_base_back.x, S.r_base_back.x + S.r_base_back.w), S.r_shadow.y + rnd(-6, 6));
  } else if (phase === "fly") {
    const elapsed = serverRoundStartedAt > 0 ? Math.max(0, (serverNow() - serverRoundStartedAt) / 1000) : pt;
    pt = elapsed;
    mult = Math.min(MAX_MULT, Math.exp(GROWTH * elapsed));

    for (const p of panels) {
      if (p.state === "active" && !p.busy && p.acOn && mult >= p.acAt) {
        cashout(p, p.acAt);
      }
    }
    if (__sfxMile < __SFX_MILES.length && mult >= __SFX_MILES[__sfxMile]) {
      while (__sfxMile < __SFX_MILES.length && mult >= __SFX_MILES[__sfxMile]) __sfxMile++;
      __sfx("play", "C4");
    }
    const __r = 1 + Math.min(0.6, Math.log10(Math.max(1, mult)) * 0.35);
    if (Math.abs(__r - __sfxRate) > 0.005) { __sfxRate = __r; __sfx("rate", "C3", __r); }

    const H = GA * (mult - 1), rise = C0.y - TARGET.y;
    ship.x = Math.min(C0.x + GX * pt, TARGET.x); ship.y = C0.y - Math.min(H, rise);
    camUpG = Math.max(0, H - rise);
    ship.jx = rnd(-0.8, 0.8); ship.jy = rnd(-0.8, 0.8);
    ground = 100 + 120 * Math.log(Math.max(1, mult));
    const n = nozzle();
    if (Math.random() < dt * 40) spark(n.x, n.y, n.c, n.s, 1);
  } else if (phase === "crash") {
    pt = Math.min(AFTER, pt);
    if (pt < 0.35) { ship.jx = rnd(-6, 6); ship.jy = rnd(-6, 6); }
    else if (ship.vis) explode();
    ground = pt < REWIND ? (160 + 120 * Math.log(Math.max(1, mult))) * (pt < 0.35 ? 1 : Math.max(0, 1 - (pt - 0.35) / 1.0)) : 0;
    if (pt >= REWIND) {
      if (!rewind) rewind = { x: camX, up: camUpG, fx: focus.x, fy: focus.y };
      const k = ease((pt - REWIND) / (AFTER - REWIND));
      camX = rewind.x * (1 - k); camUpG = rewind.up * (1 - k);
      focus = { x: rewind.fx + (C0.x - rewind.fx) * k, y: rewind.fy + (C0.y - rewind.fy) * k };
    }
    if (pt >= AFTER - 0.02) {
      camX = 0; camUpG = 0; rewind = null; resetRocket(); padAlpha = 0;
    }
  }

  if (phase !== "crash") focus = { x: ship.x, y: ship.y };
  camX += ground * dt; cloudT += dt * clamp(ground / 160, 0, 1);
  camUp = camUpG * 0.4;
  if (MOB) { VX = focus.x - FOCUS.x / ZOOM; VY = focus.y - FOCUS.y / ZOOM; }
  if (phase === "fly") {
    if (!graph) graph = { pts: [] };
    const q = { x: ship.x + camX, y: ship.y - camUpG }, pr = graph.pts[graph.pts.length - 1];
    if (pr || ship.x - (C0.x + padDX) > 200) graph.pts.push(q);
    while (graph.pts.length > 2 && graph.pts[1].x - camX < VX - 40) graph.pts.shift();
    if (pr && q.x - pr.x > 0.5) {
      const ta = clamp(Math.atan2(q.y - pr.y, q.x - pr.x), -1.15, -0.3);
      ship.a += (ta - ship.a) * Math.min(1, dt * 4);
    }
  }
  if (phase === "fly" || phase === "crash") padDX = -(camX - padAnchor);
  padAlpha = Math.min(1, padAlpha + dt * 2.5);
  if (shake > 0) shake -= dt;
  if (popup) { popup.t += dt; if (popup.t > 2.2) popup = null; }
  if (toastState) { toastState.t += dt; if (toastState.t > 1.9) toastState = null; }
  wrapBand(cubes, "ground"); wrapBand(clouds, "clouds"); wrapBand(planets, "planets", true); wrapBand(sats, "sats", true);
  stepFx(dt);
}

// ------------------------------------------------------------------ draw
function sprite(k, x, y, o = {}) {
  const im = IMG[k]; if (!im) return;
  const s = o.s || 1;
  if (!o.r && s === 1) return f.drawImage(im, x, y);
  f.save(); f.translate(x + im.width * s / 2, y + im.height * s / 2); f.rotate(o.r || 0); f.scale(s, s);
  f.drawImage(im, -im.width / 2, -im.height / 2); f.restore();
}
function tileX(k, x0, y, period, sx = 0, rightOnly = false) {
  const im = IMG[k]; if (!im) return;
  let x = rightOnly ? x0 : x0 - Math.ceil((x0 - VX + period) / period) * period;
  if (rightOnly) while (x + period < VX) x += period;
  for (; x < VX + VW; x += period) f.drawImage(im, sx, 0, period, im.height, x, y, period, im.height);
}
function drawScene() {
  f.setTransform(ZOOM, 0, 0, ZOOM, -VX * ZOOM, -VY * ZOOM);
  let [dx, dy] = off("sky");
  const B = S.bg_back;
  f.fillStyle = skyTop; f.fillRect(VX, VY, VW, VH);
  const by = B.y + dy, bx = B.x + dx;
  tileX("bg_back", bx, by, B.w);
  [dx, dy] = off("stars");
  const calm = phase === "wait" || phase === "launch" ? 1 : Math.max(0, 1 - pt / 1.5);
  for (const s of stars) {
    const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 6.283 / s.per + s.ph))) * (phase === "fly" ? Math.max(0.3, calm) : 1);
    f.save(); f.globalAlpha = a; f.shadowColor = "#ffd6ff"; f.shadowBlur = 8; f.fillStyle = "#fff4ff";
    f.beginPath(); f.arc(s.x + dx, s.y + dy, s.r / ZOOM, 0, 6.29); f.fill(); f.restore();
  }
  const [pdx, pdy] = off("planets"), keepOut = [];
  for (const k of PLANETS) keepOut.push([S[k].x + pdx, S[k].y + pdy, S[k].w, S[k].h]);
  for (const p of planets.arr) keepOut.push([p.x + pdx, p.y + pdy, p.w * p.s, p.h * p.s]);
  for (const s of skyStars) {
    const x = VX - 50 + (((s.x + dx - VX) % SKY_SPAN) + SKY_SPAN) % SKY_SPAN;
    let y = s.y + dy;
    if (y > VY + VH + 20) y -= SKY_V * Math.ceil((y - VY - VH - 20) / SKY_V);
    if (y < VY - 20 || y > VY + VH + 20 || x > VX + VW + 20) continue;
    if (keepOut.some(([bx, by, bw, bh]) => x > bx - 12 && x < bx + bw + 12 && y > by - 12 && y < by + bh + 12)) continue;
    f.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 6.283 / s.per + s.ph));
    const d = 24 * s.s / ZOOM; f.drawImage(starDot, x - d / 2, y - d / 2, d, d);
  }
  f.globalAlpha = 1;
  [dx, dy] = off("planets");
  for (const k of PLANETS) sprite(k, S[k].x + dx, S[k].y + dy);
  for (const p of planets.arr) sprite(p.k, p.x + dx, p.y + dy, { s: p.s });
  [dx, dy] = off("sun");
  sprite("sun", S.sun.x + dx + SUN_DX, S.sun.y + dy);
  sprite("grid_sky", S.grid_sky.x + dx, S.grid_sky.y + dy);
  [dx, dy] = off("sats");
  for (const s of sats.arr) sprite(s.k, s.x + dx, s.y + dy, { s: s.s, r: s.r + time * s.spin });
  [dx, dy] = off("clouds");
  for (const c of clouds.arr) sprite(c.k, c.x + dx - cloudT * c.drift, c.y + dy, { s: c.s });
  [dx, dy] = off("city");
  tileX("city", 1196 + dx, S.city.y + dy, 3530, 1196 - S.city.x, true);
  [dx, dy] = off("ground");
  for (const c of cubes.arr) {
    const bob = Math.sin(time * 6.283 / c.per + c.ph) * c.amp;
    sprite(c.k, c.x + dx, c.y + dy + bob, { s: c.s, r: c.r });
  }
  const Fl = S.bg_front;
  tileX("bg_front", Fl.x + dx, Fl.y + camUp * PX.sky[1], Fl.w - 40, 20);
  grid();
  f.save(); f.translate(padDX, camUpG);
  sprite("r_shadow", S.r_shadow.x, S.r_shadow.y);
  sprite("r_base_back", S.r_base_back.x, S.r_base_back.y);
  if (ship.onPad) { f.translate(-padDX, -camUpG); ship.alpha = padAlpha; drawShip(); f.translate(padDX, camUpG); }
  sprite("r_base_front", S.r_base_front.x + (phase === "launch" ? ship.jx * 0.3 : 0), S.r_base_front.y + (phase === "launch" ? ship.jy * 0.3 : 0));
  f.restore();
  f.globalAlpha = phase === "crash" ? 1 - clamp((pt - 1.0) / 0.45, 0, 1) : 1;
  drawGraph(phase === "crash" ? "255,58,92" : "64,240,255");
  f.globalAlpha = 1;
  if (phase === "launch") flame(0.35 + 0.4 * (pt / LAUNCH_SEC), time);
  if (phase === "fly") flame(1, time);
  if (!ship.onPad) { ship.alpha = 1; drawShip(); }
  drawFx();
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.globalCompositeOperation = "destination-in";
  if (MOB || !IMG.field) { f.fillStyle = "#000"; f.beginPath(); f.roundRect(0, 0, SF.w, SF.h, 12); f.fill(); }
  else f.drawImage(IMG.field, 0, 0);
  f.globalCompositeOperation = "source-over";
}

// Compact translucent glass feed along upper-left edge of playfield (real bettors only)
function truncName(ctx, str, maxW) {
  const s = String(str || "Player").trim() || "Player";
  if (ctx.measureText(s).width <= maxW) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + "…").width > maxW) {
    out = out.slice(0, -1);
  }
  return out + "…";
}

function drawLiveBets() {
  if (!liveBets.length) return;
  const maxShow = MOB ? 5 : 5;
  const cardW = MOB ? 286 : 276;
  const rowH = MOB ? 42 : 34;
  const gap = MOB ? 7 : 6;
  const x0 = SF.x + (MOB ? 16 : 18);
  const y0 = SF.y + (MOB ? 16 : 16);
  const padX = MOB ? 12 : 10;
  const fsName = MOB ? 22 : 17;
  const fsAmt = MOB ? 21 : 16;
  const fsTag = MOB ? 19 : 15;
  const b = __bridge();
  const myUid = b && b.getUserId ? b.getUserId() : 0;

  g.save();
  g.globalAlpha = popup ? 0.72 : 0.94;
  const shown = liveBets.slice(0, maxShow);
  for (let i = 0; i < shown.length; i++) {
    const item = shown[i];
    const y = y0 + i * (rowH + gap);
    const isMe = Boolean(myUid && Number(item.userId) === myUid);
    const isCashed = item.status === "cashed";
    const isCrashed = item.status === "crashed";

    // Card shell
    g.fillStyle = isCashed ? "rgba(10, 32, 36, 0.68)" : isCrashed ? "rgba(32, 12, 24, 0.60)" : "rgba(10, 9, 26, 0.62)";
    g.strokeStyle = isCashed
      ? "rgba(45, 245, 175, 0.58)"
      : isCrashed
        ? "rgba(255, 58, 92, 0.45)"
        : isMe
          ? "rgba(255, 216, 58, 0.65)"
          : "rgba(0, 232, 255, 0.34)";
    g.lineWidth = isMe ? 2 : 1.5;
    g.beginPath();
    g.roundRect(x0, y, cardW, rowH, MOB ? 11 : 9);
    g.fill();
    g.stroke();

    // Accent bar on left
    const dotColor = isCashed ? "#35F5AC" : isCrashed ? "#FF3A5C" : isMe ? "#FFD83A" : "#00E8FF";
    g.fillStyle = dotColor;
    g.beginPath();
    g.arc(x0 + padX + 3, y + rowH / 2, MOB ? 4.2 : 3.5, 0, Math.PI * 2);
    g.fill();

    // Optional right-side multiplier tag if cashed
    let rightEdge = x0 + cardW - padX;
    if (isCashed && item.cashoutMult) {
      const mTxt = Number(item.cashoutMult).toFixed(2) + "x";
      g.font = `700 ${fsTag}px RajB, Arial, sans-serif`;
      const mW = g.measureText(mTxt).width + (MOB ? 14 : 11);
      const mH = MOB ? 26 : 22;
      const mx = rightEdge - mW;
      const my = y + (rowH - mH) / 2;
      g.fillStyle = "rgba(53, 245, 172, 0.2)";
      g.beginPath();
      g.roundRect(mx, my, mW, mH, 6);
      g.fill();
      g.fillStyle = "#4BFFB8";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(mTxt, mx + mW / 2, y + rowH / 2 + 1);
      rightEdge = mx - (MOB ? 8 : 6);
    }

    // Bet amount
    const amtTxt = fmtShort(item.betAmount);
    g.font = `700 ${fsAmt}px RajS, Arial, sans-serif`;
    const amtW = g.measureText(amtTxt).width;
    g.fillStyle = isCashed ? "#B8FFE4" : isCrashed ? "#FF9AAA" : "#9EE8FF";
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(amtTxt, rightEdge, y + rowH / 2 + 1);

    // Player name (truncated cleanly before amount)
    const nameX = x0 + padX + (MOB ? 14 : 11);
    const maxNameW = Math.max(40, rightEdge - amtW - nameX - (MOB ? 10 : 8));
    g.font = `700 ${fsName}px RajB, Arial, sans-serif`;
    g.fillStyle = isMe ? "#FFD83A" : "#EEF3FF";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(truncName(g, item.userName, maxNameW), nameX, y + rowH / 2 + 1);
  }

  if (totalBetsCount > maxShow) {
    const my = y0 + shown.length * (rowH + gap);
    const moreTxt = `+${totalBetsCount - maxShow} players`;
    g.font = `700 ${MOB ? 18 : 14}px RajS, Arial, sans-serif`;
    const mw = g.measureText(moreTxt).width + 20;
    const mh = MOB ? 28 : 22;
    g.fillStyle = "rgba(10, 9, 26, 0.56)";
    g.strokeStyle = "rgba(150, 165, 215, 0.35)";
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(x0, my, mw, mh, 7);
    g.fill();
    g.stroke();
    g.fillStyle = "#B8C4EC";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(moreTxt, x0 + mw / 2, my + mh / 2 + 1);
  }
  g.restore();
}

const HIST_WIN = "#00E8FF", HIST_LOSE = "#FF3A5C", HIST_DX = MOB ? 34 : 0;
const SDY = MOB ? L.mult_fly.y - L.crash_val.y : 0;
const HUDI = MOB ? { x: 818, y: 30, s: 64 } : { x: 1704, y: 10, s: 56 }, HSTEP = HUDI.s + 10;

function drawUI() {
  ui("hud");
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(cv, HUDI.x - 4, HUDI.y - 6, 2 * HSTEP, HUDI.s + 12, HUDI.x - 4 + HSTEP, HUDI.y - 6, 2 * HSTEP, HUDI.s + 12);
  g.drawImage(cv, HUDI.x - 8, HUDI.y - 6, 2, HUDI.s + 12, HUDI.x - 6, HUDI.y - 6, HSTEP + 2, HUDI.s + 12);
  g.restore();
  text("balance", fmt(balance) + " PTS", MOB ? { maxW: 360 } : { align: "left", maxW: 280 });

  for (let s = 0; s < NCHIP; s++) {
    const slot = L["chip" + (s + 1)];
    g.save(); g.globalAlpha = 0.55;
    ui("chip_grey", slot.x - L.chip1.x + HIST_DX, slot.y - L.chip1.y);
    g.restore();
    text("chip" + (s + 1) + "_lbl", "—", { color: "#6e7aa8", alpha: 0.45, dx: HIST_DX, maxW: 96 });
  }
  const offN = NCHIP - history.length;
  history.forEach((h, i) => {
    const s = offN + i, slot = L["chip" + (s + 1)], [k, ref] = h.win ? ["chip_cyan", "chip2"] : ["chip_mag", "chip4"];
    const a = 0.45 + 0.55 * (s / Math.max(1, NCHIP - 1));
    g.save(); g.globalAlpha = a;
    ui(k, slot.x - L[ref].x + HIST_DX, slot.y - L[ref].y);
    if (h.wonBet) {
      g.fillStyle = "#FFD83A";
      g.beginPath();
      g.arc(slot.x + HIST_DX + slot.w - 14, slot.y + 14, 5, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    text("chip" + (s + 1) + "_lbl", h.m.toFixed(2) + "x", { color: h.win ? HIST_WIN : HIST_LOSE, alpha: a, dx: HIST_DX, maxW: 96 });
  });

  if (phase === "wait" || phase === "launch") {
    const remSec = getWaitRemainingSec();
    const waitLabel = phase === "wait"
      ? `WAITING FOR NEXT ROUND · ${Math.ceil(remSec)}s`
      : "LAUNCHING...";
    text("wait_cap", waitLabel, { dy: SDY, color: "#E8F0FF", maxW: MOB ? 640 : 540 });
    ui("track", 0, SDY);
    const fl = U.fill;
    const elapsedPrep = phase === "wait"
      ? clamp(WAIT_SEC - remSec, 0, WAIT_SEC)
      : WAIT_SEC + clamp(pt, 0, LAUNCH_SEC);
    const k = clamp(elapsedPrep / TOTAL_PREP_SEC, 0, 1);
    const full = U.track.w;
    if (IMG.ui_fill && k > 0) g.drawImage(IMG.ui_fill, 0, 0, Math.min(IMG.ui_fill.width, fl.w), fl.h, fl.x, fl.y + SDY, full * k, fl.h);
  } else if (phase === "fly") {
    text("mult_fly", mult.toFixed(2) + "x");
  } else if (phase === "crash") {
    text("crash_cap", "CRASHED!", { dy: SDY, dx: fit("crash_val").cx - fit("crash_cap").cx });
    text("crash_val", mult.toFixed(2) + "x", { dy: SDY });
  }

  ui("panel1"); ui("panel2");
  const roundHasBet = hasBetThisRound();
  const waitOpen = isBettingOpen();
  for (const p of panels) {
    const dx = p.n === 1 ? 0 : L.p2_main.x - L.p1_main.x, pre = "p" + p.n + "_";
    if (p.auto) ui("auto_on", p.n === 1 ? 0 : L.p2_auto.x - L.p1_auto.x, p.n === 1 ? 0 : L.p2_auto.y - L.p1_auto.y);
    if (p.acOn) ui("ac_on", p.n === 1 ? 0 : L.p2_acs.x - L.p1_acs.x, p.n === 1 ? 0 : L.p2_acs.y - L.p1_acs.y);
    text(pre + "bet_val", fmt(p.bet), { maxW: MOB ? 240 : 160 });
    if (p.state === "idle") {
      const blocked = !waitOpen || roundHasBet;
      g.save();
      if (blocked) g.globalAlpha = 0.58;
      ui("btn_bet", dx);
      if (!roundHasBet && waitOpen) {
        text(pre + "bet_lbl", "PLAY");
        text(pre + "bet_sub", fmt(p.bet) + " PTS", { maxW: MOB ? 360 : 220 });
      } else if (myRoundBet && myRoundBet.roundId === globalRoundId && myRoundBet.status === "cashed" && Number(myRoundBet.panelId) === p.n) {
        const profitVal = Math.max(0, (Number(myRoundBet.winAmount) || 0) - (Number(myRoundBet.betAmount) || 0));
        text(pre + "bet_lbl", "COLLECTED", { maxW: MOB ? 360 : 220 });
        text(pre + "bet_sub", "+" + fmt(profitVal) + " PTS", { maxW: MOB ? 360 : 220 });
      } else if (roundHasBet) {
        text(pre + "bet_lbl", "WAIT", { maxW: MOB ? 360 : 220 });
        text(pre + "bet_sub", "1 bet per round", { maxW: MOB ? 360 : 220 });
      } else {
        text(pre + "bet_lbl", "WAIT", { maxW: MOB ? 360 : 220 });
        text(pre + "bet_sub", "betting closed", { maxW: MOB ? 360 : 220 });
      }
      g.restore();
    } else if (p.state === "queued") {
      const canCancel = waitOpen && p.betRoundId === globalRoundId;
      g.save();
      if (!canCancel) g.globalAlpha = 0.72;
      ui("btn_cancel", dx);
      if (canCancel) {
        text(pre + "cancel_lbl", "CANCEL");
        text(pre + "cancel_sub", `locked in ${Math.ceil(getWaitRemainingSec())}s`, { maxW: MOB ? 360 : 220 });
      } else {
        text(pre + "cancel_lbl", "LOCKED");
        text(pre + "cancel_sub", "launching...", { maxW: MOB ? 360 : 220 });
      }
      g.restore();
    } else {
      ui("btn_cashout", dx);
      text(pre + "cashout_lbl", "COLLECT");
      text(pre + "cashout_sub", fmt(p.stake * (phase === "fly" ? mult : 1)) + " PTS", { maxW: MOB ? 360 : 220 });
    }
    text(pre + "acv", p.acAt.toFixed(2) + "x");
  }

  if (popup) {
    const k = popup.t < 0.25 ? ease(popup.t / 0.25) : popup.t > 1.9 ? 1 - (popup.t - 1.9) / 0.3 : 1;
    g.save(); g.globalAlpha = clamp(k, 0, 1);
    const P = U.popup, cx = P.x + P.w / 2, cy = P.y + P.h / 2, s = 0.85 + 0.15 * clamp(k, 0, 1);
    g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
    ui("popup");
    text("pop_cap", "YOU COLLECTED");
    text("pop_val", popup.m.toFixed(2) + "x");
    text("pop_sub", "+" + fmt(popup.profit) + " PTS", { maxW: MOB ? 560 : 400 });
    g.restore();
  }
  if (toastState && toastState.msg) {
    const alpha = toastState.t < 0.15 ? toastState.t / 0.15 : toastState.t > 1.55 ? Math.max(0, (1.9 - toastState.t) / 0.35) : 1;
    g.save();
    g.globalAlpha = clamp(alpha, 0, 1);
    const fs = MOB ? 36 : 26;
    g.font = `700 ${fs}px RajB, Arial, sans-serif`;
    const tw = Math.min(CW - 120, Math.max(260, g.measureText(toastState.msg).width + 64));
    const th = MOB ? 76 : 56;
    const tx = (CW - tw) / 2, ty = MOB ? 1205 : 700;
    g.fillStyle = "rgba(11,10,24,0.92)";
    g.strokeStyle = "#FF3A5C";
    g.lineWidth = 3;
    g.beginPath(); g.roundRect(tx, ty, tw, th, 16); g.fill(); g.stroke();
    g.fillStyle = "#FFFFFF"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(toastState.msg, CW / 2, ty + th / 2 + 1, tw - 32);
    g.restore();
  }
}

function render() {
  drawScene();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#0b0a18"; g.fillRect(0, 0, CW, CH);
  if (IMG.backdrop) g.drawImage(IMG.backdrop, 0, 0, CW, CH);
  ui("deck");
  ui("field_frame");
  const sx = shake > 0 ? rnd(-6, 6) * shake / 0.35 : 0, sy = shake > 0 ? rnd(-6, 6) * shake / 0.35 : 0;
  g.drawImage(fc, SF.x + sx, SF.y + sy);
  drawLiveBets();
  drawUI();
}
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ input
const HIT = [];
for (const n of [1, 2]) {
  HIT.push([L["p" + n + "_main"], () => pressMain(panels[n - 1])]);
  HIT.push([L["p" + n + "_auto"], () => toggleAuto(panels[n - 1])]);
  const sw = L["p" + n + "_acs"], vf = L["p" + n + "_acf"];
  HIT.push([{ x: sw.x, y: sw.y, w: Math.max(sw.w, vf.x - sw.x - 8), h: sw.h }, () => toggleAutoCash(panels[n - 1])]);
  HIT.push([vf, () => stepAutoCash(panels[n - 1])]);
  for (const k of ["minus", "plus", "min", "half", "dbl", "max"]) HIT.push([L["p" + n + "_" + k], () => adjust(panels[n - 1], k)]);
}
function toCanvas(e) {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return [-1, -1];
  return [(e.clientX - r.left) * (CW / r.width), (e.clientY - r.top) * (CH / r.height)];
}
HIT.push([{ x: HUDI.x + 2 * HSTEP, y: HUDI.y, w: HUDI.s, h: HUDI.s }, () => { if (window.parent !== window) window.parent.postMessage({ rsg: 'how' }, '*'); }]);
const hitAt = ([x, y]) => HIT.find(([b]) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
let lastPointerDownAt = 0, lastHitAt = 0, lastHitRef = null;
function handleCanvasTap(e) {
  const now = performance.now();
  // Suppress synthetic click emitted right after pointerdown on Android WebView / mobile Safari
  if (e.type === "click" && now - lastPointerDownAt < 500) return;
  if (e.type === "pointerdown") {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    lastPointerDownAt = now;
  }
  const h = hitAt(toCanvas(e));
  if (!h) return;
  if (h === lastHitRef && now - lastHitAt < 120) return;
  lastHitRef = h;
  lastHitAt = now;
  h[1]();
}
cv.addEventListener("pointerdown", (e) => {
  if (e.cancelable) e.preventDefault();
  handleCanvasTap(e);
});
cv.addEventListener("click", handleCanvasTap);
cv.addEventListener("pointermove", (e) => { cv.style.cursor = hitAt(toCanvas(e)) ? "pointer" : "default"; });
addEventListener("keydown", (e) => { if (e.code === "Space") { e.preventDefault(); pressMain(panels[0]); } });
window.addEventListener("online", () => { fetchGlobalState(true); });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) fetchGlobalState(true);
});

// ------------------------------------------------------------------ boot
requestAnimationFrame(frame);

Promise.all(FONTS.map(([fam, url]) => new FontFace(fam, `url(${url})`).load().then((ff) => document.fonts.add(ff)).catch(() => {}))).then(() => {
  Object.keys(FIT).forEach((k) => { delete FIT[k]; });
});

for (const [k, s] of Object.entries(S)) if (s && s.f) load(k, s.f);
for (const k of Object.keys(U)) if (k !== "layout") load("ui_" + k, (MOB ? "m/" : "") + k + ".png");
load("backdrop", (MOB ? "m/" : "") + "backdrop.jpg");
load("bg_back", S.bg_back.f).then(() => {
  if (!IMG.bg_back) return;
  const t = document.createElement("canvas").getContext("2d");
  t.drawImage(IMG.bg_back, 0, 0, 1, 1, 0, 0, 1, 1);
  try { const p = t.getImageData(0, 0, 1, 1).data; skyTop = `rgb(${p[0]},${p[1]},${p[2]})`; } catch (e) { skyTop = "rgb(39,16,71)"; }
});

(async () => {
  const b = __bridge();
  if (!b) return;
  b.onBalance((val) => { balance = val; balanceLoaded = true; syncDefaultBets(); });
  b.onCrashEvent((st) => { applyServerState(st); });
  b.onAuth(() => { fetchGlobalState(true); });
  fetchGlobalState(false);
  await b.ready();
  if (b.isBalanceReady()) { balance = b.getBalance(); balanceLoaded = true; syncDefaultBets(); }
  fetchGlobalState(true);
})();
