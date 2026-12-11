import type { Metadata } from "next";
import { ANIMATIONS } from "@/lib/animations";

export const metadata: Metadata = {
  title: "Animations — kinetixUI",
  description: `Live WebGL shaders — ${ANIMATIONS.map((a) => a.name).join(", ")}. Tune every colour and the motion, then copy a component that works the moment you paste it.`,
};

/** Drawn by the layout's AnimationStudio. */
export default function AnimationsPage() {
  return null;
}
