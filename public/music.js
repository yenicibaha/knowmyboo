// Generated background music, five styles. No audio files are loaded.
export const TRACKS = {
  romance: { name: ["Romantik Piyano", "Piano Romántico", "Romantic Piano"], step: 650, wave: "sine", bass: [261.63, 220, 174.61, 196],
    melody: [523.25, 659.25, 783.99, 659.25, 440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 698.46, 392, 493.88, 587.33, 783.99] },
  night: { name: ["Sakin Gece", "Noche Tranquila", "Quiet Night"], step: 780, wave: "triangle", bass: [146.83, 130.81, 116.54, 130.81],
    melody: [293.66, 349.23, 440, 523.25, 392, 349.23, 293.66, 261.63, 233.08, 293.66, 349.23, 440, 261.63, 329.63, 392, 349.23] },
  lofi: { name: ["Sakin Lofi", "Lofi Relajante", "Calm Lofi"], step: 520, wave: "sine", bass: [174.61, 164.81, 146.83, 130.81],
    melody: [440, 523.25, 659.25, 587.33, 392, 493.88, 587.33, 523.25, 349.23, 440, 523.25, 493.88, 329.63, 392, 493.88, 440] },
  acoustic: { name: ["Sıcak Akustik", "Acústico Cálido", "Warm Acoustic"], step: 460, wave: "triangle", bass: [196, 146.83, 164.81, 130.81],
    melody: [392, 493.88, 587.33, 783.99, 587.33, 740, 880, 587.33, 659.25, 783.99, 987.77, 659.25, 523.25, 659.25, 783.99, 659.25] },
  dream: { name: ["Rüya Kutusu", "Caja de Sueños", "Dream Box"], step: 600, wave: "sine", bass: [261.63, 196, 220, 174.61],
    melody: [1046.5, 987.77, 783.99, 659.25, 783.99, 880, 587.33, 493.88, 880, 783.99, 659.25, 523.25, 698.46, 659.25, 587.33, 523.25] },
};
let ctx, timer, step = 0, next = 0;
export let playing = null;

function note(freq, at, wave, peak, length) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + length);
}
// Notes are queued a little ahead on the audio clock, so a busy page does not make them stutter.
function queue() {
  const t = TRACKS[playing];
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 1.2) {
    note(t.melody[step % 16], next, t.wave, 0.05, 1.5);
    if (step % 4 === 0) { const b = t.bass[(step % 16) / 4]; note(b, next, "sine", 0.045, 2.6); note(b * 1.5, next, "sine", 0.015, 2.4); }
    step++; next += t.step / 1000;
  }
}
export function play(id) {
  ctx ??= new AudioContext(); ctx.resume();
  playing = id; step = 0; next = 0;
  clearInterval(timer); queue(); timer = setInterval(queue, 400);
}
export function stop() { playing = null; clearInterval(timer); ctx?.suspend(); }
document.addEventListener("visibilitychange", () => { if (playing) document.hidden ? ctx.suspend() : ctx.resume(); });
