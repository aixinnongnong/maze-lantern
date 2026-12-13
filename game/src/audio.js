// Synthesized sound for Maze Lantern: every effect is built with the
// WebAudio API, so the game ships no audio files and makes no requests.
// Audio starts on the first user gesture (browsers require it).

import { AUDIO } from './config.js';

export function createAudio() {
  let context = null;
  let muted = false;
  let humNodes = null;

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    return context;
  }

  // A short tone with a fast attack and an exponential fade.
  function tone(freq, seconds, kind, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || ctx.state === 'suspended') {
      void ctx?.resume();
      if (ctx === null || ctx.state === 'suspended') return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  function startHum() {
    const ctx = ensure();
    if (ctx === null || humNodes !== null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(55, ctx.currentTime);
    gain.gain.setValueAtTime(0.018, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    humNodes = { osc, gain };
  }

  return {
    unlock() {
      ensure();
      startHum();
    },
    setMuted(value) {
      muted = value;
      if (humNodes !== null) humNodes.gain.gain.setValueAtTime(muted ? 0 : 0.018, context.currentTime);
    },
    isMuted() {
      return muted;
    },
    step() {
      tone(AUDIO.stepHz, 0.07, 'triangle', 0.05);
    },
    bump() {
      tone(AUDIO.bumpHz, 0.12, 'sine', 0.09, 55);
    },
    shard() {
      tone(AUDIO.shardHz, 0.18, 'sine', 0.08);
      tone(AUDIO.shardHz * 1.5, 0.28, 'sine', 0.06);
    },
    exit() {
      tone(AUDIO.exitHz, 0.3, 'triangle', 0.08, AUDIO.exitHz * 1.5);
    },
    levelClear() {
      tone(AUDIO.winHz, 0.22, 'triangle', 0.09);
      tone(AUDIO.winHz * 1.25, 0.22, 'triangle', 0.09);
      tone(AUDIO.winHz * 1.5, 0.4, 'triangle', 0.1);
    },
    gutter() {
      tone(140, 0.4, 'sawtooth', 0.03, 70);
    },
  };
}
