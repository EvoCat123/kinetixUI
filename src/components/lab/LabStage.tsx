"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import { SceneSvg } from "@/components/lab/SceneSvg";
import { STAGE_H, STAGE_W, type LabScene, type LabShape } from "@/lib/lab/scene";

type Drag =
  | { mode: "move"; id: string; dx: number; dy: number; moved: boolean }
  | { mode: "resize"; id: string; sx: number; sy: number; start: LabShape }
  | { mode: "rotate"; id: string };

interface LabStageProps {
  scene: LabScene;
  selected: LabShape | null;
  paused: boolean;
  svgRef: Ref<SVGSVGElement>;
  onSelect: (id: string | null) => void;
  onShapeChange: (id: string, part: Partial<LabShape>, key: string) => void;
}

const SNAP = 8;

/**
 * The scene, big, with the picked shape's box on top: drag a shape to move it, a corner to resize it (Shift keeps its
 * proportions), the round handle to turn it (Shift snaps to 15°). Shapes snap to the middle of the stage.
 */
export function LabStage({ scene, selected, paused, svgRef, onSelect, onShapeChange }: LabStageProps) {
  const ownRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [guides, setGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });
  // Stage units per screen pixel, so handles keep the same size on screen at any width.
  const [unit, setUnit] = useState(1.6);

  const setRefs = useCallback(
    (el: SVGSVGElement | null) => {
      ownRef.current = el;
      if (typeof svgRef === "function") svgRef(el);
      else if (svgRef) (svgRef as { current: SVGSVGElement | null }).current = el;
    },
    [svgRef]
  );

  useEffect(() => {
    const el = ownRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setUnit(STAGE_W / w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toStage = (clientX: number, clientY: number) => {
    const el = ownRef.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  // Shapes are looked up fresh on every move, so a drag always builds on the latest state.
  const shapesRef = useRef(scene.shapes);
  shapesRef.current = scene.shapes;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const s = shapesRef.current.find((x) => x.id === d.id);
      if (!s) return;
      const p = toStage(e.clientX, e.clientY);
      if (d.mode === "move") {
        let x = p.x - d.dx;
        let y = p.y - d.dy;
        const v = Math.abs(x - STAGE_W / 2) < SNAP && !e.altKey;
        const h = Math.abs(y - STAGE_H / 2) < SNAP && !e.altKey;
        if (v) x = STAGE_W / 2;
        if (h) y = STAGE_H / 2;
        setGuides({ v, h });
        d.moved = true;
        onShapeChange(d.id, { x: Math.round(x), y: Math.round(y) }, `move:${d.id}`);
      } else if (d.mode === "rotate") {
        let deg = (Math.atan2(p.y - s.y, p.x - s.x) * 180) / Math.PI + 90;
        if (deg > 180) deg -= 360;
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        onShapeChange(d.id, { rotation: Math.round(deg) }, `rotate:${d.id}`);
      } else {
        const st = d.start;
        const t = (st.rotation * Math.PI) / 180;
        const cos = Math.cos(t);
        const sin = Math.sin(t);
        // The pointer in the shape's own (unturned) frame, around its starting centre.
        const rx = p.x - st.x;
        const ry = p.y - st.y;
        const lx = rx * cos + ry * sin;
        const ly = -rx * sin + ry * cos;
        // The opposite corner stays where it is.
        const ox = (-d.sx * st.w) / 2;
        const oy = (-d.sy * st.h) / 2;
        let w = Math.max(4, Math.abs(lx - ox));
        let h = Math.max(4, Math.abs(ly - oy));
        if (e.shiftKey) {
          const k = Math.max(w / st.w, h / st.h);
          w = st.w * k;
          h = st.h * k;
        }
        const cx = ox + (d.sx * w) / 2;
        const cy = oy + (d.sy * h) / 2;
        onShapeChange(
          d.id,
          {
            w: Math.round(w),
            h: Math.round(h),
            x: Math.round(st.x + cx * cos - cy * sin),
            y: Math.round(st.y + cx * sin + cy * cos),
          },
          `resize:${d.id}`
        );
      }
    };
    const onUp = () => {
      drag.current = null;
      setGuides({ v: false, h: false });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // toStage only reads the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onShapeChange]);

  const onShapePointerDown = useCallback(
    (e: ReactPointerEvent<SVGGElement>, id: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      const s = shapesRef.current.find((x) => x.id === id);
      if (!s) return;
      onSelect(id);
      const p = toStage(e.clientX, e.clientY);
      drag.current = { mode: "move", id, dx: p.x - s.x, dy: p.y - s.y, moved: false };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onSelect]
  );

  const startHandle = (e: ReactPointerEvent<SVGElement>, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    drag.current = d;
  };

  const handle = 7 * unit;
  const s = selected && !selected.hidden ? selected : null;

  return (
    <SceneSvg
      scene={scene}
      prefix="stage"
      svgRef={setRefs}
      className={`block h-auto w-full select-none ${paused ? "lab-paused" : ""} [&_[data-shape]]:cursor-move [&_[data-shape]]:[touch-action:none]`}
      onShapePointerDown={onShapePointerDown}
      onBackgroundPointerDown={() => onSelect(null)}
      label="Lab canvas"
    >
      {guides.v && (
        <line data-lab-ui="" x1={STAGE_W / 2} y1="0" x2={STAGE_W / 2} y2={STAGE_H} stroke="#f472b6" strokeWidth={unit} strokeDasharray={`${4 * unit} ${4 * unit}`} pointerEvents="none" />
      )}
      {guides.h && (
        <line data-lab-ui="" x1="0" y1={STAGE_H / 2} x2={STAGE_W} y2={STAGE_H / 2} stroke="#f472b6" strokeWidth={unit} strokeDasharray={`${4 * unit} ${4 * unit}`} pointerEvents="none" />
      )}
      {s && (
        <g data-lab-ui="" transform={`translate(${s.x} ${s.y}) rotate(${s.rotation})`}>
          <rect
            x={-s.w / 2}
            y={-s.h / 2}
            width={s.w}
            height={s.h}
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.85"
            strokeWidth={1.25 * unit}
            strokeDasharray={`${5 * unit} ${4 * unit}`}
            pointerEvents="none"
          />
          <line x1="0" y1={-s.h / 2} x2="0" y2={-s.h / 2 - 28 * unit} stroke="#ffffff" strokeOpacity="0.7" strokeWidth={1.25 * unit} pointerEvents="none" />
          <circle
            cx="0"
            cy={-s.h / 2 - 28 * unit}
            r={handle}
            fill="#4f7cff"
            stroke="#ffffff"
            strokeWidth={2 * unit}
            className="cursor-grab [touch-action:none]"
            onPointerDown={(e) => startHandle(e, { mode: "rotate", id: s.id })}
          >
            <title>Drag to turn · Shift snaps to 15°</title>
          </circle>
          {[
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([sx, sy]) => (
            <rect
              key={`${sx}${sy}`}
              x={(sx * s.w) / 2 - handle}
              y={(sy * s.h) / 2 - handle}
              width={handle * 2}
              height={handle * 2}
              rx={2 * unit}
              fill="#ffffff"
              stroke="#4f7cff"
              strokeWidth={2 * unit}
              className={`[touch-action:none] ${sx === sy ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
              onPointerDown={(e) => startHandle(e, { mode: "resize", id: s.id, sx, sy, start: s })}
            >
              <title>Drag to resize · Shift keeps the proportions</title>
            </rect>
          ))}
        </g>
      )}
    </SceneSvg>
  );
}
