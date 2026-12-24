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
function circles(r, overlap, dark, colors) {
  const el = document.createElement("canvas"); el.width = 1080; el.height = r * 2 + 4;
  const c = el.getContext("2d"), d = r * 1.62 * (1 - overlap);
  [540 - d / 2, 540 + d / 2].forEach((x, i) => {
    if (i) c.globalCompositeOperation = dark ? "screen" : "multiply";
    c.fillStyle = colors[i]; c.beginPath(); c.arc(x, r + 2, r, 0, 7); c.fill();
    // Multiply paints over transparent pixels too, so nothing else is needed outside the overlap.
  });
  return el;
}

export function drawCard({ swap, title, names, big, overlap, grade, line, rows = [], host, ask, bg, dark }) {
  const el = document.createElement("canvas"); el.width = 1080; el.height = 1920;
  const rtl = document.documentElement.dir === "rtl", colors = swap ? [BLUE, RED] : [RED, BLUE];
  const c = el.getContext("2d"), ink = dark ? "#fff" : INK, r = rows.length ? 205 : 290, top = rows.length ? 320 : 440;
  c.direction = rtl ? "rtl" : "ltr";
  c.fillStyle = bg; c.fillRect(0, 0, 1080, 1920);
  c.textAlign = "center"; c.fillStyle = ink;
  fit(c, title, 900, 68); c.fillText(title, 540, 220);
  c.drawImage(circles(r, overlap, dark, colors), 0, top);
  c.fillStyle = dark ? INK : "#fff"; const s = fit(c, big, r * 1.75, rows.length ? 170 : 260, 900); c.fillText(big, 540, top + r + s * 0.35);

  let y = top + r * 2 + 90;
  names.forEach((n, i) => {
    c.textAlign = i ? "left" : "right"; c.fillStyle = ink; const f = fit(c, n, 330, 50);
    const w = c.measureText(n).width, x = i ? 640 : 440;
    c.fillText(n, x, y);
    c.fillStyle = colors[i]; c.beginPath(); c.arc(i ? x - 34 : x + 34, y - f * 0.34, 17, 0, 7); c.fill();
  });
  c.textAlign = "center"; c.fillStyle = ink;
  y += rows.length ? 95 : 180; fit(c, grade, 900, rows.length ? 54 : 84, 900); c.fillText(grade, 540, y);
  let size = rows.length ? 42 : 50;
  do c.font = `650 ${size}px ${FONT}`; while (wrap(c, line, 860).length > 2 && (size -= 2) > 24);
  wrap(c, line, 860).slice(0, 2).forEach((l) => { y += 62; c.fillText(l, 540, y); });

  y += 60;
  rows.slice(0, 5).forEach(([k, v]) => {
    c.fillStyle = "#fff"; c.beginPath(); c.roundRect(90, y, 900, 92, 26); c.fill();
    c.fillStyle = INK; c.textAlign = rtl ? "right" : "left"; fit(c, k, 470, 36, 600); c.fillText(k, rtl ? 950 : 130, y + 59);
    c.textAlign = rtl ? "left" : "right"; fit(c, v, 350, 40, 800); c.fillText(v, rtl ? 130 : 950, y + 60);
    y += 106;
  });
  c.textAlign = "center"; c.fillStyle = ink; fit(c, ask, 900, 48); c.fillText(ask, 540, 1745);
  c.globalAlpha = 0.75; fit(c, host, 900, 34, 600); c.fillText(host, 540, 1805);
  return new Promise((ok) => el.toBlob(ok, "image/png"));
}
