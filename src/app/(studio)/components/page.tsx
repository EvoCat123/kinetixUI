import type { Metadata } from "next";
import { ANIMATIONS } from "@/lib/animations";
import { KIT_DEMOS } from "@/lib/kit";

export const metadata: Metadata = {
  title: "Components — kinetixUI",
  description: `${ANIMATIONS.length} live WebGL animations you can tune and ${KIT_DEMOS.length} interactive React components, each ready to copy into your project.`,
};

/** Drawn by the layout's AnimationStudio. */
export default function ComponentsPage() {
  return null;
}
