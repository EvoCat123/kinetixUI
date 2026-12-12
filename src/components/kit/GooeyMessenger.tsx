"use client";

/**
 * GooeyMessenger — A chat where typing dots melt into each new message and bubbles squash as they land.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#bubble-chat
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitLerp, kitMix, kitMount, kitRgb, kitShade, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const gooeyMessengerColors = {
  /** The dark background behind the chat. */
  backdrop: "#161024",
  /** The incoming bubbles and the typing dots. */
  received: "#f1edf9",
  /** Your bubbles and the send button, where their gradient starts. */
  sent: "#8b5cf6",
  /** Where that gradient ends, and the glow in the bottom corner. */
  accent: "#d946ef",
};
export type GooeyMessengerColors = typeof gooeyMessengerColors;

export interface GooeyMessengerProps {
  /** The name of the person in the chat, shown in the header next to an avatar with its first letter. Default "Mika". */
  contact?: string;
  /** Called with the text each time the visitor sends a message (not for the messages the demo types by itself). */
  onSend?: (text: string) => void;
  /** Change any of its colours; the rest keep their defaults (see gooeyMessengerColors). */
  colors?: Partial<GooeyMessengerColors>;
  className?: string;
  style?: CSSProperties;
}

export function GooeyMessenger({ contact = "Mika", colors, onSend, className, style }: GooeyMessengerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const sendRef = useRef(onSend);
  sendRef.current = onSend;
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...gooeyMessengerColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as GooeyMessengerColors;
    return kitMount(el, (kit) => gooeyMessenger(kit, { contact, colors: c, onSend: (text) => sendRef.current?.(text) }));
  }, [contact, palette]);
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

interface GooOptions {
  contact: string;
  colors: GooeyMessengerColors;
  onSend: (text: string) => void;
}

type GooSide = "in" | "out";

const GOO_CSS = `
.kx-goo-root{position:absolute;inset:0;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#f4f4f5;
  background:radial-gradient(110% 70% at 0% 0%,var(--goo-glow1),transparent 62%),
    radial-gradient(90% 70% at 100% 100%,var(--goo-glow2),transparent 60%),
    linear-gradient(180deg,var(--goo-bg),var(--goo-bg2))}
.kx-goo-defs{position:absolute;width:0;height:0;overflow:hidden}
.kx-goo-col{position:absolute;top:0;bottom:0;left:50%;width:min(100%,430px);transform:translateX(-50%);display:flex;flex-direction:column}
.kx-goo-head{position:relative;z-index:2;display:flex;align-items:center;gap:11px;padding:14px 16px 12px;
  border-bottom:1px solid rgba(255,255,255,.07);background:var(--goo-head);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.kx-goo-avatar{position:relative;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;
  font-weight:700;font-size:14px;color:#fff;background:conic-gradient(from 210deg,#f472b6,#a78bfa,#60a5fa,#f472b6);
  box-shadow:0 0 0 2px rgba(255,255,255,.08),0 4px 14px rgba(167,139,250,.35)}
.kx-goo-avatar::after{content:"";position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;
  background:#34d399;box-shadow:0 0 0 2.5px var(--goo-bg)}
.kx-goo-who{display:flex;flex-direction:column;gap:2px;line-height:1.15;min-width:0}
.kx-goo-who b{font-size:14px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kx-goo-status{font-size:11.5px;color:#a1a1aa;transition:color .25s}
.kx-goo-status.is-typing{color:var(--goo-typing)}
.kx-goo-thread{position:relative;flex:1;overflow:hidden;
  -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 30px);mask-image:linear-gradient(180deg,transparent 0,#000 30px)}
.kx-goo-list{position:absolute;left:0;right:0;bottom:0;padding:0 14px 8px}
.kx-goo-row{position:relative;display:flex;align-items:flex-end;height:0}
.kx-goo-row.is-out{justify-content:flex-end}
.kx-goo-b{box-sizing:border-box;font-size:14.5px;line-height:1.38;padding:8px 13px 9px;border-radius:19px;
  overflow-wrap:break-word;letter-spacing:-.003em}
.kx-goo-b.is-in{background:var(--goo-in);color:var(--goo-in-ink);border-bottom-left-radius:7px}
.kx-goo-b.is-out{background:linear-gradient(135deg,var(--goo-sent),var(--goo-accent));color:var(--goo-out-ink);
  border-bottom-right-radius:7px;box-shadow:0 6px 18px -8px var(--goo-out-shadow)}
.kx-goo-measure{position:absolute;left:0;top:0;width:max-content;visibility:hidden;pointer-events:none}
.kx-goo-blob{position:relative;flex:none}
.kx-goo-dot{position:absolute;bottom:11.5px;width:11px;height:11px;border-radius:50%;background:var(--goo-in)}
.kx-goo-bg{position:absolute;bottom:0;background:var(--goo-in);border-radius:17px;overflow:hidden;transform-origin:50% 50%}
.kx-goo-txt{position:absolute;left:0;bottom:0;background:none!important;box-shadow:none!important;opacity:0}
.kx-goo-bar{display:flex;gap:8px;align-items:center;padding:10px 12px 14px;margin:0}
.kx-goo-input{flex:1;min-width:0;height:40px;border-radius:20px;border:1px solid rgba(255,255,255,.1);
  background:rgba(255,255,255,.06);color:#fff;padding:0 16px;font:14px Inter,system-ui,sans-serif;outline:none;
  user-select:text;-webkit-user-select:text;touch-action:manipulation;transition:border-color .2s,background-color .2s}
@media (pointer:coarse){.kx-goo-input{font-size:16px}}
.kx-goo-input::placeholder{color:#8b8597}
.kx-goo-input:focus{border-color:var(--goo-focus);background:rgba(255,255,255,.085)}
.kx-goo-send{flex:none;width:40px;height:40px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;cursor:pointer;
  color:var(--goo-out-ink);background:linear-gradient(135deg,var(--goo-sent),var(--goo-accent));box-shadow:0 6px 18px var(--goo-send-shadow);
  transition:transform .12s ease,filter .2s;touch-action:manipulation}
.kx-goo-send:hover{filter:brightness(1.1)}
.kx-goo-send:active{transform:scale(.9)}
.kx-goo-fly{position:absolute;inset:0;pointer-events:none;z-index:5}
.kx-goo-flyb,.kx-goo-drop{position:absolute;left:0;top:0;background:linear-gradient(135deg,var(--goo-sent),var(--goo-accent));overflow:hidden}
.kx-goo-drop{border-radius:50%}
.kx-goo-flyb>div{position:absolute;right:0;bottom:0;background:none!important;box-shadow:none!important}
`;

const GOO_SCRIPT: ReadonlyArray<readonly [GooSide, string, number]> = [
  ["in", "hey! did you see the new kinetix drop? 👀", 650],
  ["out", "the scratch cards? obsessed", 550],
  ["in", "wait till you try the gooey chat", 350],
  ["in", "every bubble melts in like this", 850],
  ["out", "ok that is genuinely satisfying", 650],
  ["in", "your turn, type something 👇", 0],
];

const GOO_REPLIES = [
  "ooh, tell me more",
  "haha same 😂",
  "that landed so smooth",
  "say it again, slower 😌",
  "noted ✨",
  "the goo approves",
  "ok but that bounce though",
  "wait, really??",
  "love that for you",
];

/** Gives every messenger on the page its own goo filter. */
let gooSeq = 0;

/** Runs a Web Animation, then writes its end state to the element so nothing snaps back. */
function gooAnim(el: HTMLElement, frames: Keyframe[], opts: KeyframeAnimationOptions): Promise<void> {
  const a = el.animate(frames, { fill: "forwards", ...opts });
  return a.finished
    .then(() => {
      try {
        a.commitStyles();
      } catch {
        // the element left the page
      }
      a.cancel();
    })
    .catch(() => {});
}

function gooeyMessenger(kit: Kit, opts: GooOptions): KitApi {
  kit.css("gooey-messenger", GOO_CSS);
  const filterId = `kx-goo-filter-${++gooSeq}`;
  const sleep = (ms: number) => new Promise<void>((done) => kit.timeout(done, ms));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

  const root = kit.el("div", "kx-goo-root");
  // The colours go on this messenger's own element: the stylesheet is shared by every messenger on the page.
  const pal = opts.colors;
  // Dark text on a light bubble, white on a dark one.
  const ink = (hex: string) => {
    const [r, g, b] = kitRgb(hex);
    return 0.299 * r + 0.587 * g + 0.114 * b > 158 ? "#1b1527" : "#ffffff";
  };
  const vars: Record<string, string> = {
    "--goo-bg": pal.backdrop,
    "--goo-bg2": kitShade(pal.backdrop, -0.45),
    "--goo-head": kitAlpha(kitShade(pal.backdrop, -0.3), 0.45),
    "--goo-glow1": kitAlpha(pal.sent, 0.37),
    "--goo-glow2": kitAlpha(pal.accent, 0.24),
    "--goo-in": pal.received,
    "--goo-in-ink": ink(pal.received),
    "--goo-sent": pal.sent,
    "--goo-accent": pal.accent,
    "--goo-out-ink": ink(kitMix(pal.sent, pal.accent, 0.5)),
    "--goo-out-shadow": kitAlpha(pal.accent, 0.55),
    "--goo-send-shadow": kitAlpha(kitMix(pal.sent, pal.accent, 0.35), 0.35),
    "--goo-typing": kitShade(pal.sent, 0.5),
    "--goo-focus": kitAlpha(kitShade(pal.sent, 0.25), 0.6),
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.innerHTML = `
    <svg class="kx-goo-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="${filterId}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur"/>
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -6.5" result="goo"/>
          <feComposite in="SourceGraphic" in2="goo" operator="atop"/>
        </filter>
      </defs>
    </svg>`;
  const gooFilter = `url(#${filterId})`;

  const col = kit.el("div", "kx-goo-col", root);
  const head = kit.el("div", "kx-goo-head", col);
  const avatar = kit.el("div", "kx-goo-avatar", head);
  const name = opts.contact.trim();
  avatar.textContent = (Array.from(name)[0] ?? "").toUpperCase();
  const who = kit.el("div", "kx-goo-who", head);
  kit.el("b", undefined, who).textContent = name;
  const status = kit.el("span", "kx-goo-status", who);
  status.textContent = "online";
  const thread = kit.el("div", "kx-goo-thread", col);
  const list = kit.el("div", "kx-goo-list", thread);
  const form = kit.el("form", "kx-goo-bar", col);
  form.setAttribute("autocomplete", "off");
  const input = kit.el("input", "kx-goo-input", form);
  input.placeholder = "Message";
  input.maxLength = 120;
  input.setAttribute("enterkeyhint", "send");
  input.setAttribute("aria-label", "Message");
  const send = kit.el("button", "kx-goo-send", form);
  send.type = "submit";
  send.setAttribute("aria-label", "Send");
  send.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 13V3M8 3L3.5 7.5M8 3l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  const fly = kit.el("div", "kx-goo-fly", root);

  let gen = 0;
  let userTook = false;
  let scripted = false;
  let typingCount = 0;
  let flying = 0;
  let replyToken = 0;
  let chain: Promise<void> = Promise.resolve();
  const enqueue = (fn: () => Promise<void>) => (chain = chain.then(fn).catch(() => {}));

  const setTyping = (on: boolean) => {
    typingCount = Math.max(0, typingCount + (on ? 1 : -1));
    status.textContent = typingCount ? "typing…" : "online";
    status.classList.toggle("is-typing", typingCount > 0);
  };

  function prune() {
    while (list.children.length > 28) list.firstElementChild?.remove();
  }

  /* Size of a bubble for this text, shrink-wrapped to its longest line. */
  function measure(text: string, side: GooSide): { W: number; H: number } {
    const m = document.createElement("div");
    m.className = `kx-goo-b is-${side} kx-goo-measure`;
    const maxW = Math.floor((list.clientWidth - 28) * 0.76);
    m.style.maxWidth = maxW + "px";
    m.textContent = text;
    list.appendChild(m);
    const range = document.createRange();
    range.selectNodeContents(m);
    const rects = range.getClientRects();
    let l = Infinity;
    let r = -Infinity;
    for (let i = 0; i < rects.length; i++) {
      l = Math.min(l, rects[i].left);
      r = Math.max(r, rects[i].right);
    }
    const cs = getComputedStyle(m);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const W = Math.ceil(Math.min(maxW, r - l + padX + 1));
    m.style.maxWidth = "none";
    m.style.width = W + "px";
    const H = Math.ceil(m.getBoundingClientRect().height);
    m.remove();
    return { W, H };
  }

  /* Incoming: three typing dots bounce, melt into one drop, and the drop swells into the bubble. */
  async function addIncoming(text: string, typingMs: number, g: number) {
    if (g !== gen) return;
    const row = document.createElement("div");
    row.className = "kx-goo-row is-in";
    list.appendChild(row);
    prune();
    const { W, H } = measure(text, "in");
    const blob = document.createElement("div");
    blob.className = "kx-goo-blob";
    blob.style.width = Math.max(W, 66) + "px";
    blob.style.height = Math.max(H, 34) + "px";
    const dots = [0, 1, 2].map((i) => {
      const d = document.createElement("div");
      d.className = "kx-goo-dot";
      d.style.left = 12 + i * 16 + "px";
      blob.appendChild(d);
      return d;
    });
    const bg = document.createElement("div");
    bg.className = "kx-goo-bg";
    Object.assign(bg.style, { left: "16.5px", width: "34px", height: "34px", transform: "scale(0)" });
    const txt = document.createElement("div");
    txt.className = "kx-goo-b is-in kx-goo-txt";
    txt.textContent = text;
    txt.style.width = W + "px";
    txt.style.height = H + "px";
    bg.appendChild(txt);
    blob.appendChild(bg);
    row.appendChild(blob);

    setTyping(true);
    void gooAnim(row, [{ height: "0px" }, { height: "40px" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    dots.forEach((d, i) =>
      d.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], {
        duration: 280,
        delay: i * 70,
        easing: "cubic-bezier(.3,1.6,.5,1)",
        fill: "backwards",
      })
    );
    const bounces = dots.map((d, i) =>
      d.animate(
        [
          { transform: "translateY(0)" },
          { transform: "translateY(-7px)", offset: 0.28 },
          { transform: "translateY(0)", offset: 0.56 },
          { transform: "translateY(0)" },
        ],
        { duration: 1050, delay: 320 + i * 140, iterations: Infinity, easing: "ease-in-out" }
      )
    );

    await sleep(typingMs);
    if (g !== gen) return;

    // Melt: the dots slide together and swell; goo joins them into one drop.
    blob.style.filter = gooFilter;
    bounces.forEach((b, i) => {
      const cur = getComputedStyle(dots[i]).transform;
      b.cancel();
      dots[i].style.transform = cur === "none" ? "none" : cur;
    });
    dots.forEach(
      (d, i) =>
        void gooAnim(d, [{ transform: d.style.transform }, { transform: `translate(${(1 - i) * 16}px,0) scale(1.7)` }], {
          duration: 280,
          easing: "cubic-bezier(.55,0,.75,.2)",
        })
    );
    void gooAnim(bg, [{ transform: "scale(0)" }, { transform: "scale(1)" }], {
      duration: 240,
      delay: 150,
      easing: "cubic-bezier(.3,1.4,.5,1)",
    });
    await sleep(360);
    if (g !== gen) return;

    // Swell into the full bubble with a jelly overshoot; the row grows with it so the thread scrolls up.
    const jelly = "cubic-bezier(.28,1.34,.46,1)";
    void gooAnim(
      bg,
      [
        { left: "16.5px", width: "34px", height: "34px", borderRadius: "17px" },
        { left: "0px", width: W + "px", height: H + "px", borderRadius: "19px 19px 19px 7px" },
      ],
      { duration: 600, easing: jelly }
    );
    void gooAnim(row, [{ height: "40px" }, { height: H + 6 + "px" }], { duration: 600, easing: jelly });
    dots.forEach((d) => void gooAnim(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }));
    void gooAnim(txt, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], {
      duration: 320,
      delay: 220,
      easing: "cubic-bezier(.2,.8,.2,1)",
    });
    await sleep(640);
    if (g !== gen) return;
    blob.style.filter = "none";
    blob.style.width = W + "px";
    blob.style.height = H + "px";
    dots.forEach((d) => d.remove());
    setTyping(false);
  }

  /* Outgoing: a drop pulls off the send button, stretches as it flies up, and squashes into place. */
  async function sendOut(text: string, g: number) {
    if (g !== gen) return;
    const row = document.createElement("div");
    row.className = "kx-goo-row is-out";
    list.appendChild(row);
    prune();
    const { W, H } = measure(text, "out");
    const bub = document.createElement("div");
    bub.className = "kx-goo-b is-out";
    bub.textContent = text;
    bub.style.width = W + "px";
    bub.style.visibility = "hidden";
    bub.style.transformOrigin = "100% 100%";
    row.appendChild(bub);
    void gooAnim(row, [{ height: "0px" }, { height: H + 6 + "px" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });

    const R = root.getBoundingClientRect();
    const tr = bub.getBoundingClientRect();
    const sb = send.getBoundingClientRect();
    const tx = tr.left - R.left;
    const ty = tr.top - R.top;
    const tcx = tx + W / 2;
    const tcy = ty + H / 2;
    const sx = sb.left - R.left + sb.width / 2;
    const sy = sb.top - R.top + sb.height / 2;

    flying++;
    fly.style.filter = gooFilter;
    const box = (cx: number, cy: number, w: number, h: number): Keyframe => ({
      left: cx - w / 2 + "px",
      top: cy - h / 2 + "px",
      width: w + "px",
      height: h + "px",
    });

    const fb = document.createElement("div");
    fb.className = "kx-goo-flyb";
    const inner = document.createElement("div");
    inner.className = "kx-goo-b is-out";
    inner.textContent = text;
    inner.style.width = W + "px";
    inner.style.height = H + "px";
    fb.appendChild(inner);
    const neck = document.createElement("div");
    neck.className = "kx-goo-drop";
    const tail = document.createElement("div");
    tail.className = "kx-goo-drop";
    fly.append(neck, tail, fb);

    const mx = kitLerp(sx, tcx, 0.3);
    const my = kitLerp(sy, tcy, 0.5);
    const dur = 660;
    const ease = "cubic-bezier(.45,0,.2,1)";
    void gooAnim(
      fb,
      [
        { ...box(sx, sy, 34, 34), borderRadius: "17px", offset: 0 },
        { ...box(mx, my, 30, 62), borderRadius: "15px", offset: 0.38 },
        { ...box(tcx, tcy + 2, W * 1.06, H * 0.9), borderRadius: "19px 19px 7px 19px", offset: 0.78 },
        { ...box(tcx, tcy, W, H), borderRadius: "19px 19px 7px 19px", offset: 1 },
      ],
      { duration: dur, easing: ease }
    );
    void gooAnim(inner, [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: dur });
    void gooAnim(neck, [box(sx, sy, 30, 30), box(sx, sy - 4, 18, 18), box(sx, sy - 6, 0, 0)], {
      duration: 420,
      easing: "cubic-bezier(.4,0,.6,1)",
    });
    void gooAnim(
      tail,
      [box(sx, sy, 22, 22), box(kitLerp(sx, mx, 0.6), kitLerp(sy, my, 0.6), 16, 24), box(mx, my, 0, 0)],
      { duration: 520, delay: 60, easing: ease }
    );
    send.animate([{ transform: "scale(1)" }, { transform: "scale(.86)" }, { transform: "scale(1)" }], {
      duration: 320,
      easing: "cubic-bezier(.3,1.5,.5,1)",
    });

    await sleep(dur + 20);
    fb.remove();
    neck.remove();
    tail.remove();
    flying = Math.max(0, flying - 1);
    if (!flying) fly.style.filter = "none";
    if (g !== gen) return;
    bub.style.visibility = "visible";
    bub.animate(
      [
        { transform: "scale(1.07,.9)" },
        { transform: "scale(.97,1.04)", offset: 0.45 },
        { transform: "scale(1.01,.99)", offset: 0.75 },
        { transform: "scale(1)" },
      ],
      { duration: 440, easing: "ease-out" }
    );
  }

  async function typeAndSend(text: string, g: number) {
    scripted = true;
    for (const ch of text) {
      if (g !== gen || userTook) {
        scripted = false;
        return;
      }
      input.value += ch;
      await sleep(34 + Math.random() * 46);
    }
    await sleep(280);
    if (g !== gen || userTook) {
      scripted = false;
      return;
    }
    input.value = "";
    scripted = false;
    await sendOut(text, g);
  }

  async function runScript(g: number) {
    await sleep(500);
    for (const [side, text, pause] of GOO_SCRIPT) {
      if (g !== gen || userTook) return;
      if (side === "in") await addIncoming(text, 1000 + text.length * 14, g);
      else await typeAndSend(text, g);
      await sleep(pause);
    }
  }

  function scheduleReply() {
    const token = ++replyToken;
    const g = gen;
    kit.timeout(() => {
      if (token === replyToken) enqueue(() => addIncoming(pick(GOO_REPLIES), 900 + Math.random() * 700, g));
    }, 650);
  }

  kit.on(input, "focus", () => {
    if (scripted) input.value = "";
    userTook = true;
  });
  kit.on(input, "pointerdown", (e) => e.stopPropagation());
  // Keys typed here are for the message, not for shortcuts on the page around it.
  for (const type of ["keydown", "keyup", "keypress"]) kit.on(input, type, (e) => e.stopPropagation());
  kit.on(form, "submit", (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v || scripted) return;
    input.value = "";
    userTook = true;
    void sendOut(v, gen);
    scheduleReply();
    opts.onSend(v);
  });

  const g0 = gen;
  enqueue(() => runScript(g0));

  return {
    destroy() {
      // Anything still in flight stops at its next step.
      gen++;
    },
  };
}

export default GooeyMessenger;
