/**
 * The one printed sheet of the Zombie Arena maze: every sign, notice, clock face, picture and false sky, drawn on a
 * canvas at load. One sheet means one texture for every piece of furniture, so a chunk's props stay a single draw.
 * `rect(name)` gives a picture's place as [u0, v0, u1, v1]; "white" is a blank patch for everything not printed.
 */
const W = 1536, H = 1216;

export function createMazePrints(THREE, anisotropy = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d"), rects = {};
  let seed = 77;
  const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  let px = 8, py = 8, row = 0;
  /** Draws a picture in the next free place. Its edge colours run on a few pixels, so mipmaps never bleed. */
  const put = (name, w, h, draw) => {
    if (px + w + 8 > W) { px = 8; py += row + 14; row = 0; }
    const x = px, y = py;
    g.save(); g.beginPath(); g.rect(x - 5, y - 5, w + 10, h + 10); g.clip(); g.translate(x, y); draw(w, h); g.restore();
    rects[name] = [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
    px += w + 14; row = Math.max(row, h);
  };
  const fill = (c, w, h) => { g.fillStyle = c; g.fillRect(-6, -6, w + 12, h + 12); };
  const text = (s, x, y, size, c, font = "Arial, Helvetica, sans-serif", weight = 700, max) => { g.fillStyle = c; g.font = `${weight} ${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, x, y, max); };
  /** Years of dirt. */
  const age = (w, h, k = .25) => { for (let i = 0; i < 26; i++) { const r = 6 + rnd() * w * .22, x = rnd() * w, y = rnd() * h, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(38,30,20,${k * rnd() * .6})`); q.addColorStop(1, "rgba(38,30,20,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };

  put("white", 40, 40, (w, h) => fill("#fff", w, h));
  // Signs that ought to help.
  const exit = (s, mirror) => (w, h) => { fill("#0c3a22", w, h); if (mirror) { g.translate(w, 0); g.scale(-1, 1); } text(s, w / 2, h / 2 + 2, 50, "#d9ffe6", undefined, 700, w - 14); };
  put("exit0", 184, 70, exit("EXIT")); put("exit1", 184, 70, exit("EXIT", true)); put("exit2", 184, 70, exit("← EXIT →")); put("exit3", 184, 70, exit("EXIST"));
  put("phone", 260, 48, (w, h) => { fill("#d8cda8", w, h); text("TELEPHONE", w / 2, h / 2 + 2, 34, "#4a1a17", "Georgia, serif"); });
  put("marquee", 230, 50, (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, "#5c2a86"); q.addColorStop(.5, "#c4642e"); q.addColorStop(1, "#2a5c86"); g.fillStyle = q; g.fillRect(-6, -6, w + 12, h + 12); text("CONTINUE?", w / 2, h / 2 + 2, 34, "#ffe9a8"); });
  put("digits", 90, 44, (w, h) => { fill("#071007", w, h); text("0.00", w / 2, h / 2 + 2, 34, "#86ff9a", "Courier New, monospace"); });
  for (const [k, s] of ["0", "−7", "?"].entries()) put("floor" + k, 90, 40, (w, h) => { fill("#160905", w, h); text(s, w / 2, h / 2 + 2, 34, "#ff9a4a", "Courier New, monospace"); });
  // Notices: polite, printed, and of no use.
  const paper = (lines, c = "#cfc8b2", ink = "#2b2620") => (w, h) => { fill(c, w, h); lines.forEach(([s, y, size, font]) => text(s, w / 2, h * y, size, ink, font, 700, w - 18)); age(w, h); };
  put("note0", 200, 131, paper([["POOL RULES", .2, 26], ["1. NO RUNNING", .48, 17], ["2. NO SWIMMING", .65, 17], ["3. DO NOT LOOK DOWN", .82, 15]]));
  put("note1", 200, 131, paper([["PLEASE", .28, 24], ["WAIT HERE", .55, 32], ["you will be remembered", .82, 14, "Georgia, serif"]]));
  put("note2", 200, 131, (w, h) => { fill("#b9a27c", w, h); ["#8c2f2a", "#3b5f86", "#a5863a", "#4b6b45", "#7a4a6c"].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(k * 42, 0); g.lineTo(k * 42 + 38, 0); g.lineTo(k * 42 + 19, 30); g.fill(); }); text("HAPPY", w / 2, h * .48, 30, "#5a221e", "Georgia, serif"); text("BIRTHDAY", w / 2, h * .74, 30, "#5a221e", "Georgia, serif", 700, w - 16); age(w, h); });
  put("note3", 200, 131, paper([["YOU ARE HERE", .5, 27]], "#b8bdb6"));
  put("note4", 200, 131, paper([["LOST", .25, 34], ["one hallway", .56, 20, "Georgia, serif"], ["if found, do not follow", .8, 14, "Georgia, serif"]]));
  put("note5", 200, 131, (w, h) => { fill("#23352c", w, h); g.strokeStyle = "rgba(220,225,215,.8)"; g.lineWidth = 2.5; text("2 + 2 =", w * .32, h * .3, 24, "rgba(225,228,218,.85)", "Georgia, serif", 400); text("home", w * .72, h * .32, 24, "rgba(225,228,218,.85)", "Georgia, serif", 400); g.beginPath(); g.moveTo(60, 108); g.lineTo(60, 78); g.lineTo(82, 62); g.lineTo(104, 78); g.lineTo(104, 108); g.closePath(); g.stroke(); g.beginPath(); g.arc(150, 84, 15, 0, 7); g.stroke(); });
  put("note6", 200, 131, paper([["NOW SERVING", .28, 22], ["000", .66, 54, "Courier New, monospace"]], "#c2b79a", "#5e1f1a"));
  put("note7", 200, 131, paper([["THIS WAY", .3, 28], ["↑  ↑  ↑", .66, 40]], "#b7a86c"));
  // Pictures in frames.
  const sky = (w, h, top, low) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(-6, -6, w + 12, h + 12); };
  const cloud = (x, y, s, c) => { for (let i = 0; i < 14; i++) { const a = x + (rnd() - .5) * s * 2.2, b = y + (rnd() - .6) * s * .5, r = s * (.25 + rnd() * .35), q = g.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(a - r, b - r, r * 2, r * 2); } };
  put("pic0", 190, 134, (w, h) => { sky(w, h, "#6f8fa8", "#c9c3a4"); cloud(60, 40, 30, "rgba(235,232,220,.5)"); g.fillStyle = "#5d6b42"; g.beginPath(); g.moveTo(-6, h); g.quadraticCurveTo(w * .4, h * .5, w + 6, h * .78); g.lineTo(w + 6, h + 6); g.lineTo(-6, h + 6); g.fill(); g.fillStyle = "#6d3b30"; g.fillRect(118, 72, 20, 16); g.fillStyle = "#4b2a24"; g.beginPath(); g.moveTo(114, 73); g.lineTo(128, 60); g.lineTo(142, 73); g.fill(); age(w, h); });
  put("pic1", 190, 134, (w, h) => { sky(w, h, "#2c2a30", "#59505a"); g.fillStyle = "#17151a"; for (let k = 0; k < 6; k++) { const s = 1 - k * .15; g.strokeStyle = k % 2 ? "#8f8064" : "#3b3440"; g.lineWidth = 5; g.strokeRect(w / 2 - w * .45 * s, h / 2 - h * .43 * s, w * .9 * s, h * .86 * s); } age(w, h); });
  put("pic2", 190, 134, (w, h) => { sky(w, h, "#a98f6d", "#8a7356"); g.fillStyle = "#4b3a2c"; g.beginPath(); g.ellipse(w / 2, 82, 22, 34, 0, 0, 7); g.fill(); for (let k = 0; k < 7; k++) { g.strokeStyle = "#4d5a36"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 60); g.quadraticCurveTo(w / 2 + (k - 3) * 9, 40, w / 2 + (k - 3) * 17, 22 + Math.abs(k - 3) * 6); g.stroke(); g.fillStyle = ["#8c3f38", "#b98a4a", "#c9bfa6"][k % 3]; g.beginPath(); g.arc(w / 2 + (k - 3) * 17, 22 + Math.abs(k - 3) * 6, 8, 0, 7); g.fill(); } age(w, h, .4); });
  put("pic3", 190, 134, (w, h) => { sky(w, h, "#83a7bd", "#d8d6c4"); cloud(50, 44, 34, "rgba(250,248,240,.7)"); cloud(140, 66, 28, "rgba(250,248,240,.6)"); g.fillStyle = "#3a322a"; g.fillRect(82, 52, 26, 82); g.fillStyle = "#e9dcae"; g.fillRect(86, 57, 18, 77); age(w, h); });
  // Clocks, each sure of itself.
  for (const [k, [hh, mm, twist]] of [[3, 7, 0], [3, 7, 1], [9, 41, 2]].entries()) put("clock" + k, 120, 120, (w) => {
    fill("#c8c3b2", w, w); g.translate(w / 2, w / 2); if (twist === 1) g.scale(-1, 1);
    for (let n = 1; n <= 12; n++) { const a = n / 12 * Math.PI * 2; text(String(twist === 2 ? 13 - n : n), Math.sin(a) * 44, -Math.cos(a) * 44, 15, "#26231f"); }
    const hand = (a, l, t) => { g.strokeStyle = "#1b1916"; g.lineWidth = t; g.beginPath(); g.moveTo(-Math.sin(a) * 7, Math.cos(a) * 7); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); };
    hand((hh + mm / 60) / 12 * Math.PI * 2, 25, 5); hand(mm / 60 * Math.PI * 2, 37, 3); });
  put("sky", 240, 236, (w, h) => { sky(w, h, "#4f8fc4", "#cfe3ea"); for (const [x, y, s] of [[50, 70, 40], [170, 50, 34], [120, 130, 56], [210, 160, 40], [40, 180, 46]]) cloud(x, y, s, "rgba(255,255,255,.62)"); });
  put("night", 240, 236, (w, h) => { sky(w, h, "#070b1a", "#26304e"); g.fillStyle = "#dfe6f5"; for (let k = 0; k < 90; k++) { g.globalAlpha = .25 + rnd() * .7; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } g.globalAlpha = 1; g.fillStyle = "#e9e2c4"; g.beginPath(); g.arc(168, 66, 24, 0, 7); g.fill(); });
  put("vend", 150, 300, (w, h) => { fill("#1c2226", w, h); for (let y = 0; y < 6; y++) { g.fillStyle = "#59646b"; g.fillRect(0, 44 + y * 49, w, 4); for (let x = 0; x < 5; x++) { if (rnd() < .22) continue; const c = ["#a63c32", "#c39a3c", "#3c6ea6", "#57945a", "#b9b6aa", "#8a5aa0"][Math.floor(rnd() * 6)]; g.fillStyle = c; g.fillRect(6 + x * 29, 10 + y * 49, 21, 33); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(9 + x * 29, 12 + y * 49, 3, 29); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(6 + x * 29, 24 + y * 49, 21, 6); } } });
  put("off", 60, 48, (w, h) => { sky(w, h, "#1b2022", "#0b0d0e"); });
  put("static", 60, 48, (w, h) => fill("#fff", w, h));
  put("mirror", 90, 126, (w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#5b6467"); q.addColorStop(.45, "#2e3537"); q.addColorStop(.55, "#454e51"); q.addColorStop(1, "#1f2527"); g.fillStyle = q; g.fillRect(-6, -6, w + 12, h + 12); age(w, h, .9); });
  put("keys", 60, 70, (w, h) => { fill("#3a3e40", w, h); for (let k = 0; k < 12; k++) { g.fillStyle = "#a9a69a"; g.fillRect(6 + (k % 3) * 18, 5 + ((k / 3) | 0) * 16, 13, 11); } });
  put("bus", 100, 100, (w, h) => { fill("#26405e", w, h); g.fillStyle = "#d6d8d2"; g.fillRect(24, 26, 52, 40); g.fillStyle = "#26405e"; g.fillRect(29, 32, 42, 16); g.fillStyle = "#d6d8d2"; g.fillRect(29, 66, 9, 9); g.fillRect(62, 66, 9, 9); });
  put("times", 80, 112, (w, h) => { fill("#c9c6ba", w, h); text("NIGHT", w / 2, 14, 15, "#26231f"); for (let k = 0; k < 8; k++) text("--:--", w / 2, 32 + k * 10, 10, "#4a453d", "Courier New, monospace"); age(w, h); });
  put("colorbars", 120, 96, (w, h) => ["#b8b8b8", "#b8b820", "#20b8b8", "#20b820", "#b820b8", "#b82020", "#2020b8"].forEach((c, k) => { g.fillStyle = c; g.fillRect(k * w / 7 - 1, -6, w / 7 + 2, h + 12); }));
  put("game", 120, 100, (w, h) => { fill("#050814", w, h); g.fillStyle = "#4a7fd0"; for (let k = 0; k < 9; k++) g.fillRect(8 + k * 12, 70 + (k % 3) * 8, 10, 5); g.strokeStyle = "#c4642e"; g.lineWidth = 3; g.strokeRect(20, 14, 80, 44); g.strokeRect(34, 22, 52, 28); g.fillStyle = "#ffe9a8"; g.fillRect(57, 32, 6, 9); });
  for (const [k, s] of ["1", "2", "3", "4", "6", "5", "7", "∞"].entries()) put("hop" + k, 70, 70, (w, h) => { fill("#3b3c3a", w, h); g.strokeStyle = "#b9b6a8"; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4); text(s, w / 2, h / 2 + 2, 40, "#b9b6a8"); });
  for (const [k, s] of ["A", "O", "U", "T"].entries()) put("abc" + k, 60, 60, (w, h) => { fill("#b39c70", w, h); text(s, w / 2, h / 2 + 2, 44, ["#7d2e28", "#2e4a7d", "#3f6b45", "#8a6a2e"][k], "Georgia, serif"); });

  // Airports, hospitals, rides: signs for people who are not coming.
  put("flights", 300, 131, (w, h) => { fill("#0b0d10", w, h); text("DEPARTURES", w / 2, 13, 16, "#d9b23a"); const at = ["03:07", "03:07", "03:08", "--:--", "03:07", "13:60", "03:07"], to = ["HOME", "NOWHERE", "HOME", "", "UPSTAIRS", "YESTERDAY", "HOME"], on = ["DELAYED", "DELAYED", "BOARDING", "", "CLOSED", "WAIT", "DELAYED"]; for (let k = 0; k < 7; k++) { const y = 32 + k * 14.5; text(at[k], 34, y, 12, "#d8d2bc", "Courier New, monospace"); text(to[k], 124, y, 12, "#d8d2bc", "Courier New, monospace"); text(on[k], 246, y, 12, k === 2 ? "#6fd08a" : "#d07a3a", "Courier New, monospace"); } });
  for (const [k, s] of ["GATE 7 →", "← GATE 0", "GATES 1 – ∞"].entries()) put("gate" + k, 190, 60, (w, h) => { fill("#d6aa22", w, h); text(s, w / 2, h / 2 + 2, 30, "#17150f", undefined, 700, w - 16); });
  put("score", 240, 90, (w, h) => { fill("#12281a", w, h); text("HOME", 40, 34, 17, "#d8d4bc"); text("GUEST", 40, 66, 17, "#d8d4bc"); for (let k = 0; k < 9; k++) { text(String(k + 1), 84 + k * 14, 12, 10, "#b8b49c"); text("0", 84 + k * 14, 34, 14, "#e8d88a", "Courier New, monospace"); text(k < 8 ? "0" : "?", 84 + k * 14, 66, 14, "#e8d88a", "Courier New, monospace"); } text("0", 222, 34, 20, "#e8d88a"); text("1", 222, 66, 20, "#e8d88a"); age(w, h, .3); });
  for (const [k, s] of [["45", "MINUTES"], ["∞", "MINUTES"]].entries()) put("wait" + k, 126, 90, (w, h) => { fill("#e0d8c0", w, h); text("WAIT FROM HERE", w / 2, 13, 12, "#5e1f1a"); text(s[0], w / 2, 46, 40, "#5e1f1a"); text(s[1], w / 2, 77, 14, "#5e1f1a"); age(w, h, .4); });
  for (const [k, s] of ["CLOUD CHASER", "THE LONG WAY UP"].entries()) put("ride" + k, 260, 60, (w, h) => { fill(k ? "#3a1c4a" : "#1c3a5e", w, h); text(s, w / 2, h / 2 + 2, 30, "#f0c84a", "Georgia, serif", 700, w - 20); });
  for (const [k, s] of ["← WARDS 1 – 40", "WARD 7 →", "X-RAY  ↑  EXIT"].entries()) put("ward" + k, 240, 45, (w, h) => { fill("#274e58", w, h); text(s, w / 2, h / 2 + 2, 23, "#dfe8e2", undefined, 700, w - 16); });
  put("wet", 48, 90, (w, h) => { fill("#d2a92c", w, h); text("CAUTION", w / 2, 12, 9, "#17150f"); g.strokeStyle = "#17150f"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(17, 40); g.lineTo(27, 54); g.lineTo(38, 60); g.moveTo(27, 54); g.lineTo(18, 66); g.moveTo(20, 44); g.lineTo(34, 40); g.stroke(); g.fillStyle = "#17150f"; g.beginPath(); g.arc(14, 32, 5, 0, 7); g.fill(); text("WET FLOOR", w / 2, 80, 8, "#17150f"); });
  // What the children drew. The last one drew what was behind the teacher.
  for (let k = 0; k < 4; k++) put("kid" + k, 126, 90, (w, h) => {
    fill("#d9d4c2", w, h); g.lineCap = "round"; const line = (c, ...p) => { g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); p.forEach(([x, y], n) => (n ? g.lineTo(x + rnd() * 2, y + rnd() * 2) : g.moveTo(x, y))); g.stroke(); }, ring = (c, x, y, q) => { g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, q, 0, 6.4); g.stroke(); };
    const man = (c, x, y, s) => { ring(c, x, y - 14 * s, 5 * s); line(c, [x, y - 9 * s], [x, y + 6 * s]); line(c, [x - 7 * s, y - 3 * s], [x + 7 * s, y - 4 * s]); line(c, [x - 5 * s, y + 18 * s], [x, y + 6 * s], [x + 5 * s, y + 18 * s]); };
    if (k < 3) { ring("#c9941f", 106, 16, 8); for (let q = 0; q < 8; q++) line("#c9941f", [106 + Math.cos(q * .785) * 11, 16 + Math.sin(q * .785) * 11], [106 + Math.cos(q * .785) * 17, 16 + Math.sin(q * .785) * 17]); for (let q = 0; q < 22; q++) line("#3f8f4a", [4 + q * 5.6, 86], [6 + q * 5.6, 79]); }
    if (k === 0) { line("#b8362c", [24, 78], [24, 48], [62, 48], [62, 78], [24, 78]); line("#b8362c", [20, 48], [43, 28], [66, 48]); line("#5a3a24", [38, 78], [38, 62], [48, 62], [48, 78]); man("#2f5fa8", 88, 60, 1); }
    if (k === 1) { man("#2f5fa8", 26, 62, .8); man("#b8362c", 50, 60, 1); man("#3f8f4a", 72, 64, .6); man("#23211f", 104, 48, 1.7); }
    if (k === 2) for (const [q, c] of ["#b8362c", "#cf6a2a", "#c9941f", "#3f8f4a", "#2f5fa8"].entries()) { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(54, 80, 46 - q * 6, 3.2, 6.2); g.stroke(); }
    if (k === 3) { for (let q = 0; q < 34; q++) line("#1b1917", [20 + rnd() * 86, 8 + rnd() * 66], [20 + rnd() * 86, 8 + rnd() * 66]); for (const x of [52, 72]) { g.fillStyle = "#d9d4c2"; g.beginPath(); g.arc(x, 38, 5, 0, 7); g.fill(); } man("#2f5fa8", 14, 72, .5); }
    age(w, h, .3);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return { texture, canvas, rects, rect: (name) => rects[name] || rects.white, used: py + row };
}
