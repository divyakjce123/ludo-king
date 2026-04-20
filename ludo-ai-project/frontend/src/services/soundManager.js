// src/services/soundManager.js — Web Audio API game sounds
let _ctx = null;

function ac() {
  if (!_ctx) {
    try { _ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (_ctx.state === "suspended") _ctx.resume();
  return _ctx;
}

function tone(freq, type, start, dur, vol0, vol1) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.connect(g); g.connect(c.destination);
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol0, start);
  g.gain.exponentialRampToValueAtTime(Math.max(vol1, 0.0001), start + dur);
  o.start(start); o.stop(start + dur + 0.02);
}

export function playDiceRoll() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 10; i++) {
    const delay = i * 0.055;
    tone(180 + Math.random()*350, "square", t+delay, 0.045, 0.18, 0.001);
  }
}

export function playTokenMove() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  tone(420, "sine", t,      0.07, 0.28, 0.001);
  tone(600, "sine", t+0.07, 0.10, 0.22, 0.001);
}

export function playCapture() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(), g = c.createGain();
  o.connect(g); g.connect(c.destination);
  o.type = "sawtooth";
  o.frequency.setValueAtTime(280, t);
  o.frequency.exponentialRampToValueAtTime(55, t+0.22);
  g.gain.setValueAtTime(0.45, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t+0.25);
  o.start(t); o.stop(t+0.27);
}

export function playSafe() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  tone(880,  "sine", t,      0.12, 0.18, 0.001);
  tone(1100, "sine", t+0.11, 0.10, 0.12, 0.001);
}

export function playHome() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [523,659,784,1047].forEach((f,i) => tone(f,"sine",t+i*0.1,0.2,0.28,0.001));
}

export function playWin() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [[523,0],[659,.14],[784,.28],[1047,.42],[784,.62],[1047,.76]]
    .forEach(([f,d]) => tone(f,"sine",t+d,0.24,0.32,0.001));
}

export function playTurnChange() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  tone(350, "sine", t, 0.10, 0.10, 0.001);
}

export function unlockAudio() {
  const c = ac();
  if (c && c.state === "suspended") c.resume();
}