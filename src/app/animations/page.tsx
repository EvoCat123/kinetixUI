import type { Metadata } from "next";
import { AnimationStudio } from "@/components/studio/AnimationStudio";

export const metadata: Metadata = {
  title: "Animations — kinetixUI",
  description:
    "Live WebGL shaders — Thermal LED Matrix, Liquid Chrome, Neon Topography and Hyperspeed Warp. Tune colours and motion, then copy a component that works the moment you paste it.",
};

export default function AnimationsPage() {
  return <AnimationStudio />;
}
