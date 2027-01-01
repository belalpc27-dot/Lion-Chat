// Crash HTML5 Canvas renderer & input layer (1080x1920 mobile / 1920x1080 desktop).
// Synced with Headless CrashGameEngine (via rsg_crash_engine_state / rsg_crash_cmd)
// and includes RSG_BRIDGE fallback for standalone opens.
"use strict";
let sfxMuted = false;
try { sfxMuted = localStorage.getItem("rsg_crash_muted") === "1"; } catch (e) {}
const __sfx = (fn, ...a) => {
  try {
    if (sfxMuted && (fn === "play" || (fn === "loop" && a[1]))) return;
    const s = window.RSGSFX || (window.parent !== window && window.parent.RSGSFX);
    if (s && s[fn]) s[fn](...a);
  } catch (e) {}
};
const __postParent = (payload) => {
  try {
    if (window.parent && window.parent !== window) {
      const origin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
      window.parent.postMessage(payload, origin);
    }
  } catch (e) {}
};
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
  f.lineCap = "round";
  f.lineJoin = "round";
  f.beginPath();
  graph.pts.forEach((q, i) => (i ? f.lineTo(q.x - camX, q.y + camUpG) : f.moveTo(q.x - camX, q.y + camUpG)));
  // 3 layered strokes (18 / 9 / 5) without slow shadowBlur
  const strokeLayers = [
    [18, `rgba(${col},0.14)`],
    [9, `rgba(${col},0.35)`],
    [5, `rgb(${col})`],
  ];
  for (const [lw, style] of strokeLayers) {
    f.lineWidth = lw;
    f.strokeStyle = style;
    f.stroke();
  }
  // Glowing tip point at the curve end (especially prominent on crash)
  const tip = graph.pts[graph.pts.length - 1];
  if (tip) {
    const tx = tip.x - camX;
    const ty = tip.y + camUpG;
    const tipR = phase === "crash" ? 18 : 13;
    const gr = f.createRadialGradient(tx, ty, 0, tx, ty, tipR);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.35, `rgba(${col},0.85)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    f.fillStyle = gr;
    f.beginPath();
    f.arc(tx, ty, tipR, 0, Math.PI * 2);
    f.fill();
  }
  f.restore();
}

// ------------------------------------------------------------------ global game state
let WAIT_SEC = 15, LAUNCH_SEC = 1.3, TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
const REWIND = 1.5;
let AFTER = 3.2;
let GROWTH = 0.07, MAX_MULT = 40;
const NCHIP = Object.keys(L).filter((k) => /^chip\d+$/.test(k)).length;
let phase = "wait", pt = 0, mult = 1, history = [], fullHistory = [];
const BET_STEPS = (window.RSG_BRIDGE && window.RSG_BRIDGE.betSteps) || [100, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000];
const MIN_BET = BET_STEPS[0], MAX_BET = BET_STEPS[BET_STEPS.length - 1];
const AC_STEPS = [1.2, 1.5, 2, 2.5, 3, 5, 10, 20];
let balance = 0, balanceLoaded = false, defaultBetAdjusted = false, popup = null, toastState = null, shake = 0, time = 0, rewind = null;
const panels = [1, 2].map((n) => ({
  n, bet: 1000, state: "idle", stake: 0, betId: null, betRoundId: 0, busy: false, auto: false, acOn: false, acAt: 2
}));
const fmt = (v) => (window.RSG_BRIDGE ? window.RSG_BRIDGE.fmtCoins(v) : Math.floor(Number(v) || 0).toLocaleString("en-US"));
const fmtShort = (v) => {
  if (window.RSG_BRIDGE && window.RSG_BRIDGE.fmtCoinsShort) return window.RSG_BRIDGE.fmtCoinsShort(v);
  const n = Math.floor(Number(v) || 0);
  if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + "K";
  return String(n);
};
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

// Controller vs standalone mode state
let controllerMode = false;
let engineUserId = 0;
let reconnecting = false;
let historyModalOpen = false;
let lastSfxSeqSeen = 0, lastPopupIdSeen = 0, lastToastIdSeen = 0;

// Synchronized global server state tracking
let globalRoundId = 0, lastStateSeq = 0, serverPhase = "wait", serverPhaseStartedAt = 0, serverPhaseEndsAt = 0;
let serverRoundStartedAt = 0, serverClockOffsetMs = 0, lastServerStateAt = 0, stateSyncInFlight = false, pendingAuthSync = false;
let liveBets = [], totalBetsCount = 0;
const isLockedBetStatus = (s) => s === "locked" || s === "queued";
let myRoundBet = null;
let serverAutoBetFiredRound = 0, lastAutoFallbackAt = 0;
let actionInFlight = false, actionStartedAt = 0;
const pendingBetKeys = new Map();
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
  const hadActive = panels.some((p) => p.state === "active" || (isLockedBetStatus(p.state) && p.betRoundId === globalRoundId));
  if (hadActive) __sfx("play", "U3");
  for (const p of panels) {
    if (p.state === "active" || (isLockedBetStatus(p.state) && p.betRoundId === globalRoundId)) {
      if (myRoundBet && myRoundBet.betId === p.betId && myRoundBet.status !== "cashed") {
        myRoundBet = Object.assign({}, myRoundBet, { status: "crashed", winAmount: 0 });
      }
      p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0; p.busy = false;
    }
  }
}

function applyEngineSnapshot(snap) {
  if (!snap || typeof snap.roundId !== "number") return;
  controllerMode = true;
  lastServerStateAt = Date.now();
  reconnecting = Boolean(snap.reconnecting);

  if (typeof snap.userId === "number" && snap.userId > 0) {
    engineUserId = Math.floor(snap.userId);
  }
  if (typeof snap.serverClockOffsetMs === "number" && isFinite(snap.serverClockOffsetMs)) {
    serverClockOffsetMs = snap.serverClockOffsetMs;
  } else if (typeof snap.serverTime === "number" && isFinite(snap.serverTime)) {
    serverClockOffsetMs = Date.now() - snap.serverTime;
  }
  if (typeof snap.waitMs === "number" && snap.waitMs > 0) {
    WAIT_SEC = snap.waitMs / 1000;
    TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
  }
  if (typeof snap.launchMs === "number" && snap.launchMs > 0) {
    LAUNCH_SEC = snap.launchMs / 1000;
    TOTAL_PREP_SEC = WAIT_SEC + LAUNCH_SEC;
  }
  if (typeof snap.afterMs === "number" && snap.afterMs > 0) AFTER = snap.afterMs / 1000;
  if (typeof snap.growth === "number" && snap.growth > 0) GROWTH = snap.growth;
  if (typeof snap.maxMult === "number" && snap.maxMult > 1) MAX_MULT = snap.maxMult;
  if (typeof snap.balance === "number" && isFinite(snap.balance)) {
    balance = snap.balance;
    balanceLoaded = Boolean(snap.balanceLoaded ?? true);
  }

  const prevRoundId = globalRoundId;
  const prevPhase = phase;
  globalRoundId = snap.roundId;
  lastStateSeq = Number(snap.stateSeq) || lastStateSeq;
  serverPhase = snap.phase || "wait";
  serverPhaseStartedAt = Number(snap.phaseStartedAt) || serverNow();
  serverPhaseEndsAt = Number(snap.phaseEndsAt) || (serverPhaseStartedAt + WAIT_SEC * 1000);
  if (typeof snap.flightStartedAt === "number" && snap.flightStartedAt > 0) {
    serverRoundStartedAt = snap.flightStartedAt;
  } else if (serverPhase === "wait") {
    serverRoundStartedAt = 0;
  }

  myRoundBet = snap.myRoundBet ? Object.assign({}, snap.myRoundBet) : null;
  if (Array.isArray(snap.panels) && snap.panels.length >= 2) {
    for (let i = 0; i < 2; i++) {
      const sp = snap.panels[i];
      if (!sp) continue;
      Object.assign(panels[i], {
        n: sp.n === 2 ? 2 : 1,
        bet: Number(sp.bet) || panels[i].bet,
        state: sp.state || "idle",
        stake: Number(sp.stake) || 0,
        betId: sp.betId || null,
        betRoundId: Number(sp.betRoundId) || 0,
        busy: Boolean(sp.busy),
        auto: Boolean(sp.auto),
        acOn: Boolean(sp.acOn),
        acAt: Number(sp.acAt) || 2,
      });
    }
  }

  liveBets = Array.isArray(snap.liveBets) ? snap.liveBets : [];
  totalBetsCount = Number(snap.totalBetsCount) || liveBets.length;

  if (Array.isArray(snap.history)) {
    fullHistory = snap.history.slice(-20).map((item) => {
      const m = Number(item.crashAt) || 1;
      const rid = Number(item.roundId) || 0;
      const won = Boolean(item.wonBet) || myWonRounds.has(rid);
      if (won && rid > 0) myWonRounds.add(rid);
      return { roundId: rid, m, win: m >= 2.0, wonBet: won };
    });
    history = fullHistory.slice(-NCHIP);
  }

  // Play UI/wallet SFX clips queued by Headless engine (animation clips C2/C7/U3 fire at exact canvas transitions)
  if (Array.isArray(snap.sfxQueue)) {
    for (const item of snap.sfxQueue) {
      if (!item || typeof item.id !== "number" || item.id <= lastSfxSeqSeen) continue;
      lastSfxSeqSeen = item.id;
      if (item.clip === "C2" || item.clip === "C7" || item.clip === "U3") continue;
      __sfx("play", item.clip);
    }
  }

  if (snap.popup && snap.popup.id !== lastPopupIdSeen) {
    lastPopupIdSeen = snap.popup.id;
    if (snap.roundId && myRoundBet && myRoundBet.status === "cashed") {
      myWonRounds.add(myRoundBet.roundId || snap.roundId);
    }
    popup = { t: 0, m: Number(snap.popup.mult) || mult || 1, profit: Math.max(0, Number(snap.popup.profit) || 0) };
  }
  if (snap.toast && snap.toast.id !== lastToastIdSeen) {
    lastToastIdSeen = snap.toast.id;
    showToast(snap.toast.msg);
  }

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
    const crashMult = Number(snap.crashAt) || Number(snap.lastCrashMult) || mult || 1;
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

function applyServerState(st) {
  if (controllerMode) return;
  if (!st || typeof st.roundId !== "number") return;
  if (globalRoundId > 0 && st.roundId < globalRoundId) return;
  if (st.roundId === globalRoundId && typeof st.stateSeq === "number" && st.stateSeq < lastStateSeq) return;
  lastServerStateAt = Date.now();
  reconnecting = false;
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
    lastStateSeq = 0;
    myRoundBet = null;
    for (const p of panels) {
      if (p.betRoundId && p.betRoundId !== st.roundId && !p.busy) {
        p.state = "idle"; p.stake = 0; p.betId = null; p.betRoundId = 0;
      }
    }
  }
  if (typeof st.stateSeq === "number" && st.stateSeq > lastStateSeq) {
    lastStateSeq = st.stateSeq;
  }

  liveBets = Array.isArray(st.bets) ? st.bets : [];
  totalBetsCount = Number(st.totalBetsCount) || liveBets.length;

  const b = __bridge();
  const myUid = Number(b && b.getUserId ? b.getUserId() : 0);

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
      if (b) {
        b.api("/api/games/rsg-crash/session", "GET").then((d) => {
          if (d && typeof d.balance === "number") { balance = d.balance; balanceLoaded = true; }
          if (d && d.state) applyServerState(d.state);
        }).catch(() => {});
      }
    }
  }

  if (Array.isArray(st.myBets)) {
    const serverCurrent = st.myBets.find((mb) => Number(mb.roundId) === st.roundId && mb.status !== "cancelled") || null;
    myRoundBet = serverCurrent ? Object.assign({}, serverCurrent) : null;
    for (const p of panels) {
      const live = st.myBets.find((mb) => Number(mb.roundId) === st.roundId && Number(mb.panelId) === p.n && (mb.status === "active" || isLockedBetStatus(mb.status)));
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
    fullHistory = st.history.slice(-20).map((item) => {
      const m = Number(item.crashAt) || 1;
      const rid = Number(item.roundId) || 0;
      return { roundId: rid, m, win: m >= 2.0, wonBet: myWonRounds.has(rid) };
    });
    history = fullHistory.slice(-NCHIP);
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
        if (isLockedBetStatus(p.state) && p.betRoundId === globalRoundId) p.state = "active";
      }
      if (myRoundBet && myRoundBet.roundId === globalRoundId && isLockedBetStatus(myRoundBet.status)) {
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
  if (controllerMode) return;
  const b = __bridge();
  if (!b) return;
  if (stateSyncInFlight) {
    if (withAuthSession) pendingAuthSync = true;
    return;
  }
  stateSyncInFlight = true;
  if (withAuthSession) pendingAuthSync = false;
  const req = withAuthSession
    ? b.api("/api/games/rsg-crash/session", "GET")
    : b.api("/api/games/rsg-crash/state", "GET", undefined, { public: true });
  req.then((d) => {
    stateSyncInFlight = false;
    if (d) {
      if (typeof d.balance === "number") { balance = d.balance; balanceLoaded = true; syncDefaultBets(); }
      if (d.state) applyServerState(d.state);
      else if (typeof d.roundId === "number") applyServerState(d);
    }
    if (pendingAuthSync) {
      pendingAuthSync = false;
      fetchGlobalState(true);
    }
  }).catch(() => {
    stateSyncInFlight = false;
    if (pendingAuthSync) {
      pendingAuthSync = false;
      fetchGlobalState(true);
    }
  });
}

// ------------------------------------------------------------------ panel actions
function getOrCreateBetIdemKey(p, roundId, amount) {
  const sig = `${p.n}:${roundId}:${amount}:${p.acOn ? p.acAt : 0}`;
  let k = pendingBetKeys.get(sig);
  if (!k) {
    k = `cb_${roundId}_${p.n}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    pendingBetKeys.set(sig, k);
  }
  return { sig, key: k };
}
function setActionBusy(p, busy) {
  p.busy = busy;
  actionInFlight = busy;
  actionStartedAt = busy ? Date.now() : 0;
}

function cashout(p, autoTargetMult) {
  if (p.state !== "active" || phase !== "fly" || p.busy || actionInFlight || !p.betId || !__bridge()) return;
  setActionBusy(p, true);
  const stake = p.stake, betId = p.betId, rid = p.betRoundId || globalRoundId;
  const reqMult = typeof autoTargetMult === "number" ? autoTargetMult : undefined;
  __bridge().api("/api/games/rsg-crash/cashout", "POST", { betId, autoTargetMult: reqMult }).then((data) => {
    setActionBusy(p, false);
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
    setActionBusy(p, false);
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
  setActionBusy(p, true);
  const amount = Math.floor(p.bet);
  const roundIdAtSend = globalRoundId;
  const { sig, key } = getOrCreateBetIdemKey(p, roundIdAtSend, amount);
  const body = { betAmount: amount, panelId: p.n, clientRequestId: key };
  if (p.acOn && p.acAt >= 1.05) body.autoTargetMult = p.acAt;
  __bridge().api("/api/games/rsg-crash/bet", "POST", body, { idempotencyKey: key }).then((data) => {
    pendingBetKeys.delete(sig);
    setActionBusy(p, false);
    if (typeof data.balance === "number") { balance = data.balance; balanceLoaded = true; }
    p.betId = data.betId;
    p.stake = Number(data.betAmount) || amount;
    p.betRoundId = Number(data.roundId) || roundIdAtSend;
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
    if (err && err.status && err.status >= 400 && err.status < 500) {
      pendingBetKeys.delete(sig);
    }
    setActionBusy(p, false);
    p.auto = false;
    showToast((err && err.message) || "Bet failed");
    fetchGlobalState(true);
  });
}

function pressMain(p) {
  if (controllerMode) {
    __postParent({ type: "rsg_crash_cmd", cmd: "pressMain", panelId: p.n });
    return;
  }
  if (p.busy || actionInFlight) return;
  if (p.state === "active") {
    if (phase !== "fly") return;
    return cashout(p);
  }
  __sfx("play", "U4");
  if (isLockedBetStatus(p.state)) {
    showToast("Bet locked — cannot cancel");
    return;
  }
  placeBet(p);
}

function toggleAuto(p) {
  if (controllerMode) {
    __postParent({ type: "rsg_crash_cmd", cmd: "toggleAuto", panelId: p.n });
    return;
  }
  const next = !p.auto;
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
  if (controllerMode) {
    __postParent({ type: "rsg_crash_cmd", cmd: "toggleAutoCash", panelId: p.n });
    return;
  }
  if (!canEditPanelControls(p)) {
    showToast(hasBetThisRound() ? "Auto collect locked for this round" : "Wait for next round");
    return;
  }
  p.acOn = !p.acOn;
  __sfx("play", "U6");
}

function stepAutoCash(p, dir = 1) {
  if (controllerMode) {
    __postParent({ type: "rsg_crash_cmd", cmd: "stepAutoCash", panelId: p.n, dir: dir < 0 ? -1 : 1 });
    return;
  }
  if (!canEditPanelControls(p)) {
    showToast(hasBetThisRound() ? "Auto collect locked for this round" : "Wait for next round");
    return;
  }
  const stepDir = dir < 0 ? -1 : 1;
  let curIdx = AC_STEPS.indexOf(p.acAt);
  if (curIdx === -1) curIdx = AC_STEPS.indexOf(2);
  const nextIdx = (curIdx + stepDir + AC_STEPS.length) % AC_STEPS.length;
  p.acAt = AC_STEPS[nextIdx];
  __sfx("play", "U6");
}

function adjust(p, how) {
  if (controllerMode) {
    __postParent({ type: "rsg_crash_cmd", cmd: "adjust", panelId: p.n, how });
    return;
  }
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

  const nowMs = Date.now();
  if (!controllerMode) {
    if (actionInFlight && actionStartedAt > 0 && nowMs - actionStartedAt > 11000) {
      actionInFlight = false;
      actionStartedAt = 0;
      for (const p of panels) p.busy = false;
    }
    const staleMs = phase === "fly" ? 450 : 1000;
    if (nowMs - lastServerStateAt > staleMs && !stateSyncInFlight) {
      fetchGlobalState(false);
    }
    reconnecting = lastServerStateAt > 0 && nowMs - lastServerStateAt > 4500;
  }

  if (phase === "wait" || phase === "launch") {
    const __cs = Math.floor(phase === "wait" ? pt : WAIT_SEC + pt);
    if (__cs !== __sfxCd) { __sfxCd = __cs; if (__cs > 0 && __cs < Math.ceil(TOTAL_PREP_SEC)) __sfx("play", "C1"); }
  } else __sfxCd = -1;

  let ground = 0;
  if (phase === "wait") {
    pt = Math.min(WAIT_SEC, pt);
    if (!controllerMode && isBettingOpen() && !hasBetThisRound() && !actionInFlight && serverAutoBetFiredRound !== globalRoundId) {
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

    if (!controllerMode) {
      for (const p of panels) {
        if (p.state === "active" && !p.busy && !actionInFlight && p.acOn && mult >= p.acAt + 0.15 && nowMs - lastAutoFallbackAt > 1200) {
          lastAutoFallbackAt = nowMs;
          cashout(p, p.acAt);
        }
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

function truncName(ctx, str, maxW) {
  const s = String(str || "Player").trim() || "Player";
  if (ctx.measureText(s).width <= maxW) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + "…").width > maxW) {
    out = out.slice(0, -1);
  }
  return out + "…";
}

// Live bettors glass list in upper-left corner of playfield
function drawLiveBets() {
  if (!liveBets.length) return;
  const maxShow = 5;
  const cardW = MOB ? 286 : 264;
  const rowH = MOB ? 42 : 36;
  const gap = MOB ? 7 : 6;
  const x0 = SF.x + (MOB ? 16 : 18);
  const y0 = SF.y + (MOB ? 16 : 16);
  const b = __bridge();
  const myUid = engineUserId || (b && b.getUserId ? b.getUserId() : 0);

  g.save();
  g.globalAlpha = popup ? 0.72 : 0.94;
  const shown = liveBets.slice(0, maxShow);
  for (let i = 0; i < shown.length; i++) {
    const item = shown[i];
    const y = y0 + i * (rowH + gap);
    const isMe = Boolean(item.isPendingLocal || (myUid && Number(item.userId) === myUid));
    const isCashed = item.status === "cashed";
    const isCrashed = item.status === "crashed";
    const isQueuedNext = Boolean(item.queuedNext || (isLockedBetStatus(item.status) && Number(item.roundId) > globalRoundId));

    // Card background & border
    g.fillStyle = isCashed
      ? "rgba(10, 32, 36, 0.68)"
      : isCrashed
        ? "rgba(32, 12, 24, 0.60)"
        : "rgba(10, 9, 26, 0.62)";
    g.strokeStyle = isCashed
      ? "rgba(45, 245, 175, 0.58)"
      : isCrashed
        ? "rgba(255, 58, 92, 0.45)"
        : isMe
          ? "rgba(255, 216, 58, 0.65)"
          : "rgba(0, 232, 255, 0.34)";
    g.lineWidth = isMe ? 2 : 1.4;
    g.beginPath();
    g.roundRect(x0, y, cardW, rowH, MOB ? 11 : 9);
    g.fill();
    g.stroke();

    // 1. Status dot (radius 4.2px)
    const dotX = x0 + (MOB ? 15 : 13);
    const dotY = y + rowH / 2;
    g.fillStyle = isMe ? "#FFD83A" : isCashed ? "#35F5AC" : isCrashed ? "#FF3A5C" : "#00E8FF";
    g.beginPath();
    g.arc(dotX, dotY, MOB ? 4.2 : 3.6, 0, Math.PI * 2);
    g.fill();

    // 4. Right pill ONLY if cashed or queued for next round
    let rightEdge = x0 + cardW - (MOB ? 10 : 8);
    if ((isCashed && item.cashoutMult) || isQueuedNext) {
      const tagTxt = isCashed ? `${Number(item.cashoutMult).toFixed(2)}x` : "NEXT";
      const tagBg = isCashed ? "rgba(53, 245, 172, 0.2)" : "rgba(255, 216, 58, 0.18)";
      const tagFg = isCashed ? "#4BFFB8" : "#FFE06B";
      g.font = `700 ${MOB ? 16 : 13}px RajB, Arial, sans-serif`;
      const mW = g.measureText(tagTxt).width + (MOB ? 12 : 10);
      const mH = MOB ? 26 : 20;
      const mx = rightEdge - mW;
      const my = y + (rowH - mH) / 2;
      g.fillStyle = tagBg;
      g.beginPath();
      g.roundRect(mx, my, mW, mH, 6);
      g.fill();
      g.fillStyle = tagFg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(tagTxt, mx + mW / 2, dotY + 1);
      rightEdge = mx - (MOB ? 8 : 6);
    }

    // 3. Bet amount
    const amtTxt = fmtShort(item.betAmount);
    g.font = `700 ${MOB ? 21 : 15}px RajS, Arial, sans-serif`;
    const amtW = g.measureText(amtTxt).width;
    g.fillStyle = isCashed ? "#B8FFE4" : isCrashed ? "#FF9AAA" : "#9EE8FF";
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(amtTxt, rightEdge, dotY + 1);

    // 2. Player name
    const nameX = x0 + (MOB ? 26 : 22);
    const maxNameW = Math.max(40, rightEdge - amtW - nameX - (MOB ? 8 : 6));
    g.font = `700 ${MOB ? 22 : 16}px RajB, Arial, sans-serif`;
    g.fillStyle = isMe ? "#FFD83A" : "#EEF3FF";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(truncName(g, item.userName, maxNameW), nameX, dotY + 1);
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
// In hud.png, icons sit at HUDI.x (Speaker), +HSTEP (i), +2*HSTEP (=).
// The two drawImage copies shift Speaker & i right by HSTEP, placing Speaker at HUDI.x+HSTEP and i at HUDI.x+2*HSTEP.
const HUDI = MOB ? { x: 818, y: 30, s: 64 } : { x: 1704, y: 10, s: 56 }, HSTEP = HUDI.s + 10;
const HUD_MUTE_X = HUDI.x + HSTEP;
const HUD_HOW_X = HUDI.x + 2 * HSTEP;

function drawHistoryModal() {
  if (!historyModalOpen) return;
  const mw = MOB ? 920 : 1040;
  const mh = MOB ? 760 : 620;
  const mx = (CW - mw) / 2;
  const my = (CH - mh) / 2;
  const rows = fullHistory.slice().reverse().slice(0, 20);

  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "rgba(6, 5, 16, 0.78)";
  g.fillRect(0, 0, CW, CH);

  // Modal container
  g.fillStyle = "rgba(15, 12, 36, 0.96)";
  g.strokeStyle = "rgba(0, 232, 255, 0.55)";
  g.lineWidth = MOB ? 3 : 2;
  g.beginPath();
  g.roundRect(mx, my, mw, mh, MOB ? 28 : 20);
  g.fill();
  g.stroke();

  // Header
  g.fillStyle = "#00E8FF";
  g.font = `700 ${MOB ? 42 : 32}px RajB, Arial, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("ROUND HISTORY", CW / 2, my + (MOB ? 56 : 46));

  g.strokeStyle = "rgba(255, 255, 255, 0.12)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(mx + 32, my + (MOB ? 94 : 78));
  g.lineTo(mx + mw - 32, my + (MOB ? 94 : 78));
  g.stroke();

  // 4-column grid of last 20 rounds
  const cols = 4;
  const padX = MOB ? 36 : 34;
  const gapX = MOB ? 18 : 16;
  const gapY = MOB ? 18 : 14;
  const cellW = (mw - padX * 2 - gapX * (cols - 1)) / cols;
  const cellH = MOB ? 96 : 78;
  const startY = my + (MOB ? 124 : 102);

  if (rows.length === 0) {
    g.fillStyle = "#96A5D7";
    g.font = `600 ${MOB ? 30 : 22}px RajS, Arial, sans-serif`;
    g.fillText("No completed rounds yet", CW / 2, my + mh / 2);
  } else {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = mx + padX + col * (cellW + gapX);
      const cy = startY + row * (cellH + gapY);
      const isWin = r.m >= 2.0;

      g.fillStyle = r.wonBet
        ? "rgba(42, 34, 14, 0.72)"
        : isWin
          ? "rgba(8, 36, 48, 0.65)"
          : "rgba(44, 14, 28, 0.62)";
      g.strokeStyle = r.wonBet
        ? "#FFD83A"
        : isWin
          ? "rgba(0, 232, 255, 0.45)"
          : "rgba(255, 58, 92, 0.45)";
      g.lineWidth = r.wonBet ? 2.5 : 1.5;
      g.beginPath();
      g.roundRect(cx, cy, cellW, cellH, MOB ? 14 : 10);
      g.fill();
      g.stroke();

      g.fillStyle = isWin ? "#00E8FF" : "#FF3A5C";
      g.font = `700 ${MOB ? 34 : 26}px RajB, Arial, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(`${r.m.toFixed(2)}x`, cx + cellW / 2, cy + cellH * 0.42);

      g.fillStyle = r.wonBet ? "#FFD83A" : "#96A5D7";
      g.font = `600 ${MOB ? 20 : 15}px RajS, Arial, sans-serif`;
      g.fillText(r.roundId > 0 ? `#${r.roundId}${r.wonBet ? " ★" : ""}` : "—", cx + cellW / 2, cy + cellH * 0.76);
    }
  }

  g.fillStyle = "rgba(184, 196, 236, 0.75)";
  g.font = `600 ${MOB ? 24 : 18}px RajS, Arial, sans-serif`;
  g.fillText("TAP ANYWHERE TO CLOSE", CW / 2, my + mh - (MOB ? 36 : 30));
  g.restore();
}

function drawUI() {
  ui("hud");
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(cv, HUDI.x - 4, HUDI.y - 6, 2 * HSTEP, HUDI.s + 12, HUDI.x - 4 + HSTEP, HUDI.y - 6, 2 * HSTEP, HUDI.s + 12);
  g.drawImage(cv, HUDI.x - 8, HUDI.y - 6, 2, HUDI.s + 12, HUDI.x - 6, HUDI.y - 6, HSTEP + 2, HUDI.s + 12);
  g.restore();
  if (sfxMuted) {
    // Visual slash over Speaker HUD icon when muted (positioned over shifted Speaker icon)
    g.save();
    g.strokeStyle = "#FF3A5C";
    g.lineWidth = MOB ? 5 : 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(HUD_MUTE_X + 12, HUDI.y + 12);
    g.lineTo(HUD_MUTE_X + HUDI.s - 12, HUDI.y + HUDI.s - 12);
    g.stroke();
    g.restore();
  }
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

  if (phase === "wait") {
    const remSec = getWaitRemainingSec();
    text("wait_cap", `NEXT ROUND IN ${Math.ceil(remSec)}s`, { dy: SDY, color: "#E8F0FF", maxW: MOB ? 640 : 540 });
    ui("track", 0, SDY);
    const fl = U.fill;
    const elapsedPrep = clamp(WAIT_SEC - remSec, 0, WAIT_SEC);
    const k = clamp(elapsedPrep / TOTAL_PREP_SEC, 0, 1);
    const full = U.track.w;
    if (IMG.ui_fill && k > 0) g.drawImage(IMG.ui_fill, 0, 0, Math.min(IMG.ui_fill.width, fl.w), fl.h, fl.x, fl.y + SDY, full * k, fl.h);
  } else if (phase === "launch") {
    text("wait_cap", "LAUNCHING ROUND...", { dy: SDY, color: "#00E8FF", maxW: MOB ? 640 : 540 });
    ui("track", 0, SDY);
    const fl = U.fill;
    const elapsedPrep = WAIT_SEC + clamp(pt, 0, LAUNCH_SEC);
    const k = clamp(elapsedPrep / TOTAL_PREP_SEC, 0, 1);
    const full = U.track.w;
    if (IMG.ui_fill && k > 0) g.drawImage(IMG.ui_fill, 0, 0, Math.min(IMG.ui_fill.width, fl.w), fl.h, fl.x, fl.y + SDY, full * k, fl.h);
  } else if (phase === "fly") {
    text("mult_fly", mult.toFixed(2) + "x");
  } else if (phase === "crash") {
    text("crash_cap", "CRASHED!", { dy: SDY, dx: fit("crash_val").cx - fit("crash_cap").cx });
    text("crash_val", mult.toFixed(2) + "x", { dy: SDY });
  }

  // Reconnecting banner when connection stalls > 4.5s
  if (reconnecting || (!controllerMode && lastServerStateAt > 0 && Date.now() - lastServerStateAt > 4500)) {
    g.save();
    const bw = MOB ? 320 : 240, bh = MOB ? 46 : 36;
    const bx = (CW - bw) / 2, by = SF.y + (MOB ? 18 : 14);
    g.fillStyle = "rgba(36, 12, 24, 0.88)";
    g.strokeStyle = "rgba(255, 58, 92, 0.72)";
    g.lineWidth = 2;
    g.beginPath(); g.roundRect(bx, by, bw, bh, 12); g.fill(); g.stroke();
    g.fillStyle = "#FFD83A";
    g.font = `700 ${MOB ? 24 : 18}px RajB, Arial, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("Reconnecting...", CW / 2, by + bh / 2 + 1);
    g.restore();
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
      if (blocked) g.globalAlpha = 0.48;
      ui("btn_bet", dx);
      if (myRoundBet && myRoundBet.roundId === globalRoundId && myRoundBet.status === "cashed" && Number(myRoundBet.panelId) === p.n) {
        const profitVal = Math.max(0, (Number(myRoundBet.winAmount) || 0) - (Number(myRoundBet.betAmount) || 0));
        text(pre + "bet_lbl", "COLLECTED", { maxW: MOB ? 360 : 220 });
        text(pre + "bet_sub", "+" + fmt(profitVal) + " PTS", { maxW: MOB ? 360 : 220 });
      } else {
        text(pre + "bet_lbl", "PLAY");
        text(pre + "bet_sub", fmt(p.bet) + " PTS", { maxW: MOB ? 360 : 220 });
      }
      g.restore();
    } else if (isLockedBetStatus(p.state)) {
      ui("btn_cancel", dx);
      text(pre + "cancel_lbl", "LOCKED");
      text(pre + "cancel_sub", `BET LOCKED • ${fmt(p.stake)} PTS`, { color: "#FFE88A", maxW: MOB ? 380 : 230 });
    } else {
      ui("btn_cashout", dx);
      text(pre + "cashout_lbl", "COLLECT");
      text(pre + "cashout_sub", fmt(p.stake * (phase === "fly" ? mult : 1)) + " PTS", { maxW: MOB ? 360 : 220 });
    }

    // Auto Collect value + ‹ / › step cues inside acf
    const acf = L[pre + "acf"];
    if (acf) {
      g.save();
      g.fillStyle = "rgba(150, 165, 215, 0.78)";
      g.font = `700 ${MOB ? 24 : 18}px RajB, Arial, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const cy = acf.y + acf.h / 2;
      g.fillText("‹", acf.x + (MOB ? 12 : 10), cy);
      g.fillText("›", acf.x + acf.w - (MOB ? 12 : 10), cy);
      g.restore();
    }
    text(pre + "acv", p.acAt.toFixed(2) + "x", { maxW: MOB ? 68 : 66 });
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

  drawHistoryModal();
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
const padBox = (b, pad = 10) => (b ? { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 } : null);
const HIT = [];
for (const n of [1, 2]) {
  HIT.push([L["p" + n + "_main"], () => pressMain(panels[n - 1])]);
  HIT.push([padBox(L["p" + n + "_auto"], 10), () => toggleAuto(panels[n - 1])]);
  const sw = L["p" + n + "_acs"], vf = L["p" + n + "_acf"];
  HIT.push([padBox({ x: sw.x, y: sw.y, w: Math.max(sw.w, vf.x - sw.x - 10), h: sw.h }, 10), () => toggleAutoCash(panels[n - 1])]);
  // Split acf box cleanly into left half (dir: -1) and right half (dir: +1)
  HIT.push([padBox({ x: vf.x, y: vf.y, w: vf.w / 2, h: vf.h }, 6), () => stepAutoCash(panels[n - 1], -1)]);
  HIT.push([padBox({ x: vf.x + vf.w / 2, y: vf.y, w: vf.w / 2, h: vf.h }, 6), () => stepAutoCash(panels[n - 1], 1)]);
  for (const k of ["minus", "plus", "min", "half", "dbl", "max"]) {
    HIT.push([padBox(L["p" + n + "_" + k], 8), () => adjust(panels[n - 1], k)]);
  }
}

// Top HUD Speaker (mute toggle) + "?" (how-to-play sheet) aligned with shifted icons
HIT.push([padBox({ x: HUD_MUTE_X, y: HUDI.y, w: HUDI.s, h: HUDI.s }, 12), () => {
  sfxMuted = !sfxMuted;
  try { localStorage.setItem("rsg_crash_muted", sfxMuted ? "1" : "0"); } catch (e) {}
  try {
    const s = window.RSGSFX || (window.parent !== window && window.parent.RSGSFX);
    if (s && s.unlock) s.unlock();
    if (s && s.setMuted) s.setMuted(sfxMuted);
    if (s && s.loop) s.loop("C3", !sfxMuted && phase === "fly");
  } catch (e) {}
  if (!sfxMuted) __sfx("play", "U6");
  showToast(sfxMuted ? "Sound muted" : "Sound on");
}]);
HIT.push([padBox({ x: HUD_HOW_X, y: HUDI.y, w: HUDI.s, h: HUDI.s }, 12), () => {
  __sfx("play", "U6");
  __postParent({ rsg: "how" });
}]);

// Clicking anywhere along the top 8/6 chips strip opens the in-canvas ROUND HISTORY modal
const chipsRowBox = MOB
  ? { x: 32, y: 126, w: 948, h: 80 }
  : { x: 566, y: 92, w: 724, h: 64 };
HIT.push([chipsRowBox, () => {
  __sfx("play", "U6");
  historyModalOpen = true;
}]);

function toCanvas(e) {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return [-1, -1];
  const src = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || e;
  return [(src.clientX - r.left) * (CW / r.width), (src.clientY - r.top) * (CH / r.height)];
}
const hitAt = ([x, y]) => HIT.find(([b]) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

let lastTouchInputAt = 0, lastHitAt = 0, lastHitRef = null;
function handleCanvasInput(e) {
  __sfx("unlock");
  const now = performance.now();
  if (e.type === "touchstart") {
    if (e.cancelable) e.preventDefault();
    lastTouchInputAt = now;
  } else if (e.type === "pointerdown") {
    if (e.pointerType !== "mouse") {
      if (e.cancelable) e.preventDefault();
      lastTouchInputAt = now;
    } else if (now - lastTouchInputAt < 350) {
      return;
    }
  } else if (e.type === "click") {
    if (now - lastTouchInputAt < 350) return;
  }

  if (historyModalOpen) {
    if (now - lastHitAt < 180) return;
    lastHitAt = now;
    historyModalOpen = false;
    __sfx("play", "U6");
    return;
  }

  const h = hitAt(toCanvas(e));
  if (!h) return;
  if (h === lastHitRef && now - lastHitAt < 220) return;
  lastHitRef = h;
  lastHitAt = now;
  h[1]();
}
cv.addEventListener("pointerdown", handleCanvasInput, { passive: false });
cv.addEventListener("touchstart", handleCanvasInput, { passive: false });
cv.addEventListener("click", handleCanvasInput);
cv.addEventListener("pointermove", (e) => {
  cv.style.cursor = historyModalOpen || hitAt(toCanvas(e)) ? "pointer" : "default";
});
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && historyModalOpen) { historyModalOpen = false; return; }
  if (e.code === "Space") { e.preventDefault(); if (!historyModalOpen) pressMain(panels[0]); }
});

// Listen for Headless CrashGameEngine snapshots from parent React modal
window.addEventListener("message", (ev) => {
  if (
    ev.origin &&
    window.location.origin &&
    window.location.origin !== "null" &&
    ev.origin !== window.location.origin
  ) {
    return;
  }
  const d = ev.data;
  if (!d || typeof d !== "object") return;
  if (d.type === "rsg_crash_engine_state" && d.snapshot) {
    applyEngineSnapshot(d.snapshot);
  }
});

window.addEventListener("online", () => {
  if (controllerMode) __postParent({ type: "rsg_crash_cmd", cmd: "refresh" });
  else fetchGlobalState(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    __sfx("stopLoops");
  } else {
    if (!sfxMuted && phase === "fly") __sfx("loop", "C3", true);
    if (controllerMode) __postParent({ type: "rsg_crash_cmd", cmd: "refresh" });
    else fetchGlobalState(true);
  }
});

// ------------------------------------------------------------------ boot
__sfx("setMuted", sfxMuted);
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
  b.onBalance((val) => {
    if (controllerMode) return;
    balance = val; balanceLoaded = true; syncDefaultBets();
  });
  b.onCrashEvent((st) => {
    if (controllerMode) return;
    applyServerState(st);
  });
  b.onAuth(() => {
    if (!controllerMode) fetchGlobalState(true);
  });
  if (!controllerMode) fetchGlobalState(false);
  await b.ready();
  if (!controllerMode) {
    if (b.isBalanceReady()) { balance = b.getBalance(); balanceLoaded = true; syncDefaultBets(); }
    fetchGlobalState(true);
  }
})();
