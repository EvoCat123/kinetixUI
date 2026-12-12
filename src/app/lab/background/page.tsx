import type { Metadata } from "next";
import { BackgroundStudio } from "@/components/lab/BackgroundStudio";
import { BG_PRESETS } from "@/lib/lab/backgrounds";

export const metadata: Metadata = {
  title: "Background Studio — kinetixUI Lab",
  description: `Make a live background: ${BG_PRESETS.length} to start from, including a 3D hologram mountain flight. Change every colour and control, then copy it as React or HTML.`,
};

export default function BackgroundPage() {
  return <BackgroundStudio />;
}
