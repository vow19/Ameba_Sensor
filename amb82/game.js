"use strict";

const byId = (id) => document.getElementById(id);
const field = byId("field");
const ctx = field.getContext("2d");
const { width, height } = field;
const ui = {
  cover: byId("cover"), headline: byId("headline"), hint: byId("hint"),
  start: byId("start"), demo: byId("demo"), serial: byId("serial"),
  status: byId("status"), distance: byId("distance"), difficulty: byId("difficulty"),
  score: byId("score"), best: byId("best"),
};

const levels = {
  easy: { speed: 220, gap: 215, spacing: 345 },
  normal: { speed: 275, gap: 174, spacing: 365 },
  hard: { speed: 340, gap: 135, spacing: 390 },
};
const nearCm = 8;
const farCm = 35;
const topY = 48;
const bottomY = height - 48;
const shipX = 178;
const shipRadius = 16;
const gateWidth = 59;
const echoTimeout = 650;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const sessionBest = { easy: 0, normal: 0, hard: 0 };

let state = "ready";
let mode = "sensor";
let score = 0;
let shipY = height / 2;
let targetY = shipY;
let gates = [];
let level = levels.normal;
let travel = 0;
let port = null;
let reader = null;
let disconnecting = false;
let filteredCm = null;
let lastEcho = -Infinity;
let hasEcho = false;
let lastFrame = performance.now();

const sky = ctx.createLinearGradient(0, 0, 0, height);
sky.addColorStop(0, "#101b25");
sky.addColorStop(1, "#1d3940");
const stars = Array.from({ length: 115 }, (_, i) => ({
  x: (i * 117.31 + i * i * 3.17) % width,
  y: (i * 67.33 + i * i * 1.97) % height,
  size: i % 7 === 0 ? 2 : 1,
}));

function refreshBest() {
  ui.best.textContent = getBest();
}

function getBest() {
  const difficulty = ui.difficulty.value;
  try {
    const saved = Number(localStorage.getItem("air-play.best." + difficulty)) || 0;
    return Math.max(saved, sessionBest[difficulty]);
  } catch {
    return sessionBest[difficulty];
  }
}

function addPoint() {
  score += 1;
  ui.score.textContent = score;
  if (score > getBest()) {
    sessionBest[ui.difficulty.value] = score;
    ui.best.textContent = score;
    try {
      localStorage.setItem("air-play.best." + ui.difficulty.value, String(score));
    } catch {
      // The score remains visible if browser storage is unavailable.
    }
  }
}

function showCover(title, hint, sensorLabel, demoLabel) {
  ui.headline.textContent = title;
  ui.hint.textContent = hint;
  ui.start.textContent = sensorLabel;
  ui.demo.textContent = demoLabel;
  ui.cover.hidden = false;
}

function addGate(x, center) {
  gates.push({ x, center, scored: false });
}

function start(input) {
  if (input === "sensor" && !hasEcho) return;
  mode = input;
  level = levels[ui.difficulty.value];
  score = 0;
  ui.score.textContent = score;
  targetY = input === "sensor" ? distanceY(filteredCm) : height / 2;
  shipY = targetY;
  travel = 0;
  gates = [];
  addGate(width * 0.73, height / 2);
  ui.cover.hidden = true;
  ui.difficulty.disabled = true;
  state = "playing";
}

function finish() {
  state = "over";
  ui.difficulty.disabled = false;
  showCover("飛行結束", "本次得分 " + score, "再飛一次", "滑鼠再玩");
}

function distanceY(cm) {
  const fraction = clamp((cm - nearCm) / (farCm - nearCm), 0, 1);
  return topY + fraction * (bottomY - topY);
}

function acceptLine(line) {
  const message = line.trim();
  if (message === "Out of range / no echo" && !hasEcho) {
    ui.status.textContent = "未收到近距離回波";
  }
  const match = /^Distance:\s*(\d+(?:\.\d+)?)\s*cm$/.exec(message);
  if (!match) return;
  const cm = Number(match[1]);
  if (cm < 2 || cm > 60) {
    if (!hasEcho) ui.status.textContent = "請將手掌放在感測器正前方";
    return;
  }
  const now = performance.now();
  filteredCm = now - lastEcho > echoTimeout ? cm : filteredCm * 0.45 + cm * 0.55;
  lastEcho = now;
  ui.distance.textContent = filteredCm.toFixed(1) + " cm";
  if (mode === "sensor") targetY = distanceY(filteredCm);
}

function refreshSensor(now) {
  const live = Boolean(port && now - lastEcho <= echoTimeout);
  if (hasEcho === live) return;
  hasEcho = live;
  ui.start.disabled = !live;
  if (live) {
    ui.status.textContent = "已收到距離資料";
  } else {
    ui.distance.textContent = "— cm";
    if (port) ui.status.textContent = "未收到近距離回波";
  }
}

async function connect() {
  ui.serial.disabled = true;
  let notice = "感測器已中斷";
  try {
    const selected = await navigator.serial.requestPort();
    await selected.open({ baudRate: 115200 });
    port = selected;
    disconnecting = false;
    ui.status.textContent = "已連線，等待距離資料";
    ui.serial.textContent = "中斷連線";
    ui.serial.disabled = false;
    const decoder = new TextDecoder();
    let pending = "";
    reader = port.readable.getReader();
    while (!disconnecting) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop();
      for (const line of lines) acceptLine(line);
      if (pending.length > 512) pending = "";
    }
    if (disconnecting) notice = "感測器尚未連線";
  } catch (error) {
    if (!port) {
      notice = error.name === "NotFoundError" ? "尚未選擇連接埠" : "連線失敗，請關閉序列監控視窗後重試";
    }
  } finally {
    if (reader) {
      reader.releaseLock();
      reader = null;
    }
    if (port) {
      try {
        await port.close();
      } catch {
        // The device may already be unplugged.
      }
      port = null;
    }
    lastEcho = -Infinity;
    refreshSensor(performance.now());
    ui.status.textContent = notice;
    ui.serial.textContent = "連接感測器";
    ui.serial.disabled = false;
  }
}

ui.serial.addEventListener("click", () => {
  if (!port) {
    void connect();
    return;
  }
  disconnecting = true;
  ui.serial.disabled = true;
  if (reader) void reader.cancel().catch(() => {});
});

if (!("serial" in navigator) || !window.isSecureContext) {
  ui.serial.disabled = true;
  ui.status.textContent = "請用 Chrome 或 Edge 開啟本機遊戲";
}

ui.start.addEventListener("click", () => {
  if (state === "paused") {
    if (hasEcho) resume("sensor");
  } else {
    start("sensor");
  }
});
ui.demo.addEventListener("click", () => {
  if (state === "paused") {
    resume("demo");
  } else {
    start("demo");
  }
});
ui.difficulty.addEventListener("change", refreshBest);

function movePointer(event) {
  if (mode !== "demo" || state !== "playing") return;
  const rect = field.getBoundingClientRect();
  targetY = clamp((event.clientY - rect.top) / rect.height * height, topY, bottomY);
}

field.addEventListener("pointerdown", (event) => {
  if (mode !== "demo" || state !== "playing") return;
  field.setPointerCapture(event.pointerId);
  movePointer(event);
});
field.addEventListener("pointermove", movePointer);

function play(dt) {
  shipY += (targetY - shipY) * (1 - Math.exp(-dt * 13));
  const move = dt * level.speed;
  travel += move;
  for (const gate of gates) {
    gate.x -= move;
    const overlaps = shipX + shipRadius > gate.x && shipX - shipRadius < gate.x + gateWidth;
    if (overlaps && Math.abs(shipY - gate.center) + shipRadius > level.gap / 2) {
      finish();
      return;
    }
    if (!gate.scored && gate.x + gateWidth <= shipX - shipRadius) {
      gate.scored = true;
      addPoint();
    }
  }
  const last = gates.at(-1);
  if (last.x <= width - level.spacing) {
    const nextCenter = clamp(last.center + (Math.random() - 0.5) * 285, 116, height - 116);
    addGate(last.x + level.spacing, nextCenter);
  }
  if (gates[0].x + gateWidth < 0) gates.shift();
}

function drawBackground() {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  for (const star of stars) {
    const x = ((star.x - travel * 0.19) % width + width) % width;
    ctx.fillStyle = star.size === 2 ? "#a9d5d5" : "#65898f";
    ctx.fillRect(x, star.y, star.size, star.size);
  }
  ctx.strokeStyle = "#86b5c522";
  ctx.lineWidth = 1;
  for (let x = -(travel * 0.35 % 48); x <= width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 20; y < height; y += 46) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawGate(x, center, gap) {
  const upper = center - gap / 2;
  const lower = center + gap / 2;
  const metal = ctx.createLinearGradient(x, 0, x + gateWidth, 0);
  metal.addColorStop(0, "#376270");
  metal.addColorStop(1, "#1b333b");
  ctx.fillStyle = metal;
  ctx.fillRect(x, 0, gateWidth, upper);
  ctx.fillRect(x, lower, gateWidth, height - lower);
  ctx.fillStyle = "#a4e3de";
  ctx.fillRect(x, upper - 4, gateWidth, 4);
  ctx.fillRect(x, lower, gateWidth, 4);
  ctx.fillStyle = "#6aa4ad";
  for (let y = 18; y < height; y += 25) {
    if (y < upper - 10 || y > lower + 10) ctx.fillRect(x + 9, y, 13, 2);
  }
}

function drawShip() {
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.fillStyle = "#d4fb78";
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(-15, -14);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-15, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#345b46";
  ctx.fillRect(-4, -2, 10, 4);
  ctx.fillStyle = "#74d7e1";
  ctx.fillRect(-24 - Math.sin(travel / 15) * 3, -2, 10, 4);
  ctx.restore();
}

function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
  lastFrame = now;
  refreshSensor(now);
  if (state === "playing" && mode === "sensor" && !hasEcho) {
    state = "paused";
    showCover("等待回波", "將手掌移回感測器正前方，再繼續飛行。", "繼續飛行", "改用滑鼠");
  }
  if (state === "playing") play(dt);
  drawBackground();
  if (state === "ready") drawGate(width - 168, height / 2, 180);
  for (const gate of gates) drawGate(gate.x, gate.center, level.gap);
  drawShip();
  requestAnimationFrame(frame);
}

function resume(input) {
  mode = input;
  targetY = input === "sensor" ? distanceY(filteredCm) : shipY;
  state = "playing";
  ui.cover.hidden = true;
}

refreshBest();
requestAnimationFrame(frame);
