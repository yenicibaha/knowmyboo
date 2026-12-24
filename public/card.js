// Draws the 1080x1920 share card locally on a canvas.
const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
export const RED = "#ff4b3a", BLUE = "#3d5afe", INK = "#1a1030";

function fit(c, text, max, size, weight = 800) {
  do c.font = `${weight} ${size}px ${FONT}`; while (c.measureText(text).width > max && (size -= 2) > 20);
  return size;
}
function wrap(c, text, max) {
  const lines = [""];
  // Chinese has no spaces, so it can break after any character.
  for (const w of text.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) || []) {
    const next = lines.at(-1) + w;
    if (c.measureText(next).width > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next;
  }
  return lines;
}
function circles(r, overlap, colors) {
  const el = document.createElement("canvas"); el.width = 1080; el.height = r * 2 + 4;
  const c = el.getContext("2d"), d = r * 1.62 * (1 - overlap);
  [540 - d / 2, 540 + d / 2].forEach((x, i) => {
    if (i) c.globalCompositeOperation = "multiply";
    c.fillStyle = colors[i]; c.beginPath(); c.arc(x, r + 2, r, 0, 7); c.fill();
    // Multiply paints over transparent pixels too, so nothing else is needed outside the overlap.
  });
  return el;
}
// A small face in the person's colour. smile: 1 happy, 0 flat, -1 sulking. look: which side the other one is on.
function face(c, x, y, r, color, smile, look) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x + s * r * 0.36, y - r * 0.14, r * 0.23, r * 0.28, 0, 0, 7); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(x + s * r * 0.36 + look * (smile < 0 ? -1 : 1) * r * 0.08, y - r * 0.1, r * 0.13, 0, 7); c.fill();
  }
  c.strokeStyle = color === RED ? INK : "#fff"; c.lineWidth = r * 0.1; c.lineCap = "round";
  c.beginPath(); c.moveTo(x - r * 0.24, y + r * 0.42); c.quadraticCurveTo(x, y + r * (0.42 + 0.3 * smile), x + r * 0.24, y + r * 0.42); c.stroke();
}
const box = (c, fill, x, y, w, h, r) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

// Returns the canvas, so the same drawing is the preview and the shared picture.
export function drawCard({ swap, title, tag, names, big, overlap, grade, line, rows = [], host, tiktok, ask, bg, smile = 1 }) {
  const el = document.createElement("canvas"); el.width = 1080; el.height = 1920;
  const rtl = document.documentElement.dir === "rtl", colors = swap ? [BLUE, RED] : [RED, BLUE], n = Math.min(rows.length, 5);
  const c = el.getContext("2d"), r = n ? 165 : 265, top = n ? 325 : 370;
  c.direction = rtl ? "rtl" : "ltr";
  c.fillStyle = bg; c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "#ffffff47"; for (const [x, y, q] of [[40, 90, 270], [1050, 1330, 330]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }

  const text = (t, y, max, size, weight) => { c.textAlign = "center"; const f = fit(c, t, max, size, weight); c.fillText(t, 540, y); return f; };
  c.fillStyle = INK; c.direction = "ltr"; text("Know My BOO!", 128, 900, 40); c.direction = rtl ? "rtl" : "ltr";
  text(title, 232, 960, 92, 900);
  if (tag) { c.globalAlpha = 0.75; text(tag, 292, 900, 38, 700); c.globalAlpha = 1; }
  c.drawImage(circles(r, overlap, colors), 0, top);
  c.fillStyle = "#fff"; const s = fit(c, big, r * 1.75, n ? 150 : 250, 900); c.textAlign = "center"; c.fillText(big, 540, top + r + s * 0.35);

  let y = top + r * 2 + 74;
  const q = n ? 46 : 58;
  names.forEach((name, i) => {
    const side = i ? 1 : -1;
    face(c, 540 + side * q * 0.94, y, q, colors[i], smile, -side);
    c.fillStyle = INK; c.textAlign = i ? "left" : "right"; const f = fit(c, name, 480 - q * 2, n ? 54 : 64, 850); c.fillText(name, 540 + side * (q * 1.94 + 22), y + f * 0.34);
  });
  c.fillStyle = INK; y += n ? 122 : 170; text(grade, y, 940, n ? 62 : 88, 900);
  let size = n ? 38 : 48; do c.font = `650 ${size}px ${FONT}`; while (wrap(c, line, 880).length > (n ? 1 : 2) && (size -= 2) > 24);
  wrap(c, line, 900).slice(0, 2).forEach((l) => { y += n ? 54 : 66; c.textAlign = "center"; c.fillText(l, 540, y); });

  // Each picked answer: the question small, the answer large.
  const step = n > 4 ? 97 : 118, hh = step - 12; y = 975 + (n < 4 ? (4 - n) * 34 : 0);
  rows.slice(0, 5).forEach(([k, v]) => {
    box(c, "#fff", 70, y, 940, hh, 28); c.fillStyle = INK; c.textAlign = rtl ? "right" : "left"; const x = rtl ? 970 : 110;
    c.globalAlpha = 0.72; fit(c, k, 860, 31, 650); c.fillText(k, x, y + hh * 0.38); c.globalAlpha = 1;
    fit(c, v, 860, n > 4 ? 40 : 46, 850); c.fillText(v, x, y + hh * 0.82);
    y += step;
  });

  box(c, INK, 60, 1480, 960, 330, 56); c.fillStyle = bg; text(ask, 1558, 860, 50, 800);
  c.direction = "ltr"; c.fillStyle = "#fff"; text(host, 1665, 880, 100, 900);
  c.fillStyle = bg; text(tiktok, 1752, 860, 50, 800);
  return el;
}
