// Sons sintetizados; tudo o que eles dizem também aparece na tela.
let context = null;
let settings = { volume: 0.5, muted: false };

export const configureAudio = (s) => { settings = s; };

const SOUNDS = {
  select: [[520, 0.04]],
  step: [[300, 0.05]],
  order: [[190, 0.07], [150, 0.09]],
  echo: [[660, 0.12], [660, 0.1], [660, 0.08]],
  win: [[440, 0.1], [554, 0.1], [740, 0.22]],
  lose: [[220, 0.16], [147, 0.3]],
};

export function play(name) {
  if (settings.muted || !settings.volume) return;
  try {
    context ||= new AudioContext();
    context.resume();
    let t = context.currentTime;
    for (const [freq, length] of SOUNDS[name] || []) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(settings.volume * 0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      osc.connect(gain).connect(context.destination);
      osc.start(t);
      osc.stop(t + length);
      t += length * 0.85;
    }
  } catch { /* som é opcional */ }
}
