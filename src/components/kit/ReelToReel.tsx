"use client";

/**
 * ReelToReel — An open-reel recorder with big turning reels, tape over the heads and swinging needle meters.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#tape-deck
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi, type KitView2D } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const reelToReelColors = {
  /** The room behind the deck. */
  backdrop: "#1f1a24",
  /** The deck's dark brushed faceplate and its keys. */
  body: "#34353b",
  /** The metal reels. */
  reels: "#8b8f97",
  /** The brown oxide tape. */
  tape: "#5e3d29",
  /** The lamp-lit faces of the VU meters. */
  meters: "#ffe2a0",
};
export type ReelToReelColors = typeof reelToReelColors;

export interface ReelToReelProps {
  /** Change any of its colours; the rest keep their defaults (see reelToReelColors). */
  colors?: Partial<ReelToReelColors>;
  /** Class name for the wrapper, which fills its parent. */
  className?: string;
  /** Inline styles for the wrapper. */
  style?: CSSProperties;
}

export function ReelToReel({ colors, className, style }: ReelToReelProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...reelToReelColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as ReelToReelColors;
    return kitMount(el, (kit) => reelToReel(kit, c));
  }, [palette]);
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

/* A short lo-fi song is rendered once, offline, into a buffer (no click needed for that), then played, wound and
   scrubbed through an AudioContext that starts on the first click. Reel angles and tape packs are worked out from
   the tape position alone, so nothing drifts. */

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

type Mode = "idle" | "play" | "wind" | "scrub";

interface Engine {
  mode: Mode;
  volume: number;
  readonly duration: number;
  /** The deck to tell when another deck takes over, or the song runs out. */
  owner: { preempted(): void; ended(): void } | null;
  prepare(): Promise<boolean>;
  ensure(): void;
  claim(): void;
  play(pos: number): void;
  stop(): void;
  position(): number | null;
  wind(on: boolean): void;
  /** Plays the tape at the speed and direction it is being dragged, forwards or backwards. */
  scrub(pos: number, vel: number, dt: number): void;
  endScrub(): void;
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
  const id = `reel-to-reel-${Math.random().toString(36).slice(2)}`;
  let g: Graph | null = null;
  let song: Song | null = null;
  let dead = false;
  let claimed = false;
  let src: AudioBufferSourceNode | null = null;
  let srcGain: GainNode | null = null;
  let token = 0;
  let t0 = 0;
  let p0 = 0;
  let scrubDir = 0;
  let scrubPos = 0;
  let scrubRate = 0;
  let wn: { o: OscillatorNode; nz: AudioBufferSourceNode; lfo: OscillatorNode; g: GainNode } | null = null;

  function startSrc(dir: number, pos: number, rate: number) {
    if (!g || !song) return;
    const ctx = g.ctx;
    const now = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = dir > 0 ? song.buf : song.rev;
    s.playbackRate.value = rate;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, now);
    sg.gain.linearRampToValueAtTime(1, now + 0.025);
    s.connect(sg);
    sg.connect(g.bus);
    const dur = song.buf.duration;
    s.start(now, kitClamp(dir > 0 ? pos : dur - pos, 0, dur - 0.01));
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
    scrubDir = 0;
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
      startSrc(1, pos, 1);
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
    scrub(pos, vel, dt) {
      if (!g || !song) return;
      E.claim();
      whirr(false);
      if (E.mode !== "scrub") {
        stopSrc();
        scrubDir = 0;
      }
      E.mode = "scrub";
      const speed = Math.abs(vel);
      const dir = vel >= 0 ? 1 : -1;
      if (src && scrubDir) scrubPos += scrubDir * scrubRate * dt;
      const off = !src || dir !== scrubDir || Math.abs(scrubPos - pos) > 0.18;
      const rate = kitClamp(speed, 0.06, 4);
      if (speed > 0.05 && off) {
        stopSrc();
        startSrc(dir, pos, rate);
        scrubDir = dir;
        scrubPos = pos;
      }
      if (src && srcGain) {
        const now = g.ctx.currentTime;
        scrubRate = rate;
        src.playbackRate.setTargetAtTime(rate, now, 0.03);
        srcGain.gain.setTargetAtTime(kitClamp((speed - 0.05) / 0.3), now, 0.03);
      }
    },
    endScrub() {
      if (E.mode !== "scrub") return;
      stopSrc();
      E.mode = "idle";
      scrubDir = 0;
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
/** Tape position from how far the supply reel has turned. */
function pFromSupply(a: number, rh: number, R: number, L: number) {
  const A = R * R - rh * rh;
  const rs = kitClamp(R - (a * A) / (2 * L), rh, R);
  return kitClamp((R * R - rs * rs) / A);
}
/** Tape position from how far the take-up reel has turned. */
function pFromTake(a: number, rh: number, R: number, L: number) {
  const A = R * R - rh * rh;
  const rt = kitClamp(rh + (a * A) / (2 * L), rh, R);
  return kitClamp((rt * rt - rh * rh) / A);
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

type BtnId = "rew" | "play" | "stop" | "ff";
interface Btn {
  id: BtnId;
  x: number;
  w: number;
  /** How far down it is, 0..1. */
  d: number;
}
/** A tension arm: pivot, rest angle, swing (o) and its speed (w), and where its roller is. */
interface Arm {
  px: number;
  py: number;
  base: number;
  o: number;
  w: number;
  rx: number;
  ry: number;
}
type ReelId = "reelS" | "reelT";

const VFD_STATE: Record<TState, string> = { stop: "■ STOP", play: "▶ PLAY", ff: "▶▶ F.FWD", rew: "◀◀ REWIND" };

function reelToReel(kit: Kit, colors: ReelToReelColors): KitApi {
  const stage = kit.stage;
  kit.css("font-reel-to-reel", "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Share+Tech+Mono&family=Space+Grotesk:wght@500;600;700&display=swap');");
  let fontEpoch = 0;
  onFontsLoaded(
    kit,
    ['700 13px "Space Grotesk"', "600 10px Inter", "700 10px Inter", '16px "Share Tech Mono"'],
    () => fontEpoch++
  );

  const view = kit.canvas2d();
  const c = view.ctx;
  kit.pointer(); // captures the pointer on press, so a reel keeps turning while dragging off the deck
  const fit = fitter(600, 460);
  const E = makeEngine(kit);
  const T = makeTransport(E);
  E.owner = T;
  E.prepare();
  kit.cleanup(() => {
    stage.style.cursor = "";
  });

  const R = 116;
  const RH = 0.3 * R;
  const RMAX = 0.92 * R;
  const L = 7620;
  const SL: Pt = [150, 150];
  const TK: Pt = [450, 150];
  const BTN: Btn[] = [
    { id: "rew", x: 350, w: 46, d: 0 },
    { id: "play", x: 404, w: 46, d: 0 },
    { id: "stop", x: 458, w: 46, d: 0 },
    { id: "ff", x: 512, w: 46, d: 0 },
  ];
  const BY = 388;
  const arms: Arm[] = [
    { px: 212, py: 318, base: (-112 * Math.PI) / 180, o: 0, w: 0, rx: 212, ry: 318 },
    { px: 388, py: 318, base: (-68 * Math.PI) / 180, o: 0, w: 0, rx: 388, ry: 318 },
  ];
  const needles = [0, 0];
  let pressedBtn: BtnId | null = null;
  let drag: { reel: ReelId; last: number; wasPlaying: boolean; ctr: Pt } | null = null;
  let hoverId: BtnId | ReelId | null = null;
  let lastP = 0;
  let speed = 0;
  let capA = 0;
  let pinch = 0;
  let lastJolt = 0;
  let scrubVel = 0;
  let discCache: HTMLCanvasElement | null = null;
  let discKey = "";

  // Everything else is worked out from the colours once.
  // The faceplate: darker for its wells and holes, a little lighter for its keys.
  const plate = (t: number) => kitShade(colors.body, t);
  const well = plate(-0.47);
  const hole = plate(-0.54);
  const keyTop = plate(0.05);
  const keyHover = plate(0.11);
  const keyBottom = plate(-0.38);
  // The reels' brushed metal, light and dark round the disc.
  const metal = [0, 0.79, -0.12, 0.53, -0.22, 0.68, -0.1, 0.58, 0].map((t) => kitShade(colors.reels, t));
  const flange = kitShade(colors.reels, -0.58);
  const hubLight = kitShade(colors.reels, 0.9);
  const hubDark = kitShade(colors.reels, 0.03);
  // The tape: darker toward the hub, and a sheen of its own colour lit up and paled.
  const pack = [-0.67, -0.34, -0.08].map((t) => kitShade(colors.tape, t));
  const [tr, tg, tb] = kitRgb(colors.tape);
  const tm = Math.max(tr, tg, tb, 1);
  const sheen = kitShade(kitHex((tr / tm) * 255, (tg / tm) * 255, (tb / tm) * 255), 0.6);
  const sheenTop = kitAlpha(sheen, 0.16);
  const sheenClear = kitAlpha(sheen, 0);
  const sheenRing = kitAlpha(sheen, 0.05);
  const sheenEdge = kitAlpha(sheen, 0.28);
  // The meters' lamp: its colour at the middle of the face, deeper and richer toward the edges.
  const dial = kitRgb(colors.meters);
  const dialEdge = dial.map((v) => 222 * Math.pow(v / 255, 2.75));

  const back = cached(view, () => fontEpoch, (cc) => {
    fit.update(view);
    stageBg(cc, view, [colors.backdrop, kitShade(colors.backdrop, -0.62)]);
    fit.apply(cc, view);
    const K = fit.k;
    cc.save();
    cc.shadowColor = "rgba(0,0,0,0.65)";
    cc.shadowBlur = 40 * K;
    cc.shadowOffsetY = 18 * K;
    rr(cc, 18, 10, 564, 440, 16);
    cc.fillStyle = plate(-0.26);
    cc.fill();
    cc.restore();
    cc.save();
    rr(cc, 18, 10, 564, 440, 16);
    cc.clip();
    cc.drawImage(brushed(564 * K, 440 * K, colors.body, plate(-0.35), 23, 0.06), 18, 10, 564, 440);
    cc.restore();
    rr(cc, 18.5, 10.5, 563, 439, 16);
    cc.strokeStyle = "rgba(255,255,255,0.14)";
    cc.lineWidth = 1;
    cc.stroke();
    // brand
    text(cc, "KINETIX", 300, 34, '700 13px "Space Grotesk", Inter, sans-serif', "#c9ccd3", "center", 5);
    text(cc, "R-2 STUDIO · 7½ IPS", 300, 50, "600 7.5px Inter, sans-serif", "rgba(201,204,211,0.55)", "center", 2.2);
    // reel spindle bases
    [SL, TK].forEach(([x, y]) => {
      circle(cc, x, y, 36);
      cc.fillStyle = hole;
      cc.fill();
    });
    // arm pivots
    arms.forEach((a) => {
      circle(cc, a.px, a.py, 8);
      cc.fillStyle = hole;
      cc.fill();
    });
    // head block
    cc.save();
    cc.shadowColor = "rgba(0,0,0,0.6)";
    cc.shadowBlur = 10 * K;
    cc.shadowOffsetY = 4 * K;
    rr(cc, 248, 266, 104, 50, 7);
    const hg = cc.createLinearGradient(0, 266, 0, 316);
    hg.addColorStop(0, "#e9ebef");
    hg.addColorStop(0.5, "#a8acb4");
    hg.addColorStop(1, "#d6d9de");
    cc.fillStyle = hg;
    cc.fill();
    cc.restore();
    ["ERASE", "REC", "PLAY"].forEach((s, i) => {
      const x = 272 + i * 28;
      rr(cc, x - 8, 279, 16, 26, 3);
      const g = cc.createLinearGradient(x - 8, 0, x + 8, 0);
      g.addColorStop(0, "#3a3c42");
      g.addColorStop(0.5, "#8c9098");
      g.addColorStop(1, "#3a3c42");
      cc.fillStyle = g;
      cc.fill();
      cc.fillStyle = "rgba(0,0,0,0.6)";
      cc.fillRect(x - 0.5, 280, 1, 24);
      text(cc, s, x, 311, "700 5.5px Inter, sans-serif", "#4a4d55", "center", 0.8);
    });
    // guide post
    circle(cc, 236, 292, 5.5);
    const gp = cc.createRadialGradient(234, 290, 0.5, 236, 292, 6);
    gp.addColorStop(0, "#ffffff");
    gp.addColorStop(1, "#8a8e96");
    cc.fillStyle = gp;
    cc.fill();
    // lower panel
    rr(cc, 30, 334, 540, 106, 10);
    cc.save();
    cc.clip();
    cc.drawImage(brushed(540 * K, 106 * K, "#d9dbdf", "#b2b5bc", 41), 30, 334, 540, 106);
    cc.restore();
    rr(cc, 30.5, 334.5, 539, 105, 10);
    cc.strokeStyle = "rgba(255,255,255,0.6)";
    cc.stroke();
    // VU housings
    const housings: [number, string][] = [
      [44, "LEFT"],
      [190, "RIGHT"],
    ];
    housings.forEach(([x, s]) => {
      rr(cc, x - 3, 341, 142, 90, 9);
      cc.fillStyle = well;
      cc.fill();
      engraved(cc, s, x + 68, 436, "700 6.5px Inter, sans-serif", "center", 1.6, "#4b4e56");
    });
    // VFD window
    rr(cc, 346, 342, 214, 34, 6);
    cc.fillStyle = well;
    cc.fill();
    rr(cc, 349, 345, 208, 28, 4);
    cc.fillStyle = "#050807";
    cc.fill();
    // button well
    rr(cc, 346, 384, 214, 44, 8);
    cc.fillStyle = well;
    cc.fill();
  });

  /** The brushed metal reel face, drawn once per scale. */
  function metalDisc(): HTMLCanvasElement | null {
    const key = `${fit.k}`;
    if (discKey === key && discCache) return discCache;
    const size = Math.ceil(2 * R * fit.k) + 4;
    const cv = discCache || document.createElement("canvas");
    cv.width = cv.height = size;
    const cc = cv.getContext("2d");
    if (!cc) return null;
    discKey = key;
    cc.setTransform(fit.k, 0, 0, fit.k, size / 2, size / 2);
    cc.clearRect(-R - 4, -R - 4, 2 * R + 8, 2 * R + 8);
    let g: CanvasGradient;
    if (typeof cc.createConicGradient === "function") {
      g = cc.createConicGradient(-0.4, 0, 0);
      metal.forEach((col, i) => g.addColorStop(i / (metal.length - 1), col));
    } else {
      g = cc.createRadialGradient(-R * 0.3, -R * 0.3, 5, 0, 0, R);
      g.addColorStop(0, metal[1]);
      g.addColorStop(1, metal[2]);
    }
    circle(cc, 0, 0, R);
    cc.fillStyle = g;
    cc.fill();
    const rnd = kitRand(5);
    for (let i = 0; i < 140; i++) {
      circle(cc, 0, 0, R * rnd());
      cc.strokeStyle = rnd() < 0.5 ? `rgba(255,255,255,${rnd() * 0.08})` : `rgba(0,0,0,${rnd() * 0.08})`;
      cc.lineWidth = 0.6;
      cc.stroke();
    }
    discCache = cv;
    return cv;
  }

  /** A ring sector with rounded corners: one window in the reel. */
  function sector(cc: Ctx, r1: number, r2: number, a0: number, a1: number, rad: number) {
    const P = (r: number, a: number): Pt => [Math.cos(a) * r, Math.sin(a) * r];
    const d2 = rad / r2;
    const d1 = rad / r1;
    cc.moveTo(...P(r2 - rad, a0));
    cc.quadraticCurveTo(...P(r2, a0), ...P(r2, a0 + d2));
    cc.arc(0, 0, r2, a0 + d2, a1 - d2);
    cc.quadraticCurveTo(...P(r2, a1), ...P(r2 - rad, a1));
    cc.lineTo(...P(r1 + rad, a1));
    cc.quadraticCurveTo(...P(r1, a1), ...P(r1, a1 - d1));
    cc.arc(0, 0, r1, a1 - d1, a0 + d1, true);
    cc.quadraticCurveTo(...P(r1, a0), ...P(r1 + rad, a0));
    cc.closePath();
  }

  function drawReel([x, y]: Pt, packR: number, ang: number, hot: boolean) {
    // shadow
    c.save();
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = 22 * fit.k;
    c.shadowOffsetY = 8 * fit.k;
    circle(c, x, y, R - 2);
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fill();
    c.restore();
    // the back flange, dimly, through the windows
    circle(c, x, y, R);
    c.fillStyle = flange;
    c.fill();
    // tape pack
    circle(c, x, y, packR);
    const pg = c.createRadialGradient(x, y, RH, x, y, packR);
    pg.addColorStop(0, pack[0]);
    pg.addColorStop(0.9, pack[1]);
    pg.addColorStop(1, pack[2]);
    c.fillStyle = pg;
    c.fill();
    c.save();
    circle(c, x, y, packR);
    c.clip();
    const sh = c.createLinearGradient(x - packR, y - packR, x + packR, y + packR);
    sh.addColorStop(0, sheenTop);
    sh.addColorStop(0.45, sheenClear);
    sh.addColorStop(1, "rgba(0,0,0,0.2)");
    c.fillStyle = sh;
    c.fillRect(x - packR, y - packR, 2 * packR, 2 * packR);
    for (let i = 1; i < 9; i++) {
      circle(c, x, y, RH + ((packR - RH) * i) / 9);
      c.strokeStyle = sheenRing;
      c.lineWidth = 0.8;
      c.stroke();
    }
    c.restore();
    // front flange with three windows that turn
    const W = (74 * Math.PI) / 180;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    for (let k = 0; k < 3; k++) {
      const a = ang + (k * TAU) / 3 - Math.PI / 2;
      sector(c, 0.34 * R, 0.87 * R, a - W / 2, a + W / 2, 9);
    }
    c.save();
    c.clip("evenodd");
    const disc = metalDisc();
    if (disc) c.drawImage(disc, -disc.width / (2 * fit.k), -disc.height / (2 * fit.k), disc.width / fit.k, disc.height / fit.k);
    if (hot) {
      c.fillStyle = "rgba(255,255,255,0.06)";
      c.fillRect(-R, -R, 2 * R, 2 * R);
    }
    c.restore();
    // window edges
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = ang + (k * TAU) / 3 - Math.PI / 2;
      sector(c, 0.34 * R, 0.87 * R, a - W / 2, a + W / 2, 9);
    }
    c.strokeStyle = "rgba(0,0,0,0.45)";
    c.lineWidth = 1.6;
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.25)";
    c.lineWidth = 0.6;
    c.stroke();
    // rim
    circle(c, 0, 0, R - 0.5);
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 1.2;
    c.stroke();
    circle(c, 0, 0, R - 3);
    c.strokeStyle = "rgba(0,0,0,0.25)";
    c.lineWidth = 1;
    c.stroke();
    // hub
    circle(c, 0, 0, 0.27 * R);
    const hg = c.createRadialGradient(-8, -10, 2, 0, 0, 0.27 * R);
    hg.addColorStop(0, hubLight);
    hg.addColorStop(1, hubDark);
    c.fillStyle = hg;
    c.fill();
    c.strokeStyle = "rgba(0,0,0,0.35)";
    c.lineWidth = 1;
    c.stroke();
    c.rotate(ang);
    for (let k = 0; k < 3; k++) {
      c.save();
      c.rotate((k * TAU) / 3);
      rr(c, -3, 0.08 * R, 6, 0.1 * R, 2);
      c.fillStyle = "#2a2b30";
      c.fill();
      circle(c, 0, -0.2 * R, 2.2);
      c.fillStyle = "#5d6068";
      c.fill();
      c.restore();
    }
    circle(c, 0, 0, 0.075 * R);
    c.fillStyle = "#16171a";
    c.fill();
    c.restore();
  }

  function drawTapeAndArms(rs: number, rt: number, dt: number) {
    // tension arms swing on springs; jolts at start/stop and a little flutter while moving
    arms.forEach((a, i) => {
      const flutter = Math.abs(speed) > 1 ? (Math.random() - 0.5) * 0.9 * Math.min(1, Math.abs(speed) / 160) : 0;
      const acc = -150 * a.o - 7 * a.w + flutter * 30;
      a.w += acc * dt;
      a.o = kitClamp(a.o + a.w * dt, -0.25, 0.25);
      a.rx = a.px + 36 * Math.cos(a.base + (i ? -a.o : a.o));
      a.ry = a.py + 36 * Math.sin(a.base + (i ? -a.o : a.o));
    });
    const [la, ra] = arms;
    const s = tangent(SL[0], SL[1], rs, la.rx, la.ry, (p, q) => (p[0] > q[0] ? p : q));
    const e = tangent(TK[0], TK[1], rt, ra.rx, ra.ry, (p, q) => (p[0] < q[0] ? p : q));
    c.beginPath();
    c.moveTo(s[0], s[1]);
    c.lineTo(la.rx - 6, la.ry + 2);
    c.lineTo(la.rx + 2, la.ry + 6);
    c.lineTo(236, 297.5);
    c.lineTo(366, 297.5);
    c.lineTo(ra.rx - 2, ra.ry + 6);
    c.lineTo(ra.rx + 6, ra.ry + 2);
    c.lineTo(e[0], e[1]);
    c.strokeStyle = colors.tape;
    c.lineWidth = 3.6;
    c.lineJoin = "round";
    c.stroke();
    c.strokeStyle = sheenEdge;
    c.lineWidth = 0.9;
    c.stroke();
    // arms and rollers
    arms.forEach((a) => {
      c.beginPath();
      c.moveTo(a.px, a.py);
      c.lineTo(a.rx, a.ry);
      c.strokeStyle = "#b8bcc4";
      c.lineWidth = 5;
      c.lineCap = "round";
      c.stroke();
      c.lineCap = "butt";
      circle(c, a.px, a.py, 4.5);
      c.fillStyle = "#d7dae0";
      c.fill();
      circle(c, a.rx, a.ry, 7);
      const g = c.createRadialGradient(a.rx - 2, a.ry - 2, 0.5, a.rx, a.ry, 7.5);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#80848c");
      c.fillStyle = g;
      c.fill();
      circle(c, a.rx, a.ry, 2);
      c.fillStyle = "#33353a";
      c.fill();
    });
    // capstan and pinch roller
    capA += (speed / 3.5) * dt;
    pinch = kitSmooth(pinch, T.state === "play" ? 1 : 0, 10, dt);
    const px = 366 + (1 - pinch) * 6;
    const py = 307 + (1 - pinch) * 8;
    circle(c, px, py, 9.5);
    const pg = c.createRadialGradient(px - 3, py - 3, 1, px, py, 10);
    pg.addColorStop(0, "#4a4b50");
    pg.addColorStop(1, "#141518");
    c.fillStyle = pg;
    c.fill();
    circle(c, px, py, 3);
    c.fillStyle = "#9a9ea6";
    c.fill();
    circle(c, 366, 293, 4);
    c.fillStyle = "#d9dce2";
    c.fill();
    c.beginPath();
    c.moveTo(366, 293);
    c.lineTo(366 + Math.cos(capA) * 4, 293 + Math.sin(capA) * 4);
    c.strokeStyle = "#5a5d65";
    c.lineWidth = 1.2;
    c.stroke();
  }

  function vuPos(db: number) {
    const v = Math.pow(10, db / 20);
    const lo = Math.pow(10, -20 / 20);
    const hi = Math.pow(10, 3 / 20);
    return kitClamp((v - lo) / (hi - lo));
  }
  function drawVU(x: number, y: number, val: number) {
    const w = 136;
    const h = 84;
    const cx = x + w / 2;
    const cy = y + h + 18;
    c.save();
    rr(c, x, y, w, h, 6);
    c.clip();
    const lamp = T.state === "play" ? 1 : 0.82;
    const g = c.createRadialGradient(cx, y + h * 0.55, 10, cx, y + h * 0.55, w * 0.75);
    g.addColorStop(0, `rgba(${dial[0]},${Math.round(dial[1] * lamp)},${Math.round(dial[2] * lamp)},1)`);
    g.addColorStop(1, `rgba(${Math.round(dialEdge[0] * lamp)},${Math.round(dialEdge[1] * lamp)},${Math.round(dialEdge[2] * lamp)},1)`);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    // scale
    const R1 = 78;
    const angOf = (pos: number) => -Math.PI / 2 + (pos - 0.5) * 1.48;
    c.lineWidth = 1;
    c.strokeStyle = "#2a1d12";
    c.beginPath();
    c.arc(cx, cy, R1, angOf(0), angOf(vuPos(0)));
    c.stroke();
    c.strokeStyle = "#c4281c";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, R1 + 1.5, angOf(vuPos(0)), angOf(1));
    c.stroke();
    [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3].forEach((db) => {
      const a = angOf(vuPos(db));
      const long = [-20, -10, -5, 0, 3].includes(db);
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * R1, cy + Math.sin(a) * R1);
      c.lineTo(cx + Math.cos(a) * (R1 + (long ? 7 : 4)), cy + Math.sin(a) * (R1 + (long ? 7 : 4)));
      c.strokeStyle = db > 0 ? "#c4281c" : "#2a1d12";
      c.lineWidth = 1;
      c.stroke();
      if (long) {
        text(
          c,
          db > 0 ? `+${db}` : `${Math.abs(db)}`,
          cx + Math.cos(a) * (R1 + 12.5),
          cy + Math.sin(a) * (R1 + 12.5),
          "600 7px Inter, sans-serif",
          db > 0 ? "#c4281c" : "#2a1d12",
          "center"
        );
      }
    });
    text(c, "VU", cx, y + h - 26, '700 13px "Space Grotesk", Inter, sans-serif', "#2a1d12", "center", 1);
    // needle
    const a = angOf(val);
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
    c.lineTo(cx + Math.cos(a) * (R1 + 9), cy + Math.sin(a) * (R1 + 9));
    c.strokeStyle = "#141010";
    c.lineWidth = 1.4;
    c.stroke();
    // pivot cover
    c.fillStyle = well;
    c.fillRect(x, y + h - 12, w, 12);
    // glass
    const gg = c.createLinearGradient(x, y, x + w * 0.6, y + h);
    gg.addColorStop(0, "rgba(255,255,255,0.32)");
    gg.addColorStop(0.4, "rgba(255,255,255,0.0)");
    c.fillStyle = gg;
    c.fillRect(x, y, w, h);
    c.restore();
    c.save();
    c.shadowColor = "rgba(0,0,0,0.6)";
    c.shadowBlur = 8 * fit.k;
    rr(c, x, y, w, h, 6);
    c.strokeStyle = "rgba(0,0,0,0.7)";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  function drawVFD() {
    const state = drag ? "◆ SCRUB" : VFD_STATE[T.state];
    const sec = T.p * E.duration;
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(Math.floor(sec % 60)).padStart(2, "0");
    const ds = Math.floor((sec % 1) * 10);
    c.save();
    c.shadowColor = "rgba(110,255,210,0.85)";
    c.shadowBlur = 8 * fit.k;
    text(c, state, 358, 359.5, '14px "Share Tech Mono", ui-monospace, monospace', "#8ff7d6", "left", 0.5);
    text(c, `${mm}:${ss}.${ds}`, 548, 359.5, '16px "Share Tech Mono", ui-monospace, monospace', "#8ff7d6", "right", 0.5);
    c.restore();
  }

  function drawButtons(dt: number) {
    for (const b of BTN) {
      const active = T.state === b.id || (b.id === "stop" && T.state === "stop" && !drag);
      const target = pressedBtn === b.id ? 1 : 0;
      b.d = kitSmooth(b.d, target, target > b.d ? 40 : 16, dt);
      const x = b.x;
      const y = BY + b.d * 1.5;
      const h = 36 - b.d * 1.5;
      c.save();
      c.shadowColor = "rgba(0,0,0,0.7)";
      c.shadowBlur = (6 - b.d * 4) * fit.k;
      c.shadowOffsetY = (3 - b.d * 2) * fit.k;
      rr(c, x, y, b.w, h, 6);
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, hoverId === b.id ? keyHover : keyTop);
      g.addColorStop(1, keyBottom);
      c.fillStyle = g;
      c.fill();
      c.restore();
      c.fillStyle = "rgba(255,255,255,0.12)";
      c.fillRect(x + 4, y + 1, b.w - 8, 1);
      icon(c, b.id, x + b.w / 2, y + h / 2 + 2, 10, "rgba(255,255,255,0.88)");
      circle(c, x + b.w / 2, y + 7, 2);
      const col = b.id === "play" ? "#3dff8a" : b.id === "stop" ? "#ff5a4a" : "#ffb02e";
      if (active && b.id !== "stop") {
        c.save();
        c.fillStyle = col;
        c.shadowColor = col;
        c.shadowBlur = 8 * fit.k;
        c.fill();
        c.restore();
      } else {
        c.fillStyle = "rgba(255,255,255,0.12)";
        c.fill();
      }
    }
  }

  function hit(x: number, y: number): BtnId | ReelId | null {
    const [rx, ry] = fit.toRef(x, y);
    if (Math.hypot(rx - SL[0], ry - SL[1]) < R) return "reelS";
    if (Math.hypot(rx - TK[0], ry - TK[1]) < R) return "reelT";
    for (const b of BTN) if (rx >= b.x && rx <= b.x + b.w && ry >= BY && ry <= BY + 36) return b.id;
    return null;
  }
  const angleAt = (rx: number, ry: number, cx: number, cy: number) => Math.atan2(ry - cy, rx - cx);
  const local = (e: PointerEvent): Pt => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    const [px, py] = local(e);
    const id = hit(px, py);
    if (!id) return;
    if (id === "reelS" || id === "reelT") {
      E.ensure();
      const [rx, ry] = fit.toRef(px, py);
      const ctr = id === "reelS" ? SL : TK;
      const wasPlaying = T.state === "play";
      if (T.state !== "stop") {
        E.stop();
        T.state = "stop";
        T.wind = null;
      }
      drag = { reel: id, last: angleAt(rx, ry, ...ctr), wasPlaying, ctr };
      stage.style.cursor = "grabbing";
      return;
    }
    pressedBtn = id;
    if (id === "play") T.play();
    else if (id === "stop") T.stop();
    else if (id === "ff") T.windTo(1);
    else if (id === "rew") T.windTo(-1);
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    const [px, py] = local(e);
    if (drag) {
      const [rx, ry] = fit.toRef(px, py);
      const a = angleAt(rx, ry, ...drag.ctr);
      let da = a - drag.last;
      if (da > Math.PI) da -= TAU;
      if (da < -Math.PI) da += TAU;
      drag.last = a;
      const ang = reelAngles(T.p, RH, RMAX, L);
      T.p = drag.reel === "reelS" ? pFromSupply(ang.as + da, RH, RMAX, L) : pFromTake(ang.at + da, RH, RMAX, L);
      return;
    }
    hoverId = hit(px, py);
    stage.style.cursor = hoverId ? (hoverId.startsWith("reel") ? "grab" : "pointer") : "default";
  });
  const release = () => {
    pressedBtn = null;
    if (drag) {
      E.endScrub();
      const resume = drag.wasPlaying;
      drag = null;
      scrubVel = 0;
      stage.style.cursor = "grab";
      if (resume && T.p < 0.995) T.play();
    }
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
      const dp = T.p - lastP;
      lastP = T.p;
      const nowSpeed = dt > 0 ? (dp * L) / dt : 0;
      if (T.jolt !== lastJolt) {
        lastJolt = T.jolt;
        arms[0].w += 2.2;
        arms[1].w -= 2.2;
      }
      const dv = nowSpeed - speed;
      arms[0].w += dv * 0.0025;
      arms[1].w -= dv * 0.0025;
      speed = nowSpeed;
      if (drag) {
        const vel = dt > 0 ? (dp * E.duration) / dt : 0;
        scrubVel = kitSmooth(scrubVel, vel, 14, dt);
        E.scrub(T.p * E.duration, scrubVel, dt);
      }

      const lv = E.mode === "play" || E.mode === "scrub" ? E.levels() : [0, 0];
      for (let ch = 0; ch < 2; ch++) {
        const db = 20 * Math.log10(lv[ch] + 1e-6) + 10;
        needles[ch] = kitSmooth(needles[ch], vuPos(db), 7, dt);
      }

      const { as, at, rs, rt } = reelAngles(T.p, RH, RMAX, L);
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      back(c);
      fit.apply(c, view);
      drawTapeAndArms(rs, rt, dt);
      drawReel(SL, rs, as, hoverId === "reelS" || drag?.reel === "reelS");
      drawReel(TK, rt, at, hoverId === "reelT" || drag?.reel === "reelT");
      drawVU(44, 344, needles[0]);
      drawVU(190, 344, needles[1]);
      drawVFD();
      drawButtons(dt);
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    },
    destroy() {
      E.destroy();
    },
  };
}

export default ReelToReel;
