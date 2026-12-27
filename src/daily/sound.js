// Tiny made-up sounds, so there are no files to load. Silent if the browser says no.
const NOTES = { roll: [[210, 0, .04], [260, .08, .04], [190, .17, .04], [240, .27, .05], [170, .4, .07]], add: [[330, 0, .07]], card: [[440, 0, .08], [660, .07, .12]], win: [[392, 0, .09], [587, .08, .16]], thud: [[150, 0, .12]], lose: [[220, 0, .1], [165, .09, .18]], turn: [[523, 0, .1], [523, .13, .12]], cheer: [[392, 0, .12], [494, .11, .12], [587, .22, .12], [784, .33, .35]] };
export function makeSound(isOn) {
  let ctx = null;
  return {
    play(name) {
      if (!isOn()) return;
      try {
        const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Ctx) return;
        ctx = ctx || new Ctx();
        if (ctx.state === 'suspended') ctx.resume();
        for (const [hz, at, len] of NOTES[name]) {
          const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
          o.type = 'triangle'; o.frequency.value = hz;
          g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
          o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
        }
      } catch { /* no sound */ }
    },
  };
}
