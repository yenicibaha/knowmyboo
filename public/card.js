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
const box = (c, fill, x, y, w, h, r) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
// Text in at most two lines: shrinks first, then cuts with an ellipsis.
function two(c, text, max, size, min, weight) {
  let lines; do { c.font = `${weight} ${size}px ${FONT}`; lines = wrap(c, text, max).map((l) => l.trim()); } while ((lines.length > 2 || lines.some((l) => c.measureText(l).width > max)) && (size -= 2) >= min);
  if (lines.length > 2) lines = [lines[0], `${lines[1].slice(0, -1)}…`];
  return [lines, Math.max(size, min)];
}

// How a card can look. Without a background the game mode's own colour is used. Two colours make a gradient.
export const THEMES = { mode: {}, night: { bg: [INK], dark: true }, snow: { bg: ["#0e4a3b"], dark: true, snow: true }, sunset: { bg: ["#ffe27a", "#ff9fc6"] }, pink: { bg: ["#ffa3cd"] }, cream: { bg: ["#fff6e4"] } };

// Returns the canvas, so the same drawing is the preview and the shared picture.
export function drawCard({ swap, title, tag, names, big, overlap, grade, line, rows = [], host, tiktok, ask, bg, theme = "mode" }) {
  const el = document.createElement("canvas"); el.width = 1080; el.height = 1920;
  const rtl = document.documentElement.dir === "rtl", colors = swap ? [BLUE, RED] : [RED, BLUE], n = Math.min(rows.length, 4);
  const c = el.getContext("2d"), r = n ? 235 : 285, top = n ? 300 : 420, start = rtl ? 1000 : 80;
  const look = THEMES[theme], back = look.bg ?? [bg], text = look.dark ? "#fff" : INK, fill = c.createLinearGradient(0, 0, 0, 1920);
  back.forEach((v, i) => fill.addColorStop(i, v)); c.fillStyle = fill; c.fillRect(0, 0, 1080, 1920);
  if (look.snow) { c.fillStyle = "#ffffff38"; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc((i * 397) % 1080, (i * 743) % 1920, 4 + (i % 4) * 2.5, 0, 7); c.fill(); } }
  c.fillStyle = text;
  const put = (t, x, y, align) => { c.textAlign = align; c.fillText(t, x, y); };
  const mid = (t, y, max, size, weight) => { fit(c, t, max, size, weight); put(t, 540, y, "center"); };
  const near = rtl ? "right" : "left";

  fit(c, "Know My BOO!", 440, 38, 850); put("Know My BOO!", start, 130, near);
  c.direction = rtl ? "rtl" : "ltr";
  if (tag) { fit(c, tag, 440, 38, 650); put(tag, 1080 - start, 130, rtl ? "left" : "right"); }
  fit(c, title, 920, 112, 900); put(title, start, 244, near);

  c.drawImage(circles(r, overlap, colors), 0, top);
  c.fillStyle = "#fff"; const s = fit(c, big, r * 1.9, n ? 230 : 320, 900); put(big, 540, top + r + s * 0.35, "center");

  // The names, each after a dot in their colour, centred as one line.
  let y = top + r * 2 + (n ? 84 : 110), size = n ? 50 : 62;
  const width = () => { c.font = `800 ${size}px ${FONT}`; return names.reduce((w, name) => w + c.measureText(name).width, size * 2.6); };
  while (width() > 920 && size > 22) size -= 2;
  let x = 540 + (width() / 2) * (rtl ? 1 : -1); const dir = rtl ? -1 : 1;
  names.forEach((name, i) => {
    c.fillStyle = colors[i]; c.beginPath(); c.arc(x + dir * size * 0.35, y - size * 0.35, size * 0.35, 0, 7); c.fill();
    c.fillStyle = text; put(name, x + dir * size * 0.95, y, near); x += dir * (c.measureText(name).width + size * 1.65);
  });
  mid(grade, (y += n ? 92 : 130), 920, n ? 72 : 96, 900);
  mid(line, (y += n ? 56 : 76), 920, n ? 36 : 46, 600);

  // The picked answers in two plain columns: the question small, the answer large.
  rows.slice(0, 4).forEach(([k, v], i) => {
    const at = start + dir * (i % 2) * 480, from = (n < 3 ? 1190 : 1105) + (i >> 1) * 182;
    const [q, small] = two(c, k, 440, 30, 24, 600); q.forEach((l, j) => put(l, at, from + j * small * 1.15, near));
    const [a, large] = two(c, v, 440, 54, 32, 900), base = from + (q.length - 1) * small * 1.15 + large * 1.05;
    a.forEach((l, j) => put(l, at, base + j * large * 1.02, near));
  });

  box(c, look.dark ? "#ffd84d" : INK, 80, 1482, 920, 190, 48); c.fillStyle = look.dark ? INK : back[0]; mid(ask, 1546, 820, 40, 750);
  c.direction = "ltr"; c.fillStyle = look.dark ? INK : "#fff"; mid(host, 1636, 840, 88, 900);
  box(c, "#fff", 80, 1694, 920, 104, 48); c.fillStyle = INK; mid(tiktok, 1763, 820, 50, 850);
  return el;
}
