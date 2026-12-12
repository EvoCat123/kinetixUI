"use client";

/**
 * CassetteDeck — A cassette deck with turning reels, latching keys and meters that bounce to a built-in tune.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#tape-deck
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi, type KitView2D } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const cassetteDeckColors = {
  /** The dark room behind the deck. */
  backdrop: "#221d29",
  /** The deck's brushed-metal front. */
  body: "#dcdee2",
  /** The cassette's paper label. */
  label: "#f6f0df",
  /** The handwritten title on the label. */
  ink: "#1d3c8f",
  /** The tape wound on the reels. */
  tape: "#4a2f1f",
};
export type CassetteDeckColors = typeof cassetteDeckColors;

export interface CassetteDeckProps {
  /** The handwritten title on the cassette label. */
  label?: string;
  /** Change any of its colours; the rest keep their defaults (see cassetteDeckColors). */
  colors?: Partial<CassetteDeckColors>;
  /** Class name for the wrapper, which fills its parent. */
  className?: string;
  /** Inline styles for the wrapper. */
  style?: CSSProperties;
}

export function CassetteDeck({ label = "Summer mix '86", colors, className, style }: CassetteDeckProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...cassetteDeckColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as CassetteDeckColors;
    return kitMount(el, (kit) => cassetteDeck(kit, { label, colors: c }));
  }, [label, palette]);
  return (
    <div
      ref={ref}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        ...style,
      }}
    />
  );
}

/* A short lo-fi song is rendered once, offline, into a buffer (no click needed for that), then played and wound
   through an AudioContext that starts on the first click. Reel angles and tape packs are worked out from the tape
   position alone, so nothing drifts. */

const TAU = Math.PI * 2;
const SR = 32000;
const BPM = 78;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const S16 = BEAT / 4;
const BARS = 16;
const SONG = BARS * BAR + 2.4;
/** Winding speed, in times play speed. */
const WIND = 12;
/** Every tape deck on the page listens for this and stops when another one starts. */
const AUDIO_EVENT = "kinetix-kit-audio";

/* ---------------- the song ---------------- */

interface Song {
  buf: AudioBuffer;
  /** The same song backwards. */
  rev: AudioBuffer;
}

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function renderSong(): Promise<Song> {
  const OAC = window.OfflineAudioContext || (window as AudioWindow).webkitOfflineAudioContext;
  const oc = new OAC(2, Math.ceil(SONG * SR), SR);
  const rnd = kitRand(1986);

  const noise = oc.createBuffer(1, SR * 2, SR);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;

  const out = oc.createGain();
  out.gain.value = 0.9;
  out.connect(oc.destination);
  const sat = oc.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i++) {
    const x = i / 1023.5 - 1;
    curve[i] = Math.tanh(1.5 * x) / Math.tanh(1.5);
  }
  sat.curve = curve;
  sat.connect(out);
  const tone = oc.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 4600;
  tone.Q.value = 0.5;
  tone.connect(sat);
  // tape wow: a slowly wobbling short delay bends the pitch of the whole mix a few cents
  const wow = oc.createDelay(0.05);
  wow.delayTime.value = 0.012;
  const wl = oc.createOscillator();
  wl.frequency.value = 0.55;
  const wg = oc.createGain();
  wg.gain.value = 0.0009;
  wl.connect(wg);
  wg.connect(wow.delayTime);
  wl.start(0);
  wow.connect(tone);

  const ir = oc.createBuffer(2, Math.floor(SR * 2.4), SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      d[i] = (rnd() * 2 - 1) * Math.pow(1 - t, 3.2) * Math.min(1, i / (SR * 0.012));
    }
  }
  const verb = oc.createConvolver();
  verb.buffer = ir;
  const vg = oc.createGain();
  vg.gain.value = 0.32;
  verb.connect(vg);
  vg.connect(wow);

  const bus = (pan: number, send: number) => {
    const g = oc.createGain();
    const p = oc.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(wow);
    if (send) {
      const s = oc.createGain();
      s.gain.value = send;
      g.connect(s);
      s.connect(verb);
    }
    return g;
  };
  const keys = bus(-0.14, 0.55);
  const bassB = bus(0, 0);
  const drums = bus(0, 0.06);
  const snareB = bus(0.06, 0.28);
  const hats = bus(0.32, 0.05);
  const lead = bus(0.2, 0.7);

  function ep(t: number, m: number, dur: number, vel: number) {
    const f = mtof(m);
    const det = (rnd() - 0.5) * 10;
    const g = oc.createGain();
    g.connect(keys);
    const o1 = oc.createOscillator();
    o1.type = "sine";
    o1.frequency.value = f;
    o1.detune.value = det;
    const o3 = oc.createOscillator();
    o3.type = "triangle";
    o3.frequency.value = f;
    o3.detune.value = -det;
    const g3 = oc.createGain();
    g3.gain.value = 0.22;
    const o2 = oc.createOscillator();
    o2.type = "sine";
    o2.frequency.value = f * 4;
    const g2 = oc.createGain();
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.setTargetAtTime(0, t, 0.05);
    o1.connect(g);
    o3.connect(g3);
    g3.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.setTargetAtTime(vel * 0.38, t + 0.006, 0.4);
    g.gain.setTargetAtTime(0, t + dur, 0.16);
    [o1, o2, o3].forEach((o) => {
      o.start(t);
      o.stop(t + dur + 1.1);
    });
  }
  function bass(t: number, m: number, dur: number) {
    const f = mtof(m);
    const g = oc.createGain();
    g.connect(bassB);
    const o = oc.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const o2 = oc.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = f * 2;
    const g2 = oc.createGain();
    g2.gain.value = 0.12;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.34, t + 0.012);
    g.gain.setTargetAtTime(0.2, t + 0.012, 0.3);
    g.gain.setTargetAtTime(0, t + dur, 0.07);
    [o, o2].forEach((x) => {
      x.start(t);
      x.stop(t + dur + 0.6);
    });
  }
  function kick(t: number, v: number) {
    const o = oc.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(128, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    const g = oc.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.85 * v, t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.004, 0.14);
    o.connect(g);
    g.connect(drums);
    o.start(t);
    o.stop(t + 0.8);
  }
  function noiseHit(t: number, dest: AudioNode, type: BiquadFilterType, freq: number, q: number, v: number, tc: number) {
    const s = oc.createBufferSource();
    s.buffer = noise;
    const f = oc.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = oc.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.002, tc);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t, rnd() * 1.5);
    s.stop(t + tc * 8 + 0.05);
  }
  function snare(t: number, v: number) {
    noiseHit(t, snareB, "bandpass", 1700, 0.8, 0.42 * v, 0.075);
    const o = oc.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const g = oc.createGain();
    g.gain.setValueAtTime(0.28 * v, t);
    g.gain.setTargetAtTime(0, t, 0.05);
    o.connect(g);
    g.connect(snareB);
    o.start(t);
    o.stop(t + 0.4);
  }
  const hat = (t: number, v: number, open: boolean) => noiseHit(t, hats, "highpass", 7200, 0.7, 0.15 * v, open ? 0.09 : 0.022);
  function melody(t: number, m: number, dur: number) {
    const f = mtof(m);
    const o = oc.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const o2 = oc.createOscillator();
    o2.type = "sine";
    o2.frequency.value = f * 2;
    const g2 = oc.createGain();
    g2.gain.value = 0.18;
    const lfo = oc.createOscillator();
    lfo.frequency.value = 5.2;
    const lg = oc.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(f * 0.005, t + 0.3);
    lfo.connect(lg);
    lg.connect(o.frequency);
    const g = oc.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.035);
    g.gain.setTargetAtTime(0.06, t + 0.035, 0.3);
    g.gain.setTargetAtTime(0, t + dur, 0.12);
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(lead);
    [o, o2, lfo].forEach((x) => {
      x.start(t);
      x.stop(t + dur + 0.8);
    });
  }

  // Fmaj9, Em9, Dm9, Cmaj9: a slow step down that loops forever
  const CHORDS = [
    { b: 41, n: [57, 60, 64, 67] },
    { b: 40, n: [55, 59, 62, 66] },
    { b: 38, n: [53, 57, 60, 64] },
    { b: 36, n: [52, 55, 59, 62] },
  ];
  // [bar of the four, sixteenth, note, length in sixteenths]
  const PHRASE: [number, number, number, number][] = [
    [0, 0, 76, 3], [0, 4, 74, 2], [0, 6, 72, 4], [0, 12, 69, 4],
    [1, 0, 71, 4], [1, 6, 74, 2], [1, 8, 76, 6],
    [2, 2, 77, 2], [2, 4, 76, 2], [2, 6, 74, 4], [2, 12, 72, 4],
    [3, 0, 71, 6], [3, 8, 67, 8],
  ];
  const hum = () => (rnd() - 0.5) * 0.014;
  for (let b = 0; b < BARS; b++) {
    const t0 = b * BAR + 0.06;
    const ch = CHORDS[b % 4];
    const last = b === BARS - 1;
    const hits: [number, number][] = last ? [[0, BAR * 1.4]] : [[0, 6 * S16 * 0.95], [6, 10 * S16]];
    hits.forEach(([st, d]) => ch.n.forEach((n, i) => ep(t0 + st * S16 + i * 0.012 + hum(), n, d, 0.062 + rnd() * 0.016)));
    if (b >= 1) {
      bass(t0, ch.b, 5 * S16);
      if (!last) {
        bass(t0 + 7 * S16, ch.b, 1.8 * S16);
        bass(t0 + 10 * S16, ch.b + 7, 4 * S16);
      }
    }
    if (b >= 2 && !last) {
      [0, 7, 10].forEach((s) => kick(t0 + s * S16 + hum() * 0.4, s === 0 ? 1 : 0.8));
      [4, 12].forEach((s) => snare(t0 + s * S16 + 0.008, 1));
      for (let s = 0; s < 16; s += 2) {
        const swing = s % 4 === 2 ? 0.22 * S16 : 0;
        hat(t0 + s * S16 + swing, s % 4 === 0 ? 1 : 0.62, s === 14 && b % 2 === 1);
      }
      if (b % 4 === 3) hat(t0 + 15 * S16 + 0.02, 0.4, false);
    }
    if (last) kick(t0, 1);
    if ((b >= 4 && b < 8) || (b >= 12 && b < 15)) {
      const pb = b % 4;
      PHRASE.filter((n) => n[0] === pb).forEach(([, s, m, d]) => melody(t0 + s * S16 + hum(), m, d * S16));
    }
  }
  // tape hiss and the odd crackle
  const hiss = oc.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  const hf = oc.createBiquadFilter();
  hf.type = "bandpass";
  hf.frequency.value = 5200;
  hf.Q.value = 0.4;
  const hg = oc.createGain();
  hg.gain.value = 0.012;
  hiss.connect(hf);
  hf.connect(hg);
  hg.connect(out);
  hiss.start(0);
  for (let t = 0.3; t < SONG - 0.5; t += 0.15 + rnd() * 0.6) {
    noiseHit(t, out, "highpass", 2400, 0.5, 0.02 + rnd() * 0.05, 0.0015);
  }

  return oc.startRendering().then((buf) => {
    let peak = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    }
    const k = peak > 0 ? 0.9 / peak : 1;
    const rev = oc.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      const r = rev.getChannelData(ch);
      const n = d.length;
      for (let i = 0; i < n; i++) d[i] *= k;
      for (let i = 0; i < n; i++) r[i] = d[n - 1 - i];
    }
    return { buf, rev };
  });
}

/** Rendered once per page and kept, so a remount doesn't render the song again. */
let songCache: Promise<Song> | null = null;
function loadSong(): Promise<Song> {
  if (!songCache) {
    songCache = renderSong();
    songCache.catch(() => {
      songCache = null;
    });
  }
  return songCache;
}

/* ---------------- the audio engine (one per deck) ---------------- */

type Mode = "idle" | "play" | "wind";

interface Engine {
  mode: Mode;
  volume: number;
  readonly duration: number;
  /** The deck to tell when another deck takes over, or the song runs out. */
  owner: { preempted(): void; ended(): void } | null;
  prepare(): Promise<boolean>;
  ensure(): void;
  setVolume(v: number): void;
  claim(): void;
  play(pos: number): void;
  stop(): void;
  position(): number | null;
  wind(on: boolean): void;
  levels(): [number, number];
  destroy(): void;
}

/** The deck's own audio graph, made on the first click: a bus with level meters into a volume control. */
function createGraph(volume: number) {
  const AC = window.AudioContext || (window as AudioWindow).webkitAudioContext;
  const ctx = new AC();
  const bus = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = 0.26 * volume;
  bus.connect(master);
  master.connect(ctx.destination);
  const split = ctx.createChannelSplitter(2);
  bus.connect(split);
  const anL = ctx.createAnalyser();
  const anR = ctx.createAnalyser();
  anL.fftSize = anR.fftSize = 1024;
  split.connect(anL, 0);
  split.connect(anR, 1);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, bus, master, anL, anR, td: new Float32Array(1024), noise };
}
type Graph = ReturnType<typeof createGraph>;

function makeEngine(kit: Kit): Engine {
  const id = `cassette-deck-${Math.random().toString(36).slice(2)}`;
  let g: Graph | null = null;
  let song: Song | null = null;
  let dead = false;
  let claimed = false;
  let src: AudioBufferSourceNode | null = null;
  let srcGain: GainNode | null = null;
  let token = 0;
  let t0 = 0;
  let p0 = 0;
  let wn: { o: OscillatorNode; nz: AudioBufferSourceNode; lfo: OscillatorNode; g: GainNode } | null = null;

  function startSrc(pos: number) {
    if (!g || !song) return;
    const ctx = g.ctx;
    const now = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = song.buf;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, now);
    sg.gain.linearRampToValueAtTime(1, now + 0.025);
    s.connect(sg);
    sg.connect(g.bus);
    const dur = song.buf.duration;
    s.start(now, kitClamp(pos, 0, dur - 0.01));
    const tok = ++token;
    s.onended = () => {
      if (tok === token && E.mode === "play" && !dead) {
        E.mode = "idle";
        src = null;
        E.owner?.ended();
      }
    };
    src = s;
    srcGain = sg;
    t0 = now;
    p0 = pos;
  }

  function stopSrc() {
    if (!src || !srcGain || !g) return;
    token++;
    const now = g.ctx.currentTime;
    const sg = srcGain;
    sg.gain.cancelScheduledValues(now);
    sg.gain.setValueAtTime(sg.gain.value, now);
    sg.gain.linearRampToValueAtTime(0, now + 0.03);
    try {
      src.stop(now + 0.05);
    } catch {
      // already stopped
    }
    src = null;
  }

  // the motor whirr while winding
  function whirr(on: boolean) {
    if (!g) return;
    const ctx = g.ctx;
    const now = ctx.currentTime;
    if (on && !wn) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(60, now);
      o.frequency.exponentialRampToValueAtTime(185, now + 0.8);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 650;
      lp.Q.value = 2.5;
      const nz = ctx.createBufferSource();
      nz.buffer = g.noise;
      nz.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(700, now);
      bp.frequency.exponentialRampToValueAtTime(2600, now + 0.8);
      bp.Q.value = 1.4;
      const gn = ctx.createGain();
      gn.gain.value = 0.45;
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0, now);
      wg.gain.linearRampToValueAtTime(0.11, now + 0.12);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 11;
      const lg = ctx.createGain();
      lg.gain.value = 5;
      lfo.connect(lg);
      lg.connect(o.frequency);
      o.connect(lp);
      lp.connect(wg);
      nz.connect(bp);
      bp.connect(gn);
      gn.connect(wg);
      wg.connect(g.master);
      o.start(now);
      nz.start(now);
      lfo.start(now);
      wn = { o, nz, lfo, g: wg };
    } else if (!on && wn) {
      const { o, nz, lfo, g: wg } = wn;
      wg.gain.cancelScheduledValues(now);
      wg.gain.setValueAtTime(wg.gain.value, now);
      wg.gain.linearRampToValueAtTime(0, now + 0.14);
      o.frequency.cancelScheduledValues(now);
      o.frequency.setValueAtTime(o.frequency.value, now);
      o.frequency.exponentialRampToValueAtTime(35, now + 0.16);
      [o, nz, lfo].forEach((n) => {
        try {
          n.stop(now + 0.2);
        } catch {
          // already stopped
        }
      });
      wn = null;
    }
  }

  // Another deck started: stop at once.
  kit.on<CustomEvent<string>>(window, AUDIO_EVENT, (e) => {
    if (e.detail === id) return;
    claimed = false;
    stopSrc();
    whirr(false);
    E.mode = "idle";
    E.owner?.preempted();
  });

  const E: Engine = {
    mode: "idle",
    volume: 0.72,
    owner: null,
    get duration() {
      return song ? song.buf.duration : SONG;
    },
    prepare() {
      if (song) return Promise.resolve(true);
      return loadSong().then(
        (s) => {
          song = s;
          return !dead;
        },
        (err: unknown) => {
          console.warn(err);
          return false;
        }
      );
    },
    ensure() {
      if (dead) return;
      if (!g) g = createGraph(E.volume);
      if (g.ctx.state === "suspended") g.ctx.resume().catch(() => undefined);
      E.prepare();
    },
    setVolume(v) {
      E.volume = v;
      if (g) g.master.gain.setTargetAtTime(0.26 * v, g.ctx.currentTime, 0.03);
    },
    claim() {
      if (claimed) return;
      claimed = true;
      window.dispatchEvent(new CustomEvent(AUDIO_EVENT, { detail: id }));
    },
    play(pos) {
      E.ensure();
      E.claim();
      if (!song || !g) return;
      whirr(false);
      stopSrc();
      startSrc(pos);
      E.mode = "play";
    },
    stop() {
      stopSrc();
      whirr(false);
      E.mode = "idle";
    },
    position() {
      if (E.mode !== "play" || !src || !g) return null;
      return p0 + (g.ctx.currentTime - t0);
    },
    wind(on) {
      if (on) {
        E.ensure();
        E.claim();
      }
      stopSrc();
      whirr(on);
      E.mode = on ? "wind" : "idle";
    },
    levels() {
      if (!g || !src) return [0, 0];
      const out: [number, number] = [0, 0];
      [g.anL, g.anR].forEach((an, ch) => {
        if (!g) return;
        an.getFloatTimeDomainData(g.td);
        let s = 0;
        for (let i = 0; i < g.td.length; i++) s += g.td[i] * g.td[i];
        out[ch] = Math.sqrt(s / g.td.length);
      });
      return out;
    },
    destroy() {
      dead = true;
      token++;
      if (!g) return;
      try {
        src?.stop();
        if (wn) [wn.o, wn.nz, wn.lfo].forEach((n) => n.stop());
      } catch {
        // already stopped
      }
      src = null;
      wn = null;
      g.ctx.close().catch(() => undefined);
      g = null;
    },
  };
  return E;
}

/* ---------------- the transport ---------------- */

type TState = "stop" | "play" | "ff" | "rew";

interface Transport {
  state: TState;
  /** Tape position, 0..1. */
  p: number;
  wind: { p0: number; t0: number; dir: number } | null;
  autoPlay: boolean;
  req: number;
  /** Counts starts and stops. */
  jolt: number;
  preempted(): void;
  ended(): void;
  play(): void;
  stop(): void;
  windTo(dir: number, autoPlay?: boolean): void;
  update(): void;
}

function makeTransport(E: Engine): Transport {
  const dur = () => E.duration;
  const T: Transport = {
    state: "stop",
    p: 0,
    wind: null,
    autoPlay: false,
    req: 0,
    jolt: 0,
    preempted() {
      if (T.state === "stop" && !T.wind) return;
      T.state = "stop";
      T.wind = null;
      T.autoPlay = false;
      T.jolt++;
    },
    ended() {
      T.state = "stop";
      T.p = 1;
      T.jolt++;
    },
    play() {
      E.ensure(); // inside the click, so the browser lets sound start
      if (T.state === "play") return;
      if (T.p >= 0.995) return T.windTo(-1, true);
      if (T.wind) E.wind(false);
      T.wind = null;
      T.state = "play";
      T.jolt++;
      const req = ++T.req;
      E.claim();
      E.prepare().then((ok) => {
        if (ok && T.req === req && T.state === "play") E.play(T.p * dur());
      });
    },
    stop() {
      if (T.state === "stop") return;
      E.stop();
      T.state = "stop";
      T.wind = null;
      T.autoPlay = false;
      T.jolt++;
    },
    windTo(dir, autoPlay) {
      if ((dir > 0 && T.p >= 1) || (dir < 0 && T.p <= 0)) {
        T.stop();
        return;
      }
      T.req++;
      E.wind(true);
      T.state = dir > 0 ? "ff" : "rew";
      T.wind = { p0: T.p, t0: performance.now(), dir };
      T.autoPlay = !!autoPlay;
      T.jolt++;
    },
    update() {
      if (T.state === "play" && E.mode === "play") {
        const pos = E.position();
        if (pos != null) T.p = kitClamp(pos / dur());
      }
      if (T.wind) {
        const el = (performance.now() - T.wind.t0) / 1000;
        const eff = el - 0.3 * (1 - Math.exp(-el / 0.3)); // spin-up
        const p = T.wind.p0 + T.wind.dir * eff * (WIND / dur());
        if (p >= 1 || p <= 0) {
          T.p = kitClamp(p);
          E.wind(false);
          T.wind = null;
          T.state = "stop";
          T.jolt++;
          if (T.autoPlay) {
            T.autoPlay = false;
            T.play();
          }
        } else T.p = p;
      }
    },
  };
  return T;
}

/* ---------------- tape maths ---------------- */

/** Radii of the supply and take-up packs at tape position p. */
function packs(p: number, rh: number, R: number) {
  const A = R * R - rh * rh;
  return { rs: Math.sqrt(R * R - p * A), rt: Math.sqrt(rh * rh + p * A) };
}
/** How far each reel has turned at tape position p, from the tape length L wound on. */
function reelAngles(p: number, rh: number, R: number, L: number) {
  const A = R * R - rh * rh;
  const { rs, rt } = packs(p, rh, R);
  return { as: (2 * L * (R - rs)) / A, at: (2 * L * (rt - rh)) / A, rs, rt };
}
type Pt = [number, number];
/** The tangent point on a circle seen from (px, py); `pick` chooses between the two. */
function tangent(cx: number, cy: number, r: number, px: number, py: number, pick: (a: Pt, b: Pt) => Pt): Pt {
  const dx = px - cx;
  const dy = py - cy;
  const d = Math.hypot(dx, dy);
  if (d <= r + 0.01) return [cx + (dx / d) * r, cy + (dy / d) * r];
  const base = Math.atan2(dy, dx);
  const al = Math.acos(r / d);
  const t1: Pt = [cx + r * Math.cos(base + al), cy + r * Math.sin(base + al)];
  const t2: Pt = [cx + r * Math.cos(base - al), cy + r * Math.sin(base - al)];
  return pick(t1, t2);
}

/* ---------------- drawing helpers ---------------- */

type Ctx = CanvasRenderingContext2D;

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  c.beginPath();
  if (typeof c.roundRect === "function") c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}
function circle(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
}
function text(c: Ctx, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", spacing = 0) {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  if ("letterSpacing" in c) c.letterSpacing = spacing + "px";
  c.fillText(s, x, y);
  if ("letterSpacing" in c) c.letterSpacing = "0px";
}
function engraved(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  font: string,
  align: CanvasTextAlign = "left",
  spacing = 0,
  dark = "#2c2e34",
  light = "rgba(255,255,255,0.55)"
) {
  text(c, s, x, y + 0.8, font, light, align, spacing);
  text(c, s, x, y, font, dark, align, spacing);
}

interface Fit {
  /** Scale from the 600×460 drawing to CSS pixels. */
  s: number;
  ox: number;
  oy: number;
  /** Device pixels per drawing unit. */
  k: number;
  update(view: KitView2D): void;
  apply(c: Ctx, view: KitView2D): void;
  toRef(x: number, y: number): Pt;
}
/** Fits a fixed RW×RH drawing into the view, centred. */
function fitter(RW: number, RH: number): Fit {
  const f: Fit = {
    s: 1,
    ox: 0,
    oy: 0,
    k: 1,
    update(view) {
      f.s = Math.min(view.w / RW, view.h / RH);
      f.ox = (view.w - RW * f.s) / 2;
      f.oy = (view.h - RH * f.s) / 2;
      f.k = f.s * view.dpr;
    },
    apply: (c, view) => c.setTransform(view.dpr * f.s, 0, 0, view.dpr * f.s, view.dpr * f.ox, view.dpr * f.oy),
    toRef: (x, y) => [(x - f.ox) / f.s, (y - f.oy) / f.s],
  };
  return f;
}
/** A layer drawn once into its own canvas, and again only when the size changes or a font arrives. */
function cached(view: KitView2D, epoch: () => number, draw: (cc: Ctx) => void) {
  let cv: HTMLCanvasElement | null = null;
  let key = "";
  return (c: Ctx) => {
    const k = `${view.canvas.width}x${view.canvas.height}@${epoch()}`;
    if (k !== key || !cv) {
      key = k;
      cv = cv || document.createElement("canvas");
      cv.width = view.canvas.width;
      cv.height = view.canvas.height;
      const cc = cv.getContext("2d");
      if (!cc) return;
      cc.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      cc.clearRect(0, 0, view.w, view.h);
      draw(cc);
    }
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, 0, 0);
    c.restore();
  };
}
/** A colour with its red, green and blue scaled by k: above 1 is brighter and keeps the hue. */
function scaled(hex: string, k: number): string {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k, g * k, b * k);
}
/** White with some of a colour's hue in it (t = 1 is plain white), for light catching that colour. */
function tintedWhite(hex: string, t: number): string {
  return kitMix(scaled(hex, 255 / Math.max(1, ...kitRgb(hex))), "#ffffff", t);
}
/** Brushed metal: a gradient with fine horizontal streaks. */
function brushed(wPx: number, hPx: number, top: string, bottom: string, seed: number, strength = 0.07) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(wPx));
  cv.height = Math.max(1, Math.round(hPx));
  const c = cv.getContext("2d");
  if (!c) return cv;
  const g = c.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  const rnd = kitRand(seed);
  const n = cv.height * 1.6;
  for (let i = 0; i < n; i++) {
    const a = rnd() * strength;
    c.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    c.fillRect(rnd() * cv.width * 0.8 - cv.width * 0.2, rnd() * cv.height, cv.width * (0.3 + rnd()), rnd() < 0.8 ? 1 : 2);
  }
  return cv;
}
function stageBg(c: Ctx, view: KitView2D, tint: [string, string]) {
  const g = c.createRadialGradient(view.w * 0.5, view.h * 0.25, 10, view.w * 0.5, view.h * 0.6, Math.max(view.w, view.h) * 0.8);
  g.addColorStop(0, tint[0]);
  g.addColorStop(1, tint[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, view.w, view.h);
}
function icon(c: Ctx, kind: string, x: number, y: number, s: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  const tri = (dx: number, dir: number) => {
    c.moveTo(x + dx - (dir * s) / 2, y - s / 2);
    c.lineTo(x + dx + (dir * s) / 2, y);
    c.lineTo(x + dx - (dir * s) / 2, y + s / 2);
    c.closePath();
  };
  if (kind === "play") tri(s * 0.08, 1);
  else if (kind === "ff") {
    tri(-s * 0.42, 1);
    tri(s * 0.42, 1);
  } else if (kind === "rew") {
    tri(-s * 0.42, -1);
    tri(s * 0.42, -1);
  } else if (kind === "stop") c.rect(x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84);
  c.fill();
}

/** Calls `fn` when one of `fonts` has loaded (asking again while its stylesheet is still on the way). */
function onFontsLoaded(kit: Kit, fonts: string[], fn: () => void) {
  if (typeof document.fonts?.load !== "function") return;
  let alive = true;
  kit.cleanup(() => {
    alive = false;
  });
  const ask = (font: string, tries: number) => {
    document.fonts.load(font).then(
      (faces) => {
        if (!alive) return;
        if (faces.length) fn();
        else if (tries > 0) kit.timeout(() => ask(font, tries - 1), 250);
      },
      () => undefined
    );
  };
  fonts.forEach((f) => ask(f, 40));
}

/* ---------------- the deck ---------------- */

type KeyId = "rew" | "play" | "ff" | "stop";
interface Key {
  id: KeyId;
  label: string;
  x: number;
  w: number;
  /** How far down it is, 0..1. */
  d: number;
}

function cassetteDeck(kit: Kit, opts: { label: string; colors: CassetteDeckColors }): KitApi {
  const stage = kit.stage;
  const pal = opts.colors;
  kit.css("font-cassette-deck", "@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap');");
  let fontEpoch = 0;
  onFontsLoaded(
    kit,
    [
      '700 20px "Space Grotesk"',
      '500 10px Inter',
      '600 10px Inter',
      '700 10px Inter',
      '500 10px "JetBrains Mono"',
      '600 20px "JetBrains Mono"',
      "700 24px Caveat",
    ],
    () => fontEpoch++
  );

  const view = kit.canvas2d();
  const c = view.ctx;
  kit.pointer(); // captures the pointer on press, so a key or the knob keeps it while dragging off the deck
  const fit = fitter(600, 460);
  const E = makeEngine(kit);
  const T = makeTransport(E);
  E.owner = T;
  E.prepare();
  kit.cleanup(() => {
    stage.style.cursor = "";
  });

  const RH = 15;
  const RMAX = 49;
  const L = 3070;
  const KEYS: Key[] = [
    { id: "rew", label: "REW", x: 48, w: 72, d: 0 },
    { id: "play", label: "PLAY", x: 126, w: 72, d: 0 },
    { id: "ff", label: "F.FWD", x: 204, w: 72, d: 0 },
    { id: "stop", label: "STOP", x: 282, w: 72, d: 0 },
  ];
  const KY = 318;
  let pressed: KeyId | null = null;
  let knobDrag: { y: number; v: number } | null = null;
  let hoverId: string | null = null;
  let counterOffset = 0;
  let resetPress = 0;
  const meter = [
    { v: 0, pk: 0, pkT: 0 },
    { v: 0, pk: 0, pkT: 0 },
  ];
  let lastAng: Pt | null = null;
  let blurS = 0;
  let blurT = 0;

  const RINGS: Pt[] = (() => {
    const r = kitRand(7);
    return Array.from({ length: 26 }, (): Pt => [r(), r() * 0.09]);
  })();
  // The tape's shades: dark at the hub, lighter at the edge, and the light catching its edges.
  const tapeCore = kitShade(pal.tape, -0.51);
  const tapeEdge = scaled(pal.tape, 1.26);
  const tapePath = scaled(pal.tape, 1.23);
  const tapeClip = kitShade(pal.tape, -0.2);
  const tapeLight = tintedWhite(pal.tape, 0.6);
  const ringStyles = RINGS.map(([, a]) => kitAlpha(tapeLight, a));

  const rawCount = () => reelAngles(T.p, RH, RMAX, L).at * 2;

  const back = cached(view, () => fontEpoch, (cc) => {
    fit.update(view);
    stageBg(cc, view, [pal.backdrop, kitShade(pal.backdrop, -0.62)]);
    fit.apply(cc, view);
    const K = fit.k;
    // deck shadow + body
    cc.save();
    cc.shadowColor = "rgba(0,0,0,0.6)";
    cc.shadowBlur = 46 * K;
    cc.shadowOffsetY = 22 * K;
    rr(cc, 24, 40, 552, 380, 18);
    cc.fillStyle = kitShade(pal.body, -0.3);
    cc.fill();
    cc.restore();
    cc.save();
    rr(cc, 24, 40, 552, 380, 18);
    cc.clip();
    cc.drawImage(brushed(552 * K, 380 * K, pal.body, kitShade(pal.body, -0.185), 11), 24, 40, 552, 380);
    const lg = cc.createLinearGradient(0, 40, 0, 420);
    lg.addColorStop(0, "rgba(255,255,255,0.28)");
    lg.addColorStop(0.35, "rgba(255,255,255,0.0)");
    lg.addColorStop(1, "rgba(0,0,0,0.14)");
    cc.fillStyle = lg;
    cc.fillRect(24, 40, 552, 380);
    cc.restore();
    rr(cc, 24.5, 40.5, 551, 379, 18);
    cc.strokeStyle = "rgba(255,255,255,0.7)";
    cc.lineWidth = 1;
    cc.stroke();
    rr(cc, 23.5, 39.5, 553, 381, 19);
    cc.strokeStyle = "rgba(0,0,0,0.35)";
    cc.stroke();

    // brand strip
    engraved(cc, "KINETIX", 48, 68, '700 19px "Space Grotesk", Inter, sans-serif', "left", 4);
    engraved(cc, "STEREO CASSETTE DECK", 172, 69, "600 9.5px Inter, sans-serif", "left", 2.4, "#4a4d55");
    engraved(cc, "KX-86", 552, 68, '700 13px "Space Grotesk", Inter, sans-serif', "right", 2);
    cc.fillStyle = "rgba(0,0,0,0.18)";
    cc.fillRect(44, 82, 512, 1);
    cc.fillStyle = "rgba(255,255,255,0.6)";
    cc.fillRect(44, 83, 512, 1);

    // cassette door recess
    cc.save();
    rr(cc, 40, 92, 324, 212, 12);
    const rg = cc.createLinearGradient(0, 92, 0, 304);
    rg.addColorStop(0, kitShade(pal.body, -0.43));
    rg.addColorStop(1, kitShade(pal.body, 0.45));
    cc.fillStyle = rg;
    cc.fill();
    rr(cc, 44, 96, 316, 204, 10);
    cc.fillStyle = "#0c0b0f";
    cc.fill();
    cc.restore();

    // key well
    rr(cc, 40, 310, 324, 96, 10);
    const kg = cc.createLinearGradient(0, 310, 0, 406);
    kg.addColorStop(0, kitShade(pal.body, -0.5));
    kg.addColorStop(1, kitShade(pal.body, 0.05));
    cc.fillStyle = kg;
    cc.fill();
    rr(cc, 44, 314, 316, 88, 8);
    cc.fillStyle = "#151418";
    cc.fill();

    // counter
    engraved(cc, "TAPE COUNTER", 388, 102, "600 8.5px Inter, sans-serif", "left", 1.8, "#50535b");
    rr(cc, 386, 110, 112, 44, 7);
    cc.fillStyle = "#2a2b30";
    cc.fill();
    rr(cc, 390, 114, 104, 36, 5);
    cc.fillStyle = "#050507";
    cc.fill();
    engraved(cc, "RESET", 527, 160, "600 8px Inter, sans-serif", "center", 1.5, "#50535b");

    // level meter glass
    engraved(cc, "LEVEL", 388, 178, "600 8.5px Inter, sans-serif", "left", 1.8, "#50535b");
    rr(cc, 386, 186, 172, 74, 8);
    cc.fillStyle = "#2a2b30";
    cc.fill();
    rr(cc, 390, 190, 164, 66, 6);
    const mg = cc.createLinearGradient(0, 190, 0, 256);
    mg.addColorStop(0, "#0b0c10");
    mg.addColorStop(1, "#050507");
    cc.fillStyle = mg;
    cc.fill();
    text(cc, "L", 399, 206, "700 9px Inter, sans-serif", "rgba(255,255,255,0.55)", "center");
    text(cc, "R", 399, 228, "700 9px Inter, sans-serif", "rgba(255,255,255,0.55)", "center");
    [-30, -20, -10, -5, 0, 3].forEach((db) => {
      const x = 408 + ((db + 30) / 33) * 20 * 7.15;
      text(
        cc,
        db > 0 ? `+${db}` : `${db}`,
        x,
        246,
        '500 7.5px "JetBrains Mono", monospace',
        db >= 0 ? "rgba(255,110,90,0.8)" : "rgba(255,255,255,0.45)",
        "center"
      );
    });

    // lamp labels
    const lampLabels: [string, number][] = [
      ["POWER", 404],
      ["PLAY", 458],
      ["NR", 512],
    ];
    lampLabels.forEach(([s, x]) => engraved(cc, s, x + 9, 282, "600 8px Inter, sans-serif", "left", 1.4, "#50535b"));

    // knobs (VOLUME works, BALANCE is decoration)
    const knobs: [number, number, string][] = [
      [442, 344, "VOLUME"],
      [516, 344, "BALANCE"],
    ];
    knobs.forEach(([x, y, s]) => {
      cc.save();
      cc.shadowColor = "rgba(0,0,0,0.45)";
      cc.shadowBlur = 10 * K;
      cc.shadowOffsetY = 4 * K;
      circle(cc, x, y, 24);
      cc.fillStyle = "#2a2b30";
      cc.fill();
      cc.restore();
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * TAU;
        cc.beginPath();
        cc.moveTo(x + Math.cos(a) * 21.5, y + Math.sin(a) * 21.5);
        cc.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24);
        cc.strokeStyle = i % 2 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.4)";
        cc.lineWidth = 1.2;
        cc.stroke();
      }
      circle(cc, x, y, 19);
      const kg2 = cc.createRadialGradient(x - 6, y - 8, 2, x, y, 20);
      kg2.addColorStop(0, "#f4f5f7");
      kg2.addColorStop(0.6, "#c2c5cb");
      kg2.addColorStop(1, "#8d9097");
      cc.fillStyle = kg2;
      cc.fill();
      engraved(cc, s, x, y + 36, "600 8px Inter, sans-serif", "center", 1.4, "#50535b");
    });
    engraved(cc, "AUTO STOP · 3 HEAD · DOLBY-FREE NR", 552, 404, "500 7.5px Inter, sans-serif", "right", 1.2, "#5a5d65");
    // tape window frame bevel
    rr(cc, 44, 96, 316, 204, 10);
    cc.strokeStyle = "rgba(0,0,0,0.6)";
    cc.lineWidth = 2;
    cc.stroke();
  });

  const glass = cached(view, () => fontEpoch, (cc) => {
    fit.update(view);
    fit.apply(cc, view);
    cc.save();
    rr(cc, 44, 96, 316, 204, 10);
    cc.clip();
    cc.fillStyle = kitAlpha(kitShade(pal.backdrop, -0.12), 0.22);
    cc.fillRect(44, 96, 316, 204);
    const g = cc.createLinearGradient(44, 96, 250, 300);
    g.addColorStop(0, "rgba(255,255,255,0.16)");
    g.addColorStop(0.32, "rgba(255,255,255,0.03)");
    g.addColorStop(0.33, "rgba(255,255,255,0.0)");
    g.addColorStop(0.6, "rgba(255,255,255,0.0)");
    g.addColorStop(0.61, "rgba(255,255,255,0.05)");
    g.addColorStop(0.7, "rgba(255,255,255,0.0)");
    cc.fillStyle = g;
    cc.fillRect(44, 96, 316, 204);
    // inner shadow
    cc.shadowColor = "rgba(0,0,0,0.9)";
    cc.shadowBlur = 16 * fit.k;
    cc.beginPath();
    cc.rect(24, 76, 356, 244);
    if (typeof cc.roundRect === "function") cc.roundRect(44, 96, 316, 204, 10);
    else cc.rect(44, 96, 316, 204);
    cc.fillStyle = "rgba(0,0,0,1)";
    cc.fill("evenodd");
    cc.restore();
    rr(cc, 44.5, 96.5, 315, 203, 10);
    cc.strokeStyle = "rgba(255,255,255,0.12)";
    cc.lineWidth = 1;
    cc.stroke();
  });

  function drawHub(cx: number, cy: number, ang: number, alpha: number) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.rotate(ang);
    circle(c, 0, 0, RH);
    const g = c.createRadialGradient(-4, -5, 1, 0, 0, RH);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#cfcac0");
    c.fillStyle = g;
    c.fill();
    // two clip notches on the rim make the turning easy to see
    c.fillStyle = tapeClip;
    [0, Math.PI].forEach((a) => {
      c.save();
      c.rotate(a);
      c.fillRect(RH - 3.2, -1.6, 3.4, 3.2);
      c.restore();
    });
    circle(c, 0, 0, 8.6);
    c.fillStyle = "#121015";
    c.fill();
    c.fillStyle = "#ece8df";
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i / 6) * TAU);
      c.fillRect(5.6, -1.3, 3.4, 2.6);
      c.restore();
    }
    c.restore();
  }

  function drawPack(cx: number, cy: number, r: number) {
    if (r <= RH + 0.5) return;
    circle(c, cx, cy, r);
    const g = c.createRadialGradient(cx, cy, RH, cx, cy, r);
    g.addColorStop(0, tapeCore);
    g.addColorStop(0.85, pal.tape);
    g.addColorStop(1, tapeEdge);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 0.7;
    RINGS.forEach(([f], i) => {
      circle(c, cx, cy, RH + (r - RH) * f);
      c.strokeStyle = ringStyles[i];
      c.stroke();
    });
    // a fixed sheen, top left, like light on the tape edges
    c.save();
    circle(c, cx, cy, r);
    c.clip();
    const sh = c.createRadialGradient(cx - r * 0.45, cy - r * 0.5, 0, cx - r * 0.45, cy - r * 0.5, r * 0.9);
    sh.addColorStop(0, kitAlpha(tapeLight, 0.22));
    sh.addColorStop(1, kitAlpha(tapeLight, 0));
    c.fillStyle = sh;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    c.restore();
  }

  function drawCassette(p: number, as: number, at: number) {
    const { rs, rt } = packs(p, RH, RMAX);
    c.save();
    c.translate(202, 198);
    // shell, smoky clear plastic
    rr(c, -132, -84, 264, 168, 9);
    const sg = c.createLinearGradient(0, -84, 0, 84);
    sg.addColorStop(0, "rgba(214,222,236,0.30)");
    sg.addColorStop(1, "rgba(150,160,182,0.22)");
    c.fillStyle = sg;
    c.fill();
    // inner workings
    [-114, 114].forEach((x) => {
      circle(c, x, 64, 5);
      c.fillStyle = "rgba(240,240,236,0.85)";
      c.fill();
    });
    c.fillStyle = "rgba(200,205,215,0.5)";
    c.fillRect(-16, 74, 32, 2);
    c.fillStyle = "#7a5b45";
    c.fillRect(-7, 70, 14, 4);
    drawPack(-57, -8, rs);
    drawPack(57, -8, rt);
    // tape path round the corner rollers
    const tl = tangent(-57, -8, rs, -119, 64, (a, b) => (a[0] < b[0] ? a : b));
    const tr = tangent(57, -8, rt, 119, 64, (a, b) => (a[0] > b[0] ? a : b));
    c.beginPath();
    c.moveTo(tl[0], tl[1]);
    c.lineTo(-119, 64);
    c.arc(-114, 64, 5, Math.PI, Math.PI / 2, true);
    c.lineTo(114, 69);
    c.arc(114, 64, 5, Math.PI / 2, 0, true);
    c.lineTo(tr[0], tr[1]);
    c.strokeStyle = tapePath;
    c.lineWidth = 2.2;
    c.lineJoin = "round";
    c.stroke();
    // hubs (they turn counter-clockwise on this side as the tape runs left to right)
    const ghosts = blurS > 0.22 ? 3 : 1;
    for (let gi = ghosts - 1; gi >= 0; gi--) {
      const a = gi === 0 ? 1 : 0.28;
      drawHub(-57, -8, -(as - blurS * (gi / ghosts)), a);
      drawHub(57, -8, -(at - blurT * (gi / ghosts)), a);
    }
    // label with its window
    c.save();
    c.beginPath();
    if (typeof c.roundRect === "function") {
      c.roundRect(-122, -76, 244, 104, 5);
      c.roundRect(-84, -30, 168, 44, 22);
    } else {
      c.rect(-122, -76, 244, 104);
      c.rect(-84, -30, 168, 44);
    }
    const lg = c.createLinearGradient(0, -76, 0, 28);
    lg.addColorStop(0, pal.label);
    lg.addColorStop(1, kitShade(pal.label, -0.065));
    c.fillStyle = lg;
    c.shadowColor = "rgba(0,0,0,0.25)";
    c.shadowBlur = 3 * fit.k;
    c.fill("evenodd");
    c.restore();
    const stripes: [string, number][] = [
      ["#e8743b", -45],
      ["#f2b544", -41.5],
      ["#2a9d8f", -38],
    ];
    stripes.forEach(([col, y]) => {
      c.fillStyle = col;
      c.fillRect(-122, y, 244, 3);
    });
    c.fillStyle = "rgba(0,0,0,0.1)";
    for (let y = 18; y <= 26; y += 4) c.fillRect(-110, y, 220, 0.6);
    rr(c, -113, -71, 22, 22, 4);
    c.strokeStyle = "#2b2d33";
    c.lineWidth = 1.4;
    c.stroke();
    text(c, "A", -102, -59.5, '700 15px "Space Grotesk", Inter, sans-serif', "#2b2d33", "center");
    // the handwritten title, a little smaller if it would run into "C-60"
    c.font = "700 25px Caveat, cursive";
    const lw = c.measureText(opts.label).width;
    const size = lw > 140 ? Math.max(11, (25 * 140) / lw) : 25;
    text(c, opts.label, -82, -59, `700 ${size}px Caveat, cursive`, pal.ink, "left");
    text(c, "C-60", 113, -66, '700 10px "Space Grotesk", Inter, sans-serif', "#2b2d33", "right", 1);
    text(c, "TYPE II · CrO₂", 113, -55, "600 6.5px Inter, sans-serif", "#6b6e76", "right", 0.8);
    text(c, "HIGH BIAS  ·  70µs  ·  STEREO", 0, 22, "600 6.5px Inter, sans-serif", "#80838b", "center", 1);
    // window plastic
    rr(c, -84, -30, 168, 44, 22);
    const wg = c.createLinearGradient(0, -30, 0, 14);
    wg.addColorStop(0, "rgba(255,255,255,0.14)");
    wg.addColorStop(0.5, "rgba(255,255,255,0.02)");
    wg.addColorStop(1, "rgba(255,255,255,0.06)");
    c.fillStyle = wg;
    c.fill();
    c.strokeStyle = "rgba(0,0,0,0.35)";
    c.lineWidth = 1;
    c.stroke();
    // scale ticks on the window
    c.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = -3; i <= 3; i++) c.fillRect(i * 9 - 0.4, -27, 0.8, i % 3 === 0 ? 5 : 3);
    // bottom trapezoid and head openings
    c.beginPath();
    c.moveTo(-86, 44);
    c.lineTo(86, 44);
    c.lineTo(102, 84);
    c.lineTo(-102, 84);
    c.closePath();
    c.fillStyle = "rgba(200,208,222,0.16)";
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.22)";
    c.stroke();
    const holes: Pt[] = [
      [-72, 7],
      [-34, 14],
      [-6, 12],
      [24, 14],
      [66, 7],
    ];
    holes.forEach(([x, w]) => {
      rr(c, x, 62, w, 14, 2);
      c.fillStyle = "rgba(0,0,0,0.35)";
      c.fill();
    });
    // screws
    const screws: Pt[] = [
      [-121, 74],
      [121, 74],
      [0, 52],
      [-127, -79],
      [127, -79],
    ];
    screws.forEach(([x, y]) => {
      circle(c, x, y, 3.2);
      c.fillStyle = "rgba(225,228,234,0.75)";
      c.fill();
      c.strokeStyle = "rgba(60,60,70,0.7)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x - 2, y);
      c.lineTo(x + 2, y);
      c.moveTo(x, y - 2);
      c.lineTo(x, y + 2);
      c.stroke();
    });
    rr(c, -132, -84, 264, 168, 9);
    c.strokeStyle = "rgba(255,255,255,0.4)";
    c.lineWidth = 1.2;
    c.stroke();
    rr(c, -127, -79, 254, 158, 6);
    c.strokeStyle = "rgba(255,255,255,0.1)";
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }

  function drawKeys() {
    for (const k of KEYS) {
      const latched = T.state === k.id && k.id !== "stop";
      const target = pressed === k.id ? 1 : latched ? 0.78 : 0;
      k.d = kitSmooth(k.d, target, target > k.d ? 40 : 18, 1 / 60);
      const sh = k.d * 9;
      const x = k.x;
      const y = KY + 4;
      // front face
      const fh = 22 - sh;
      const fg = c.createLinearGradient(0, y + 38 + sh, 0, y + 60);
      fg.addColorStop(0, "#9da0a8");
      fg.addColorStop(1, "#6a6d74");
      c.fillStyle = fg;
      rr(c, x, y + 36 + sh, k.w, fh + 2, [0, 0, 4, 4]);
      c.fill();
      if (fh > 12) text(c, k.label, x + k.w / 2, y + 38 + sh + fh / 2, "700 7.5px Inter, sans-serif", "rgba(255,255,255,0.78)", "center", 1.4);
      // top face
      const hover = hoverId === k.id && !pressed;
      const tg = c.createLinearGradient(0, y + sh, 0, y + 38 + sh);
      tg.addColorStop(0, hover ? "#ffffff" : "#f1f2f4");
      tg.addColorStop(1, k.d > 0.5 ? "#b9bcc3" : "#cfd2d8");
      c.fillStyle = tg;
      rr(c, x, y + sh, k.w, 38, 4);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.9)";
      c.fillRect(x + 3, y + sh + 0.6, k.w - 6, 1);
      icon(c, k.id, x + k.w / 2, y + sh + 20, 11, "#2e3036");
      if (k.id !== "stop") {
        circle(c, x + 10, y + sh + 9, 2.6);
        const col = latched ? (k.id === "play" ? "#3dff8a" : "#ffb02e") : "rgba(0,0,0,0.18)";
        c.fillStyle = col;
        if (latched) {
          c.save();
          c.shadowColor = col;
          c.shadowBlur = 8 * fit.k;
          c.fill();
          c.restore();
        } else c.fill();
      }
    }
  }

  function drawCounter(count: number) {
    const v = Math.max(0, count);
    for (let i = 0; i < 3; i++) {
      const place = Math.pow(10, 2 - i);
      const x = 394 + i * 33;
      const y = 116;
      const w = 30;
      const h = 32;
      const digit = Math.floor(v / place) % 10;
      // the next digit rolls in only as the one below it passes 9
      const frac = place === 1 ? v % 1 : Math.max(0, (v % place) - (place - 1));
      c.save();
      rr(c, x, y, w, h, 3);
      c.clip();
      c.fillStyle = "#121216";
      c.fillRect(x, y, w, h);
      for (let k = 0; k < 2; k++) {
        const d = (digit + k) % 10;
        text(c, String(d), x + w / 2, y + h / 2 + 1 - frac * h + k * h, '600 21px "JetBrains Mono", monospace', "#f3f3f0", "center");
      }
      const sg = c.createLinearGradient(0, y, 0, y + h);
      sg.addColorStop(0, "rgba(0,0,0,0.75)");
      sg.addColorStop(0.3, "rgba(0,0,0,0)");
      sg.addColorStop(0.7, "rgba(0,0,0,0)");
      sg.addColorStop(1, "rgba(0,0,0,0.75)");
      c.fillStyle = sg;
      c.fillRect(x, y, w, h);
      c.restore();
    }
    // reset button
    const d = resetPress;
    circle(c, 527, 132, 11);
    c.fillStyle = "#2a2b30";
    c.fill();
    circle(c, 527, 132 + d * 1.5, 8.5 - d);
    const g = c.createRadialGradient(524, 129, 1, 527, 132, 9);
    g.addColorStop(0, "#f0f1f3");
    g.addColorStop(1, "#9ea1a8");
    c.fillStyle = g;
    c.fill();
  }

  function drawMeters(dt: number) {
    const lv = E.mode === "play" ? E.levels() : [0, 0];
    for (let ch = 0; ch < 2; ch++) {
      const db = 20 * Math.log10(lv[ch] + 1e-6) + 6;
      const target = kitClamp((db + 30) / 33);
      const m = meter[ch];
      m.v = target > m.v ? kitSmooth(m.v, target, 60, dt) : kitSmooth(m.v, target, 5, dt);
      if (m.v >= m.pk) {
        m.pk = m.v;
        m.pkT = 0.9;
      } else {
        m.pkT -= dt;
        if (m.pkT <= 0) m.pk = Math.max(m.v, m.pk - dt * 0.6);
      }
      const y = 201 + ch * 22;
      const lit = Math.round(m.v * 20);
      const pk = Math.min(19, Math.round(m.pk * 20) - 1);
      for (let i = 0; i < 20; i++) {
        const x = 408 + i * 7.15;
        const col = i < 13 ? "61,220,132" : i < 17 ? "255,176,46" : "255,72,58";
        const on = i < lit || (i === pk && pk > 0);
        c.fillStyle = `rgba(${col},${on ? 1 : 0.13})`;
        if (on) {
          c.save();
          c.shadowColor = `rgba(${col},0.9)`;
          c.shadowBlur = 6 * fit.k;
          c.fillRect(x, y, 5.4, 10);
          c.restore();
        } else c.fillRect(x, y, 5.4, 10);
      }
    }
    // lamps
    const lamps: [number, string, boolean][] = [
      [404, "#3dff8a", true],
      [458, "#ffb02e", T.state === "play"],
      [512, "#ffb02e", true],
    ];
    lamps.forEach(([x, col, on]) => {
      circle(c, x + 2, 282, 3.4);
      c.fillStyle = on ? col : "rgba(0,0,0,0.25)";
      if (on) {
        c.save();
        c.shadowColor = col;
        c.shadowBlur = 9 * fit.k;
        c.fill();
        c.restore();
      } else c.fill();
    });
    // volume knob indicator
    const a = -Math.PI * 1.25 + E.volume * Math.PI * 1.5;
    c.beginPath();
    c.moveTo(442 + Math.cos(a) * 7, 344 + Math.sin(a) * 7);
    c.lineTo(442 + Math.cos(a) * 16, 344 + Math.sin(a) * 16);
    c.strokeStyle = "#e8573a";
    c.lineWidth = 2.4;
    c.lineCap = "round";
    c.stroke();
    c.lineCap = "butt";
    const b = -Math.PI / 2;
    c.beginPath();
    c.moveTo(516 + Math.cos(b) * 7, 344 + Math.sin(b) * 7);
    c.lineTo(516 + Math.cos(b) * 16, 344 + Math.sin(b) * 16);
    c.strokeStyle = "#4a4d55";
    c.lineWidth = 2.4;
    c.stroke();
  }

  function hit(x: number, y: number): KeyId | "knob" | "reset" | null {
    const [rx, ry] = fit.toRef(x, y);
    for (const k of KEYS) if (rx >= k.x && rx <= k.x + k.w && ry >= KY && ry <= KY + 66) return k.id;
    if (Math.hypot(rx - 442, ry - 344) < 26) return "knob";
    if (Math.hypot(rx - 527, ry - 132) < 13) return "reset";
    return null;
  }
  const local = (e: PointerEvent): Pt => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    const id = hit(...local(e));
    if (!id) return;
    if (id === "knob") {
      knobDrag = { y: e.clientY, v: E.volume };
      return;
    }
    if (id === "reset") {
      resetPress = 1;
      counterOffset = rawCount();
      return;
    }
    pressed = id;
    if (id === "play") T.play();
    else if (id === "stop") T.stop();
    else if (id === "ff") T.windTo(1);
    else if (id === "rew") T.windTo(-1);
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    if (knobDrag) {
      E.setVolume(kitClamp(knobDrag.v - (e.clientY - knobDrag.y) / 140));
      return;
    }
    hoverId = hit(...local(e));
    stage.style.cursor = hoverId ? (hoverId === "knob" ? "ns-resize" : "pointer") : "default";
  });
  const release = () => {
    pressed = null;
    knobDrag = null;
  };
  kit.on(stage, "pointerup", release);
  kit.on(stage, "pointercancel", release);
  kit.on(stage, "pointerleave", () => {
    hoverId = null;
  });

  return {
    frame(_t, dt) {
      fit.update(view);
      T.update();
      const { as, at } = reelAngles(T.p, RH, RMAX, L);
      if (lastAng) {
        blurS = kitSmooth(blurS, as - lastAng[0], 20, dt);
        blurT = kitSmooth(blurT, at - lastAng[1], 20, dt);
      }
      lastAng = [as, at];
      resetPress = kitSmooth(resetPress, 0, 10, dt);

      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      back(c);
      fit.apply(c, view);
      c.save();
      rr(c, 44, 96, 316, 204, 10);
      c.clip();
      drawCassette(T.p, as, at);
      c.restore();
      glass(c);
      fit.apply(c, view);
      let cnt = rawCount() - counterOffset;
      if (cnt < 0) cnt += 1000;
      drawCounter(cnt);
      drawMeters(dt);
      drawKeys();
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    },
    destroy() {
      E.destroy();
    },
  };
}

export default CassetteDeck;
