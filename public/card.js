// Draws the 1080x1920 share card locally on a canvas.
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';

function fit(c, text, max, size, weight = 900) {
  do c.font = `${weight} ${size}px ${FONT}`; while (c.measureText(text).width > max && (size -= 2) > 20);
  return size;
}
function wrap(c, text, max) {
  const lines = [""];
  for (const w of text.split(" ")) {
    const next = (lines.at(-1) + " " + w).trim();
    if (c.measureText(next).width > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next;
  }
  return lines;
}

export function drawCard({ title, names, big, grade, line, rows, host }) {
  const el = document.createElement("canvas");
  el.width = 1080; el.height = 1920;
  const c = el.getContext("2d");
  c.fillStyle = "#143d33"; c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "#f3f8f5"; c.textAlign = "center";
  fit(c, "Yüzde Kaç Biz?", 900, 76); c.fillText("Yüzde Kaç Biz?", 540, 190);
  c.fillStyle = "#fff"; c.beginPath(); c.roundRect(80, 260, 920, 1390, 14); c.fill();

  c.textAlign = "left"; c.fillStyle = "#17231f";
  fit(c, title, 780, 58); c.fillText(title, 150, 365);
  c.fillStyle = "#5a6b65"; fit(c, names, 780, 42, 600); c.fillText(names, 150, 428);

  c.save(); c.translate(540, 640); c.rotate(-0.06); c.textAlign = "center"; c.fillStyle = "#d42a20";
  const size = fit(c, big, 620, 250); c.fillText(big, 0, size * 0.34);
  c.strokeStyle = "#d42a20"; c.lineWidth = 9; c.lineCap = "round";
  c.beginPath(); c.ellipse(0, 0, 390, 158, 0.03, 0.5, 6.5); c.stroke(); c.restore();

  c.textAlign = "center"; c.fillStyle = "#d42a20";
  fit(c, grade, 780, 48, 800); c.fillText(grade, 540, 880);
  c.fillStyle = "#17231f"; c.font = `700 46px ${FONT}`;
  wrap(c, line, 780).slice(0, 2).forEach((l, i) => c.fillText(l, 540, 950 + i * 58));

  rows.slice(0, 5).forEach(([k, v], i) => {
    const y = 1070 + i * 112;
    c.fillStyle = "#cfe0ea"; c.fillRect(150, y, 780, 3);
    c.fillStyle = "#5a6b65"; c.textAlign = "left"; fit(c, k, 400, 36, 600); c.fillText(k, 150, y + 70);
    c.fillStyle = "#17231f"; c.textAlign = "right"; fit(c, v, 360, 42, 800); c.fillText(v, 930, y + 70);
  });

  c.textAlign = "center"; c.fillStyle = "#ffd34e"; c.font = `800 52px ${FONT}`; c.fillText("Siz yüzde kaçsınız?", 540, 1745);
  c.fillStyle = "#b9d2c8"; fit(c, host, 900, 36, 600); c.fillText(host, 540, 1810);
  return new Promise((ok) => el.toBlob(ok, "image/png"));
}
