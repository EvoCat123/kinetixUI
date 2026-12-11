import type { Metadata } from "next";
import { ComingSoonPage } from "@/components/ComingSoonPage";

export const metadata: Metadata = {
  title: "Palettes — kinetixUI",
  description: "The colour palettes behind every kinetixUI preset.",
};

export default function PalettesPage() {
  return (
    <ComingSoonPage
      current="palettes"
      title="Palettes"
      description="The colour palettes behind every preset, ready to copy into your own projects."
    />
  );
}
